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



  const btnClose = document.getElementById('btnCloseModal');

  const btnCheck = document.getElementById('btnCheckAnswer');

  const btnHint = document.getElementById('btnHintLetter');

  const btnReveal = document.getElementById('btnRevealItem');



  let currentItem = null;



  function open(item) {

    currentItem = item;

    tagEl.textContent = `Câu #${item.id}`;

    clueEl.textContent = item.clue;

    inputEl.value = '';

    feedbackEl.textContent = '';

    modalEl.classList.remove('hidden');

    inputEl.focus();
	
	onOpenItem?.(item);
  }



  function close() {

    modalEl.classList.add('hidden');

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



  return { open, close };

}