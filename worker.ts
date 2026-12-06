// ---------------------------------------------------------------------------
// Sudoku Core Logic
// ---------------------------------------------------------------------------
const N = 9;

function newEmptyBoard(): number[][] {
  return Array.from({ length: N }, () => Array(N).fill(0));
}

function isLegal(board: number[][], r: number, c: number, v: number): boolean {
  if (v < 1 || v > N) return false;
  for (let cc = 0; cc < N; cc++)
    if (cc !== c && board[r][cc] === v) return false;
  for (let rr = 0; rr < N; rr++)
    if (rr !== r && board[rr][c] === v) return false;
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let rr2 = br; rr2 < br + 3; rr2++)
    for (let cc2 = bc; cc2 < bc + 3; cc2++)
      if ((rr2 !== r || cc2 !== c) && board[rr2][cc2] === v) return false;
  return true;
}

function isValid(board: number[][], r: number, c: number, v: number): boolean {
  return v !== 0 && board[r][c] === 0 && isLegal(board, r, c, v);
}

function conflicts(board: number[][]): string[] {
  const msgs: string[] = [];
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      const v = board[r][c];
      if (v !== 0 && !isLegal(board, r, c, v))
        msgs.push(`${r + 1},${c + 1}`);
    }
  return msgs;
}

function gameWon(board: number[][]): boolean {
  if (conflicts(board).length > 0) return false;
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++)
      if (board[r][c] === 0) return false;
  return true;
}

function countSolutions(board: number[][], limit = 2): number {
  // A board with conflicts in filled cells can never be solved — exit early
  // to avoid an exponential search over an unsolvable board.
  if (conflicts(board).length > 0) return 0;
  const work = board.map((row) => row.slice());
  let count = 0;

  function backtrack(): void {
    if (count >= limit) return;
    let bestR = -1;
    let bestC = -1;
    let bestCands: number[] | null = null;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (work[r][c] === 0) {
          const cands: number[] = [];
          for (let v = 1; v <= 9; v++)
            if (isLegal(work, r, c, v)) cands.push(v);
          if (cands.length === 0) return;
          if (bestCands === null || cands.length < bestCands.length) {
            bestR = r;
            bestC = c;
            bestCands = cands;
          }
        }
      }
    }
    if (bestCands === null) {
      count++;
      return;
    }
    for (const v of bestCands) {
      work[bestR][bestC] = v;
      backtrack();
      work[bestR][bestC] = 0;
      if (count >= limit) return;
    }
  }

  backtrack();
  return count;
}

function solveCopy(board: number[][]): number[][] | null {
  // A board with conflicts in filled cells can never be solved — exit early.
  if (conflicts(board).length > 0) return null;
  const work = board.map((row) => row.slice());

  function backtrack(): boolean {
    let bestR = -1, bestC = -1, bestCands = null as number[] | null;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (work[r][c] === 0) {
          const cands = [];
          for (let v = 1; v <= 9; v++) {
            if (isValid(work, r, c, v)) cands.push(v);
          }
          if (!cands.length) return false;
          if (bestCands === null || cands.length < bestCands.length)
            [bestR, bestC, bestCands] = [r, c, cands];
        }
      }
    }
    if (bestCands === null) return true;
    const [r, c] = [bestR, bestC];
    for (const v of bestCands) {
      work[r][c] = v;
      if (backtrack()) return true;
      work[r][c] = 0;
    }
    return false;
  }

  return backtrack() ? work : null;
}

function fillSolution(board: number[][]): number[][] {
  const work = board.map((row) => row.slice());

  function findEmpty(): [number, number] | null {
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (work[r][c] === 0) return [r, c];
      }
    }
    return null;
  }

  function backtrack(): boolean {
    const pos = findEmpty();
    if (pos === null) return true;
    const [r, c] = pos;
    const vals = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    // Fisher-Yates shuffle so solutions are not all identical
    for (let i = vals.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [vals[i], vals[j]] = [vals[j], vals[i]];
    }
    for (const v of vals) {
      if (isLegal(work, r, c, v)) {
        work[r][c] = v;
        if (backtrack()) return true;
        work[r][c] = 0;
      }
    }
    return false;
  }

  backtrack();
  return work;
}

