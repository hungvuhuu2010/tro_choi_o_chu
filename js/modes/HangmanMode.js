import { BaseMode } from './BaseMode.js';

import { normalizeForMatch } from '../core/vietnameseUtils.js';



const ALPHABET = 'AĂÂBCDĐEÊGHIKLMNOÔƠPQRSTUƯVXY'.split('');



/** Khung mở rộng cho Dạng 5: Ẩn chữ cái (Hangman) */

export class HangmanMode extends BaseMode {

  init() {

    this.activeIndex = 0;

    this.guessedChars = new Set();

  }



  render(containerEl) {

    containerEl.innerHTML = '';

    const items = this.ctx.dataset.items;

    if (!items.length) return;



    const current = items[this.activeIndex] || items[0];

    this.ctx.onBannerUpdate(`Câu ${current.id}: ${current.clue}`);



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

      const shown = this.guessedChars.has(norm);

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

      btn.textContent = letter;

      btn.disabled = this.guessedChars.has(letter);

      btn.addEventListener('click', () => {

        this.guessedChars.add(letter);

        this.ctx.onRequestRender();

      });

      kb.appendChild(btn);

    });



    containerEl.appendChild(kb);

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

    for (const ch of Array.from(item.word.toUpperCase())) {

      if (/\s/.test(ch)) continue;

      const norm = normalizeForMatch(ch, this.ctx.ignoreDiacritics);

      if (!this.guessedChars.has(norm)) {

        this.guessedChars.add(norm);

        break;

      }

    }

    this.ctx.onRequestRender();

  }



  revealItem(itemId) {

    const item = this.ctx.dataset.items.find((i) => i.id === itemId);

    if (!item) return;

    Array.from(item.word.toUpperCase()).forEach((ch) => {

      if (!/\s/.test(ch)) {

        this.guessedChars.add(normalizeForMatch(ch, this.ctx.ignoreDiacritics));

      }

    });

    this.ctx.onItemSolved(itemId);

    this.ctx.onRequestRender();

  }

}