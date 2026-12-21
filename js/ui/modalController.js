export function createModalController({
  onCheckAnswer,
  onRevealHint,
  onRevealItem,
  onOpenItem,
  onCloseItem,
  onAnswerResult
}) {
  const modalEl = document.getElementById('questionModal');

  const tagEl = document.getElementById('modalItemTag');

  const clueEl = document.getElementById('modalClueText');

  const inputEl = document.getElementById('modalAnswerInput');

  const feedbackEl = document.getElementById('modalFeedback');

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

  // Khung chứa 4 nút trắc nghiệm A/B/C/D (tạo động nếu chưa có trong HTML)
  let optionsWrapEl = document.getElementById('modalOptionsWrap');
  if (!optionsWrapEl && clueEl?.parentElement) {
    optionsWrapEl = document.createElement('div');
    optionsWrapEl.id = 'modalOptionsWrap';
    optionsWrapEl.style.cssText =
      'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0;';
    clueEl.insertAdjacentElement('afterend', optionsWrapEl);
  }

  const btnClose = document.getElementById('btnCloseModal');

  const btnCheck = document.getElementById('btnCheckAnswer');

  const btnHint = document.getElementById('btnHintLetter');

  const btnReveal = document.getElementById('btnRevealItem');



  let currentItem = null;


  function renderOptions(item) {
    if (!optionsWrapEl) return;
    optionsWrapEl.innerHTML = '';
    const options = Array.isArray(item.options) ? item.options : [];
    if (options.length === 0) {
      optionsWrapEl.style.display = 'none';
      return;
    }

    optionsWrapEl.style.display = 'grid';
    options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText =
        'text-align:left;padding:10px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;color:#0f172a;font-size:0.95rem;font-weight:600;cursor:pointer;';
      setMathContent(btn, `<strong>${opt.label}.</strong> ${opt.text}`);
      btn.addEventListener('click', () => {
        const plainOptText = String(opt.text || '').replace(/<[^>]+>/g, '').trim();
        const ok = chooseOption(plainOptText, opt.label);
        btn.style.background = ok ? '#dcfce7' : '#fee2e2';
        btn.style.borderColor = ok ? '#16a34a' : '#dc2626';
      });


      optionsWrapEl.appendChild(btn);
    });
  }

  function chooseOption(optionText, optionLabel = '', itemId = null) {
    if (!currentItem) return false;
    if (itemId !== null && String(currentItem.id) !== String(itemId)) return false;
    let ok = onCheckAnswer(currentItem.id, String(optionText || ''));
    if (!ok && optionLabel) ok = onCheckAnswer(currentItem.id, String(optionLabel));
    onAnswerResult?.(Boolean(ok), currentItem);
    if (ok) {
      if (feedbackEl) {
        feedbackEl.style.color = '#16a34a';
        feedbackEl.textContent = `Chính xác!${optionLabel ? ` (Đáp án ${optionLabel})` : ''}`;
      }
      setTimeout(close, 500);
    } else if (feedbackEl) {
      feedbackEl.style.color = '#dc2626';
      feedbackEl.textContent = 'Chưa đúng, thử lại nhé!';
    }
    return Boolean(ok);
  }


  function open(item) {

    currentItem = item;

    tagEl.textContent = `Câu #${item.id}`;

	setMathContent(clueEl, item.clue);

	renderOptions(item);
	
    inputEl.value = '';

    feedbackEl.textContent = '';

    modalEl.classList.remove('hidden');

    inputEl.focus();
	
	onOpenItem?.(item);
  }



  function close() {

    modalEl.classList.add('hidden');
	
    if (optionsWrapEl) {
      optionsWrapEl.innerHTML = '';
      optionsWrapEl.style.display = 'none';
    }

    currentItem = null;

	onCloseItem?.();
  }



  btnClose.addEventListener('click', close);



  btnCheck.addEventListener('click', () => {

    if (!currentItem) return;

    const ok = onCheckAnswer(currentItem.id, inputEl.value);
    onAnswerResult?.(Boolean(ok), currentItem);
    if (ok) {

      feedbackEl.style.color = '#16a34a';

      feedbackEl.textContent = 'Chính xác!';

      setTimeout(close, 500);

    } else {

      feedbackEl.style.color = '#dc2626';

      feedbackEl.textContent = 'Chưa đúng, thử lại nhé!';

    }

  });



  inputEl.addEventListener('keydown', (e) => {

    if (e.key === 'Enter') btnCheck.click();

    if (e.key === 'Escape') close();

  });



  btnHint.addEventListener('click', () => {

    if (!currentItem) return;

    onRevealHint(currentItem.id);

    feedbackEl.style.color = '#d97706';

    feedbackEl.textContent = 'Đã mở thêm gợi ý!';

  });



  btnReveal.addEventListener('click', () => {

    if (!currentItem) return;

    onRevealItem(currentItem.id);

    feedbackEl.style.color = '#2563eb';

    feedbackEl.textContent = `Đáp án: ${currentItem.word}`;

  });



  return { open, close, chooseOption };

}