// Four well-known, correctly formatted puzzle grids
const SAMPLE_GRIDS: string[][] = [
  // Classic Wikipedia puzzle (verified unique solution)
  [
    "53..7....",
    "6..195...",
    ".98....6.",
    "8...6...3",
    "4..8.3..1",
    "7...2...6",
    ".6....28.",
    "...419..5",
    "....8..79",
  ],
  // Generated puzzle (verified unique solution)
  [
    ".73.6.2.1",
    "6.51.....",
    ".49.7...6",
    "931.5.6.4",
    ".8.4.6..3",
    ".5.3..7.8",
    "...7.3..2",
    "3..9..1..",
    "2...45..9",
  ],
  // Generated puzzle (verified unique solution)
  [
    "..5...4..",
    ".6.5..83.",
    ".48.9.2.7",
    ".2.9.3.7.",
    "8...45312",
    "...1..9..",
    "98.27.56.",
    "......12.",
    "5.2..9.84",
  ],
];

function parseGrid(rows: string[]): number[][] {
  if (!Array.isArray(rows) || rows.length !== N) {
    throw new Error(`Expected ${N} rows, got ${rows ? rows.length : 0}`);
  }
  const board: number[][] = [];
  for (const row of rows) {
    if (typeof row !== "string") {
      throw new Error(`Each row must be a string (got ${typeof row})`);
    }
    const vals: number[] = [];
    for (const ch of row) {
      if (ch === "." || ch === "0") {
        vals.push(0);
      } else if (ch >= "1" && ch <= "9") {
        vals.push(parseInt(ch, 10));
      } else {
        throw new Error(`Invalid character "${ch}" in row "${row}"`);
      }
    }
    if (vals.length !== N) {
      throw new Error(`Each row must have ${N} characters: "${row}" (got ${vals.length})`);
    }
    board.push(vals);
  }
  return board;
}

const PUZZLES = SAMPLE_GRIDS.map(parseGrid);

const TARGET_GIVENS: Record<string, number> = {
  easy: 36,
  medium: 30,
  hard: 25,
};

function generatePuzzle(solvedBoard: number[][], targetGivens: number): number[][] {
  const puzzle = solvedBoard.map((row) => row.slice());
  const cells: [number, number][] = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      cells.push([r, c]);
    }
  }
  // Fisher-Yates shuffle of removal order
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  let clues = N * N;
  for (const [r, c] of cells) {
    if (clues <= targetGivens) break;
    const saved = puzzle[r][c];
    puzzle[r][c] = 0;
    if (countSolutions(puzzle, 2) === 1) {
      clues--;
    } else {
      puzzle[r][c] = saved; // removal breaks uniqueness - keep the clue
    }
  }
  return puzzle;
}

function makePuzzle(difficulty: string): number[][] {
  const target = TARGET_GIVENS[difficulty] ?? TARGET_GIVENS.easy;
  const solved = fillSolution(newEmptyBoard());
  return generatePuzzle(solved, target);
}

export {
  newEmptyBoard,
  isLegal,
  isValid,
  conflicts,
  gameWon,
  countSolutions,
  solveCopy,
  fillSolution,
  generatePuzzle,
  makePuzzle,
  parseGrid,
  PUZZLES,
  TARGET_GIVENS,
};

