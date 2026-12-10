import { describe, expect, it } from 'vitest';
import {
  cellAt,
  delta,
  emptyGrid,
  exitFor,
  nextPiece,
  opposite,
  placedCount,
  setPiece,
} from '../src/core/grid';
import type { Grid, PieceId } from '../src/core/types';

describe('opposite', () => {
  it('maps each direction to its opposite and is an involution', () => {
    expect(opposite('N')).toBe('S');
    expect(opposite('S')).toBe('N');
    expect(opposite('E')).toBe('W');
    expect(opposite('W')).toBe('E');
    for (const d of ['N', 'E', 'S', 'W'] as const) {
      expect(opposite(opposite(d))).toBe(d);
    }
  });
});

describe('delta', () => {
  it('uses y-down coordinates', () => {
    expect(delta('N')).toEqual({ dx: 0, dy: -1 });
    expect(delta('E')).toEqual({ dx: 1, dy: 0 });
    expect(delta('S')).toEqual({ dx: 0, dy: 1 });
    expect(delta('W')).toEqual({ dx: -1, dy: 0 });
  });
});

describe('exitFor', () => {
  it('passes straight pieces through', () => {
    expect(exitFor('NS', 'N')).toBe('S');
    expect(exitFor('NS', 'S')).toBe('N');
    expect(exitFor('EW', 'E')).toBe('W');
    expect(exitFor('EW', 'W')).toBe('E');
  });

  it('returns null for an edge the piece does not join', () => {
    expect(exitFor('NS', 'E')).toBeNull();
    expect(exitFor('NE', 'S')).toBeNull();
  });

  it('turns curves in both directions', () => {
    expect(exitFor('NE', 'N')).toBe('E');
    expect(exitFor('NE', 'E')).toBe('N');
    expect(exitFor('ES', 'E')).toBe('S');
    expect(exitFor('ES', 'S')).toBe('E');
    expect(exitFor('SW', 'S')).toBe('W');
    expect(exitFor('SW', 'W')).toBe('S');
    expect(exitFor('WN', 'W')).toBe('N');
    expect(exitFor('WN', 'N')).toBe('W');
  });

  it('lets trains go straight through a crossing on both axes', () => {
    expect(exitFor('X', 'N')).toBe('S');
    expect(exitFor('X', 'S')).toBe('N');
    expect(exitFor('X', 'E')).toBe('W');
    expect(exitFor('X', 'W')).toBe('E');
  });
});

describe('emptyGrid', () => {
  it('builds a width x height grid of blank, unfixed cells in row-major order', () => {
    const g = emptyGrid(4, 3);
    expect(g.width).toBe(4);
    expect(g.height).toBe(3);
    expect(g.cells).toHaveLength(12);
    for (const c of g.cells) {
      expect(c).toEqual({ piece: null, fixed: false, station: null, signal: null });
    }
  });
});

describe('cellAt', () => {
  it('returns the cell at (x, y) using row-major indexing', () => {
    const g = setPiece(emptyGrid(4, 3), 2, 1, 'NS');
    expect(cellAt(g, 2, 1)?.piece).toBe('NS');
    expect(cellAt(g, 1, 2)?.piece).toBeNull();
  });

  it('returns null when off-grid', () => {
    const g = emptyGrid(4, 3);
    expect(cellAt(g, -1, 0)).toBeNull();
    expect(cellAt(g, 0, -1)).toBeNull();
    expect(cellAt(g, 4, 0)).toBeNull();
    expect(cellAt(g, 0, 3)).toBeNull();
    expect(cellAt(g, 1.5, 0)).toBeNull();
  });
});

describe('setPiece', () => {
  it('returns a new grid and leaves the input untouched', () => {
    const before = emptyGrid(3, 3);
    const after = setPiece(before, 1, 1, 'X');
    expect(after).not.toBe(before);
    expect(after.cells).not.toBe(before.cells);
    expect(cellAt(after, 1, 1)?.piece).toBe('X');
    expect(cellAt(before, 1, 1)?.piece).toBeNull();
  });

  it('can clear a piece back to null', () => {
    const g = setPiece(emptyGrid(3, 3), 0, 0, 'EW');
    const cleared = setPiece(g, 0, 0, null);
    expect(cellAt(cleared, 0, 0)?.piece).toBeNull();
    expect(cellAt(g, 0, 0)?.piece).toBe('EW');
  });

  it('throws on a fixed cell', () => {
    const g: Grid = emptyGrid(3, 3);
    g.cells[0] = { piece: 'NS', fixed: true, station: null, signal: null };
    expect(() => setPiece(g, 0, 0, 'EW')).toThrow();
  });

  it('throws when off-grid', () => {
    expect(() => setPiece(emptyGrid(3, 3), 3, 0, 'NS')).toThrow();
  });
});

describe('placedCount', () => {
  it('counts only non-fixed cells that hold a piece', () => {
    let g = emptyGrid(3, 3);
    expect(placedCount(g)).toBe(0);
    g = setPiece(g, 0, 0, 'NS');
    g = setPiece(g, 2, 2, 'X');
    expect(placedCount(g)).toBe(2);
    g.cells[4] = { piece: 'EW', fixed: true, station: null, signal: null };
    expect(placedCount(g)).toBe(2);
  });
});

describe('nextPiece', () => {
  it('cycles null -> NS -> EW -> NE -> ES -> SW -> WN -> X -> null', () => {
    const order: Array<PieceId | null> = ['NS', 'EW', 'NE', 'ES', 'SW', 'WN', 'X', null];
    let p: PieceId | null = null;
    for (const expected of order) {
      p = nextPiece(p);
      expect(p).toBe(expected);
    }
    expect(nextPiece(null)).toBe('NS');
  });
});
