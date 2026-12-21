import { BaseMode } from './BaseMode.js';

import { normalizeForMatch } from '../core/vietnameseUtils.js';



/** Khung mở rộng cho Dạng 4: Mật mã ký tự */

export class CryptogramMode extends BaseMode {

  init() {

    this.charToCode = new Map();

    this.revealedCodes = new Set();

    let codeCounter = 1;



    this.ctx.dataset.items.forEach((item) => {

      Array.from(item.word.toUpperCase()).forEach((ch) => {

        if (/\s/.test(ch)) return;

        const norm = normalizeForMatch(ch, this.ctx.ignoreDiacritics);

        if (!this.charToCode.has(norm)) {

          this.charToCode.set(norm, codeCounter++);

        }

      });

    });

  }



  render(containerEl) {

    containerEl.innerHTML = '';

    this.ctx.onBannerUpdate('Mật mã ký tự: Mỗi mã số tương ứng với một chữ cái. Bấm vào câu hỏi để giải.');



    this.ctx.dataset.items.forEach((item) => {

      const group = document.createElement('div');

      group.className = 'crypto-word-group';



      const trig = document.createElement('button');

      trig.type = 'button';

      trig.className = 'row-trigger';
	  
	  trig.dataset.presenterItemId = String(item.id);

      trig.textContent = item.id;

      trig.addEventListener('click', () => this.ctx.onOpenItem(item.id));

      group.appendChild(trig);



      Array.from(item.word.toUpperCase()).forEach((ch) => {

        if (/\s/.test(ch)) {

          const sp = document.createElement('span');

          sp.className = 'tile empty-slot';

          group.appendChild(sp);

          return;

        }

        const norm = normalizeForMatch(ch, this.ctx.ignoreDiacritics);

        const code = this.charToCode.get(norm);

        const isOpen = this.revealedCodes.has(code);



        const tile = document.createElement('div');

        tile.className = 'tile' + (isOpen ? ' revealed' : '');

        if (isOpen) tile.append(ch);



        const codeSpan = document.createElement('span');

        codeSpan.className = 'crypto-code';

        codeSpan.textContent = code;

        tile.appendChild(codeSpan);



        group.appendChild(tile);

      });



      containerEl.appendChild(group);

    });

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

    const item = this.ctx.dataset.items.find((i) => i.id === itemId);

    if (!item) return;

    for (const ch of Array.from(item.word.toUpperCase())) {

      if (/\s/.test(ch)) continue;

      const code = this.charToCode.get(normalizeForMatch(ch, this.ctx.ignoreDiacritics));

      if (!this.revealedCodes.has(code)) {

        this.revealedCodes.add(code);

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

        this.revealedCodes.add(this.charToCode.get(normalizeForMatch(ch, this.ctx.ignoreDiacritics)));

      }

    });

    this.ctx.onItemSolved(itemId);

    this.ctx.onRequestRender();

  }

}