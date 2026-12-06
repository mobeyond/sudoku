# Sudoku — TypeScript Cloudflare Worker

A complete, stateless Sudoku game with MRV backtracking solver, uniqueness-checked puzzle
generation, an interactive mobile-friendly UI, high-score tracking and a Revert history —
deployed as a Cloudflare Worker.

## Features

- **Backtracking solver** — MRV (Minimum Remaining Values) heuristic
- **Puzzle generation** — easy / medium / hard, each puzzle verified to have exactly one solution
- **Interactive UI** — clickable grid, 1–9 number row, clearly separated action row, conflict flashing
- **High scores** — time from starting a new game to a win, top-10 per difficulty (local storage)
- **Revert history** — step back through the last fills/clears, back to the starting board
- **Mobile-first layout** — responsive grid, touch-sized targets, viewport meta
- **Stateless API** — no server-side game state; nothing to expire or reset mid-game

## Architecture

```
├── worker.ts          # Core logic + embedded HTML/JS + FetchEvent handler
├── tsconfig.json      # TypeScript config
├── package.json       # Dependencies & scripts
├── wrangler.toml      # Wrangler config
├── test/              # node --test suite (20 tests)
└── README.md          # This file
```

The game logic and the entire front end ship from a single file (`worker.ts`) served by the
worker; the page loads and plays without any state on the server.

## Quick Start (Local Development)

```bash
npm install
npm test        # run test suite
npm run dev     # wrangler dev (local server)
```

## Deployment

```bash
npx wrangler login
npm run deploy  # wrangler deploy
```

Live at https://<your-subdomain>.workers.dev

## API Endpoints

All endpoints are JSON; only 3 routes exist.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Serves the game page |
| POST | `/api/new` | `{ difficulty }` → fresh unique puzzle `{ board, givens, difficulty, givens_count }` |
| POST | `/api/check` | `{ board }` → `{ conflicts, won, filled }` |
| POST | `/api/solve` | `{ board }` → `{ solution }` |

### Examples

```bash
# Generate a new puzzle (hard)
curl -X POST https://<your-subdomain>.workers.dev/api/new \
  -H "Content-Type: application/json" \
  -d '{"difficulty":"hard"}'

# Check a board
curl -X POST https://<your-subdomain>.workers.dev/api/check \
  -H "Content-Type: application/json" \
  -d '{"board":[[5,3,0,0,7,0,0,0,0], ...]}'

# Solve a board
curl -X POST https://<your-subdomain>.workers.dev/api/solve \
  -H "Content-Type: application/json" \
  -d '{"board":[[5,3,0,0,7,0,0,0,0], ...]}'
```

## Browser API

- **Click cells** to select; **1–9 row** to fill; **Clear** to empty; **Revert** to step back
- **Check** verifies no conflicts (flashes conflicts)
- **Solve** prints the solution in the status line
- **New** starts a new puzzle (asks for confirmation)
- **High Scores** toggles the per-difficulty leaderboard (time from game start to win)
- **Difficulty selector** switches difficulty (asks for confirmation)

## Code Highlights

### MRV solver
Always picks the empty cell with the fewest legal values — fast for any solvable board.

### Uniqueness-checked generation
Cells are removed one at a time while `countSolutions(puzzle, 2) === 1` holds, so generated
puzzles always have exactly one solution.

## Performance

- Solver: typically single-digit ms
- Generation with uniqueness check: typically ~5–20ms per puzzle

## Tests

```bash
npm test
```

Runs the `node --test` suite covering puzzle generation, solving, conflicts, win detection,
and the HTTP handler.

## License

MIT — see [LICENSE](LICENSE).
