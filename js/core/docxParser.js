/**

 * Đọc file .docx bằng Mammoth.js và chuẩn hóa thành dữ liệu trò chơi ô chữ.

 * Quy chuẩn bảng trong Word:

 * - Cột 2: Từ khóa (có thể viết liền hoặc cách chữ)

 * - Cột 3: Câu hỏi / gợi ý

 * - Dòng có từ khóa đầu tiên là "TU_KHOA_CHINH" hoặc "TỪ KHÓA CHÍNH": lấy làm từ khóa hàng dọc.

 */

export async function parseDocxFile(file) {

  if (!window.mammoth) {

    throw new Error('Thư viện mammoth.js chưa được tải.');

  }



  const arrayBuffer = await file.arrayBuffer();

  const htmlResult = await window.mammoth.convertToHtml({ arrayBuffer });

  const parser = new DOMParser();

  const doc = parser.parseFromString(htmlResult.value, 'text/html');



  // Tìm ảnh đầu tiên nếu có (dùng cho chế độ Mảnh ghép)

  const imgEl = doc.querySelector('img');

  const coverImage = imgEl ? imgEl.getAttribute('src') : null;



  let mainKeyword = '';

  const items = [];



  const rows = Array.from(doc.querySelectorAll('table tr'));

  rows.forEach((tr) => {

    const cells = Array.from(tr.querySelectorAll('td, th')).map((td) =>

      td.textContent.trim()

    );

    if (cells.length < 2) return;



    const firstCell = cells[0].toUpperCase();

    if (firstCell.includes('TU_KHOA_CHINH') || firstCell.includes('TỪ KHÓA CHÍNH')) {
	  mainKeyword = (cells[1] || '').replace(/\s+/g, '').toUpperCase();
      return;

    }



    // Bỏ qua dòng tiêu đề nếu là "TỪ KHÓA" / "CÂU HỎI"
    const hasThreeCols = cells.length >= 3;
    const wordCell = hasThreeCols ? cells[1] : cells[0];
    const clueCell = hasThreeCols ? cells[2] : cells[1];
    const wordUpper = (wordCell || '').toUpperCase();
    const clueUpper = (clueCell || '').toUpperCase();

    // Bỏ qua dòng tiêu đề (hỗ trợ cả bảng 2 cột và 3 cột: STT | TỪ KHÓA | CÂU HỎI / GỢI Ý)
    if (
      firstCell === 'STT' ||
      ((wordUpper === 'TỪ KHÓA' || wordUpper === 'TU KHOA' || wordUpper === 'KEYWORD') &&
        (clueUpper.includes('CÂU HỎI') || clueUpper.includes('GỢI Ý') || clueUpper.includes('CLUE')))
    ) {

      return;

    }



    if (wordCell && clueCell) {

      items.push({

        id: items.length + 1,

        word: wordCell.toUpperCase(),

        clue: clueCell

      });

    }

  });



  if (items.length === 0) {

    throw new Error('Không tìm thấy bảng dữ liệu hợp lệ (2 cột: Từ khóa | Câu hỏi) trong file Word.');

  }



  return {

    title: file.name.replace(/\.docx$/i, ''),

    mainKeyword: mainKeyword || items.map((i) => Array.from(i.word)[0] || '').join(''),

    coverImage,

    items

  };

}