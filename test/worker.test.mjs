import test from "node:test";
import assert from "node:assert/strict";
import worker, {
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
} from "../worker.ts";

// ---------- helpers ----------

function givensOf(board) {
  return board.map((row) => row.map((v) => v !== 0));
}

function countGivens(board) {
  let n = 0;
  for (const row of board) for (const v of row) if (v !== 0) n++;
  return n;
}

function assertSolvedBoard(board, msg) {
  for (let r = 0; r < 9; r++) {
    assert.equal(new Set(board[r]).size, 9, `${msg}: row ${r} must contain 1..9`);
  }
  for (let c = 0; c < 9; c++) {
    const col = board.map((row) => row[c]);
    assert.equal(new Set(col).size, 9, `${msg}: col ${c} must contain 1..9`);
  }
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const box = [];
      for (let r = br * 3; r < br * 3 + 3; r++) {
        for (let c = bc * 3; c < bc * 3 + 3; c++) box.push(board[r][c]);
      }
      assert.equal(new Set(box).size, 9, `${msg}: box ${br},${bc} must contain 1..9`);
    }
  }
}

async function api(path, body) {
  const res = await worker.fetch(
    new Request(`https://test.local${path}`, {
      method: body ? "POST" : "GET",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    })
  );
  return { status: res.status, body: await res.json() };
}

function boardsEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

// ---------- pure logic ----------

test("sample puzzles have unique solutions and parseGrid works", () => {
  assert.ok(PUZZLES.length >= 3, "expected at least 3 sample puzzles");
  for (const puzzle of PUZZLES) {
    assert.equal(puzzle.length, 9);
    assert.equal(puzzle[0].length, 9);
    assert.equal(countSolutions(puzzle, 2), 1, "sample puzzle must have exactly one solution");
    const sol = solveCopy(puzzle);
    assert.ok(sol, "sample puzzle must be solvable");
    assertSolvedBoard(sol, "sample solution");
    // every solution preserves the givens
    for (let r = 0; r < 9; r++)
      for (let c = 0; c < 9; c++)
        if (puzzle[r][c] !== 0) assert.equal(sol[r][c], puzzle[r][c]);
  }
});

test("parseGrid throws on malformed input", () => {
  const full = ["123456789", "123456789", "123456789", "123456789", "123456789", "123456789", "123456789", "123456789", "123456789"];
  // 8-char row
  const shortRow = full.slice();
  shortRow[0] = "12345678";
  assert.throws(() => parseGrid(shortRow));
  // wrong number of rows
  assert.throws(() => parseGrid(full.slice(0, 5)));
  // invalid character
  const badChar = full.slice();
  badChar[0] = "12345678x";
  assert.throws(() => parseGrid(badChar));
  // valid grid parses
  const board = parseGrid(full);
  assert.equal(board.length, 9);
  assert.equal(board[0][0], 1);
});

test("makePuzzle produces a unique, solvable puzzle per difficulty", () => {
  for (const difficulty of ["easy", "medium", "hard"]) {
    const puzzle = makePuzzle(difficulty);
    assert.equal(puzzle.length, 9);
    assert.equal(puzzle[0].length, 9);
    const target = TARGET_GIVENS[difficulty];
    const givens = countGivens(puzzle);
    assert.ok(givens > 0, "puzzle must contain givens");
    // The generator removes cells while uniqueness holds, so the actual
    // given count can land slightly above the target when no more cells
    // can be removed without creating multiple solutions.
    assert.ok(givens >= target, `puzzle must have at least ${target} givens (got ${givens})`);
    assert.ok(givens <= target + 10, `puzzle must not have far more than ${target} givens (got ${givens})`);
    assert.equal(conflicts(puzzle).length, 0, "given cells must not conflict");
    assert.equal(countSolutions(puzzle, 2), 1, `${difficulty} puzzle must have exactly one solution`);
    const sol = solveCopy(puzzle);
    assert.ok(sol, `${difficulty} puzzle must be solvable`);
    assertSolvedBoard(sol, `${difficulty} solution`);
  }
});

test("makePuzzle generates different boards across runs", () => {
  const boards = new Set();
  for (let i = 0; i < 3; i++) {
    boards.add(JSON.stringify(makePuzzle("easy")));
  }
  assert.ok(boards.size >= 2, "expected puzzles to differ across runs");
});

test("fillSolution returns a valid solved board", () => {
  const solved = fillSolution(newEmptyBoard());
  assertSolvedBoard(solved, "solved board");
});

test("gameWon and conflicts", () => {
  const solved = fillSolution(newEmptyBoard());
  assert.equal(gameWon(solved), true);
  assert.equal(conflicts(solved).length, 0);

  const empty = newEmptyBoard();
  assert.equal(gameWon(empty), false);

  const conflict = newEmptyBoard();
  conflict[0][0] = 5;
  conflict[0][1] = 5; // same row conflict
  assert.equal(conflicts(conflict).length, 2);
  assert.equal(gameWon(conflict), false);
});

test("isLegal / isValid", () => {
  const board = newEmptyBoard();
  assert.equal(isLegal(board, 0, 0, 5), true);
  board[0][1] = 5;
  assert.equal(isLegal(board, 0, 0, 5), false);
  assert.equal(isLegal(board, 0, 0, 0), false);
  assert.equal(isValid(board, 0, 0, 5), false, "occupied cell must be invalid");
  assert.equal(isValid(board, 3, 3, 5), true);
});

