// Train simulation: pure, deterministic, never mutates its inputs.
// Implements the six tick rules documented in types.ts.

import type { Grid, Level, SimState, SimStatus, Train } from './types';
import { cellAt, delta, exitFor, opposite } from './grid';

interface Moved {
  train: Train;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

/** Fresh simulation state from a level and its (player-built) grid. The inputs are copied, not shared. */
export function initSim(level: Level, grid: Grid): SimState {
  const gridCopy: Grid = {
    width: grid.width,
    height: grid.height,
    cells: grid.cells.map((c) => ({ ...c })),
  };
  const trains: Train[] = level.trains.map((spec) => ({
    id: spec.id,
    color: spec.color,
    x: spec.x,
    y: spec.y,
    heading: spec.heading,
    departTick: spec.departTick,
    state: 'waiting',
  }));
  return { tick: 0, grid: gridCopy, trains, status: 'running', log: [] };
}

/**
 * Advances one tick without a time limit. Returns a new state.
 * A state whose status is no longer 'running' is returned unchanged.
 * Use tickWithLimit or run to apply the level's maxTicks.
 */
export function tick(state: SimState): SimState {
  return step(state, null);
}

/** Advances one tick and applies rule 6 with the level's maxTicks. Returns a new state. */
export function tickWithLimit(state: SimState, maxTicks: number): SimState {
  return step(state, maxTicks);
}

/** Ticks until status is no longer 'running'. Stops as lost once tick >= maxTicks. */
export function run(state: SimState, maxTicks: number): SimState {
  let s = state;
  while (s.status === 'running') {
    s = tickWithLimit(s, maxTicks);
  }
  return s;
}

/**
 * Cycles the signal on (x, y): none -> red -> green -> none.
 * Returns the state unchanged when the cell is off-grid or fixed.
 */
export function toggleSignal(state: SimState, x: number, y: number): SimState {
  const cell = cellAt(state.grid, x, y);
  if (cell === null || cell.fixed) return state;
  const next: 'red' | 'green' | null =
    cell.signal === null ? 'red' : cell.signal === 'red' ? 'green' : null;
  const index = y * state.grid.width + x;
  const cells = state.grid.cells.map((c, i) => (i === index ? { ...c, signal: next } : c));
  return { ...state, grid: { ...state.grid, cells } };
}

function step(state: SimState, maxTicks: number | null): SimState {
  if (state.status !== 'running') return state;

  const grid = state.grid;
  const log = state.log.slice();
  const nextTick = state.tick + 1;
  // Copy every train so the input state is never touched.
  const trains: Train[] = state.trains.map((t) => ({ ...t }));

  // Rule 1: waiting trains whose departTick <= tick-1 start moving.
  for (const t of trains) {
    if (t.state === 'waiting' && t.departTick <= nextTick - 1) {
      t.state = 'moving';
    }
  }

  // Rule 2 and 3: compute targets, derail or block, then move all free trains at once.
  const moved: Moved[] = [];
  for (const t of trains) {
    if (t.state !== 'moving') continue;
    const d = delta(t.heading);
    const tx = t.x + d.dx;
    const ty = t.y + d.dy;
    const target = cellAt(grid, tx, ty);
    const piece = target?.piece ?? null;
    const exit = piece === null ? null : exitFor(piece, opposite(t.heading));
    if (target === null || piece === null || exit === null) {
      t.state = 'crashed';
      log.push(`${t.id} derailed at (${tx},${ty})`);
      continue;
    }
    if (target.signal === 'red') continue; // held at red, stays put and still moving
    moved.push({ train: t, fromX: t.x, fromY: t.y, toX: tx, toY: ty });
    t.x = tx;
    t.y = ty;
    t.heading = exit;
  }

  // Rule 4a: swap collisions between two trains that exchanged cells this tick.
  for (let i = 0; i < moved.length; i++) {
    for (let j = i + 1; j < moved.length; j++) {
      const a = moved[i];
      const b = moved[j];
      if (a === undefined || b === undefined) continue;
      const swapped =
        a.fromX === b.toX && a.fromY === b.toY && b.fromX === a.toX && b.fromY === a.toY;
      if (swapped) {
        a.train.state = 'crashed';
        b.train.state = 'crashed';
        log.push(
          `${a.train.id} and ${b.train.id} crashed swapping through each other at (${a.toX},${a.toY})`,
        );
      }
    }
  }

  // Rule 4b: two or more non-arrived trains on one cell -> all of them crash.
  // Waiting trains count as sitting on their spawn cell.
  const byCell = new Map<string, Train[]>();
  for (const t of trains) {
    if (t.state === 'arrived') continue;
    const key = `${t.x},${t.y}`;
    const group = byCell.get(key);
    if (group === undefined) byCell.set(key, [t]);
    else group.push(t);
  }
  for (const [key, group] of byCell) {
    if (group.length < 2) continue;
    if (group.every((t) => t.state === 'crashed')) continue; // already reported
    for (const t of group) t.state = 'crashed';
    const ids = group.map((t) => t.id).join(', ');
    log.push(`${ids} collided at (${key})`);
  }

  // Rule 5: a train still moving that stands on a station of its own colour arrives.
  for (const t of trains) {
    if (t.state !== 'moving') continue;
    if (cellAt(grid, t.x, t.y)?.station === t.color) {
      t.state = 'arrived';
    }
  }

  // Rule 6: status.
  let status: SimStatus = 'running';
  const allArrived = trains.length > 0 && trains.every((t) => t.state === 'arrived');
  const anyCrashed = trains.some((t) => t.state === 'crashed');
  if (allArrived) {
    status = 'won';
  } else if (anyCrashed) {
    status = 'lost';
  } else if (maxTicks !== null && nextTick >= maxTicks) {
    status = 'lost';
    log.push(`out of time at tick ${nextTick}`);
  }

  return { tick: nextTick, grid, trains, status, log };
}
