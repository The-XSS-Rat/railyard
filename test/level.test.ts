import { describe, expect, it } from 'vitest';
import { cellAt, placedCount } from '../src/core/grid';
import { LevelError, gridFromLevel, parseLevel } from '../src/core/level';

function validLevel(): Record<string, unknown> {
  return {
    id: 'level-1',
    name: 'First Line',
    width: 5,
    height: 5,
    fixed: [
      { x: 0, y: 2, piece: 'EW' },
      { x: 4, y: 2, piece: 'EW', station: 'red' },
      { x: 2, y: 0, signal: 'green' },
    ],
    trains: [{ id: 't1', color: 'red', x: 0, y: 2, heading: 'E', departTick: 0 }],
    pieceBudget: 3,
    maxTicks: 100,
  };
}

function withTrains(trains: unknown[]): Record<string, unknown> {
  return { ...validLevel(), trains };
}

function expectLevelError(json: unknown, message: string | RegExp): void {
  let caught: unknown;
  try {
    parseLevel(json);
  } catch (e) {
    caught = e;
  }
  expect(caught).toBeInstanceOf(LevelError);
  if (typeof message === 'string') {
    expect((caught as Error).message).toBe(message);
  } else {
    expect((caught as Error).message).toMatch(message);
  }
}

describe('parseLevel', () => {
  it('accepts a valid level and returns its fields', () => {
    const level = parseLevel(validLevel());
    expect(level.id).toBe('level-1');
    expect(level.name).toBe('First Line');
    expect(level.width).toBe(5);
    expect(level.height).toBe(5);
    expect(level.fixed).toHaveLength(3);
    expect(level.fixed[1]).toEqual({ x: 4, y: 2, piece: 'EW', station: 'red' });
    expect(level.trains).toEqual([{ id: 't1', color: 'red', x: 0, y: 2, heading: 'E', departTick: 0 }]);
    expect(level.pieceBudget).toBe(3);
    expect(level.maxTicks).toBe(100);
  });

  it('accepts a level with no fixed cells that has no trains', () => {
    const json = { ...validLevel(), fixed: [], trains: [] };
    expect(parseLevel(json).trains).toEqual([]);
  });

  it('rejects a non-object root', () => {
    expectLevelError(null, /^level: /);
    expectLevelError([], /^level: /);
    expectLevelError('nope', /^level: /);
  });

  it('names the field when the grid size is out of range', () => {
    expectLevelError({ ...validLevel(), width: 2 }, /^width: /);
    expectLevelError({ ...validLevel(), width: 33 }, /^width: /);
    expectLevelError({ ...validLevel(), height: 2.5 }, /^height: /);
    expectLevelError({ ...validLevel(), height: '5' }, /^height: /);
  });

  it('accepts the grid size bounds 3 and 32', () => {
    expect(() => parseLevel({ ...validLevel(), width: 3, height: 32, trains: [], fixed: [] })).not.toThrow();
  });

  it('validates fixed cells', () => {
    expectLevelError({ ...validLevel(), fixed: [{ x: 5, y: 0 }] }, /^fixed\[0\]\.x: /);
    expectLevelError({ ...validLevel(), fixed: [{ x: 0, y: 0, piece: 'ZZ' }] }, /^fixed\[0\]\.piece: /);
    expectLevelError({ ...validLevel(), fixed: [{ x: 0, y: 0, station: 'pink' }] }, /^fixed\[0\]\.station: /);
    expectLevelError({ ...validLevel(), fixed: [{ x: 0, y: 0, signal: 'amber' }] }, /^fixed\[0\]\.signal: /);
    expectLevelError({ ...validLevel(), fixed: 'nope' }, /^fixed: /);
  });

  it('rejects duplicate fixed cells', () => {
    const json = { ...validLevel(), fixed: [{ x: 1, y: 1, piece: 'NS' }, { x: 1, y: 1, piece: 'EW' }] };
    expectLevelError(json, 'fixed[1]: duplicate cell (1,1)');
  });

  it('reports a bad heading with the exact trains[1] message', () => {
    const json = withTrains([
      { id: 't1', color: 'red', x: 0, y: 2, heading: 'E', departTick: 0 },
      { id: 't2', color: 'blue', x: 0, y: 2, heading: 'Q', departTick: 0 },
    ]);
    expectLevelError(json, 'trains[1].heading: must be one of N,E,S,W');
  });

  it('validates train colour, departTick and id', () => {
    const base = { id: 't1', color: 'red', x: 0, y: 2, heading: 'E', departTick: 0 };
    expectLevelError(withTrains([{ ...base, color: 'pink' }]), /^trains\[0\]\.color: /);
    expectLevelError(withTrains([{ ...base, departTick: -1 }]), /^trains\[0\]\.departTick: /);
    expectLevelError(withTrains([{ ...base, id: '' }]), /^trains\[0\]\.id: /);
  });

  it('rejects duplicate train ids', () => {
    const t = { id: 'same', color: 'red', x: 0, y: 2, heading: 'E', departTick: 0 };
    expectLevelError(withTrains([t, { ...t, color: 'blue' }]), 'trains[1].id: duplicate train id "same"');
  });

  it('requires each train to spawn on a fixed cell with track', () => {
    const notFixed = withTrains([{ id: 't1', color: 'red', x: 1, y: 1, heading: 'E', departTick: 0 }]);
    expectLevelError(notFixed, 'trains[0]: spawn cell (1,1) must be a fixed cell with track');

    const noPiece = withTrains([{ id: 't1', color: 'red', x: 2, y: 0, heading: 'S', departTick: 0 }]);
    expectLevelError(noPiece, 'trains[0]: spawn cell (2,0) must be a fixed cell with track');
  });

  it('requires the train heading to be an exit of its spawn piece', () => {
    const json = withTrains([{ id: 't1', color: 'red', x: 0, y: 2, heading: 'N', departTick: 0 }]);
    expectLevelError(json, 'trains[0].heading: must be an exit of the spawn piece EW');
  });

  it('rejects train coordinates outside the grid', () => {
    const json = withTrains([{ id: 't1', color: 'red', x: 5, y: 2, heading: 'E', departTick: 0 }]);
    expectLevelError(json, /^trains\[0\]\.x: /);
  });

  it('validates pieceBudget and maxTicks ranges', () => {
    expectLevelError({ ...validLevel(), pieceBudget: -1 }, /^pieceBudget: /);
    expectLevelError({ ...validLevel(), maxTicks: 0 }, /^maxTicks: /);
    expectLevelError({ ...validLevel(), maxTicks: 10001 }, /^maxTicks: /);
    expectLevelError({ ...validLevel(), maxTicks: 1.5 }, /^maxTicks: /);
  });
});

