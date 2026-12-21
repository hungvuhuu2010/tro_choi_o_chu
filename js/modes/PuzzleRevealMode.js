import { BaseMode } from './BaseMode.js';

import { normalizeForMatch } from '../core/vietnameseUtils.js';



/** Khung mở rộng cho Dạng 3: Mảnh ghép / Lật ô bí mật */

export class PuzzleRevealMode extends BaseMode {

  init() {

    this.uncoveredIds = new Set();

  }



  render(containerEl) {

    containerEl.innerHTML = '';

    this.ctx.onBannerUpdate('Mảnh ghép bí mật: Bấm vào từng mảnh ghép để mở câu hỏi và lật ảnh nền.');



    const items = this.ctx.dataset.items;

    const cols = Math.max(2, Math.ceil(Math.sqrt(items.length)));



    const stage = document.createElement('div');

    stage.className = 'puzzle-stage';



    const revealImage = this.ctx.dataset.coverImage || this.ctx.bgUrl || '';
    if (revealImage) {

      const img = document.createElement('img');

      img.src = revealImage;

      img.alt = 'Hình ảnh chủ đề';

      img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1;';

      stage.appendChild(img);

    }



    const grid = document.createElement('div');

    grid.className = 'puzzle-grid';

    grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
	grid.style.gridAutoRows = '1fr';



    items.forEach((item) => {

      const piece = document.createElement('button');

      piece.type = 'button';

      piece.className = 'puzzle-piece';
	  
	  piece.dataset.presenterItemId = String(item.id);


	if (this.uncoveredIds.has(item.id)) {
        piece.classList.add('uncovered');
        piece.style.visibility = 'hidden';
		piece.style.opacity = '0';
        piece.style.pointerEvents = 'none';
      }
		
      piece.textContent = item.id;

      piece.addEventListener('click', () => this.ctx.onOpenItem(item.id));

      grid.appendChild(piece);

    });



    stage.appendChild(grid);

    containerEl.appendChild(stage);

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

    this.revealItem(itemId);

  }



  revealItem(itemId) {

    this.uncoveredIds.add(itemId);

    this.ctx.onItemSolved(itemId);

    this.ctx.onRequestRender();

  }

}