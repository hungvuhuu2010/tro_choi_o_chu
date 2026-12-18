const MATH_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/math';

function getDirectChildren(el, localName) {
  return Array.from(el.childNodes).filter(
    (node) => node.nodeType === 1 && node.localName === localName
  );
}

function findFirstDescendant(el, localName) {
  if (!el) return null;
  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType === 1) {
      if (child.localName === localName) return child;
      const found = findFirstDescendant(child, localName);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Chuyển một node <m:oMath> hoặc <m:oMathPara> sang chuỗi MathML (<math>...</math>)
 */
export function omathNodeToMathML(omathNode, isDisplay = false) {
  function convertRunsText(container) {
    if (!container) return '';
    const texts = [];
    const walk = (n) => {
      if (n.nodeType === 1 && n.localName === 't') {
        texts.push(n.textContent || '');
        return;
      }
      for (const c of Array.from(n.childNodes)) {
        if (c.nodeType === 1) walk(c);
      }
    };
    walk(container);
    return texts.join('');
  }

  function convertNode(node) {
    if (!node || node.nodeType !== 1) return '';
    const tag = node.localName;

    switch (tag) {
      case 'oMathPara': {
        const inner = getDirectChildren(node, 'oMath')
          .map((m) => omathNodeToMathML(m, true))
          .join('');
        return inner;
      }
      case 'oMath': {
        const body = Array.from(node.childNodes)
          .filter((c) => c.nodeType === 1)
          .map(convertNode)
          .join('');
        return `<math xmlns="http://www.w3.org/1998/Math/MathML" display="${isDisplay ? 'block' : 'inline'}">${body}</math>`;
      }
      case 'r': {
        const txt = convertRunsText(node);
        if (!txt) return '';
        const escaped = txt
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        return /^[a-zA-Zα-ωΑ-Ω]$/.test(txt.trim())
          ? `<mi>${escaped}</mi>`
          : /^[0-9]+([.,][0-9]+)?$/.test(txt.trim())
          ? `<mn>${escaped}</mn>`
          : /^[+\-−=<>≤≥≠×·/]+$/.test(txt.trim())
          ? `<mo>${escaped}</mo>`
          : `<mtext>${escaped}</mtext>`;
      }
      case 'f': {
        // Phân số: <m:num>, <m:den>
        const numEl = findFirstDescendant(node, 'num');
        const denEl = findFirstDescendant(node, 'den');
        const numMml = numEl ? Array.from(numEl.childNodes).filter((c) => c.nodeType === 1).map(convertNode).join('') : '';
        const denMml = denEl ? Array.from(denEl.childNodes).filter((c) => c.nodeType === 1).map(convertNode).join('') : '';
        return `<mfrac><mrow>${numMml}</mrow><mrow>${denMml}</mrow></mfrac>`;
      }
      case 'sSup': {
        // Chỉ số trên: <m:e>, <m:sup>
        const baseEl = findFirstDescendant(node, 'e');
        const supEl = findFirstDescendant(node, 'sup');
        const baseMml = baseEl ? Array.from(baseEl.childNodes).filter((c) => c.nodeType === 1).map(convertNode).join('') : '';
        const supMml = supEl ? Array.from(supEl.childNodes).filter((c) => c.nodeType === 1).map(convertNode).join('') : '';
        return `<msup><mrow>${baseMml}</mrow><mrow>${supMml}</mrow></msup>`;
      }
      case 'sSub': {
        // Chỉ số dưới: <m:e>, <m:sub>
        const baseEl = findFirstDescendant(node, 'e');
        const subEl = findFirstDescendant(node, 'sub');
        const baseMml = baseEl ? Array.from(baseEl.childNodes).filter((c) => c.nodeType === 1).map(convertNode).join('') : '';
        const subMml = subEl ? Array.from(subEl.childNodes).filter((c) => c.nodeType === 1).map(convertNode).join('') : '';
        return `<msub><mrow>${baseMml}</mrow><mrow>${subMml}</mrow></msub>`;
      }
      case 'sSubSup': {
        const baseEl = findFirstDescendant(node, 'e');
        const subEl = findFirstDescendant(node, 'sub');
        const supEl = findFirstDescendant(node, 'sup');
        const baseMml = baseEl ? Array.from(baseEl.childNodes).filter((c) => c.nodeType === 1).map(convertNode).join('') : '';
        const subMml = subEl ? Array.from(subEl.childNodes).filter((c) => c.nodeType === 1).map(convertNode).join('') : '';
        const supMml = supEl ? Array.from(supEl.childNodes).filter((c) => c.nodeType === 1).map(convertNode).join('') : '';
        return `<msubsup><mrow>${baseMml}</mrow><mrow>${subMml}</mrow><mrow>${supMml}</mrow></msubsup>`;
      }
      case 'rad': {
        // Căn thức: <m:deg>, <m:e>
        const degEl = findFirstDescendant(node, 'deg');
        const baseEl = findFirstDescendant(node, 'e');
        const degTxt = degEl ? convertRunsText(degEl).trim() : '';
        const baseMml = baseEl ? Array.from(baseEl.childNodes).filter((c) => c.nodeType === 1).map(convertNode).join('') : '';
        if (degTxt) {
          return `<mroot><mrow>${baseMml}</mrow><mrow>${convertNode(degEl)}</mrow></mroot>`;
        }
        return `<msqrt><mrow>${baseMml}</mrow></msqrt>`;
      }
      case 'd': {
        // Ngoặc: <m:dPr><m:begChr>, <m:endChr>, <m:e>
        const dPr = findFirstDescendant(node, 'dPr');
        const begChr = findFirstDescendant(dPr, 'begChr')?.getAttribute('m:val') || '(';
        const endChr = findFirstDescendant(dPr, 'endChr')?.getAttribute('m:val') || ')';
        const inner = getDirectChildren(node, 'e')
          .map((e) => Array.from(e.childNodes).filter((c) => c.nodeType === 1).map(convertNode).join(''))
          .join('<mo>,</mo>');
        return `<mfenced open="${begChr}" close="${endChr}"><mrow>${inner}</mrow></mfenced>`;
      }
      default: {
        return Array.from(node.childNodes)
          .filter((c) => c.nodeType === 1)
          .map(convertNode)
          .join('');
      }
    }
  }

  return convertNode(omathNode);
}

function parseClueCell(td, xmlTcNode = null) {
  if (xmlTcNode) {
    const xmlLines = xmlCellToLines(xmlTcNode);
    if (xmlLines.length > 0) {
      return parseLinesToClueAndOptions(xmlLines);
    }
  }
  const paragraphs = Array.from(td.querySelectorAll('p, li'))
    .map((el) => el.textContent.trim())
    .filter(Boolean);

  const lines = paragraphs.length > 0 ? paragraphs : [td.textContent.trim()];
}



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

  const documentXmlStr = await extractDocumentXmlFromDocx(arrayBuffer);
  const xmlDoc = documentXmlStr ? parser.parseFromString(documentXmlStr, 'application/xml') : null;
  const xmlRows = xmlDoc
    ? Array.from(xmlDoc.getElementsByTagName('*')).filter((el) => el.localName === 'tr')
    : [];

  // Tìm ảnh đầu tiên nếu có (dùng cho chế độ Mảnh ghép)

  const imgEl = doc.querySelector('img');

  const coverImage = imgEl ? imgEl.getAttribute('src') : null;



  let mainKeyword = '';

  const items = [];



  const rows = Array.from(doc.querySelectorAll('table tr'));

  rows.forEach((tr, rowIdx) => {
    const cellEls = Array.from(tr.querySelectorAll('td, th'));
    const cells = cellEls.map((td) => td.textContent.trim());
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

	const clueTd = hasThreeCols ? cellEls[2] : cellEls[1];
    const xmlTr = xmlRows[rowIdx] || null;
    const xmlTcs = xmlTr ? getDirectChildren(xmlTr, 'tc') : [];
    const xmlClueTc = hasThreeCols ? xmlTcs[2] : xmlTcs[1];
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
	  const parsedClue = clueTd ? parseClueCell(clueTd, xmlClueTc) : { clue: clueCell, options: null };
      items.push({

        id: items.length + 1,

        word: wordCell.toUpperCase(),

        clue: parsedClue.clue,
        options: parsedClue.options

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


function escapeHtmlText(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function xmlParagraphToHtmlWithMath(pNode) {
  const parts = [];
  const walk = (node) => {
    if (!node || node.nodeType !== 1) return;
    const tag = node.localName;

    if (tag === 'oMathPara' || tag === 'oMath') {
      parts.push(omathNodeToMathML(node, tag === 'oMathPara'));
      return;
    }
    if (tag === 't') {
      parts.push(escapeHtmlText(node.textContent || ''));
      return;
    }
    if (tag === 'tab') {
      parts.push(' ');
      return;
    }
    if (tag === 'br') {
      parts.push('\n');
      return;
    }
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 1) walk(child);
    }
  };

  walk(pNode);
  return parts.join('').trim();
}

function xmlCellToLines(tcNode) {
  if (!tcNode) return [];
  return getDirectChildren(tcNode, 'p')
    .map((p) => xmlParagraphToHtmlWithMath(p))
    .filter(Boolean);
}

function parseLinesToClueAndOptions(lines) {
  const clueParts = [];
  const options = [];

  for (const line of lines) {
    // Bỏ thẻ HTML/MathML tạm để nhận diện tiền tố A., B., C., D.
    const plain = line.replace(/<[^>]+>/g, '').trim();
    const match = plain.match(/^([A-Da-d])[.):]\s*(.+)$/);
    if (match) {
      const htmlWithoutLabel = line.replace(/^\s*(?:<[^>]+>\s*)*[A-Da-d][.):]\s*/i, '').trim();
      options.push({
        label: match[1].toUpperCase(),
        text: htmlWithoutLabel || match[2].trim()
      });
    } else {
      clueParts.push(line);
    }
  }

  return {
    clue: clueParts.join(' ').trim(),
    options: options.length === 4 ? options : null
  };
}



async function extractDocumentXmlFromDocx(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);
  const decoder = new TextDecoder('utf-8');

  // Tìm End of Central Directory (EOCD: 0x06054b50) từ cuối file
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) return null;

  const cdEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  let ptr = cdOffset;

  for (let idx = 0; idx < cdEntries; idx++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const method = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);
    const fileName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));

    if (fileName === 'word/document.xml') {
      const localNameLen = view.getUint16(localHeaderOffset + 26, true);
      const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const compressed = bytes.subarray(dataStart, dataStart + compSize);

      if (method === 0) {
        return decoder.decode(compressed);
      }
      if (method === 8 && typeof DecompressionStream !== 'undefined') {
        const ds = new DecompressionStream('deflate-raw');
        const stream = new Blob([compressed]).stream().pipeThrough(ds);
        return await new Response(stream).text();
      }
    }
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}