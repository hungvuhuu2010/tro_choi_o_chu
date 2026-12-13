export function createPresenterSync() {
  const channel = new BroadcastChannel('crossword_presenter_channel');
  let presenterWin = null;
  let lastSnapshot = {
    boardHtml: '',
    bgUrl: '',
  };
  let hasBoardSnapshot = false;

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
    return presenterWin;
  }

  function syncBoard(boardEl, bgUrl = '') {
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
      bgUrl: bgUrl || ''
    };
	hasBoardSnapshot = true;
    channel.postMessage({ type: 'SYNC_BOARD', ...lastSnapshot });
  }
  

  function showQuestion(item) {
    if (!item) return;
    channel.postMessage({
      type: 'SHOW_QUESTION',
      itemNumber: item.id ?? '',
      clue: item.clue ?? ''
    });
  }

  function hideQuestion() {
    channel.postMessage({ type: 'HIDE_QUESTION' });
  }

  channel.addEventListener('message', (event) => {
    if (event.data?.type === 'PRESENTER_READY' && hasBoardSnapshot) {
      channel.postMessage({ type: 'SYNC_BOARD', ...lastSnapshot });
    }
  });

  function dispose() {
    channel.close();
  }

  return {
    openPresenter,
    syncBoard,
    showQuestion,
    hideQuestion,
    dispose
  };
}