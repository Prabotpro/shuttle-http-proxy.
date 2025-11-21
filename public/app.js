const difficultyPresets = {
  beginner: { width: 9, height: 9, mines: 10 },
  intermediate: { width: 16, height: 16, mines: 40 },
  expert: { width: 30, height: 16, mines: 99 },
};

const state = {
  width: 9,
  height: 9,
  mines: 10,
  board: [],
  minesLeft: 10,
  status: 'ready', // ready | playing | won | lost
  firstMoveDone: false,
  timer: null,
  elapsed: 0,
  questionMarks: false,
  history: [],
  hintsUsed: 0,
  gamesPlayed: 0,
  gamesWon: 0,
  streak: 0,
};

const boardEl = document.getElementById('board');
const difficultyEl = document.getElementById('difficulty');
const widthEl = document.getElementById('width');
const heightEl = document.getElementById('height');
const minesEl = document.getElementById('mines');
const timerEl = document.getElementById('timer');
const minesLeftEl = document.getElementById('mines-left');
const statusEl = document.getElementById('status');
const bestTimeEl = document.getElementById('best-time');
const toggleQuestionEl = document.getElementById('toggle-question');
const hintEl = document.getElementById('hint');
const undoEl = document.getElementById('undo');
const gamesPlayedEl = document.getElementById('games-played');
const gamesWonEl = document.getElementById('games-won');
const winRateEl = document.getElementById('win-rate');
const hintsUsedEl = document.getElementById('hints-used');
const streakEl = document.getElementById('streak');

function pad(num) {
  return num.toString().padStart(2, '0');
}

function formatTime(seconds) {
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

function setStatus(text, type = '') {
  statusEl.textContent = text;
  statusEl.dataset.type = type;
}

function updateStats() {
  timerEl.textContent = formatTime(state.elapsed);
  minesLeftEl.textContent = state.minesLeft.toString().padStart(3, '0');
  gamesPlayedEl.textContent = state.gamesPlayed;
  gamesWonEl.textContent = state.gamesWon;
  winRateEl.textContent = state.gamesPlayed
    ? `${Math.round((state.gamesWon / state.gamesPlayed) * 100)}%`
    : '0%';
  hintsUsedEl.textContent = state.hintsUsed;
  streakEl.textContent = state.streak;
  updateBestTimeLabel();
}

function showToast(message) {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2000);
}

function resetTimer() {
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
  state.elapsed = 0;
}

function startTimer() {
  if (state.timer) return;
  state.timer = setInterval(() => {
    state.elapsed += 1;
    timerEl.textContent = formatTime(state.elapsed);
  }, 1000);
}

function stopTimer() {
  if (state.timer) {
    clearInterval(state.timer);
    state.timer = null;
  }
}

function updateBestTimeLabel() {
  const key = getDifficultyKey();
  const stored = localStorage.getItem(`best-${key}`);
  bestTimeEl.textContent = stored ? formatTime(Number(stored)) : '—';
}

function saveBestTime() {
  const key = getDifficultyKey();
  const stored = localStorage.getItem(`best-${key}`);
  if (!stored || Number(stored) > state.elapsed) {
    localStorage.setItem(`best-${key}`, state.elapsed);
    showToast('New best time!');
  }
}

function getDifficultyKey() {
  if (difficultyEl.value !== 'custom') return difficultyEl.value;
  return `custom-${state.width}x${state.height}-${state.mines}`;
}

function pushHistory() {
  state.history.push(
    JSON.parse(
      JSON.stringify({
        board: state.board,
        minesLeft: state.minesLeft,
        status: state.status,
        firstMoveDone: state.firstMoveDone,
        elapsed: state.elapsed,
        questionMarks: state.questionMarks,
        gamesPlayed: state.gamesPlayed,
        gamesWon: state.gamesWon,
        streak: state.streak,
      })
    )
  );
}

function restoreHistory() {
  const snapshot = state.history.pop();
  if (!snapshot) return;
  Object.assign(state, snapshot);
  rebuildBoard();
  updateStats();
  setStatus('Undid last move');
  stopTimer();
  if (state.status === 'playing') startTimer();
}

function getNeighbors(x, y) {
  const neighbors = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && nx < state.width && ny >= 0 && ny < state.height) {
        neighbors.push({ x: nx, y: ny });
      }
    }
  }
  return neighbors;
}

function placeMines(excludeX, excludeY) {
  const total = state.width * state.height;
  const positions = Array.from({ length: total }, (_, i) => i);
  // ensure we don't place a mine on the first revealed cell
  const excludeIndex = excludeY * state.width + excludeX;
  positions.splice(excludeIndex, 1);

  for (let i = positions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }

  const minePositions = new Set(positions.slice(0, state.mines));

  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      const idx = y * state.width + x;
      const cell = state.board[y][x];
      cell.mine = minePositions.has(idx);
    }
  }

  // calculate numbers
  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      const cell = state.board[y][x];
      if (cell.mine) continue;
      cell.adjacent = getNeighbors(x, y).filter(({ x: nx, y: ny }) => state.board[ny][nx].mine).length;
    }
  }
}

