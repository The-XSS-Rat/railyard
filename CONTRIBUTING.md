# Contributing to Railyard

Thanks for helping build Railyard. This guide covers setup, tests, and the rules for changes.

## Setup

Requires Node.js 24 or newer.

```bash
npm install
npm run dev
```

## Run the checks

```bash
npm run typecheck   # strict TypeScript, no emit
npm test            # Vitest
npm run build       # typecheck, then build to dist/
```

CI runs typecheck, tests, and build on every push and pull request. Please make sure all three pass locally before opening a pull request.

## Keep the core pure

Code under `src/core/` must stay pure and deterministic:

- no DOM access, no `Date`, no `Math.random`;
- never mutate inputs, return new state instead;
- handle `undefined` from indexed access (the project uses `noUncheckedIndexedAccess`).

Rendering, input, and UI code live outside `src/core/`.

## Add a level

1. Create `levels/NNN-short-name.json` using the next free number. Follow the format in [docs/level-format.md](docs/level-format.md).
2. Solve the level by hand on paper using the tick rules, and confirm the `pieceBudget` is enough.
3. Set `maxTicks` generously.
4. Describe the intended solution under "Starter level solutions" in `docs/level-format.md`, or add a similar section for your level.
5. Make sure `parseLevel` accepts the file, and add or update a test if the level exercises a new rule.

## Pull requests

- Keep each pull request focused on one change.
- Describe what changed and how you tested it.
- Do not commit secrets, local configuration, or generated output such as `dist/`.

## Licence

By contributing, you agree that your contributions are released under the MIT licence in [LICENSE](LICENSE).