// ---------------------------------------------------------------------------
// HTML Template
// ---------------------------------------------------------------------------
const HTML_TEMPLATE = `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🧩</text></svg>">
<title>Sudoku</title>
<style>
  body { background:radial-gradient(1200px 700px at 50% -10%, #1d1d32 0%, #0f0f1a 60%) fixed; color:#e8e8f0; font-family: ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, "Liberation Mono", monospace; font-variant-numeric: tabular-nums; text-align:center; padding:16px 10px; max-width:520px; margin:0 auto; }
  h2 { font-weight:600; font-size:1.35rem; letter-spacing:0.35em; text-transform:uppercase; text-indent:0.35em; color:#cfd2e8; text-shadow:0 2px 8px rgba(0,0,0,.55); margin:8px 0 2px; }
  #grid { display:grid; grid-template-columns: repeat(9, min(10vw, 46px)); grid-auto-rows: min(10vw, 46px); gap:2px; justify-content:center; margin-top:12px; padding:6px; background:#14142a; border:1px solid #2c2c48; border-radius:10px; box-shadow:0 6px 22px rgba(0,0,0,.5), inset 0 0 0 1px rgba(255,255,255,.03); }
  .cell { width:min(10vw, 46px); height:min(10vw, 46px); background:#1c1c30; color:#e8e8f0; border:1px solid #2e2e4a; font-size:clamp(15px, 3.8vw, 21px); font-weight:700; line-height:1; text-shadow:0 1px 2px rgba(0,0,0,.65); border-radius:2px; cursor:pointer; box-sizing:border-box; touch-action:manipulation; transition: background .12s ease, box-shadow .12s ease, transform .06s ease; }
  .cell:active { transform:scale(.94); }
  .cell.sel { background:#2b2b4d; box-shadow:inset 0 0 0 2px #6cf, 0 0 12px rgba(102,204,255,.45); }
  .cell.given { background:#26264a; color:#a9cdf5; font-weight:700; }
  .cell.filled { background:#16283a; color:#7cf7b2; }
  .cell.sepv { border-right:2px solid #8a8aa6; }
  .cell.sep-h { border-bottom:2px solid #8a8aa6; }
  .cell.hl { background:#25334d; box-shadow:inset 0 0 0 1px #4a6a8a; }
  .cell.flash { background:#b33; color:#fff; animation: flashbg 0.7s ease-in-out infinite alternate; }
  @keyframes flashbg { from { background:#b33; } to { background:#d24a4a; } }
  button { background:linear-gradient(#38385c, #262642); color:#eef0fa; border:1px solid #4c4c6e; border-radius:9px; cursor:pointer; font-family:inherit; font-variant-numeric:tabular-nums; letter-spacing:.01em; box-shadow:0 2px 5px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.09); transition:transform .07s ease, box-shadow .12s ease, filter .12s ease; }
  button:not(:disabled):hover { filter:brightness(1.18); border-color:#63638c; box-shadow:0 3px 9px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.12); }
  button:not(:disabled):active { transform:translateY(2px) scale(.96); box-shadow:0 1px 3px rgba(0,0,0,.55), inset 0 1px 3px rgba(0,0,0,.5); filter:brightness(.94); }
  .numpad { margin-top:14px; display:flex; flex-wrap:nowrap; gap:6px; justify-content:center; align-items:stretch; }
  .numpad button { flex:1 1 0; min-width:0; font-size:clamp(17px, 4.6vw, 23px); font-weight:800; padding:0; min-height:54px; touch-action:manipulation; }
  .actions { margin-top:9px; display:flex; gap:6px; justify-content:center; align-items:stretch; }
  .actions button { flex:1 1 0; min-width:0; min-height:48px; font-size:13px; font-weight:600; padding:0 4px; touch-action:manipulation; }
  .numpad button:disabled, .actions button:disabled { opacity:0.35; text-decoration: line-through; box-shadow:none; }
  .numpad button.active { background:linear-gradient(#2e4a6b, #1e3350); box-shadow:inset 0 0 0 2px #6cf, 0 0 12px rgba(102,204,255,.45); filter:none; }
  .difficulty { margin-top:10px; font-size:14px; display:flex; gap:6px; align-items:center; justify-content:center; }
  .difficulty select { background:#20203a; color:#e8e8f0; border:1px solid #4c4c6e; padding:8px 10px; font-size:14px; border-radius:9px; box-shadow:inset 0 1px 3px rgba(0,0,0,.5); }
  .difficulty select:focus, button:focus-visible, .cell:focus-visible { outline:2px solid #6cf; outline-offset:2px; }
  #status { margin-top:14px; min-height:24px; font-size:15px; font-weight:600; letter-spacing:.02em; white-space:pre-wrap; text-shadow:0 1px 3px rgba(0,0,0,.6); color:#e9ecfa; }
.hs-panel { margin-top:14px; display:none; background:#1c1c30; border:1px solid #3a3a55; border-radius:6px; padding:10px 14px; font-size:13px; text-align:left; }
.hs-row { display:flex; gap:14px; padding:2px 0; color:#c8c8d8; }
.hs-diff { font-weight:bold; color:#9ec9ff; width:52px; }
.hs-rank { width:26px; color:#888; }
.hs-time { font-variant-numeric:tabular-nums; color:#9fff9f; }
.hs-empty { color:#666; }
.hs-clear { margin-top:8px; background:#2a2a40; color:#c8c8d8; border:1px solid #3a3a55; border-radius:4px; padding:4px 10px; cursor:pointer; }
</style>
</head>
<body>
<h2>Sudoku</h2>
<div id="grid"></div>
<div class="numpad">
  <button data-n="1">1</button><button data-n="2">2</button><button data-n="3">3</button>
  <button data-n="4">4</button><button data-n="5">5</button><button data-n="6">6</button>
  <button data-n="7">7</button><button data-n="8">8</button><button data-n="9">9</button>
</div>
<div class="actions">
  <button id="clear">Clear</button>
  <button id="revert" disabled>Revert</button>
  <button id="check">Check</button>
  <button id="solve">Solve</button>
  <button id="new">New</button>
</div>
<div class="difficulty">
  <label for="difficulty">Difficulty:</label>
  <select id="difficulty">
    <option value="easy">Easy</option>
    <option value="medium">Medium</option>
    <option value="hard" selected>Hard</option>
  </select>
</div>
<div class="difficulty">
  <button id="hs-toggle" onclick="toggleScores()">High Scores</button>
</div>
<div id="highscores" class="hs-panel"></div>
<div id="status">Loading...</div>
<script>
var N = 9;
var board = null;
var givens = null;
var puzzleId = 0;
var currentDifficulty = "hard";
var selected = null;
var selectedNum = null;
var flashCells = {};
var grid = document.getElementById("grid");
var startTime = Date.now();
var fillHistory = [];
var HS_KEY = "sudoku_highscores_v1";
var HS_LIMIT = 10;


function pushHistory(r, c, prev) {
  fillHistory.push({ r: r, c: c, prev: prev });
  updateRevertButton();
}

function updateRevertButton() {
  var btn = document.getElementById("revert");
  if (btn) btn.disabled = fillHistory.length === 0;
}

function loadScores() {
  try {
    var raw = localStorage.getItem(HS_KEY);
    return raw ? JSON.parse(raw) : { easy: [], medium: [], hard: [] };
  } catch (e) { return { easy: [], medium: [], hard: [] }; }
}

function saveScores(scores) {
  try { localStorage.setItem(HS_KEY, JSON.stringify(scores)); } catch (e) {}
}

function formatTime(ms) {
  var total = Math.round(ms / 100);
  var s = total % 10;
  var m = Math.floor(total / 10);
  var mm = String(m).padStart(2, "0");
  return mm + "." + s + "s";
}

function recordScore(difficulty, ms) {
  var scores = loadScores();
  if (!scores[difficulty]) scores[difficulty] = [];
  scores[difficulty].push({ time: ms, when: Date.now() });
  scores[difficulty].sort(function (a, b) { return a.time - b.time; });
  scores[difficulty] = scores[difficulty].slice(0, HS_LIMIT);
  saveScores(scores);
}

function renderScores() {
  var panel = document.getElementById("highscores");
  if (!panel) return;
  var scores = loadScores();
  var html = "";
  var order = ["easy", "medium", "hard"];
  var labels = { easy: "Easy", medium: "Medium", hard: "Hard" };
  for (var i = 0; i < order.length; i++) {
    var d = order[i];
    var list = scores[d] || [];
    html += "<div class='hs-row'><span class='hs-diff'>" + labels[d] + "</span><span class='hs-empty'>" + (list.length ? "" : "No times yet") + "</span></div>";
    for (var j = 0; j < list.length; j++) {
      html += "<div class='hs-row'><span class='hs-rank'>" + (j + 1) + ".</span><span class='hs-time'>" + formatTime(list[j].time) + "</span></div>";
    }
  }
  html += "<button id='clear-scores' class='hs-clear'>Clear scores</button>";
  panel.innerHTML = html;
  var cb = document.getElementById("clear-scores");
  if (cb) cb.addEventListener("click", function () {
    saveScores({ easy: [], medium: [], hard: [] });
    renderScores();
  });
}

function toggleScores() {
  var panel = document.getElementById("highscores");
  if (!panel) return;
  var show = panel.style.display === "none";
  panel.style.display = show ? "block" : "none";
  if (show) renderScores();
  var btn = document.getElementById("hs-toggle");
  if (btn) btn.textContent = show ? "Hide High Scores" : "High Scores";
}

function isLegal(b, r, c, v) {
  if (v < 1 || v > 9) return false;
  for (var cc = 0; cc < 9; cc++) if (cc !== c && b[r][cc] === v) return false;
  for (var rr = 0; rr < 9; rr++) if (rr !== r && b[rr][c] === v) return false;
  var br = Math.floor(r/3)*3, bc = Math.floor(c/3)*3;
  for (var rr2 = br; rr2 < br+3; rr2++) for (var cc2 = bc; cc2 < bc+3; cc2++) if ((rr2 !== r || cc2 !== c) && b[rr2][cc2] === v) return false;
  return true;
}

function isValid(b, r, c, v) { return v !== 0 && b[r][c] === 0 && isLegal(b, r, c, v); }

function computeConflicts(b) {
  var out = [];
  for (var r = 0; r < 9; r++) for (var c = 0; c < 9; c++) {
    var v = b[r][c];
    if (v !== 0 && !isLegal(b, r, c, v)) out.push(r + "," + c);
  }
  return out;
}

function flashConflicts(conflicts) {
  flashCells = {};
  conflicts.forEach(function (k) { flashCells[k] = true; });
  render(board, givens);
  setTimeout(function () { flashCells = {}; render(board, givens); }, 700);
}

function render(b, givens) {
  if (!b || !b.length || !b[0]) { grid.innerHTML = ""; return; }
  grid.innerHTML = "";
  for (var r = 0; r < N; r++) {
    for (var c = 0; c < N; c++) {
      var cell = document.createElement("button");
      var isGiven = givens && givens[r] && givens[r][c];
      var cls = "cell" + (isGiven ? " given" : (b[r][c] ? " filled" : "")) + (selected && selected[0] === r && selected[1] === c ? " sel" : "");
      if (c % 3 === 2 && c < 8) cls += " sepv";
      if (r % 3 === 2 && r < 8) cls += " sep-h";
      if (selectedNum != null && b[r][c] === selectedNum) cls += " hl";
      var key = r + "," + c;
      if (flashCells[key]) cls += " flash";
      cell.className = cls;
      cell.textContent = b[r][c] ? String(b[r][c]) : "";
      cell.dataset.r = String(r);
      cell.dataset.c = String(c);
      cell.addEventListener("click", function () {
        var r = parseInt(this.dataset.r, 10);
        var c = parseInt(this.dataset.c, 10);
        selected = [r, c];
        if (board[r][c] !== 0) selectedNum = board[r][c];
        render(board, givens);
        updateNumpadActive();
      });
      grid.appendChild(cell);
    }
  }
}

function updateNumpadDisabled() {
  if (!board || !board.length) return;
  for (var n = 1; n <= 9; n++) {
    var btn = document.querySelector('[data-n="' + n + '"]');
    if (!btn) continue;
    var cnt = 0;
    for (var r = 0; r < 9; r++) for (var c = 0; c < 9; c++) {
      if (board[r][c] === 0 && isValid(board, r, c, n)) cnt++;
    }
    btn.disabled = (cnt === 0);
  }
}

function updateNumpadActive() {
  document.querySelectorAll("[data-n]").forEach(function (btn) {
    var n = parseInt(btn.getAttribute("data-n"), 10);
    btn.classList.toggle("active", selectedNum === n);
  });
}

async function fetchJson(path, body) {
  try {
    var res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    var data = await res.json();
    if (!res.ok) return { error: (data && data.error) || "Request failed (HTTP " + res.status + ")" };
    return data;
  } catch (e) {
    return { error: "Network error — could not reach the server." };
  }
}

function setStatus(text) {
  var el = document.getElementById("status");
  if (el) el.textContent = text;
}

function difficultyLabel(d) {
  return d === "medium" ? "Medium" : d === "hard" ? "Hard" : "Easy";
}

function refresh() {
  render(board, givens);
  updateNumpadDisabled();
  updateNumpadActive();
  var confl = board ? computeConflicts(board) : [];
  if (confl.length > 0) flashConflicts(confl);
}

async function startNewGame(difficulty) {
  currentDifficulty = difficulty;
  startTime = Date.now();
  var s = await fetchJson("/api/new", { difficulty: difficulty });
  if (s.error) { setStatus("Error: " + s.error); return; }
  board = s.board;
  givens = s.givens;
  puzzleId++;
  selected = null;
  selectedNum = null;
  fillHistory = [];
  updateRevertButton();
  document.getElementById("difficulty").value = currentDifficulty;
  refresh();
  setStatus(difficultyLabel(currentDifficulty) + " • Puzzle " + puzzleId);
}

document.querySelectorAll("[data-n]").forEach(function (btn) {
  btn.addEventListener("click", async function () {
    if (selected === null) return;
    var n = parseInt(btn.getAttribute("data-n"), 10);
    var r = selected[0], c = selected[1];
    if (givens && givens[r] && givens[r][c]) return;
    pushHistory(r, c, board[r][c]);
    board[r][c] = n;
    selectedNum = n;
    refresh();
  });
});

document.getElementById("clear").addEventListener("click", async function () {
  if (selected === null) return;
  var r = selected[0], c = selected[1];
  if (givens && givens[r] && givens[r][c]) return;
  if (board[r][c] !== 0) pushHistory(r, c, board[r][c]);
  board[r][c] = 0;
  selectedNum = null;
  refresh();
});

document.getElementById("revert").addEventListener("click", function () {
  if (!fillHistory.length) return;
  var last = fillHistory.pop();
  board[last.r][last.c] = last.prev;
  selected = [last.r, last.c];
  selectedNum = board[last.r][last.c] || null;
  refresh();
  updateRevertButton();
  setStatus(fillHistory.length
    ? "Reverted. " + fillHistory.length + " step" + (fillHistory.length === 1 ? "" : "s") + " remaining."
    : "Back to the starting board.");
});

document.getElementById("check").addEventListener("click", async function () {
  var res = await fetchJson("/api/check", { board: board });
  if (res.error) { setStatus("Error: " + res.error); return; }
  var filled = res.filled || 0;
  var confl = computeConflicts(board);
  if (confl.length) {
    setStatus("Errors: " + (res.conflicts || []).join(" | "));
    flashConflicts(confl);
  } else {
    if (res.won) {
      var ms = Date.now() - startTime;
      recordScore(currentDifficulty, ms);
      setStatus("Solved! " + formatTime(ms));
      renderScores();
    } else {
      setStatus("Board OK. Filled " + filled + "/81.");
    }
  }
});

document.getElementById("solve").addEventListener("click", async function () {
  var res = await fetchJson("/api/solve", { board: board });
  if (res.error) { setStatus("Error: " + res.error); return; }
  var sol = res.solution;
  if (!sol) {
    setStatus("No solution exists for this board.");
    return;
  }
  var lines = [];
  for (var r = 0; r < 9; r++) lines.push(sol[r].join(""));
  setStatus("Solution: " + lines.join(" | "));
});

document.getElementById("new").addEventListener("click", async function () {
  if (!window.confirm("Start a new game? Your current progress will be lost.")) return;
  await startNewGame(currentDifficulty);
});

document.getElementById("difficulty").addEventListener("change", async function () {
  if (this.value === currentDifficulty) return;
  if (!window.confirm("Switch to " + difficultyLabel(this.value) + "? The current puzzle will be discarded.")) {
    this.value = currentDifficulty; // restore the previous selection
    return;
  }
  await startNewGame(this.value);
});

startNewGame(currentDifficulty);
</script>
</body>
</html>
`;

