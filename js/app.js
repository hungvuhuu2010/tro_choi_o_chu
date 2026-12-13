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

const state = createInitialState();
const soundManager = createSoundManager();
const presenterSync = createPresenterSync();
let bgObjectUrl = null;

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

function syncPresenterBoard() {
  presenterSync.syncBoard(el.boardContainer, bgObjectUrl || '');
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
  }
});


function renderQuestionList() {
  if (!el.questionList) return;
  el.questionList.innerHTML = '';

  const items = state.dataset?.items || [];
  items.forEach((item, index) => {
    const itemId = item.id ?? index + 1;
    const li = document.createElement('li');
    li.className = 'question-item' + (state.solvedIds.has(itemId) ? ' solved' : '');

    const clueText = item.clue ? item.clue : `Câu ${itemId} (${item.word || ''})`;
    li.textContent = `${itemId}. ${clueText}`;
    li.addEventListener('click', () => modal.open({ ...item, id: itemId }));
    el.questionList.appendChild(li);
  });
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

el.docxInput?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const parsed = await parseDocxFile(file);
    loadDataset(parsed);
  } catch (err) {
    alert(err?.message || 'Không đọc được file .docx');
  } finally {
    e.target.value = '';
  }
});

el.btnLoadSample?.addEventListener('click', () => {
  loadDataset(SAMPLE_DATA);
});

el.modeSelect?.addEventListener('change', (e) => {
  state.modeKey = e.target.value;
  state.solvedIds.clear();
  initAndRenderMode();
});

el.ignoreDiacriticsCheckbox?.addEventListener('change', (e) => {
  state.ignoreDiacritics = e.target.checked;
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

el.bgImageInput?.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
  bgObjectUrl = URL.createObjectURL(file);
  if (el.boardContainer) {
    el.boardContainer.style.backgroundImage = `url("${bgObjectUrl}")`;
    el.boardContainer.style.backgroundSize = 'cover';
    el.boardContainer.style.backgroundPosition = 'center';
  }
  refreshBackgroundMode();
  e.target.value = '';
});

el.btnClearBg?.addEventListener('click', () => {
  if (bgObjectUrl) {
    URL.revokeObjectURL(bgObjectUrl);
    bgObjectUrl = null;
  }
  if (el.boardContainer) {
    el.boardContainer.style.backgroundImage = '';
  }
  refreshBackgroundMode();
});

el.sndSelectInput?.addEventListener('change', (e) => {
  soundManager.setSoundFile('select', e.target.files?.[0] || null);
  e.target.value = '';
});

el.sndCorrectInput?.addEventListener('change', (e) => {
  soundManager.setSoundFile('correct', e.target.files?.[0] || null);
  e.target.value = '';
});

el.sndWrongInput?.addEventListener('change', (e) => {
  soundManager.setSoundFile('wrong', e.target.files?.[0] || null);
  e.target.value = '';
});

window.addEventListener('beforeunload', () => {
  if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
  soundManager.dispose();
  presenterSync.dispose();
});


el.btnScaleDown?.addEventListener('click', () => {
  updatePresenterScale(presenterScale - 0.1);
});

el.btnScaleUp?.addEventListener('click', () => {
  updatePresenterScale(presenterScale + 0.1);
});

function refreshBackgroundMode() {
  if (activeMode?.ctx) {
    activeMode.ctx.bgUrl = bgObjectUrl || '';
  }
  activeMode?.render?.(el.boardContainer);
  syncPresenterBoard();
}

el.bgImageInput?.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
  bgObjectUrl = URL.createObjectURL(file);
  if (el.boardContainer) {
    el.boardContainer.style.backgroundImage = `url("${bgObjectUrl}")`;
    el.boardContainer.style.backgroundSize = 'cover';
    el.boardContainer.style.backgroundPosition = 'center';
  }
  refreshBackgroundMode();
  e.target.value = '';
});

el.btnClearBg?.addEventListener('click', () => {
  if (bgObjectUrl) {
    URL.revokeObjectURL(bgObjectUrl);
    bgObjectUrl = null;
  }
  if (el.boardContainer) {
    el.boardContainer.style.backgroundImage = '';
  }
  refreshBackgroundMode();
});

// Khởi chạy ban đầu
if (el.modeSelect && el.modeSelect.value) {
  state.modeKey = el.modeSelect.value;
}
if (el.ignoreDiacriticsCheckbox) {
  state.ignoreDiacritics = el.ignoreDiacriticsCheckbox.checked;
}
loadDataset(state.dataset);