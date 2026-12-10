// Every shipped level must parse and be solvable with the solution in docs/level-format.md.
import { describe, expect, it } from 'vitest';
import { placedCount, setPiece } from '../src/core/grid';
import { gridFromLevel, parseLevel } from '../src/core/level';
import { initSim, run } from '../src/core/sim';
import type { PieceId } from '../src/core/types';

// Same loader the game uses (src/main.ts), so no Node types are needed.
const RAW = import.meta.glob('../levels/*.json', { eager: true, import: 'default' });

interface Solution {
  pieces: Array<[number, number, PieceId]>;
  /** Tick at which the level is won, as documented. */
  wonAt: number;
}

/** Intended solutions, kept in sync with "Starter level solutions" in docs/level-format.md. */
const SOLUTIONS: Record<string, Solution> = {
  '001-first-line': { pieces: [[3, 2, 'EW'], [4, 2, 'EW']], wonAt: 7 },
  '002-the-bend': { pieces: [[1, 1, 'SW'], [1, 3, 'NE']], wonAt: 6 },
  '003-crossing': { pieces: [[4, 3, 'X']], wonAt: 9 },
};

const files = Object.keys(RAW).map((p) => p.slice(p.lastIndexOf('/') + 1)).sort();

function load(file: string) {
  return parseLevel(RAW[`../levels/${file}`]);
}

describe('shipped levels', () => {
  it('there is at least one level and every level has a documented solution', () => {
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      expect(Object.keys(SOLUTIONS), `missing solution for ${file}`).toContain(file.replace(/\.json$/, ''));
    }
  });

  for (const file of files) {
    describe(file, () => {
      it('parses and its id matches the file name', () => {
        const level = load(file);
        expect(level.id).toBe(file.replace(/\.json$/, ''));
      });

      it('the documented solution wins within budget and time', () => {
        const level = load(file);
        const solution = SOLUTIONS[level.id];
        if (solution === undefined) throw new Error(`no solution for ${level.id}`);

        let grid = gridFromLevel(level);
        for (const [x, y, piece] of solution.pieces) grid = setPiece(grid, x, y, piece);
        expect(placedCount(grid)).toBeLessThanOrEqual(level.pieceBudget);

        const end = run(initSim(level, grid), level.maxTicks);
        expect(end.status, end.log.join('; ')).toBe('won');
        expect(end.tick).toBe(solution.wonAt);
      });

      it('is not already solved with no pieces placed', () => {
        const level = load(file);
        const end = run(initSim(level, gridFromLevel(level)), level.maxTicks);
        expect(end.status).toBe('lost');
      });
    });
  }
});