function buildEmptyBoard() {
  state.board = Array.from({ length: state.height }, (_, y) =>
    Array.from({ length: state.width }, (_, x) => ({
      x,
      y,
      mine: false,
      adjacent: 0,
      state: 'hidden',
      exploded: false,
    }))
  );
}

function rebuildBoard() {
  boardEl.innerHTML = '';
  boardEl.style.gridTemplateColumns = `repeat(${state.width}, 32px)`;
  boardEl.style.gridTemplateRows = `repeat(${state.height}, 32px)`;

  state.board.forEach((row) => {
    row.forEach((cell) => {
      const div = document.createElement('div');
      div.className = 'cell';
      div.dataset.x = cell.x;
      div.dataset.y = cell.y;
      div.setAttribute('role', 'gridcell');
      renderCell(div, cell);
      boardEl.appendChild(div);
      bindCellEvents(div);
    });
  });
}

function renderCell(el, cell) {
  el.className = 'cell';
  el.dataset.x = cell.x;
  el.dataset.y = cell.y;

  if (cell.state === 'revealed') {
    el.classList.add('revealed');
    if (cell.mine) {
      el.classList.add('mine');
      if (cell.exploded) el.classList.add('exploded');
      el.textContent = '';
    } else if (cell.adjacent > 0) {
      el.textContent = cell.adjacent;
      el.classList.add(`number-${cell.adjacent}`);
    } else {
      el.textContent = '';
    }
  } else if (cell.state === 'flag') {
    el.classList.add('flag');
    el.textContent = '';
  } else if (cell.state === 'question') {
    el.classList.add('question');
    el.textContent = '';
  } else {
    el.textContent = '';
  }
}

function bindCellEvents(el) {
  el.addEventListener('click', handleReveal);
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    toggleMark(e.currentTarget);
  });
  el.addEventListener('dblclick', (e) => {
    e.preventDefault();
    chordReveal(e.currentTarget);
  });
}

function toggleMark(target) {
  if (state.status === 'won' || state.status === 'lost') return;
  const x = Number(target.dataset.x);
  const y = Number(target.dataset.y);
  const cell = state.board[y][x];
  if (cell.state === 'revealed') return;

  pushHistory();

  if (cell.state === 'hidden') {
    cell.state = 'flag';
    state.minesLeft -= 1;
  } else if (cell.state === 'flag') {
    cell.state = state.questionMarks ? 'question' : 'hidden';
    state.minesLeft += 1;
  } else if (cell.state === 'question') {
    cell.state = 'hidden';
  }

  renderCell(target, cell);
  updateStats();
}

function ensureFirstMoveSafe(cell) {
  if (!state.firstMoveDone) {
    placeMines(cell.x, cell.y);
    state.firstMoveDone = true;
  }
  if (cell.mine) {
    // relocate mine to first available safe spot
    for (let row of state.board) {
      for (let candidate of row) {
        if (!candidate.mine && !(candidate.x === cell.x && candidate.y === cell.y)) {
          candidate.mine = true;
          cell.mine = false;
          // recalc numbers
          for (let y = 0; y < state.height; y++) {
            for (let x = 0; x < state.width; x++) {
              const current = state.board[y][x];
              if (current.mine) continue;
              current.adjacent = getNeighbors(x, y).filter(({ x: nx, y: ny }) => state.board[ny][nx].mine).length;
            }
          }
          return;
        }
      }
    }
  }
}

function revealCell(cell) {
  if (cell.state === 'revealed' || cell.state === 'flag') return;

  if (!state.firstMoveDone) {
    ensureFirstMoveSafe(cell);
    startTimer();
    state.status = 'playing';
  }

  if (cell.mine) {
    cell.state = 'revealed';
    cell.exploded = true;
    state.status = 'lost';
    state.gamesPlayed += 1;
    state.streak = 0;
    revealMines();
    stopTimer();
    setStatus('Boom! You lost', 'danger');
    updateStats();
    return;
  }

  floodReveal(cell.x, cell.y);
  checkWin();
}

function floodReveal(x, y) {
  const queue = [{ x, y }];
  while (queue.length) {
    const { x: cx, y: cy } = queue.shift();
    const cell = state.board[cy][cx];
    if (cell.state === 'revealed' || cell.state === 'flag') continue;
    cell.state = 'revealed';
    if (cell.adjacent === 0) {
      getNeighbors(cx, cy).forEach((n) => {
        const neighbor = state.board[n.y][n.x];
        if (neighbor.state === 'hidden' || neighbor.state === 'question') queue.push(n);
      });
    }
  }
  rebuildBoard();
}