describe('parseLevel boundary values', () => {
  it('accepts pieceBudget 0 and maxTicks 1 and 10000', () => {
    expect(parseLevel({ ...validLevel(), pieceBudget: 0 }).pieceBudget).toBe(0);
    expect(parseLevel({ ...validLevel(), maxTicks: 1 }).maxTicks).toBe(1);
    expect(parseLevel({ ...validLevel(), maxTicks: 10000 }).maxTicks).toBe(10000);
  });
});

describe('gridFromLevel', () => {
  it('builds a grid with fixed cells carrying piece, station and signal', () => {
    const grid = gridFromLevel(parseLevel(validLevel()));
    expect(grid.width).toBe(5);
    expect(grid.height).toBe(5);
    expect(grid.cells).toHaveLength(25);

    expect(cellAt(grid, 0, 2)).toEqual({ piece: 'EW', fixed: true, station: null, signal: null });
    expect(cellAt(grid, 4, 2)).toEqual({ piece: 'EW', fixed: true, station: 'red', signal: null });
    expect(cellAt(grid, 2, 0)).toEqual({ piece: null, fixed: true, station: null, signal: 'green' });
    expect(cellAt(grid, 1, 1)).toEqual({ piece: null, fixed: false, station: null, signal: null });
  });

  it('does not count fixed cells as placed pieces', () => {
    const grid = gridFromLevel(parseLevel(validLevel()));
    expect(placedCount(grid)).toBe(0);
  });

  it('does not mutate the level', () => {
    const level = parseLevel(validLevel());
    const snapshot = JSON.stringify(level);
    gridFromLevel(level);
    expect(JSON.stringify(level)).toBe(snapshot);
  });
});
