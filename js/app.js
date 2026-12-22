import { createInitialState, SAMPLE_DATA } from './core/state.js';
import { parseDocxFile } from './core/docxParser.js';
import { createSoundManager } from './core/soundManager.js';
import { VerticalKeyMode } from './modes/VerticalKeyMode.js';
import { CrosswordMode } from './modes/CrosswordMode.js';
import { PuzzleRevealMode } from './modes/PuzzleRevealMode.js';
import { CryptogramMode } from './modes/CryptogramMode.js';
import { HangmanMode } from './modes/HangmanMode.js';
import { createModalController } from './ui/modalController.js';
import { createScoreboard } from './ui/scoreboard.js';
import { createPresenterSync } from './core/presenterSync.js';
//import { initStyleManager } from './ui/styleManager.js';
import { createStyleManager } from './ui/styleManager.js';
import { savePersistentRecord, readPersistentRecord, deletePersistentRecord } from './core/persistence.js';


const state = createInitialState();
const soundManager = createSoundManager();
const presenterSync = createPresenterSync();
const styleManager = await createStyleManager({ presenterSync });

let bgObjectUrl = null;
let bgMediaType = '';

const el = {
  boardContainer: document.getElementById('boardContainer'),
  clueBanner: document.getElementById('clueBanner'),
  questionList: document.getElementById('questionList'),
  gameTitleBadge: document.getElementById('gameTitleBadge'),
  modeSelect: document.getElementById('modeSelect'),
  ignoreDiacriticsCheckbox: document.getElementById('ignoreDiacriticsCheckbox'),
  docxInput: document.getElementById('docxInput'),
  btnLoadSample: document.getElementById('btnLoadSample'),
  btnRevealAll: document.getElementById('btnRevealAll'),
  btnPresent: document.getElementById('btnPresent'),
  bgImageInput: document.getElementById('bgImageInput'),
  btnClearBg: document.getElementById('btnClearBg'),
  sndSelectInput: document.getElementById('sndSelectInput'),
  sndCorrectInput: document.getElementById('sndCorrectInput'),
  sndWrongInput: document.getElementById('sndWrongInput'),
  scoreboardContainer: document.getElementById('scoreboardContainer')
};

if (el.scoreboardContainer && state.teams) {
  createScoreboard(el.scoreboardContainer, state.teams);
}

const MODE_FACTORIES = {
  vertical: VerticalKeyMode,
  crossword: CrosswordMode,
  puzzle: PuzzleRevealMode,
  cryptogram: CryptogramMode,
  hangman: HangmanMode
};

let activeMode = null;

