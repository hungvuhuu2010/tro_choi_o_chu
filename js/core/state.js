export const SAMPLE_DATA = {

  title: 'Ôn tập Kiến thức Chung',

  mainKeyword: 'KHOAHOC',

  coverImage: null,

  items: [

    { id: 1, word: 'KÍNH HIỂN VI', clue: 'Dụng cụ quang học giúp quan sát vật có kích thước rất nhỏ.' },

    { id: 2, word: 'HẠT NHÂN', clue: 'Phần trung tâm mang điện tích dương của nguyên tử.' },

    { id: 3, word: 'ÔXY', clue: 'Chất khí cần thiết cho sự hô hấp của sinh vật.' },

    { id: 4, word: 'AMPE', clue: 'Đơn vị đo cường độ dòng điện trong hệ SI.' },

    { id: 5, word: 'HẤP DẪN', clue: 'Lực hút giữa các vật có khối lượng trong vũ trụ.' },

    { id: 6, word: 'ÔZÔN', clue: 'Lớp khí trong khí quyển giúp chắn tia tử ngoại.' },

    { id: 7, word: 'CẢM ỨNG', clue: 'Hiện tượng xuất hiện dòng điện khi từ thông biến thiên.' }

  ]

};



export function createInitialState() {

  return {

    dataset: SAMPLE_DATA,

    modeKey: 'vertical',

    ignoreDiacritics: true,

    solvedIds: new Set(),

    teams: [

      { name: 'Đội 1', score: 0 },

      { name: 'Đội 2', score: 0 }

    ]

  };

}