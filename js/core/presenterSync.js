export function createPresenterSync() {
  const channel = new BroadcastChannel('crossword_presenter_channel');
  let presenterWin = null;
  let lastSnapshot = {
    boardHtml: '',
    bgUrl: '',
	bgType: '',
	styleCss: ''

  };
  let hasBoardSnapshot = false;
  let interactionHandler = null;
  let activeQuestion = null;

  async function pickSecondScreenBounds() {
    if ('getScreenDetails' in window && typeof window.getScreenDetails === 'function') {
      try {
        const details = await window.getScreenDetails();
        const screens = details?.screens || [];
        const secondary =
          screens.find((s) => s.isExtended && !s.isPrimary) ||
          screens.find((s) => !s.isPrimary) ||
          null;
        if (secondary) {
          return {
            left: Math.round(secondary.availLeft ?? secondary.left ?? 0),
            top: Math.round(secondary.availTop ?? secondary.top ?? 0),
            width: Math.round(secondary.availWidth ?? secondary.width ?? 1280),
            height: Math.round(secondary.availHeight ?? secondary.height ?? 720)
          };
        }
      } catch {
        // Fallback nếu người dùng từ chối quyền hoặc trình duyệt không hỗ trợ
      }
    }
    return null;
  }

  async function openPresenter() {
    const bounds = await pickSecondScreenBounds();
    const features = bounds
      ? `popup=yes,left=${bounds.left},top=${bounds.top},width=${bounds.width},height=${bounds.height}`
      : 'popup=yes,width=1280,height=720';

    if (presenterWin && !presenterWin.closed) {
      if (bounds) {
        try {
          presenterWin.moveTo(bounds.left, bounds.top);
          presenterWin.resizeTo(bounds.width, bounds.height);
        } catch {}
      }
      presenterWin.focus();
    } else {
      presenterWin = window.open('presenter.html', 'CrosswordPresenterWindow', features);
    }

    if (hasBoardSnapshot) {
      channel.postMessage({ type: 'SYNC_BOARD', ...lastSnapshot });
    }
    channel.postMessage({ type: 'SYNC_STYLE', cssText: lastSnapshot.styleCss || '' });
	
    return presenterWin;
  }

  function syncBoard(boardEl, bgUrl = '', bgType = '') {
    if (!boardEl) return;
	const clone = boardEl.cloneNode(true);
    clone.style.backgroundImage = '';
    clone.style.backgroundSize = '';
    clone.style.backgroundPosition = '';
    clone.style.backgroundRepeat = '';
	clone.style.maxHeight = '';
	clone.style.overflow = '';


    lastSnapshot = {
      ...lastSnapshot,
      boardHtml: clone.outerHTML,
      bgUrl: bgUrl || '',
	  bgType: bgType || ''	  
    };
	hasBoardSnapshot = true;
    channel.postMessage({ type: 'SYNC_BOARD', ...lastSnapshot });
  }
  

  function syncStyle(cssText = '') {
    lastSnapshot.styleCss = String(cssText || '');
    channel.postMessage({ type: 'SYNC_STYLE', cssText: lastSnapshot.styleCss });
  }

  function showQuestion(item) {
    if (!item) return;

    activeQuestion = {
      type: 'SHOW_QUESTION',
      itemNumber: item.id ?? '',
      clue: item.clue || '',
      options: Array.isArray(item.options) ? item.options : null
    };

    channel.postMessage(activeQuestion);
  }


  function hideQuestion() {
    activeQuestion = null;
    channel.postMessage({ type: 'HIDE_QUESTION' });
  }




  function celebrate(extra = {}) {
    channel.postMessage({
      type: 'CELEBRATE_CORRECT',
      ...extra
    });
  }
  
  
  channel.addEventListener('message', (event) => {
    const msg = event.data || {};
    if (
	  msg.type === 'PRESENTER_BOARD_ITEM_CLICK' ||
	  msg.type === 'PRESENTER_BOARD_CLICK' ||
	  msg.type === 'PRESENTER_OPTION_CLICK' ||
	  msg.type === 'PRESENTER_LETTER_CLICK'
	) {
	  interactionHandler?.(msg);
	  return;
	}


    if (msg.type === 'PRESENTER_READY') {

      if (hasBoardSnapshot) {
        channel.postMessage({ type: 'SYNC_BOARD', ...lastSnapshot });
      }
      channel.postMessage({ type: 'SYNC_STYLE', cssText: lastSnapshot.styleCss || '' });
	  
	  if (activeQuestion) {
        channel.postMessage(activeQuestion);
      }

    }
  });


  function dispose() {
    channel.close();
  }

  return {
    openPresenter,
    syncBoard,
    syncStyle,
    setInteractionHandler(handler) { interactionHandler = typeof handler === 'function' ? handler : null; },
	showQuestion,
    hideQuestion,
	celebrate,
    dispose
  };
}