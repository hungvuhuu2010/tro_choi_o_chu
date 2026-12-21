import { BaseMode } from './BaseMode.js';

import { compactWord, normalizeForMatch } from '../core/vietnameseUtils.js';



/**

 * Thuật toán xếp ô chữ đan xen ngang - dọc cơ bản:

 * Đặt từ đầu tiên nằm ngang, các từ tiếp theo tìm giao điểm ký tự tương thích.

 */

export class CrosswordMode extends BaseMode {

  init() {

    this.placedWords = [];

    const gridMap = new Map(); // "r,c" -> { char, itemIds: Set, number: null }

    const keyOf = (r, c) => `${r},${c}`;



    const words = this.ctx.dataset.items.map((item) => ({

      item,

      chars: Array.from(compactWord(item.word))

    }));



    if (words.length === 0) {

      this.grid = [];

      return;

    }



    // Đặt từ đầu tiên theo chiều ngang tại (0, 0)

    const first = words[0];

    first.chars.forEach((ch, idx) => {

      gridMap.set(keyOf(0, idx), { char: ch, itemIds: new Set([first.item.id]), number: idx === 0 ? first.item.id : null });

    });

    this.placedWords.push({

      item: first.item,

      chars: first.chars,

      r: 0,

      c: 0,

      dir: 'H',

      solved: false,

      hinted: new Set()

    });



    // Thử ghép các từ còn lại

    for (let wIdx = 1; wIdx < words.length; wIdx++) {

      const w = words[wIdx];

      let placed = false;



      for (const existing of this.placedWords) {

        const nextDir = existing.dir === 'H' ? 'V' : 'H';



        for (let i = 0; i < w.chars.length && !placed; i++) {

          const cNew = normalizeForMatch(w.chars[i], this.ctx.ignoreDiacritics);



          for (let j = 0; j < existing.chars.length && !placed; j++) {

            const cEx = normalizeForMatch(existing.chars[j], this.ctx.ignoreDiacritics);

            if (cNew !== cEx) continue;



            const interR = existing.dir === 'H' ? existing.r : existing.r + j;

            const interC = existing.dir === 'H' ? existing.c + j : existing.c;



            const startR = nextDir === 'V' ? interR - i : interR;

            const startC = nextDir === 'H' ? interC - i : interC;



            if (this._canPlace(gridMap, w.chars, startR, startC, nextDir)) {

              w.chars.forEach((ch, k) => {

                const rr = nextDir === 'V' ? startR + k : startR;

                const cc = nextDir === 'H' ? startC + k : startC;

                const cellKey = keyOf(rr, cc);

                if (!gridMap.has(cellKey)) {

                  gridMap.set(cellKey, {

                    char: ch,

                    itemIds: new Set([w.item.id]),

                    number: k === 0 ? w.item.id : null

                  });

                } else {

                  gridMap.get(cellKey).itemIds.add(w.item.id);

                }

              });



              this.placedWords.push({

                item: w.item,

                chars: w.chars,

                r: startR,

                c: startC,

                dir: nextDir,

                solved: false,

                hinted: new Set()

              });

              placed = true;

            }

          }

        }

      }



      // Nếu không tìm được giao điểm, xếp tách hàng phía dưới

      if (!placed) {

        const maxR = Math.max(...Array.from(gridMap.keys()).map((k) => Number(k.split(',')[0])));

        const fallbackR = maxR + 2;

        w.chars.forEach((ch, k) => {

          gridMap.set(keyOf(fallbackR, k), {

            char: ch,

            itemIds: new Set([w.item.id]),

            number: k === 0 ? w.item.id : null

          });

        });

        this.placedWords.push({

          item: w.item,

          chars: w.chars,

          r: fallbackR,

          c: 0,

          dir: 'H',

          solved: false,

          hinted: new Set()

        });

      }

    }



    this.gridMap = gridMap;

  }



  _canPlace(gridMap, chars, startR, startC, dir) {

    for (let k = 0; k < chars.length; k++) {

      const rr = dir === 'V' ? startR + k : startR;

      const cc = dir === 'H' ? startC + k : startC;

      const existingCell = gridMap.get(`${rr},${cc}`);

      if (existingCell) {

        const a = normalizeForMatch(existingCell.char, this.ctx.ignoreDiacritics);

        const b = normalizeForMatch(chars[k], this.ctx.ignoreDiacritics);

        if (a !== b) return false;

      }

    }

    return true;

  }



  render(containerEl) {

    containerEl.innerHTML = '';

    this.ctx.onBannerUpdate('Ô chữ đan xen: Bấm vào ô có đánh số hoặc chọn câu hỏi ở danh sách bên phải.');



    if (!this.gridMap || this.gridMap.size === 0) return;



    const coords = Array.from(this.gridMap.keys()).map((k) => k.split(',').map(Number));

    const minR = Math.min(...coords.map((x) => x[0]));

    const maxR = Math.max(...coords.map((x) => x[0]));

    const minC = Math.min(...coords.map((x) => x[1]));

    const maxC = Math.max(...coords.map((x) => x[1]));



    const colsCount = maxC - minC + 1;

    const gridEl = document.createElement('div');

    gridEl.className = 'crossword-grid';

	gridEl.dataset.cols = String(colsCount);
    gridEl.style.setProperty('--cw-cell-size', '42px');

	gridEl.style.gridTemplateColumns = `repeat(${colsCount}, var(--cw-cell-size))`;
    gridEl.style.gridAutoRows = 'var(--cw-cell-size)';



    for (let r = minR; r <= maxR; r++) {

      for (let c = minC; c <= maxC; c++) {

        const cell = this.gridMap.get(`${r},${c}`);

        if (!cell) {

          const empty = document.createElement('div');

          empty.className = 'cw-block';

          gridEl.appendChild(empty);

          continue;

        }



        const tile = document.createElement('div');

        tile.className = 'tile';
		
		const firstItemId = Array.from(cell.itemIds)[0];
		
		tile.dataset.presenterItemId = String(firstItemId);        

        const isSolved = Array.from(cell.itemIds).some((id) =>

          this.placedWords.find((pw) => pw.item.id === id && pw.solved)

        );



        if (cell.number) {

          const numSpan = document.createElement('span');

          numSpan.className = 'tile-num';

          numSpan.textContent = cell.number;

          tile.appendChild(numSpan);

        }



        if (isSolved) {

          tile.classList.add('revealed');

          tile.append(cell.char);

        }



        tile.addEventListener('click', () => this.ctx.onOpenItem(firstItemId));

        gridEl.appendChild(tile);

      }

    }



    containerEl.appendChild(gridEl);

  }



  checkAnswer(itemId, rawAnswer) {

    const pw = this.placedWords.find((p) => p.item.id === itemId);

    if (!pw) return false;

    if (normalizeForMatch(rawAnswer, this.ctx.ignoreDiacritics) === normalizeForMatch(pw.item.word, this.ctx.ignoreDiacritics)) {

      this.revealItem(itemId);

      return true;

    }

    return false;

  }



  revealHint(itemId) {

    this.revealItem(itemId);

  }



  revealItem(itemId) {

    const pw = this.placedWords.find((p) => p.item.id === itemId);

    if (!pw) return;

    pw.solved = true;

    this.ctx.onItemSolved(itemId);

    this.ctx.onRequestRender();

  }

}