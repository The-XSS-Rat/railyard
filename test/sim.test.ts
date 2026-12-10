import { describe, expect, it } from 'vitest';
import type { Cell, Color, Grid, Level, PieceId, TrainSpec } from '../src/core/types';
import { emptyGrid, setPiece } from '../src/core/grid';
import { initSim, run, tick, tickWithLimit, toggleSignal } from '../src/core/sim';

function buildGrid(
  width: number,
  height: number,
  pieces: Array<[number, number, PieceId]>,
  stations: Array<[number, number, Color]> = [],
): Grid {
  let grid = emptyGrid(width, height);
  for (const [x, y, piece] of pieces) {
    grid = setPiece(grid, x, y, piece);
  }
  for (const [x, y, color] of stations) {
    grid = patchCell(grid, x, y, { station: color });
  }
  return grid;
}

function patchCell(grid: Grid, x: number, y: number, patch: Partial<Cell>): Grid {
  const index = y * grid.width + x;
  return {
    ...grid,
    cells: grid.cells.map((c, i) => (i === index ? { ...c, ...patch } : c)),
  };
}

function makeLevel(width: number, height: number, trains: TrainSpec[], maxTicks = 100): Level {
  return { id: 't', name: 't', width, height, fixed: [], trains, pieceBudget: 10, maxTicks };
}

describe('initSim', () => {
  it('creates waiting trains at tick 0 and copies the grid', () => {
    const grid = buildGrid(2, 1, [
      [0, 0, 'EW'],
      [1, 0, 'EW'],
    ]);
    const level = makeLevel(2, 1, [
      { id: 't1', color: 'red', x: 0, y: 0, heading: 'E', departTick: 0 },
    ]);
    const s = initSim(level, grid);
    expect(s.tick).toBe(0);
    expect(s.status).toBe('running');
    expect(s.trains[0]?.state).toBe('waiting');
    expect(s.grid).not.toBe(grid);
    expect(s.grid.cells).not.toBe(grid.cells);
  });
});

