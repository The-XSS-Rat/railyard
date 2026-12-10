// Grid helpers: pure functions over the Grid contract in types.ts.
// No DOM, no Date, no Math.random. Inputs are never mutated.

import { PIECE_IDS, type Cell, type Dir, type Grid, type PieceId } from './types';

/** The edge opposite to `d`. */
export function opposite(d: Dir): Dir {
  switch (d) {
    case 'N':
      return 'S';
    case 'S':
      return 'N';
    case 'E':
      return 'W';
    case 'W':
      return 'E';
  }
}

/** Grid step for leaving a cell through edge `d`. N = (0,-1), E = (1,0), y grows downwards. */
export function delta(d: Dir): { dx: number; dy: number } {
  switch (d) {
    case 'N':
      return { dx: 0, dy: -1 };
    case 'E':
      return { dx: 1, dy: 0 };
    case 'S':
      return { dx: 0, dy: 1 };
    case 'W':
      return { dx: -1, dy: 0 };
  }
}

/** Which pairs of cell edges each piece joins. */
export const PIECE_LINKS: Record<PieceId, Array<[Dir, Dir]>> = {
  NS: [['N', 'S']],
  EW: [['E', 'W']],
  NE: [['N', 'E']],
  ES: [['E', 'S']],
  SW: [['S', 'W']],
  WN: [['W', 'N']],
  X: [
    ['N', 'S'],
    ['E', 'W'],
  ],
};

/**
 * Edge a train leaves through when it enters the piece via edge `entry`,
 * or null when the piece has no link on that edge.
 */
export function exitFor(piece: PieceId, entry: Dir): Dir | null {
  for (const [a, b] of PIECE_LINKS[piece]) {
    if (a === entry) return b;
    if (b === entry) return a;
  }
  return null;
}

/** A width x height grid with every cell empty and not fixed. */
export function emptyGrid(width: number, height: number): Grid {
  const cells: Cell[] = [];
  for (let i = 0; i < width * height; i++) {
    cells.push({ piece: null, fixed: false, station: null, signal: null });
  }
  return { width, height, cells };
}

/** The cell at (x, y), or null when the coordinates are off-grid. */
export function cellAt(grid: Grid, x: number, y: number): Cell | null {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return null;
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) return null;
  return grid.cells[y * grid.width + x] ?? null;
}

/** Returns a new grid with the piece at (x, y) replaced. Throws when off-grid or the cell is fixed. */
export function setPiece(grid: Grid, x: number, y: number, piece: PieceId | null): Grid {
  const cell = cellAt(grid, x, y);
  if (cell === null) {
    throw new RangeError(`setPiece: (${x},${y}) is off-grid`);
  }
  if (cell.fixed) {
    throw new Error(`setPiece: cell (${x},${y}) is fixed`);
  }
  const cells = grid.cells.slice();
  cells[y * grid.width + x] = { ...cell, piece };
  return { ...grid, cells };
}

/** Number of non-fixed cells that hold a piece. */
export function placedCount(grid: Grid): number {
  return grid.cells.filter((c) => !c.fixed && c.piece !== null).length;
}

const PIECE_CYCLE: Array<PieceId | null> = [null, ...PIECE_IDS];

/** Next piece in the player's cycle: null -> NS -> EW -> NE -> ES -> SW -> WN -> X -> null. */
export function nextPiece(p: PieceId | null): PieceId | null {
  const i = PIECE_CYCLE.indexOf(p);
  return PIECE_CYCLE[(i + 1) % PIECE_CYCLE.length] ?? null;
}