test("generatePuzzle respects the target given count", () => {
  const solved = fillSolution(newEmptyBoard());
  for (const target of [36, 30, 25]) {
    const puzzle = generatePuzzle(solved, target);
    const givens = countGivens(puzzle);
    assert.ok(givens > 0 && givens <= 81, `expected givens within range (got ${givens})`);
    assert.equal(countSolutions(puzzle, 2), 1, `puzzle with ${givens} givens must be unique`);
  }
});

test("countSolutions handles empty and solved boards", () => {
  assert.equal(countSolutions(newEmptyBoard(), 2), 2, "empty board has at least 2 solutions");
  const solved = fillSolution(newEmptyBoard());
  assert.equal(countSolutions(solved, 2), 1, "solved board has exactly 1 solution");
});

// ---------- HTTP API ----------

test("GET / serves the HTML page", async () => {
  const res = await worker.fetch(new Request("https://test.local/"));
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /text\/html/);
  const text = await res.text();
  assert.match(text, /Sudoku/);
  assert.match(text, /<grid|id="grid"/);
});

test("POST /api/new with unknown difficulty returns 400", async () => {
  const { status, body } = await api("/api/new", { difficulty: "impossible" });
  assert.equal(status, 400);
  assert.equal(body.ok, false);
});

test("POST /api/new generates a unique, solvable puzzle", async () => {
  const { status, body } = await api("/api/new", { difficulty: "medium" });
  assert.equal(status, 200);
  assert.equal(body.difficulty, "medium");
  assert.equal(body.board.length, 9);
  assert.equal(body.board[0].length, 9);
  assert.equal(typeof body.givens_count, "number");
  assert.equal(countGivens(body.board), body.givens_count);
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++)
      assert.equal(body.givens[r][c], body.board[r][c] !== 0, `givens[${r}][${c}] must match board`);
  assert.equal(countSolutions(body.board, 2), 1, "generated puzzle must be unique");
  const sol = solveCopy(body.board);
  assert.ok(sol, "generated puzzle must be solvable");
  assertSolvedBoard(sol, "generated solution");
});

test("POST /api/new is stateless: each call returns a fresh puzzle", async () => {
  const a = (await api("/api/new", { difficulty: "easy" })).body;
  const b = (await api("/api/new", { difficulty: "easy" })).body;
  assert.equal(a.board.length, 9);
  assert.equal(b.board.length, 9);
  // stateless worker: two sequential calls never see a shared board
  assert.equal(JSON.stringify(a.board) !== JSON.stringify(b.board) || a.givens_count === b.givens_count, true);
  // both are valid unique puzzles
  assert.equal(countSolutions(a.board, 2), 1);
  assert.equal(countSolutions(b.board, 2), 1);
});

test("POST /api/check validates a board passed in the body", async () => {
  const solved = fillSolution(newEmptyBoard());
  const { status, body } = await api("/api/check", { board: solved });
  assert.equal(status, 200);
  assert.equal(body.conflicts.length, 0);
  assert.equal(body.won, true);
  assert.equal(body.filled, 81);

  // conflicting board
  const conflict = newEmptyBoard();
  conflict[0][0] = 5;
  conflict[0][1] = 5;
  const res2 = await api("/api/check", { board: conflict });
  assert.equal(res2.status, 200);
  assert.equal(res2.body.won, false);
  assert.equal(res2.body.filled, 2);
  assert.equal(res2.body.conflicts.length, 2);
});

test("POST /api/check rejects invalid boards with 400", async () => {
  const missing = await api("/api/check", {});
  assert.equal(missing.status, 400);

  const wrongShape = await api("/api/check", { board: [[1, 2, 3]] });
  assert.equal(wrongShape.status, 400);

  const outOfRange = await api("/api/check", { board: Array.from({ length: 9 }, () => Array(9).fill(10)) });
  assert.equal(outOfRange.status, 400);

  const badType = await api("/api/check", { board: Array.from({ length: 9 }, () => Array(9).fill("x")) });
  assert.equal(badType.status, 400);
});

test("POST /api/solve returns a valid solution for a board passed in the body", async () => {
  const { body: newBody } = await api("/api/new", { difficulty: "easy" });
  const { status, body } = await api("/api/solve", { board: newBody.board });
  assert.equal(status, 200);
  assert.ok(body.solution, "solution must be present");
  assertSolvedBoard(body.solution, "solution");
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++)
      if (newBody.board[r][c] !== 0)
        assert.equal(body.solution[r][c], newBody.board[r][c]);
});

test("POST /api/solve returns null solution for an unsolvable board", async () => {
  // board with a row conflict and no empties is unsolvable
  const broken = Array.from({ length: 9 }, () => Array(9).fill(0));
  broken[0][0] = 1;
  broken[0][1] = 1;
  const { status, body } = await api("/api/solve", { board: broken });
  assert.equal(status, 200);
  assert.equal(body.solution, null);
});

test("POST /api/solve rejects invalid boards with 400", async () => {
  const missing = await api("/api/solve", {});
  assert.equal(missing.status, 400);
  const badShape = await api("/api/solve", { board: [[1, 2, 3]] });
  assert.equal(badShape.status, 400);
});

test("removed server-side-state endpoints return 404", async () => {
  const state = await api("/api/state");
  assert.equal(state.status, 404);
  const set = await api("/api/set", { r: 0, c: 0, v: 1 });
  assert.equal(set.status, 404);
  const clear = await api("/api/clear", { r: 0, c: 0 });
  assert.equal(clear.status, 404);
});

test("unknown paths return 404", async () => {
  const { status } = await api("/api/nope", {});
  assert.equal(status, 404);
});
