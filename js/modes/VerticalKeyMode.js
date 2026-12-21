import { BaseMode } from './BaseMode.js';

import { compactWord, normalizeForMatch, toCharArray } from '../core/vietnameseUtils.js';



export class VerticalKeyMode extends BaseMode {

  init() {

    const keyChars = toCharArray(this.ctx.dataset.mainKeyword || '');

    this.rows = this.ctx.dataset.items.map((item, idx) => {

      const compact = compactWord(item.word);

      const chars = Array.from(compact);

      const targetKeyChar = keyChars[idx] || '';



      const normChars = chars.map((c) => normalizeForMatch(c, this.ctx.ignoreDiacritics));

      const normKey = normalizeForMatch(targetKeyChar, this.ctx.ignoreDiacritics);



      let keyIndex = normKey ? normChars.indexOf(normKey) : 0;

      if (keyIndex < 0) keyIndex = 0;



      return {

        item,

        chars,

        keyIndex,

        revealedIndices: new Set(),

        solved: false

      };

    });

  }



  render(containerEl) {

    containerEl.innerHTML = '';

    this.ctx.onBannerUpdate(

      `Từ khóa hàng dọc (${this.ctx.dataset.mainKeyword || 'Tự động'}): Bấm vào số thứ tự từng hàng để trả lời câu hỏi.`

    );



    this.rows.forEach((row) => {

      const rowEl = document.createElement('div');

      rowEl.className = 'vertical-row';



      const btn = document.createElement('button');

      btn.type = 'button';

      btn.className = 'row-trigger';
	  
	  btn.dataset.presenterItemId = String(row.item.id);

      btn.textContent = row.item.id;

      btn.addEventListener('click', () => this.ctx.onOpenItem(row.item.id));

      rowEl.appendChild(btn);



      row.chars.forEach((ch, cIdx) => {

        const tile = document.createElement('div');

        tile.className = 'tile';

        if (cIdx === row.keyIndex) tile.classList.add('key-col');

        if (row.solved) {

          tile.classList.add('revealed');

          tile.textContent = ch;

        } else if (row.revealedIndices.has(cIdx)) {

          tile.classList.add('hinted');

          tile.textContent = ch;

        }

        rowEl.appendChild(tile);

      });



      containerEl.appendChild(rowEl);

    });

  }



  checkAnswer(itemId, rawAnswer) {

    const row = this.rows.find((r) => r.item.id === itemId);

    if (!row) return false;

    const guess = normalizeForMatch(rawAnswer, this.ctx.ignoreDiacritics);

    const target = normalizeForMatch(row.item.word, this.ctx.ignoreDiacritics);

    if (guess && guess === target) {

      this.revealItem(itemId);

      return true;

    }

    return false;

  }



  revealHint(itemId) {

    const row = this.rows.find((r) => r.item.id === itemId);

    if (!row || row.solved) return;

    for (let i = 0; i < row.chars.length; i++) {

      if (!row.revealedIndices.has(i)) {

        row.revealedIndices.add(i);

        break;

      }

    }

    this.ctx.onRequestRender();

  }



  revealItem(itemId) {

    const row = this.rows.find((r) => r.item.id === itemId);

    if (!row) return;

    row.solved = true;

    row.chars.forEach((_, idx) => row.revealedIndices.add(idx));

    this.ctx.onItemSolved(itemId);

    this.ctx.onRequestRender();

  }

}