function downloadSample() {
  const link = document.createElement("a");
  link.href = "mau_soan_thao.zip";
  link.download = "mau_soan_thao.zip";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

window.downloadSample = downloadSample;

function syncPresenterBoard() {
  presenterSync.syncBoard(el.boardContainer, bgObjectUrl || '', bgMediaType);
}

function markItemSolved(itemId) {
  if (itemId === undefined || itemId === null) return;
  state.solvedIds.add(itemId);
  renderQuestionList();
  syncPresenterBoard();
}

const modal = createModalController({
  onCheckAnswer: (itemId, ans) => activeMode?.checkAnswer?.(itemId, ans),
  onRevealHint: (itemId) => activeMode?.revealHint?.(itemId),
  onRevealItem: (itemId) => {
    const res = activeMode?.revealItem?.(itemId);
    markItemSolved(itemId);
    return res;
  },
  onOpenItem: (item) => {
    soundManager.play('select');
    presenterSync.showQuestion(item);
  },
  onCloseItem: () => {
	presenterSync.hideQuestion();
  },
  onAnswerResult: (ok) => {
    soundManager.play(ok ? 'correct' : 'wrong');
    syncPresenterBoard();
    if (ok) {
      presenterSync.celebrate();
    }
  }
});

// Nhận thao tác từ presenter và thực thi trên DOM/logic gốc của bảng điều khiển.
presenterSync.setInteractionHandler((msg) => {
  if (msg.type === 'PRESENTER_BOARD_ITEM_CLICK') {
    const items = state.dataset?.items || [];
    const item = items.find((it, idx) => String(it.id ?? idx + 1) === String(msg.itemId));
    // Với Hangman, đồng bộ câu đang hiển thị trước khi mở modal câu hỏi.
    activeMode?.selectItem?.(msg.itemId);

	if (item) modal.open({ ...item, id: item.id ?? msg.itemId });
    return;
  }

  // Tương thích ngược với presenter cũ; dùng semantic item ID trước.
  if (msg.type === 'PRESENTER_BOARD_CLICK' && Array.isArray(msg.path)) {
    let target = el.boardContainer;
    for (const index of msg.path) {
      target = target?.childNodes?.[index] || null;
      if (!target) break;
    }
    if (target && el.boardContainer.contains(target)) target.click();
    return;
  }

  if (msg.type === 'PRESENTER_OPTION_CLICK') {
    if (msg.itemNumber === undefined || msg.itemNumber === null) return;
    // Nếu modal hiện đúng câu đang chiếu, xử lý qua cùng controller để có
    // feedback, âm thanh, đóng câu và cập nhật bảng như khi bấm ở index.
    modal.chooseOption?.(msg.optionText, msg.optionLabel, msg.itemNumber);
    return;
  }

  if (msg.type === 'PRESENTER_LETTER_CLICK') {
    activeMode?.guessLetter?.(msg.letter);
  }
});



function setQuestionListContent(el, htmlOrText) {
  if (!el) return;
  const val = String(htmlOrText ?? '');
  if (/<(?:math|strong|b|i|u|span|sub|sup|br)[\s>]|\\\(|\\\[|\$[^$]/.test(val)) {
    el.innerHTML = val;
  } else {
    el.textContent = val;
  }
}

function renderQuestionList() {
  if (!el.questionList) return;
  el.questionList.innerHTML = '';

  const items = state.dataset?.items || [];
  items.forEach((item, index) => {
    const itemId = item.id ?? index + 1;
    const li = document.createElement('li');
    li.className = 'question-item' + (state.solvedIds.has(itemId) ? ' solved' : '');

    const clueText = item.clue ? item.clue : `Câu ${itemId} (${item.word || ''})`;
    setQuestionListContent(li, `${itemId}. ${clueText}`);
    li.addEventListener('click', () => modal.open({ ...item, id: itemId }));
    el.questionList.appendChild(li);
  });
  if (el.questionList.querySelector('math') || /\\\(|\\\[|\$[^$]/.test(el.questionList.innerHTML)) {
    window.MathJax?.typesetPromise?.([el.questionList]).catch(() => {});
  }
}

function initAndRenderMode() {
  if (!el.boardContainer) return;

  const ModeClass = MODE_FACTORIES[state.modeKey] || VerticalKeyMode;
  activeMode = new ModeClass({
    dataset: state.dataset,
	bgUrl: bgObjectUrl || '',
    ignoreDiacritics: Boolean(state.ignoreDiacritics),
    onBannerUpdate: (msg) => {
      if (el.clueBanner) el.clueBanner.textContent = msg || '';
    },
    onOpenItem: (itemId) => {
      const items = state.dataset?.items || [];
      const item = items.find((i, idx) => (i.id ?? idx + 1) === itemId);
      if (item) modal.open({ ...item, id: item.id ?? itemId });
    },
    onItemSolved: (itemId) => {
      markItemSolved(itemId);
    },
    onRequestRender: () => {
      activeMode?.render?.(el.boardContainer);
	  syncPresenterBoard();
    }
  });

  activeMode.init?.();
  activeMode.render?.(el.boardContainer);
  renderQuestionList();
  syncPresenterBoard();
}

function loadDataset(newDataset, { resetSolved = true } = {}) {
  state.dataset = newDataset;
  if (resetSolved) {
    state.solvedIds.clear();
  }
  if (el.gameTitleBadge) {
    el.gameTitleBadge.textContent = newDataset?.title || 'Trò chơi ô chữ';
  }
  initAndRenderMode();
}
function makeFileRecord(file, extra = {}) {
  return { blob: file, name: file.name || 'asset', type: file.type || '', lastModified: file.lastModified || Date.now(), ...extra };
}

function restoreFile(record) {
  if (!record?.blob) return null;
  return new File([record.blob], record.name || 'restored-file', {
    type: record.type || record.blob.type || '',
    lastModified: record.lastModified || Date.now()
  });
}

async function restorePersistentSession() {
  try {
    const [savedGame, savedBackground, savedSelect, savedCorrect, savedWrong, savedSettings] = await Promise.all([
      readPersistentRecord('active-game'), readPersistentRecord('background'),
      readPersistentRecord('sound-select'), readPersistentRecord('sound-correct'),
      readPersistentRecord('sound-wrong')
    ]);

    if (savedBackground?.blob) {
      const file = restoreFile(savedBackground);
      if (file) {
        bgObjectUrl = URL.createObjectURL(file);
        bgMediaType = savedBackground.mediaType || (file.type.startsWith('video/') ? 'video' : 'image');
        applyControlBoardBg();
      }
    }

    const selectFile = restoreFile(savedSelect);
    const correctFile = restoreFile(savedCorrect);
    const wrongFile = restoreFile(savedWrong);
    if (selectFile) soundManager.setSoundFile('select', selectFile);
    if (correctFile) soundManager.setSoundFile('correct', correctFile);
    if (wrongFile) soundManager.setSoundFile('wrong', wrongFile);

    if (savedSettings) {
      state.modeKey = savedSettings.modeKey || state.modeKey;
      state.ignoreDiacritics = savedSettings.ignoreDiacritics ?? state.ignoreDiacritics;
      if (el.modeSelect) el.modeSelect.value = state.modeKey;
      if (el.ignoreDiacriticsCheckbox) el.ignoreDiacriticsCheckbox.checked = state.ignoreDiacritics;
    }

    if (savedGame?.kind === 'docx') {
      try {
        const gameFile = restoreFile(savedGame);
        if (gameFile) return await parseDocxFile(gameFile);
      } catch (error) {
        console.warn('Không đọc lại được DOCX đã lưu, dùng dữ liệu dự phòng.', error);
      }
      if (savedGame.dataset) return savedGame.dataset;
    }
    if (savedGame?.kind === 'dataset' && savedGame.dataset) return savedGame.dataset;
  } catch (error) {
    console.warn('Không thể khôi phục phiên trước; ứng dụng sẽ khởi động mặc định.', error);
  }
  return null;
}



el.docxInput?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const parsed = await parseDocxFile(file);
    try {
      await savePersistentRecord('active-game', { ...makeFileRecord(file), kind: 'docx', dataset: parsed });
    } catch (storageError) {
      console.warn('Không lưu được file trò chơi vào bộ nhớ trình duyệt.', storageError);
    }

    loadDataset(parsed);
  } catch (err) {
    alert(err?.message || 'Không đọc được file .docx');
  } finally {
    e.target.value = '';
  }
});

el.btnLoadSample?.addEventListener('click', async () => {
  try { await savePersistentRecord('active-game', { kind: 'dataset', dataset: SAMPLE_DATA }); }
  catch (error) { console.warn('Không lưu được trò chơi mẫu.', error); }
  loadDataset(SAMPLE_DATA);
});

el.modeSelect?.addEventListener('change', async (e) => {
  state.modeKey = e.target.value;
  state.solvedIds.clear();
  try { await savePersistentRecord('settings', { modeKey: state.modeKey, ignoreDiacritics: state.ignoreDiacritics }); }
  catch (error) { console.warn('Không lưu được thiết lập trò chơi.', error); }
  initAndRenderMode();
});

el.ignoreDiacriticsCheckbox?.addEventListener('change', async (e) => {
  state.ignoreDiacritics = e.target.checked;
  try { await savePersistentRecord('settings', { modeKey: state.modeKey, ignoreDiacritics: state.ignoreDiacritics }); }
  catch (error) { console.warn('Không lưu được thiết lập trò chơi.', error); }
  initAndRenderMode();
});

el.btnRevealAll?.addEventListener('click', () => {
  activeMode?.revealAll?.();
  (state.dataset?.items || []).forEach((item, idx) => {
    state.solvedIds.add(item.id ?? idx + 1);
  });
  renderQuestionList();
  syncPresenterBoard();
});

el.btnPresent?.addEventListener('click', async () => {
  syncPresenterBoard();
  await presenterSync.openPresenter();
});


el.sndSelectInput?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0] || null;
  soundManager.setSoundFile('select', file);
  try {
    if (file) await savePersistentRecord('sound-select', makeFileRecord(file));
    else await deletePersistentRecord('sound-select');
  } catch (error) { console.warn('Không lưu được âm thanh chọn câu.', error); }
  e.target.value = '';
});

