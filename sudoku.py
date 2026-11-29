#!/usr/bin/env python3
"""Simple terminal-based Sudoku game with a backtracking solver.

Features:
  - Backtracking Sudoku solver
  - A small set of valid sample puzzles
  - On-demand generation of unique-solution puzzles at selectable difficulties
  - Simple text UI: set / clear / check / solve / new / list / difficulty / quit

Run with: python3 sudoku.py
"""

import random
import threading
N = 9
BOX = 3
BAND_STARTS = (2, 5, 8)  # 0-based row indices where a band of 3 starts


def new_empty_board():
    return [[0] * N for _ in range(N)]


# ---------------------------------------------------------------------------
# Board helpers
# ---------------------------------------------------------------------------

def is_legal(board, row, col, val):
    """Check whether `val` at (row, col) conflicts with anything else on the board."""
    if val < 1 or val > N:
        return False
    if any(c != col and board[row][c] == val for c in range(N)):
        return False
    if any(r != row and board[r][col] == val for r in range(N)):
        return False
    br, bc = row - row % BOX, col - col % BOX
    for r in range(br, br + BOX):
        for c in range(bc, bc + BOX):
            if (r, c) != (row, col) and board[r][c] == val:
                return False
    return True


def is_valid(board, row, col, val):
    """Check whether a move placing `val` at (row, col) is legal (cell must be empty)."""
    return val != 0 and board[row][col] == 0 and is_legal(board, row, col, val)


def conflicts(board):
    """Return a list of conflict descriptions (empty if the board is valid)."""
    msgs = []
    for r in range(N):
        for c in range(N):
            v = board[r][c]
            if v != 0 and not is_legal(board, r, c, v):
                msgs.append(
                    f"Conflict at row {r + 1}, column {c + 1}: {v} is invalid or duplicated"
                )
    return msgs


def game_won(board):
    return not conflicts(board) and all(
        board[r][c] != 0 for r in range(N) for c in range(N)
    )


# ---------------------------------------------------------------------------
# Backtracking solver
# ---------------------------------------------------------------------------

def solve_copy(board):
    """Return a new solved board (original untouched), or None if unsolvable."""
    work = [row[:] for row in board]

    def backtrack():
        best_r = best_c = -1
        best_cands = None
        for r in range(N):
            for c in range(N):
                if work[r][c] == 0:
                    cands = [v for v in range(1, N + 1) if is_valid(work, r, c, v)]
                    if not cands:
                        return False  # dead end
                    if best_cands is None or len(cands) < len(best_cands):
                        best_r, best_c, best_cands = r, c, cands
        if best_cands is None:
            return True  # no empty cells remain -> solved
        r, c = best_r, best_c
        for v in best_cands:
            work[r][c] = v
            if backtrack():
                return True
            work[r][c] = 0
        return False

    return work if backtrack() else None


def count_solutions(board, limit=2):
    """Count solutions up to `limit` (used to validate sample puzzles)."""
    work = [row[:] for row in board]
    count = 0

    def backtrack():
        nonlocal count
        if count >= limit:
            return
        best_r = best_c = -1
        best_cands = None
        for r in range(N):
            for c in range(N):
                if work[r][c] == 0:
                    cands = [v for v in range(1, N + 1) if is_valid(work, r, c, v)]
                    if not cands:
                        return  # dead end
                    if best_cands is None or len(cands) < len(best_cands):
                        best_r, best_c, best_cands = r, c, cands
        if best_cands is None:
            count += 1  # solved
            return
        r, c = best_r, best_c
        for v in best_cands:
            work[r][c] = v
            backtrack()
            work[r][c] = 0
            if count >= limit:
                return

    backtrack()
    return count


# ---------------------------------------------------------------------------
# Sample puzzles (each verified to have exactly one solution)
# ---------------------------------------------------------------------------

SAMPLE_GRIDS = [
    # Classic Wikipedia puzzle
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
    # Generated puzzle (verified unique solution)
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
    # Generated puzzle (verified unique solution)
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
]


def parse_grid(rows):
    """Convert a list of 9 numeric strings into a 9x9 int board (0 = empty)."""
    board = []
    for row in rows:
        vals = []
        for ch in row:
            vals.append(int(ch) if ch.isdigit() else 0)
        if len(vals) != N:
            raise ValueError(f"Each row must have {N} characters: {row!r}")
        board.append(vals)
    return board