// ---------------------------------------------------------------------------
// HTTP Handler
// ---------------------------------------------------------------------------

function parseBoardBody(body: any): number[][] | null {
  const raw = body ? body.board : undefined;
  if (!Array.isArray(raw) || raw.length !== N) return null;
  const board: number[][] = [];
  for (const row of raw) {
    if (!Array.isArray(row) || row.length !== N) return null;
    const out: number[] = [];
    for (const v of row) {
      if (typeof v === "boolean" || !Number.isInteger(v) || v < 0 || v > 9) return null;
      out.push(v);
    }
    board.push(out);
  }
  return board;
}

function jsonResponse(obj: any, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/" || path === "/index.html") {
      return new Response(HTML_TEMPLATE, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=0, must-revalidate",
        },
      });
    }

    if (path === "/api/new") {
      try {
        const body = await request.json();
        const difficulty = typeof body.difficulty === "string" ? body.difficulty : "easy";
        if (!(difficulty in TARGET_GIVENS)) {
          return jsonResponse({
            ok: false,
            error: `Unknown difficulty "${difficulty}". Expected easy, medium or hard.`,
          }, 400);
        }
        let puzzle: number[][];
        try {
          puzzle = makePuzzle(difficulty);
        } catch (genErr) {
          return jsonResponse({
            ok: false,
            error: "Puzzle generation failed. Please try again.",
          }, 500);
        }
        const givens = puzzle.map((row) => row.map((val) => val !== 0));
        const givensCount = puzzle.flat().filter((v) => v !== 0).length;
        return jsonResponse({ board: puzzle, givens, difficulty, givens_count: givensCount });
      } catch (e) {
        return jsonResponse({
          ok: false,
          error: "Invalid request body. Expected JSON with a difficulty field.",
        }, 400);
      }
    }

    if (path === "/api/check" || path === "/api/solve") {
      try {
        const body = await request.json();
        const board = parseBoardBody(body);
        if (!board) {
          return jsonResponse({
            ok: false,
            error: "Invalid request body. Expected JSON with a board: 9 rows of 9 numbers (0 for empty).",
          }, 400);
        }
        if (path === "/api/check") {
          const filled = board.flat().filter((v) => v !== 0).length;
          return jsonResponse({
            conflicts: conflicts(board),
            won: gameWon(board),
            filled,
          });
        }
        const solution = solveCopy(board);
        return jsonResponse({ solution });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Invalid request body." }, 400);
      }
    }

    return jsonResponse({ ok: false, error: "Not found" }, 404);
  },
};