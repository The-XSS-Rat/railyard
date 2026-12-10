# Railyard

Railyard is a train-network puzzle game for the browser. Lay track and signals, then route every train to a station of its colour without a crash.

## Quick start

Requires Node.js 24 or newer.

```bash
npm install
npm run dev      # start the dev server
npm test         # run the Vitest suite
npm run build    # typecheck and build to dist/
```

## How to play

- Each level is a grid with fixed track, stations, and one or more trains.
- Place track pieces (straights, curves, and crossings) on the empty cells, up to the level's piece budget.
- Left-click an empty cell to cycle track pieces, right-click to clear, shift-click to cycle a signal.
- Press play and watch the trains move one cell per tick.
- A train that leaves the track, or shares a cell with another train, crashes and the level is lost.
- A train that reaches a station of its own colour arrives and stops.
- Signals can be set to red to hold a train before a cell.
- Win by getting every train home before the tick limit.

## Project layout

```
src/core/     pure game logic: grid, level parsing, simulation
src/main.ts   browser entry: level picker, editor, play controls
src/render/   canvas renderer and theme
test/         Vitest suites for the core
levels/       level files (JSON), see docs/level-format.md
docs/         level format and design notes
.github/      CI and GitHub Pages workflows
```

## Design rule: the core is pure

Everything under `src/core/` must be pure and deterministic:

- no DOM, no `Date`, no `Math.random`;
- never mutate inputs, return new state instead.

This keeps the simulation testable, replayable, and usable from a solver. Rendering and input belong outside the core.

## Roadmap and contributing

- See [ROADMAP.md](ROADMAP.md) for the plan.
- See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, tests, and how to add a level.
- Level format: [docs/level-format.md](docs/level-format.md).

## Licence

MIT. See [LICENSE](LICENSE).