function revealMines() {
  state.board.flat().forEach((cell) => {
    if (cell.mine) cell.state = 'revealed';
  });
  rebuildBoard();
}

function checkWin() {
  const hiddenLeft = state.board.flat().filter((cell) => cell.state !== 'revealed').length;
  if (hiddenLeft === state.mines) {
    state.status = 'won';
    state.gamesWon += 1;
    state.gamesPlayed += 1;
    state.streak += 1;
    stopTimer();
    saveBestTime();
    setStatus('You win!');
    revealMines();
    updateStats();
  } else {
    state.status = 'playing';
    updateStats();
    setStatus('Keep going');
  }
}

function handleReveal(e) {
  const x = Number(e.currentTarget.dataset.x);
  const y = Number(e.currentTarget.dataset.y);
  const cell = state.board[y][x];
  if (cell.state === 'revealed' || state.status === 'won' || state.status === 'lost') return;
  pushHistory();
  revealCell(cell);
}

function chordReveal(target) {
  const x = Number(target.dataset.x);
  const y = Number(target.dataset.y);
  const cell = state.board[y][x];
  if (cell.state !== 'revealed' || cell.adjacent === 0) return;
  const neighbors = getNeighbors(x, y);
  const flags = neighbors.filter(({ x: nx, y: ny }) => state.board[ny][nx].state === 'flag').length;
  if (flags !== cell.adjacent) return;
  pushHistory();
  neighbors.forEach(({ x: nx, y: ny }) => revealCell(state.board[ny][nx]));
}

function toggleQuestionMarks() {
  state.questionMarks = !state.questionMarks;
  toggleQuestionEl.textContent = state.questionMarks ? 'Cycle Flags/?' : '? Mode';
  showToast(state.questionMarks ? 'Question marks enabled' : 'Question marks disabled');
}

function useHint() {
  if (state.status === 'lost' || state.status === 'won') return;
  const hiddenSafe = state.board.flat().filter((c) => !c.mine && c.state !== 'revealed');
  if (!hiddenSafe.length) return;
  pushHistory();
  const chosen = hiddenSafe[Math.floor(Math.random() * hiddenSafe.length)];
  ensureFirstMoveSafe(chosen);
  revealCell(chosen);
  state.hintsUsed += 1;
  hintsUsedEl.textContent = state.hintsUsed;
  showToast('Hint used: safe tile revealed');
}

function newGame() {
  const difficulty = difficultyEl.value;
  const preset = difficultyPresets[difficulty];
  if (preset) {
    state.width = preset.width;
    state.height = preset.height;
    state.mines = preset.mines;
    widthEl.value = preset.width;
    heightEl.value = preset.height;
    minesEl.value = preset.mines;
  } else {
    state.width = Math.min(Math.max(Number(widthEl.value), 5), 30);
    state.height = Math.min(Math.max(Number(heightEl.value), 5), 24);
    const maxMines = Math.max(5, state.width * state.height - 9);
    state.mines = Math.min(Math.max(Number(minesEl.value), 5), maxMines);
    minesEl.value = state.mines;
  }

  state.minesLeft = state.mines;
  state.status = 'ready';
  state.firstMoveDone = false;
  state.history = [];
  state.questionMarks = false;
  state.hintsUsed = 0;
  resetTimer();
  updateBestTimeLabel();
  buildEmptyBoard();
  rebuildBoard();
  updateStats();
  toggleQuestionEl.textContent = '? Mode';
  setStatus('Ready');
}

function validateInputs() {
  if (difficultyEl.value !== 'custom') return;
  const maxCells = 30 * 24;
  const width = Math.min(Math.max(Number(widthEl.value), 5), 30);
  const height = Math.min(Math.max(Number(heightEl.value), 5), 24);
  const maxMines = Math.min(width * height - 1, 400);
  widthEl.value = width;
  heightEl.value = height;
  minesEl.value = Math.min(Math.max(Number(minesEl.value), 5), maxMines);
}

function setupControls() {
  document.getElementById('new-game').addEventListener('click', () => {
    validateInputs();
    newGame();
  });

  difficultyEl.addEventListener('change', () => {
    const showCustom = difficultyEl.value === 'custom';
    document.getElementById('custom-inputs').style.opacity = showCustom ? '1' : '0.5';
    document.getElementById('custom-inputs').style.pointerEvents = showCustom ? 'all' : 'none';
    newGame();
  });

  [widthEl, heightEl, minesEl].forEach((input) =>
    input.addEventListener('change', () => {
      validateInputs();
      difficultyEl.value = 'custom';
      newGame();
    })
  );

  toggleQuestionEl.addEventListener('click', toggleQuestionMarks);
  hintEl.addEventListener('click', useHint);
  undoEl.addEventListener('click', restoreHistory);
}

function init() {
  setupControls();
  newGame();
}

init();
