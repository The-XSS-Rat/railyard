// Level parsing and validation. parseLevel throws LevelError with a message of the form
// "<field path>: <problem>", e.g. "trains[1].heading: must be one of N,E,S,W".

import { COLORS, DIRS, PIECE_IDS, type Color, type Dir, type Grid, type Level, type PieceId, type TrainSpec } from './types';
import { emptyGrid, exitFor, opposite } from './grid';

export class LevelError extends Error {}

type FixedSpec = Level['fixed'][number];

const MIN_SIZE = 3;
const MAX_SIZE = 32;
const MAX_TICKS_LIMIT = 10000;

function fail(path: string, problem: string): never {
  throw new LevelError(`${path}: ${problem}`);
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function expectRecord(v: unknown, path: string): Record<string, unknown> {
  if (!isRecord(v)) fail(path, 'must be an object');
  return v;
}

function expectString(v: unknown, path: string): string {
  if (typeof v !== 'string') fail(path, 'must be a string');
  return v;
}

function expectNonEmptyString(v: unknown, path: string): string {
  const s = expectString(v, path);
  if (s.trim() === '') fail(path, 'must not be empty');
  return s;
}

/** Integer in [min, max]; pass max = undefined for no upper bound. */
function expectInt(v: unknown, path: string, min: number, max?: number): number {
  if (typeof v !== 'number' || !Number.isInteger(v)) {
    fail(path, max === undefined ? `must be an integer >= ${min}` : `must be an integer from ${min} to ${max}`);
  }
  if (v < min || (max !== undefined && v > max)) {
    fail(path, max === undefined ? `must be >= ${min}` : `must be from ${min} to ${max}`);
  }
  return v;
}

function expectEnum<T extends string>(v: unknown, path: string, allowed: readonly T[]): T {
  if (typeof v !== 'string' || !(allowed as readonly string[]).includes(v)) {
    fail(path, `must be one of ${allowed.join(',')}`);
  }
  return v as T;
}

function parseFixed(v: unknown, width: number, height: number): FixedSpec[] {
  if (!Array.isArray(v)) fail('fixed', 'must be an array');
  const out: FixedSpec[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < v.length; i++) {
    const p = `fixed[${i}]`;
    const raw = expectRecord(v[i], p);
    const x = expectInt(raw.x, `${p}.x`, 0, width - 1);
    const y = expectInt(raw.y, `${p}.y`, 0, height - 1);
    const key = `${x},${y}`;
    if (seen.has(key)) fail(p, `duplicate cell (${x},${y})`);
    seen.add(key);

    const spec: FixedSpec = { x, y };
    if (raw.piece !== undefined) {
      spec.piece = expectEnum<PieceId>(raw.piece, `${p}.piece`, PIECE_IDS);
    }
    if (raw.station !== undefined) {
      spec.station = expectEnum<Color>(raw.station, `${p}.station`, COLORS);
    }
    if (raw.signal !== undefined) {
      spec.signal = expectEnum<'red' | 'green'>(raw.signal, `${p}.signal`, ['red', 'green']);
    }
    out.push(spec);
  }
  return out;
}

function parseTrains(v: unknown, width: number, height: number, fixed: FixedSpec[]): TrainSpec[] {
  if (!Array.isArray(v)) fail('trains', 'must be an array');
  const out: TrainSpec[] = [];
  const ids = new Set<string>();
  for (let i = 0; i < v.length; i++) {
    const p = `trains[${i}]`;
    const raw = expectRecord(v[i], p);
    const id = expectNonEmptyString(raw.id, `${p}.id`);
    if (ids.has(id)) fail(`${p}.id`, `duplicate train id "${id}"`);
    ids.add(id);

    const color = expectEnum<Color>(raw.color, `${p}.color`, COLORS);
    const x = expectInt(raw.x, `${p}.x`, 0, width - 1);
    const y = expectInt(raw.y, `${p}.y`, 0, height - 1);
    const heading: Dir = expectEnum<Dir>(raw.heading, `${p}.heading`, DIRS);
    const departTick = expectInt(raw.departTick, `${p}.departTick`, 0);

    const spawn = fixed.find((f) => f.x === x && f.y === y);
    const spawnPiece = spawn?.piece;
    if (spawnPiece === undefined) {
      fail(p, `spawn cell (${x},${y}) must be a fixed cell with track`);
    }
    if (exitFor(spawnPiece, opposite(heading)) === null) {
      fail(`${p}.heading`, `must be an exit of the spawn piece ${spawnPiece}`);
    }

    out.push({ id, color, x, y, heading, departTick });
  }
  return out;
}

/** Validates a parsed JSON value as a Level. Throws LevelError naming the offending field. */
export function parseLevel(json: unknown): Level {
  const root = expectRecord(json, 'level');
  const id = expectNonEmptyString(root.id, 'id');
  const name = expectNonEmptyString(root.name, 'name');
  const width = expectInt(root.width, 'width', MIN_SIZE, MAX_SIZE);
  const height = expectInt(root.height, 'height', MIN_SIZE, MAX_SIZE);
  const fixed = parseFixed(root.fixed, width, height);
  const trains = parseTrains(root.trains, width, height, fixed);
  const pieceBudget = expectInt(root.pieceBudget, 'pieceBudget', 0);
  const maxTicks = expectInt(root.maxTicks, 'maxTicks', 1, MAX_TICKS_LIMIT);
  return { id, name, width, height, fixed, trains, pieceBudget, maxTicks };
}

/** Builds the starting grid for a level: fixed cells carry their piece, station and signal. */
export function gridFromLevel(level: Level): Grid {
  const grid = emptyGrid(level.width, level.height);
  for (const f of level.fixed) {
    grid.cells[f.y * level.width + f.x] = {
      piece: f.piece ?? null,
      fixed: true,
      station: f.station ?? null,
      signal: f.signal ?? null,
    };
  }
  return grid;
}
