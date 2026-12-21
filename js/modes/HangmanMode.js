import { BaseMode } from './BaseMode.js';

import { normalizeForMatch } from '../core/vietnameseUtils.js';



const ALPHABET = 'AĂÂBCDĐEÊGHIKLMNOÔƠPQRSTUƯVXY'.split('');



/** Khung mở rộng cho Dạng 5: Ẩn chữ cái (Hangman) */

export class HangmanMode extends BaseMode {

  init() {

    this.activeIndex = 0;

    // Lưu chữ đã đoán riêng cho từng câu.
    this.guessedByItem = new Map(
      this.ctx.dataset.items.map((item) => [String(item.id), new Set()])
    );

  }

  getCurrentItem() {
    const items = this.ctx.dataset.items || [];
    return items[this.activeIndex] || items[0] || null;
  }

  getGuessedChars(itemId) {
    const key = String(itemId);
    if (!this.guessedByItem.has(key)) this.guessedByItem.set(key, new Set());
    return this.guessedByItem.get(key);
  }

  selectItem(itemId, { open = false } = {}) {
    const index = this.ctx.dataset.items.findIndex(
      (item) => String(item.id) === String(itemId)
    );
    if (index < 0) return;
    this.activeIndex = index;
    this.ctx.onRequestRender();
    if (open) this.ctx.onOpenItem(itemId);

  }



  render(containerEl) {

    containerEl.innerHTML = '';

    const items = this.ctx.dataset.items;

    if (!items.length) return;


    const current = this.getCurrentItem();
    if (!current) return;
    const guessedChars = this.getGuessedChars(current.id);
 
     this.ctx.onBannerUpdate(`Câu ${current.id}: ${current.clue}`);
 
    // Danh sách câu hỏi để chọn trực tiếp trên presenter.
    const questionNav = document.createElement('div');
    questionNav.className = 'hangman-question-list';
    items.forEach((item, index) => {
      const questionBtn = document.createElement('button');
      questionBtn.type = 'button';
      questionBtn.className = 'row-trigger';
      if (index === this.activeIndex) questionBtn.classList.add('active');
      questionBtn.dataset.presenterItemId = String(item.id);
      questionBtn.textContent = `${item.id}`;
      questionBtn.setAttribute('aria-label', `Chọn câu ${item.id}`);
      questionBtn.addEventListener('click', () => this.selectItem(item.id, { open: true }));
      questionNav.appendChild(questionBtn);
    });
    containerEl.appendChild(questionNav);



    const wordRow = document.createElement('div');

    wordRow.className = 'vertical-row';



    Array.from(current.word.toUpperCase()).forEach((ch) => {

      if (/\s/.test(ch)) {

        const sp = document.createElement('span');

        sp.className = 'tile empty-slot';

        wordRow.appendChild(sp);

        return;

      }

      const norm = normalizeForMatch(ch, this.ctx.ignoreDiacritics);

      const shown = guessedChars.has(norm);

      const tile = document.createElement('div');

      tile.className = 'tile' + (shown ? ' revealed' : '');

      tile.textContent = shown ? ch : '';

      wordRow.appendChild(tile);

    });



    containerEl.appendChild(wordRow);



    const kb = document.createElement('div');

    kb.className = 'hangman-keyboard';

    ALPHABET.forEach((letter) => {

      const btn = document.createElement('button');

      btn.type = 'button';

      btn.className = 'key-btn';
	  
	  btn.dataset.presenterLetter = letter;

      btn.textContent = letter;

      const normalized = normalizeForMatch(letter, this.ctx.ignoreDiacritics);
      btn.disabled = guessedChars.has(normalized);
      btn.addEventListener('click', () => this.guessLetter(current.id, letter));
 


      kb.appendChild(btn);

    });



    containerEl.appendChild(kb);

  }

  guessLetter(itemId, letter) {
    const normalized = normalizeForMatch(letter, this.ctx.ignoreDiacritics);
    const guessedChars = this.getGuessedChars(itemId);
    if (!normalized || guessedChars.has(normalized)) return;
    guessedChars.add(normalized);

    this.ctx.onRequestRender();
  }


  checkAnswer(itemId, rawAnswer) {

    const item = this.ctx.dataset.items.find((i) => i.id === itemId);

    if (!item) return false;

    if (normalizeForMatch(rawAnswer, this.ctx.ignoreDiacritics) === normalizeForMatch(item.word, this.ctx.ignoreDiacritics)) {

      this.revealItem(itemId);

      return true;

    }

    return false;

  }



  revealHint(itemId) {

    const item = this.ctx.dataset.items.find((i) => i.id === itemId) || this.ctx.dataset.items[this.activeIndex];

    if (!item) return;
	const guessedChars = this.getGuessedChars(item.id);

    for (const ch of Array.from(item.word.toUpperCase())) {

      if (/\s/.test(ch)) continue;

      const norm = normalizeForMatch(ch, this.ctx.ignoreDiacritics);

      if (!guessedChars.has(norm)) {

        guessedChars.add(norm);

        break;

      }

    }

    this.ctx.onRequestRender();

  }



  revealItem(itemId) {

    const item = this.ctx.dataset.items.find((i) => i.id === itemId);

    if (!item) return;

	const guessedChars = this.getGuessedChars(item.id);
    Array.from(item.word.toUpperCase()).forEach((ch) => {
	
      if (!/\s/.test(ch)) {

        guessedChars.add(normalizeForMatch(ch, this.ctx.ignoreDiacritics));

      }

    });
	
	const index = this.ctx.dataset.items.findIndex(
      (entry) => String(entry.id) === String(itemId)
    );
    if (index >= 0) this.activeIndex = index;
	
    this.ctx.onItemSolved(itemId);

    this.ctx.onRequestRender();

  }

}