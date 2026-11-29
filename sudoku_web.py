#!/usr/bin/env python3
"""Sudoku web UI with mouse-friendly clickable grid + 4 UI improvements.

The board lives client-side: `/api/new` returns a fresh puzzle (board +
givens), and `/api/check` / `/api/solve` receive the board as a request body.
Given cells are fixed; user-filled cells are modifiable.
"""

import json
import importlib.util
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse
from pathlib import Path

DASH_DIR = Path("/home/h/RUN/dash")
SUDOKU_PATH = DASH_DIR / "sudoku.py"
if not SUDOKU_PATH.exists():
    # Fall back to sudoku.py sitting next to this file (e.g. the project dir)
    SUDOKU_PATH = Path(__file__).resolve().parent / "sudoku.py"
spec = importlib.util.spec_from_file_location("sudoku", str(SUDOKU_PATH))
sudoku = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sudoku)

HTML = """<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Sudoku</title>
<style>
  body { background:#0f0f1a; color:#e8e8f0; font-family: ui-monospace, monospace; text-align:center; padding:16px; }
  h2 { font-weight:normal; }
  #grid { display:grid; grid-template-columns: repeat(9, 44px); grid-auto-rows: 44px; gap:2px; justify-content:center; margin-top:8px; }
  .cell { width:44px; height:44px; background:#1c1c30; color:#e8e8f0; border:1px solid #3a3a55; font-size:20px; cursor:pointer; box-sizing:border-box; }
  .cell.sel { background:#315; outline:2px solid #6cf; }
  .cell.given { background:#26264a; color:#9ec9ff; cursor:default; }
  .cell.filled { background:#1a2a3a; color:#9fff9f; }
  .cell.sepv { border-right:2px solid #888; }
  .cell.sep-h { border-bottom:2px solid #888; }
  .cell.hl { background:#274; }
  .cell.flash { background:#b33; color:#fff; animation: flashbg 0.7s ease-in-out infinite alternate; }
  @keyframes flashbg { from { background:#b33; } to { background:#c44; } }
  .numpad { margin-top:14px; display:flex; gap:6px; justify-content:center; align-items:center; flex-wrap:wrap; }
  .numpad button { font-size:16px; padding:8px 12px; }
  .numpad button:disabled { opacity:0.35; text-decoration: line-through; }
  .numpad button.active { background:#315; outline:2px solid #6cf; }
  .difficulty { margin-top:10px; font-size:14px; display:flex; gap:6px; align-items:center; justify-content:center; }
  .difficulty select { background:#1c1c30; color:#e8e8f0; border:1px solid #3a3a55; padding:4px 8px; font-size:14px; }
  #status { margin-top:14px; min-height:22px; font-size:14px; white-space:pre; }
</style>
</head>
<body>
<h2>Sudoku</h2>
<div id="grid"></div>
<div class="numpad">
  <button data-n="1">1</button><button data-n="2">2</button><button data-n="3">3</button>
  <button data-n="4">4</button><button data-n="5">5</button><button data-n="6">6</button>
  <button data-n="7">7</button><button data-n="8">8</button><button data-n="9">9</button>
  <button id="clear">Clear</button>
  <button id="check">Check</button>
  <button id="solve">Solve</button>
  <button id="new">New</button>
</div>
<div class="difficulty">
  <label for="difficulty">Difficulty:</label>
  <select id="difficulty">
    <option value="easy">Easy</option>
    <option value="medium">Medium</option>
    <option value="hard">Hard</option>
  </select>
</div>
<div id="status">Loading...</div>
<script>
var N = 9;
var board = null;
var givens = null;
var puzzleIdx = 0;
var currentDifficulty = "easy";
var selected = null;
var selectedNum = null;
var flashCells = {};
var grid = document.getElementById("grid");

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
  render();
  setTimeout(function () { flashCells = {}; render(); }, 700);
}
function render() {
  if (!board || !board.length) { grid.innerHTML = ""; return; }
  grid.innerHTML = "";
  for (var r = 0; r < N; r++) {
    for (var c = 0; c < N; c++) {
      var cell = document.createElement("button");
      var isGiven = givens && givens[r] && givens[r][c];
      var cls = "cell" + (isGiven ? " given" : (board[r][c] ? " filled" : "")) + (selected && selected[0] === r && selected[1] === c ? " sel" : "");
      if (c % 3 === 2 && c < 8) cls += " sepv";
      if (r % 3 === 2 && r < 8) cls += " sep-h";
      if (selectedNum != null && board[r][c] === selectedNum) cls += " hl";
      var key = r + "," + c;
      if (flashCells[key]) cls += " flash";
      cell.className = cls;
      cell.textContent = board[r][c] ? String(board[r][c]) : "";
      cell.dataset.r = String(r);
      cell.dataset.c = String(c);
      cell.addEventListener("click", function () {
        var r = parseInt(this.dataset.r, 10);
        var c = parseInt(this.dataset.c, 10);
        selected = [r, c];
        var isGivenCell = givens && givens[r] && givens[r][c];
        // Clicking a cell that already shows a number highlights every cell
        // with that same number (like selecting it on the numpad below).
        if (board[r][c] !== 0) selectedNum = board[r][c];
        render();
        updateNumpadActive();
      });
      grid.appendChild(cell);
    }
  }
}
function updateNumpadDisabled() {
  if (!board) return;
  for (var n = 1; n <= 9; n++) {
    var btn = document.querySelector('[data-n="' + n + '"]');
    if (!btn) continue;
    var cnt = 0;
    for (var r = 0; r < 9; r++) for (var c = 0; c < 9; c++) {
      if (!(givens && givens[r] && givens[r][c]) && board[r][c] === 0 && isValid(board, r, c, n)) cnt++;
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

async function api(path, body) {
  var res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return res.json();
}

function setStatus(text) {
  var el = document.getElementById("status");
  if (el) el.textContent = text;
}
function difficultyLabel(d) {
  return d === "easy" ? "Easy" : d === "medium" ? "Medium" : "Hard";
}
function isGivenCell(r, c) {
  return givens && givens[r] && givens[r][c];
}

function refresh() {
  render();
  updateNumpadDisabled();
  updateNumpadActive();
  var confl = board ? computeConflicts(board) : [];
  if (confl.length) flashConflicts(confl);
}

async function startNewGame(difficulty) {
  currentDifficulty = difficulty;
  var s = await api("/api/new", { action: "new", difficulty: difficulty });
  if (s.error) { setStatus("Error: " + s.error); return; }
  board = s.board;
  givens = s.givens;
  puzzleIdx++;
  selected = null;
  selectedNum = null;
  document.getElementById("difficulty").value = currentDifficulty;
  refresh();
  setStatus(difficultyLabel(currentDifficulty) + " • Puzzle " + puzzleIdx);
}

document.querySelectorAll("[data-n]").forEach(function (btn) {
  btn.addEventListener("click", async function () {
    if (selected === null) return;
    var n = parseInt(btn.getAttribute("data-n"), 10);
    var r = selected[0], c = selected[1];
    if (isGivenCell(r, c)) return; // given cells are fixed
    board[r][c] = n;
    selectedNum = n;
    refresh();
  });
});

document.getElementById("clear").addEventListener("click", async function () {
  if (selected === null) return;
  var r = selected[0], c = selected[1];
  if (isGivenCell(r, c)) return; // given cells are fixed
  board[r][c] = 0;
  selectedNum = null;
  refresh();
});

document.getElementById("check").addEventListener("click", async function () {
  if (!board) return;
  var res = await api("/api/check", { action: "check", board: board });
  var filled = res.filled || 0;
  var conflicts = res.conflicts || [];
  if (conflicts.length) {
    setStatus("Errors: " + conflicts.join(" | "));
    flashConflicts(conflicts);
  } else {
    setStatus(res.won ? "Solved!" : "Board OK. Filled " + filled + "/81.");
  }
});

document.getElementById("solve").addEventListener("click", async function () {
  if (!board) return;
  var res = await api("/api/solve", { action: "solve", board: board });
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
  await startNewGame(currentDifficulty);
});

document.getElementById("difficulty").addEventListener("change", async function () {
  await startNewGame(this.value);
});

startNewGame(currentDifficulty);
</script>
</body>
</html>"""


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        print("sudoku_web: " + (fmt % args), flush=True)

    def _json(self, code, obj):
        data = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = urlparse(self.path).path
        if path in ("/", "/index.html"):
            data = HTML.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            self._json(404, {"error": "not found"})

    def do_POST(self):
        path = urlparse(self.path).path
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            data = json.loads(raw.decode("utf-8") or "{}")
        except Exception:
            return self._json(400, {"error": "bad json"})

        if path == "/api/new":
            diff = data.get("difficulty", "easy")
            if diff not in sudoku.DIFFICULTY_GIVENS:
                return self._json(400, {
                    "ok": False,
                    "error": "Unknown difficulty \"%s\". Expected easy, medium or hard." % diff,
                })
            puzzle = [row[:] for row in sudoku.get_puzzle(diff)]
            givens = [[puzzle[r][c] != 0 for c in range(9)] for r in range(9)]
            self._json(200, {
                "board": puzzle,
                "givens": givens,
                "difficulty": diff,
                "givens_count": sum(1 for row in puzzle for v in row if v != 0),
            })
        elif path == "/api/check":
            board = self._parse_board(data)
            if board is None:
                return self._json(400, {"ok": False, "error": "Invalid board. Expected 9 rows of 9 numbers (0 for empty)."})
            self._json(200, {
                "conflicts": sudoku.conflicts(board),
                "won": sudoku.game_won(board),
                "filled": sum(1 for row in board for x in row if x != 0),
            })
        elif path == "/api/solve":
            board = self._parse_board(data)
            if board is None:
                return self._json(400, {"ok": False, "error": "Invalid board. Expected 9 rows of 9 numbers (0 for empty)."})
            sol = sudoku.solve_copy(board)
            self._json(200, {"solution": sol})
        else:
            self._json(404, {"error": "unknown action"})

    def _parse_board(self, data):
        raw = data.get("board") if isinstance(data, dict) else None
        if not isinstance(raw, list) or len(raw) != 9:
            return None
        board = []
        for row in raw:
            if not isinstance(row, list) or len(row) != 9:
                return None
            out = []
            for v in row:
                if isinstance(v, bool) or not isinstance(v, int) or not 0 <= v <= 9:
                    return None
                out.append(v)
            board.append(out)
        return board


def main():
    port = 9731
    # Warm the difficulty puzzle pool in the background so "New" is instant.
    threading.Thread(target=sudoku.ensure_pool, daemon=True).start()
    server = ThreadingHTTPServer(("0.0.0.0", port), Handler)
    print("sudoku web on http://0.0.0.0:%d/" % port, flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