el.sndCorrectInput?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0] || null;
  soundManager.setSoundFile('correct', file);
  try {
    if (file) await savePersistentRecord('sound-correct', makeFileRecord(file));
    else await deletePersistentRecord('sound-correct');
  } catch (error) { console.warn('Không lưu được âm thanh trả lời đúng.', error); }
  e.target.value = '';
});

el.sndWrongInput?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0] || null;
  soundManager.setSoundFile('wrong', file);
  try {
    if (file) await savePersistentRecord('sound-wrong', makeFileRecord(file));
    else await deletePersistentRecord('sound-wrong');
  } catch (error) { console.warn('Không lưu được âm thanh trả lời sai.', error); }
  e.target.value = '';
});

window.addEventListener('beforeunload', () => {
  if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
  soundManager.dispose();
  presenterSync.dispose();
});


function applyControlBoardBg() {
  if (!el.boardContainer) return;
  if (!bgObjectUrl) {
    el.boardContainer.style.backgroundImage = '';
    return;
  }
  if (bgMediaType === 'video') {
    el.boardContainer.style.backgroundImage = '';
  } else {
    el.boardContainer.style.backgroundImage = `url("${bgObjectUrl}")`;
    el.boardContainer.style.backgroundSize = 'cover';
    el.boardContainer.style.backgroundPosition = 'center';
  }
}