def get_sample_boards():
    return [parse_grid(g) for g in SAMPLE_GRIDS]


SAMPLE_PUZZLES = get_sample_boards()  # parsed 9x9 int boards


# ---------------------------------------------------------------------------
# Puzzle generation (difficulty)
# ---------------------------------------------------------------------------

# Target number of given (clue) cells per difficulty. Fewer clues => harder.
# The generator removes as many cells as possible while keeping exactly one
# solution, stopping at the target. Actual clue counts may land a bit higher
# when no more cells can be removed without creating multiple solutions.
DIFFICULTY_GIVENS = {
    "easy": 36,
    "medium": 30,
    "hard": 25,
}

# How many puzzles to cache per difficulty so "new" has variety without
# regenerating on every press.
POOL_SIZE = 4

# Per-difficulty cached pools + rotation index, guarded for the web server's
# background generation / concurrent requests.
_POOL = {d: [] for d in DIFFICULTY_GIVENS}
_POOL_INDEX = {d: 0 for d in DIFFICULTY_GIVENS}
_POOL_LOCK = threading.Lock()


def fill_solution(board):
    """Fill every empty cell of `board` into a complete, valid solution."""
    work = [row[:] for row in board]

    def find_empty():
        for r in range(N):
            for c in range(N):
                if work[r][c] == 0:
                    return r, c
        return None

    def backtrack():
        pos = find_empty()
        if pos is None:
            return True
        r, c = pos
        vals = list(range(1, N + 1))
        random.shuffle(vals)
        for v in vals:
            if is_legal(work, r, c, v):
                work[r][c] = v
                if backtrack():
                    return True
                work[r][c] = 0
        return False

    backtrack()
    return work


def generate_puzzle(solved, target_clues):
    """Carve a puzzle out of a full `solved` board by removing cells while
    keeping exactly one solution, down to ~`target_clues` givens."""
    work = [row[:] for row in solved]
    cells = [(r, c) for r in range(N) for c in range(N)]
    random.shuffle(cells)
    clues = 81
    for (r, c) in cells:
        if clues <= target_clues:
            break
        saved = work[r][c]
        work[r][c] = 0
        if count_solutions(work, limit=2) == 1:
            clues -= 1
        else:
            work[r][c] = saved
    return work


def make_puzzle(difficulty):
    """Generate one fresh puzzle of the given difficulty."""
    target = DIFFICULTY_GIVENS.get(difficulty, DIFFICULTY_GIVENS["easy"])
    solved = fill_solution(new_empty_board())
    return generate_puzzle(solved, target)


def ensure_pool(size=POOL_SIZE):
    """Generate and cache `size` puzzles per difficulty. Safe to call once at
    startup (e.g. from a background thread in the web server)."""
    with _POOL_LOCK:
        for difficulty, givens in DIFFICULTY_GIVENS.items():
            _POOL[difficulty] = [make_puzzle(difficulty) for _ in range(size)]
            _POOL_INDEX[difficulty] = 0


def get_puzzle(difficulty):
    """Return the next puzzle of `difficulty`, cycling the cached pool.
    Generates the pool lazily on first use."""
    with _POOL_LOCK:
        if not _POOL[difficulty]:
            # Inline pool generation here (do NOT call ensure_pool()): that
            # would re-acquire the same non-reentrant lock we already hold and
            # deadlock.
            for d, givens in DIFFICULTY_GIVENS.items():
                _POOL[d] = [make_puzzle(d) for _ in range(POOL_SIZE)]
                _POOL_INDEX[d] = 0
        idx = _POOL_INDEX[difficulty] % len(_POOL[difficulty])
        _POOL_INDEX[difficulty] = idx + 1
        return _POOL[difficulty][idx]


# ---------------------------------------------------------------------------
# Rendering
# ---------------------------------------------------------------------------

def format_board(board):
    lines = []
    header_cells = [f"{i:>2}" for i in range(1, N + 1)]
    lines.append(f"{'':>2} " + " ".join(header_cells))
    for r in range(N):
        cells = [f"{board[r][c]:>2}" if board[r][c] else " ." for c in range(N)]
        lines.append(f"{r + 1:>2} " + " ".join(cells))
        if r in BAND_STARTS and r != N - 1:
            lines.append(f"{'':>2} " + " ".join(["---"] * N))
    return lines


