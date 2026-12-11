# Sudoku — TypeScript Cloudflare Worker

A complete, stateless Sudoku game with MRV backtracking solver, uniqueness-checked puzzle
generation, an interactive mobile-friendly UI, high-score tracking and a Revert history —
deployed as a Cloudflare Worker.

## Screenshot

![Sudoku game board](assets/screenshot.png)

## Description

A 9×9 Sudoku: a fresh unique puzzle is generated for the chosen difficulty, you fill in the
grid cell by cell (or use Solve), and the worker verifies conflicts and win. Everything runs
in the browser — the worker is stateless and serves the page and three JSON endpoints.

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

The deployed URL is your own `*.workers.dev` subdomain from the deploy output
(kept out of this file on purpose — see the note below).

## API Endpoints

All endpoints are JSON; only 3 routes exist.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Serves the game page |
| POST | `/api/new` | `{ difficulty }` → fresh unique puzzle `{ board, givens, difficulty, givens_count }` |
| POST | `/api/check` | `{ board }` → `{ conflicts, won, filled }` |
| POST | `/api/solve` | `{ board }` → `{ solution }` |

### Examples

Set your own worker URL once, then the examples work as-is:

```bash
export WORKER="https://<your-subdomain>.workers.dev"

# Generate a new puzzle (hard)
curl -X POST "$WORKER/api/new" \
  -H "Content-Type: application/json" \
  -d '{"difficulty":"hard"}'

# Check a board
curl -X POST "$WORKER/api/check" \
  -H "Content-Type: application/json" \
  -d '{"board":[[5,3,0,0,7,0,0,0,0], ...]}'

# Solve a board
curl -X POST "$WORKER/api/solve" \
  -H "Content-Type: application/json" \
  -d '{"board":[[5,3,0,0,7,0,0,0,0], ...]}'
```

> The live hostname is intentionally not committed here. Anyone who deploys
> this worker gets their own `*.workers.dev` URL; keeping it out of the repo
> avoids advertising the deployed endpoint (and its Cloudflare subdomain) to
> crawlers and scanners.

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
