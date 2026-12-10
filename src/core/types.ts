// Railyard core types: the contract every module builds on.
// The core (src/core) is pure and deterministic: no DOM, no Date, no Math.random.

/** Cell edge / travel direction. */
export type Dir = 'N' | 'E' | 'S' | 'W';
export const DIRS: readonly Dir[] = ['N', 'E', 'S', 'W'];

/** Train and station colours. */
export type Color = 'red' | 'blue' | 'yellow' | 'green';
export const COLORS: readonly Color[] = ['red', 'blue', 'yellow', 'green'];

/**
 * Track piece ids. Each piece joins pairs of cell edges:
 *   NS, EW          straight
 *   NE, ES, SW, WN  90-degree curves (named by the two edges they join)
 *   X               crossing: NS and EW, trains go straight through
 */
export type PieceId = 'NS' | 'EW' | 'NE' | 'ES' | 'SW' | 'WN' | 'X';
export const PIECE_IDS: readonly PieceId[] = ['NS', 'EW', 'NE', 'ES', 'SW', 'WN', 'X'];

export interface Cell {
  piece: PieceId | null;
  /** Player may not change this cell (set by the level). */
  fixed: boolean;
  /** A station accepts trains of this colour. Stations sit on track. */
  station: Color | null;
  /** A signal on this cell. When red, trains wait before entering the cell. */
  signal: 'red' | 'green' | null;
}

export interface Grid {
  width: number;
  height: number;
  /** Row-major: cells[y * width + x]. (0,0) is the top-left; y grows downwards (S). */
  cells: Cell[];
}

export interface TrainSpec {
  id: string;
  color: Color;
  /** Spawn cell. Must hold track. */
  x: number;
  y: number;
  /** Direction the train leaves its spawn cell. */
  heading: Dir;
  /** Tick at which the train starts moving (0 = immediately). */
  departTick: number;
}

/** Level file format (levels/*.json). */
export interface Level {
  id: string;
  name: string;
  width: number;
  height: number;
  /** Pre-placed, unchangeable cells. Any field omitted means null. */
  fixed: Array<{ x: number; y: number; piece?: PieceId; station?: Color; signal?: 'red' | 'green' }>;
  trains: TrainSpec[];
  /** Max number of track pieces the player may place (not counting fixed ones). */
  pieceBudget: number;
  /** Simulation stops as lost after this many ticks. */
  maxTicks: number;
}

export type TrainState = 'waiting' | 'moving' | 'arrived' | 'crashed';

export interface Train {
  id: string;
  color: Color;
  x: number;
  y: number;
  /** Edge the train will leave its current cell through on the next move. */
  heading: Dir;
  departTick: number;
  state: TrainState;
}

export type SimStatus = 'running' | 'won' | 'lost';

export interface SimState {
  tick: number;
  grid: Grid;
  trains: Train[];
  status: SimStatus;
  /** Human-readable reasons for crashes or loss, e.g. "t1 derailed at (3,2)". */
  log: string[];
}

/*
 Module contract (who implements what):

 src/core/grid.ts
   export function opposite(d: Dir): Dir
   export function delta(d: Dir): { dx: number; dy: number }          // N = (0,-1), E = (1,0) ...
   export const PIECE_LINKS: Record<PieceId, Array<[Dir, Dir]>>
   export function exitFor(piece: PieceId, entry: Dir): Dir | null   // edge leaving from when entering via `entry`
   export function emptyGrid(width: number, height: number): Grid
   export function cellAt(grid: Grid, x: number, y: number): Cell | null   // null when off-grid
   export function setPiece(grid: Grid, x: number, y: number, piece: PieceId | null): Grid   // returns NEW grid; throws on fixed cell
   export function placedCount(grid: Grid): number                  // non-fixed cells with a piece
   export function nextPiece(p: PieceId | null): PieceId | null     // cycles null -> NS -> EW -> NE -> ES -> SW -> WN -> X -> null

 src/core/level.ts
   export class LevelError extends Error {}
   export function parseLevel(json: unknown): Level                 // validates everything, throws LevelError with a clear message
   export function gridFromLevel(level: Level): Grid

 src/core/sim.ts
   export function initSim(level: Level, grid: Grid): SimState
   export function tick(state: SimState): SimState                  // pure: returns a new state, never mutates input
   export function run(state: SimState, maxTicks: number): SimState // ticks until status !== 'running' or maxTicks reached
   export function toggleSignal(state: SimState, x: number, y: number): SimState

 Tick rules (in this order, each tick):
   1. tick += 1. Trains with state 'waiting' and departTick <= tick-1 become 'moving'.
   2. For every moving train compute its target: (x,y)+delta(heading).
      - Off-grid, or target cell has no piece, or exitFor(piece, opposite(heading)) is null -> train 'crashed' (derailed), log it.
      - Target cell has a red signal -> train stays put this tick (still 'moving').
   3. Move all non-blocked moving trains at once. New heading = exitFor(targetPiece, opposite(oldHeading)).
   4. Collisions: two or more non-arrived trains on the same cell after moving, or two trains that swapped cells -> all of them 'crashed'.
   5. A moving train standing on a station of its own colour -> 'arrived'. Arrived trains are removed from collision checks.
   6. status: 'won' if every train is 'arrived'; 'lost' if any train 'crashed' or tick >= level.maxTicks; else 'running'.
*/
