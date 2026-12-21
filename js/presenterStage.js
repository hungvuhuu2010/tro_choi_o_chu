  function setMathContent(el, htmlOrText) {
    if (!el) return;
    const val = String(htmlOrText ?? '');
    if (/<(?:math|strong|b|i|u|span|sub|sup|br)[\s>]|\\\(|\\\[|\$[^$]/.test(val)) {
      el.innerHTML = val;
      window.MathJax?.typesetPromise?.([el]).catch(() => {});
    } else {
      el.textContent = val;
    }
  }

export function initPresenterStage({
  channelName = 'crossword_presenter_channel',
  stageEl,
  boardWrapEl,
  bottomClueEl,
  btnFullscreen,
  crosswordCellSize = 56
} = {}) {
  const channel = new BroadcastChannel(channelName);

  // Tạo canvas hiệu ứng ăn mừng phủ lên sân khấu nhưng không chặn click/hiển thị
  const fxCanvas = document.createElement('canvas');
  fxCanvas.style.cssText =
    'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:15;';
  document.body.appendChild(fxCanvas);
  const fxCtx = fxCanvas.getContext('2d');

  let particles = [];
  let rafId = null;

  function resizeCanvas() {
    fxCanvas.width = window.innerWidth;
    fxCanvas.height = window.innerHeight;
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  btnFullscreen?.addEventListener('click', toggleFullscreen);
  stageEl?.addEventListener('dblclick', toggleFullscreen);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'f' || e.key === 'F') {
      toggleFullscreen();
    }
  });
  document.addEventListener('fullscreenchange', () => {
    document.body.classList.toggle('is-fullscreen', Boolean(document.fullscreenElement));
  });

  function syncCrosswordGridSize() {
    boardWrapEl?.querySelectorAll('.crossword-grid').forEach((grid) => {
      grid.style.setProperty('--cw-cell-size', `${crosswordCellSize}px`);
    });
  }

  function runCelebrationEffect() {
    const colors = ['#22c55e', '#eab308', '#3b82f6', '#f97316', '#ec4899'];
    const cx = fxCanvas.width * 0.42;
    const cy = fxCanvas.height * 0.33;

    particles = Array.from({ length: 500 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 4 + Math.random() * 11;
      return {
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4.5,
        gravity: 0.16,
        size: 16 + Math.random() * 12,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.25
      };
    });
	
    if (rafId) cancelAnimationFrame(rafId);

    const step = () => {
      if (!fxCtx) return;
      fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);

      let alive = false;
      for (const p of particles) {
        if (p.alpha <= 0.02) continue;
        alive = true;
        p.vy += p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vr;
        p.alpha -= 0.007;

        fxCtx.save();
        fxCtx.globalAlpha = Math.max(0, p.alpha);
        fxCtx.translate(p.x, p.y);
        fxCtx.rotate(p.rotation);
        fxCtx.fillStyle = p.color;
        fxCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        fxCtx.restore();
      }

      if (alive) {
        rafId = requestAnimationFrame(step);
      } else {
        fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
        rafId = null;
      }
    };

    rafId = requestAnimationFrame(step);
  }


  const bgVideoEl = stageEl?.querySelector('#presenterBgVideo') || null;
  let currentBgUrl = '';
  let currentBgType = '';

  // Chuyển click trên bản sao về đúng phần tử tương ứng ở bảng điều khiển.
  boardWrapEl?.addEventListener('click', (event) => {
    const itemEl = event.target.closest?.(
	  '[data-presenter-item-id], [data-item-id], [data-question-id]'
	);


    if (itemEl && boardWrapEl.contains(itemEl)) {
      channel.postMessage({
        type: 'PRESENTER_BOARD_ITEM_CLICK',
        itemId:
		  itemEl.dataset.presenterItemId ??
		  itemEl.dataset.itemId ??
		  itemEl.dataset.questionId


      });
      return;
    }

    const letterEl = event.target.closest?.('[data-presenter-letter]');
    if (letterEl && boardWrapEl.contains(letterEl)) {
      channel.postMessage({
        type: 'PRESENTER_LETTER_CLICK',
        letter: letterEl.dataset.presenterLetter
      });
    }
  });


  function isVideoMedia(url = '', bgType = '') {
    if (bgType === 'video') return true;
    return /\.(mp4|webm|ogg)(\?|$)/i.test(url);
  }

  function syncPuzzleVideoLayer(bgUrl, isVideo) {
    const puzzleStage = boardWrapEl?.querySelector('.puzzle-stage');
    if (!puzzleStage) return;

    const existingVideo = puzzleStage.querySelector('video.puzzle-bg-video');
    if (!isVideo || !bgUrl) {
      existingVideo?.remove();
      return;
    }

    const puzzleImg = puzzleStage.querySelector('img');
    if (puzzleImg) {
      puzzleImg.style.display = 'none';
    }

    let pVideo = existingVideo;
    if (!pVideo) {
      pVideo = document.createElement('video');
      pVideo.className = 'puzzle-bg-video';
      pVideo.autoplay = true;
      pVideo.loop = true;
      pVideo.muted = true;
      pVideo.playsInline = true;
      pVideo.style.cssText =
        'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;z-index:0;';
      puzzleStage.prepend(pVideo);
    }

    if (pVideo.getAttribute('data-src') !== bgUrl) {
      pVideo.setAttribute('data-src', bgUrl);
      pVideo.src = bgUrl;
      pVideo.play().catch(() => {});
    } else if (pVideo.paused) {
      pVideo.play().catch(() => {});
    }
  }

  function applyBackgroundMedia(bgUrl = '', bgType = '') {
    const nextUrl = bgUrl || '';
    const nextType = isVideoMedia(nextUrl, bgType) ? 'video' : 'image';
    const mediaChanged = nextUrl !== currentBgUrl || nextType !== currentBgType;

    currentBgUrl = nextUrl;
    currentBgType = nextType;

    if (!nextUrl) {
      if (bgVideoEl && mediaChanged) {
        bgVideoEl.pause();
        bgVideoEl.removeAttribute('src');
        bgVideoEl.load();
        bgVideoEl.style.display = 'none';
      }
      if (stageEl) {
        stageEl.style.backgroundImage = '';
        stageEl.classList.remove('has-bg');
      }
      syncPuzzleVideoLayer('', false);
      return;
    }

    if (nextType === 'video') {
      if (stageEl) {
        stageEl.style.backgroundImage = '';
        stageEl.classList.add('has-bg');
      }
      if (bgVideoEl && mediaChanged) {
        bgVideoEl.style.display = 'block';
        bgVideoEl.src = nextUrl;
        bgVideoEl.play().catch(() => {});
      }
      syncPuzzleVideoLayer(nextUrl, true);
    } else {
      if (bgVideoEl && mediaChanged) {
        bgVideoEl.pause();
        bgVideoEl.removeAttribute('src');
        bgVideoEl.load();
        bgVideoEl.style.display = 'none';
      }
      if (stageEl) {
        stageEl.style.backgroundImage = `url("${nextUrl}")`;
        stageEl.classList.add('has-bg');
      }
      syncPuzzleVideoLayer('', false);
    }
  }
  channel.addEventListener('message', (event) => {
    const msg = event.data || {};
	
	if (msg.type === 'SYNC_STYLE') {
	  let style = document.getElementById('presenterCustomStyleOverrides');
	  if (!style) {
		style = document.createElement('style');
		style.id = 'presenterCustomStyleOverrides';
		document.head.appendChild(style);
	  }
	  style.textContent = String(msg.cssText || '');
	}

	
	if (msg.type === 'SYNC_STYLE' && typeof msg.css === 'string') {
      let styleEl = document.getElementById('syncedCustomStyle');
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'syncedCustomStyle';
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = msg.css;
    }

    if (msg.type === 'SYNC_BOARD') {
      if (typeof msg.boardHtml === 'string' && boardWrapEl) {
        boardWrapEl.innerHTML = msg.boardHtml;
        syncCrosswordGridSize();
      }
      applyBackgroundMedia(msg.bgUrl || '', msg.bgType || '');
      if (currentBgType === 'video' && currentBgUrl) {
        syncPuzzleVideoLayer(currentBgUrl, true);
      }
    }

    if (msg.type === 'SHOW_QUESTION') {
      if (!bottomClueEl) return;
	  bottomClueEl.innerHTML = '';
      const prefix = msg.itemNumber ? `Câu ${msg.itemNumber}: ` : '';
	  
	  const stemEl = document.createElement('div');
      setMathContent(stemEl, `${prefix}${msg.clue || ''}`.trim());
      bottomClueEl.appendChild(stemEl);

      if (Array.isArray(msg.options) && msg.options.length === 4) {
        const optGrid = document.createElement('div');
        optGrid.style.cssText =
          'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 18px;margin-top:10px;text-align:left;font-size:0.88em;';

        msg.options.forEach((opt) => {
          const optEl = document.createElement('button');
          optEl.type = 'button';
          optEl.dataset.optionLabel = String(opt.label ?? '');
          optEl.dataset.optionText = String(opt.text ?? '');
          optEl.style.cssText =
            'background:rgba(255,255,255,0.1);color:inherit;border:1px solid rgba(255,255,255,0.35);border-radius:8px;padding:6px 12px;text-align:left;cursor:pointer;font:inherit;';
          setMathContent(optEl, `<strong>${opt.label ?? ''}.</strong> ${opt.text ?? ''}`);
          optEl.addEventListener('click', (event) => {
            event.stopPropagation();
            channel.postMessage({
              type: 'PRESENTER_OPTION_CLICK',
              itemNumber: msg.itemNumber,
              optionLabel: String(opt.label ?? ''),
              optionText: String(opt.text ?? '')
            });
          });
          optGrid.appendChild(optEl);
        });

        bottomClueEl.appendChild(optGrid);
      }

      bottomClueEl.classList.remove('hidden');
    }

    if (msg.type === 'HIDE_QUESTION') {
      if (!bottomClueEl) return;
      bottomClueEl.classList.add('hidden');
      bottomClueEl.textContent = '';
    }

    if (msg.type === 'CELEBRATE_CORRECT') {
      runCelebrationEffect();
    }
  });

  channel.postMessage({ type: 'PRESENTER_READY' });

  return {
    dispose() {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
      fxCanvas.remove();
      channel.close();
    }
  };
}
  
  
  

  