describe('sim', () => {
  it('straight line arrives at its station', () => {
    const grid = buildGrid(5, 1, [[0, 0, 'EW'], [1, 0, 'EW'], [2, 0, 'EW'], [3, 0, 'EW'], [4, 0, 'EW']], [[4, 0, 'blue']]);
    const level = makeLevel(5, 1, [
      { id: 't1', color: 'blue', x: 0, y: 0, heading: 'E', departTick: 0 },
    ]);
    const end = run(initSim(level, grid), level.maxTicks);
    expect(end.status).toBe('won');
    expect(end.tick).toBe(4);
    expect(end.trains[0]?.state).toBe('arrived');
    expect(end.trains[0]?.x).toBe(4);
  });

  it('derails at the end of the track', () => {
    const grid = buildGrid(3, 1, [[0, 0, 'EW'], [1, 0, 'EW'], [2, 0, 'EW']]);
    const level = makeLevel(3, 1, [
      { id: 't1', color: 'red', x: 0, y: 0, heading: 'E', departTick: 0 },
    ]);
    const end = run(initSim(level, grid), level.maxTicks);
    expect(end.status).toBe('lost');
    expect(end.trains[0]?.state).toBe('crashed');
    expect(end.log.some((m) => m.includes('derailed'))).toBe(true);
  });

  it('head-on trains meeting in one cell both crash', () => {
    const grid = buildGrid(3, 1, [[0, 0, 'EW'], [1, 0, 'EW'], [2, 0, 'EW']]);
    const level = makeLevel(3, 1, [
      { id: 'a', color: 'red', x: 0, y: 0, heading: 'E', departTick: 0 },
      { id: 'b', color: 'blue', x: 2, y: 0, heading: 'W', departTick: 0 },
    ]);
    const end = run(initSim(level, grid), level.maxTicks);
    expect(end.status).toBe('lost');
    expect(end.trains.map((t) => t.state)).toEqual(['crashed', 'crashed']);
  });

  it('trains that swap cells both crash', () => {
    const grid = buildGrid(2, 1, [[0, 0, 'EW'], [1, 0, 'EW']]);
    const level = makeLevel(2, 1, [
      { id: 'a', color: 'red', x: 0, y: 0, heading: 'E', departTick: 0 },
      { id: 'b', color: 'blue', x: 1, y: 0, heading: 'W', departTick: 0 },
    ]);
    const end = tick(initSim(level, grid));
    expect(end.status).toBe('lost');
    expect(end.trains.map((t) => t.state)).toEqual(['crashed', 'crashed']);
  });

  it('a red signal holds a train until it is turned green', () => {
    const grid = buildGrid(4, 1, [[0, 0, 'EW'], [1, 0, 'EW'], [2, 0, 'EW'], [3, 0, 'EW']], [[3, 0, 'blue']]);
    const redGrid = patchCell(grid, 2, 0, { signal: 'red' });
    const level = makeLevel(4, 1, [
      { id: 't1', color: 'blue', x: 0, y: 0, heading: 'E', departTick: 0 },
    ]);
    let s = initSim(level, redGrid);
    s = tick(s);
    s = tick(s);
    s = tick(s);
    expect(s.trains[0]?.x).toBe(1);
    expect(s.trains[0]?.state).toBe('moving');
    expect(s.status).toBe('running');

    s = toggleSignal(s, 2, 0); // red -> green
    expect(s.grid.cells[2]?.signal).toBe('green');
    s = run(s, level.maxTicks);
    expect(s.status).toBe('won');
    expect(s.trains[0]?.x).toBe(3);
  });

  it('departTick delays when a train starts moving', () => {
    const grid = buildGrid(3, 1, [[0, 0, 'EW'], [1, 0, 'EW'], [2, 0, 'EW']], [[2, 0, 'blue']]);
    const level = makeLevel(3, 1, [
      { id: 't1', color: 'blue', x: 0, y: 0, heading: 'E', departTick: 2 },
    ]);
    let s = initSim(level, grid);
    s = tick(s);
    expect(s.trains[0]?.state).toBe('waiting');
    expect(s.trains[0]?.x).toBe(0);
    s = tick(s);
    expect(s.trains[0]?.state).toBe('waiting');
    expect(s.trains[0]?.x).toBe(0);
    s = tick(s);
    expect(s.trains[0]?.state).toBe('moving');
    expect(s.trains[0]?.x).toBe(1);
  });

  it('a curve turns the train to the correct new heading', () => {
    // (0,0) EW -> (1,0) SW curve turns the train south -> (1,1) NS station.
    const grid = buildGrid(
      2,
      2,
      [[0, 0, 'EW'], [1, 0, 'SW'], [1, 1, 'NS']],
      [[1, 1, 'blue']],
    );
    const level = makeLevel(2, 2, [
      { id: 't1', color: 'blue', x: 0, y: 0, heading: 'E', departTick: 0 },
    ]);
    let s = tick(initSim(level, grid));
    expect(s.trains[0]?.x).toBe(1);
    expect(s.trains[0]?.y).toBe(0);
    expect(s.trains[0]?.heading).toBe('S');
    s = run(s, level.maxTicks);
    expect(s.status).toBe('won');
    expect(s.trains[0]?.y).toBe(1);
  });

  it('tickWithLimit ends the game as lost at maxTicks', () => {
    const grid = buildGrid(5, 1, [[0, 0, 'EW'], [1, 0, 'EW'], [2, 0, 'EW'], [3, 0, 'EW'], [4, 0, 'EW']], [[4, 0, 'blue']]);
    const level = makeLevel(5, 1, [
      { id: 't1', color: 'blue', x: 0, y: 0, heading: 'E', departTick: 0 },
    ], 2);
    const end = run(initSim(level, grid), 2);
    expect(end.status).toBe('lost');
    expect(end.tick).toBe(2);
    expect(tickWithLimit(initSim(level, grid), 1).status).toBe('lost');
    // plain tick never applies the time limit
    let s = initSim(level, grid);
    for (let i = 0; i < 3; i++) s = tick(s);
    expect(s.status).toBe('running');
  });

  it('does not mutate the input state', () => {
    const grid = buildGrid(3, 1, [[0, 0, 'EW'], [1, 0, 'EW'], [2, 0, 'EW']], [[2, 0, 'blue']]);
    const level = makeLevel(3, 1, [
      { id: 't1', color: 'blue', x: 0, y: 0, heading: 'E', departTick: 0 },
    ]);
    const original = initSim(level, grid);
    const snapshot = structuredClone(original);
    tick(original);
    tickWithLimit(original, 10);
    run(original, 10);
    toggleSignal(original, 1, 0);
    expect(original).toEqual(snapshot);
    expect(original.trains[0]?.state).toBe('waiting');
    expect(original.tick).toBe(0);
  });
});