function refreshBackgroundMode() {
  if (activeMode?.ctx) {
    activeMode.ctx.bgUrl = bgObjectUrl || '';
	activeMode.ctx.bgType = bgMediaType;
  }
  activeMode?.render?.(el.boardContainer);
  syncPresenterBoard();
}

el.bgImageInput?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
  bgObjectUrl = URL.createObjectURL(file);
  bgMediaType = file.type?.startsWith('video/') ? 'video' : 'image';
  try { await savePersistentRecord('background', makeFileRecord(file, { mediaType: bgMediaType })); }
  catch (error) { console.warn('Không lưu được ảnh/video nền.', error); }
  applyControlBoardBg();
  refreshBackgroundMode();
  e.target.value = '';
});

el.btnClearBg?.addEventListener('click', async () => {
  if (bgObjectUrl) {
    URL.revokeObjectURL(bgObjectUrl);
    bgObjectUrl = null;
  }
  bgMediaType = '';
  try { await deletePersistentRecord('background'); }
  catch (error) { console.warn('Không xóa được ảnh/video nền đã lưu.', error); }
  applyControlBoardBg();
  refreshBackgroundMode();
});

// Khởi chạy ban đầu
if (el.modeSelect && el.modeSelect.value) {
  state.modeKey = el.modeSelect.value;
}
if (el.ignoreDiacriticsCheckbox) {
  state.ignoreDiacritics = el.ignoreDiacriticsCheckbox.checked;
}


function openDonate(){
  const overlay=document.getElementById("donateOverlay");
  if(overlay) overlay.classList.add("show");
}
window.openDonate = openDonate;

function closeDonate(){
  const overlay=document.getElementById("donateOverlay");
  if(overlay) overlay.classList.remove("show");
}
document.addEventListener("keydown",function(event){
  if(event.key==="Escape") closeDonate();
});

window.closeDonate = closeDonate;

//initStyleManager();
const restoredDataset = await restorePersistentSession();
loadDataset(restoredDataset || state.dataset);
