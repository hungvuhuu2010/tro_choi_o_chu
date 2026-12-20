export class BaseMode {

  constructor(context) {

    this.ctx = context; // { dataset, ignoreDiacritics, onOpenItem, onItemSolved, onBannerUpdate }

  }



  init() {

    throw new Error('Chế độ cần cài đặt phương thức init()');

  }



  render(containerEl) {

    throw new Error('Chế độ cần cài đặt phương thức render(containerEl)');

  }



  checkAnswer(itemId, rawAnswer) {

    throw new Error('Chế độ cần cài đặt phương thức checkAnswer(itemId, rawAnswer)');

  }



  revealHint(itemId) {

    throw new Error('Chế độ cần cài đặt phương thức revealHint(itemId)');

  }



  revealItem(itemId) {

    throw new Error('Chế độ cần cài đặt phương thức revealItem(itemId)');

  }



  revealAll() {

    this.ctx.dataset.items.forEach((item) => this.revealItem(item.id));

  }

}