# ---------------------------------------------------------------------------
# Game loop
# ---------------------------------------------------------------------------

def main():
    num_puzzles = len(SAMPLE_PUZZLES)
    puzzle_idx = 0
    difficulty = "easy"
    board = [row[:] for row in get_puzzle(difficulty)]

    print("\n" + "=" * 40)
    print("  S U D O K U")
    print("=" * 40)
    print("Commands: set <row> <col> <val> | clear <row> <col> | check | solve | new | list | difficulty | quit")
    print(f"Difficulty: {difficulty}  (new cycles generated puzzles of this difficulty)")

    while True:
        print()
        for line in format_board(board):
            print(line)
        if game_won(board):
            print("\n🎉 Congratulations, you solved it!")
            break

        print("> ", end="")
        try:
            cmd_line = input()
        except (EOFError, KeyboardInterrupt):
            print("\nThanks for playing!")
            break
        parts = cmd_line.strip().lower().split()
        if not parts:
            continue
        cmd = parts[0]

        if cmd in ("quit", "exit", "q"):
            print("Thanks for playing!")
            break

        elif cmd == "new":
            board = [row[:] for row in get_puzzle(difficulty)]
            print(f"\nLoaded a new {difficulty} puzzle. Good luck!")

        elif cmd == "list":
            for i, p in enumerate(SAMPLE_PUZZLES, 1):
                sol = solve_copy(p)
                n_sol = count_solutions(p, limit=2)
                status = "OK (unique solution)" if sol is not None and n_sol == 1 else "INVALID"
                givens = sum(1 for row in p for v in row if v != 0)
                print(f"  Puzzle {i}: {status} - {givens} given cells")
            print(f"\nGenerated puzzles: difficulty = {difficulty} "
                  f"({DIFFICULTY_GIVENS.get(difficulty, '?')} clue target)")

        elif cmd == "solve":
            sol = solve_copy(board)
            if sol is None:
                print("No solution exists for this board!")
            else:
                print("\nSolution:")
                for line in format_board(sol):
                    print(line)

        elif cmd == "check":
            bad = conflicts(board)
            if bad:
                print("\n".join(bad))
                print("Board has errors - fix them!")
            elif game_won(board):
                print("\n🎉 Congratulations, you solved it!")
                break
            else:
                filled = sum(1 for row in board for v in row if v != 0)
                print(f"Board OK. {filled}/81 cells filled.")

        elif cmd == "clear":
            if len(parts) < 3:
                print("Usage: clear <row> <col>")
                continue
            try:
                r, c = int(parts[1]) - 1, int(parts[2]) - 1
            except ValueError:
                print("Row/col must be integers.")
                continue
            if 0 <= r < 9 and 0 <= c < 9:
                board[r][c] = 0
                print(f"Cleared ({r + 1},{c + 1}).")
            else:
                print("Row/col must be 1-9.")

        elif cmd == "set":
            if len(parts) < 4:
                print("Usage: set <row> <col> <val>")
                continue
            try:
                r, c, v = int(parts[1]) - 1, int(parts[2]) - 1, int(parts[3])
            except ValueError:
                print("Row, col, val must be integers.")
                continue
            if not (0 <= r < 9 and 0 <= c < 9 and (v == 0 or 1 <= v <= 9)):
                print("Row/col must be 1-9 and val must be 0-9.")
                continue
            if v == 0:
                board[r][c] = 0
                print("Cell cleared.")
            elif is_valid(board, r, c, v):
                board[r][c] = v
                print(f"Placed {v} at ({r + 1},{c + 1}).")
            else:
                print(f"Invalid move: cannot place {v} at ({r + 1},{c + 1}).")

        elif cmd == "difficulty":
            if len(parts) < 2 or parts[1] not in DIFFICULTY_GIVENS:
                print(f"Usage: difficulty <easy|medium|hard>  (current: {difficulty})")
            else:
                difficulty = parts[1]
                board = [row[:] for row in get_puzzle(difficulty)]
                print(f"Difficulty set to {difficulty}. Loaded a new puzzle.")

        else:
            print("Unknown command. Try: set, clear, check, solve, new, list, difficulty, quit")


if __name__ == "__main__":
    main()
