import './style.css';
import { cellAt, nextPiece, placedCount, setPiece } from './core/grid';
import { gridFromLevel, parseLevel } from './core/level';
import { initSim, tickWithLimit, toggleSignal } from './core/sim';
import type { Level, PieceId, SimState } from './core/types';
import { BoardRenderer } from './render/canvas';
import type { BoardView } from './render/canvas';

const TICK_MS = 400;

const rawLevels = import.meta.glob('../levels/*.json', { eager: true, import: 'default' });

function loadLevels(): Level[] {
  const levels: Level[] = [];
  for (const [path, raw] of Object.entries(rawLevels)) {
    try {
      levels.push(parseLevel(raw));
    } catch (err) {
      console.error(`Skipping ${path}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  // Sort by id (e.g. 001-first-line) so levels appear in their intended order.
  return levels.sort((a, b) => a.id.localeCompare(b.id));
}

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`index.html is missing #${id}`);
  return el as T;
}

const levelSelect = byId<HTMLSelectElement>('level-select');
const piecesEl = byId<HTMLElement>('pieces');
const boardWrap = byId<HTMLElement>('board-wrap');
const canvas = byId<HTMLCanvasElement>('board');
const playBtn = byId<HTMLButtonElement>('play');
const stepBtn = byId<HTMLButtonElement>('step');
const resetBtn = byId<HTMLButtonElement>('reset');
const statusEl = byId<HTMLElement>('status');
const renderer = new BoardRenderer(canvas);

const levels = loadLevels();

let level: Level | null = null;
/** The editable layout. Also the starting point of every run. */
let layout: SimState | null = null;
/** The live run; null while editing. Editing is locked while this is set. */
let run: SimState | null = null;
let timer: number | null = null;
let hover: { x: number; y: number } | null = null;
let message = '';

function stopTimer(): void {
  if (timer !== null) {
    window.clearInterval(timer);
    timer = null;
  }
}

function sameCell(a: { x: number; y: number } | null, b: { x: number; y: number } | null): boolean {
  return a?.x === b?.x && a?.y === b?.y;
}

function statusText(): string {
  if (run) {
    if (run.status === 'won') return 'Won!';
    if (run.status === 'lost') return `Lost: ${run.log.at(-1) ?? 'ran out of time'}`;
    return timer !== null ? 'Running' : `Paused at tick ${run.tick}`;
  }
  return message || 'Editing. Click to lay track, right-click to clear, shift-click to cycle a signal.';
}

function refresh(): void {
  if (!level || !layout) return;
  const active = run ?? layout;
  const view: BoardView = { grid: active.grid, trains: active.trains, hover };
  renderer.draw(view);

  const finished = run !== null && run.status !== 'running';
  playBtn.textContent = timer !== null ? 'Pause' : 'Play';
  playBtn.disabled = finished;
  stepBtn.disabled = finished;
  levelSelect.disabled = run !== null;
  piecesEl.textContent = `Pieces used: ${placedCount(layout.grid)} / ${level.pieceBudget}`;
  statusEl.textContent = statusText();
  statusEl.dataset.state = run ? run.status : 'editing';
}

function layoutBoard(): void {
  if (!level) return;
  renderer.fit(boardWrap.clientWidth, level.width, level.height);
  refresh();
}

function chooseLevel(next: Level): void {
  stopTimer();
  level = next;
  layout = initSim(next, gridFromLevel(next));
  run = null;
  hover = null;
  message = '';
  layoutBoard();
}

function placePiece(x: number, y: number, piece: PieceId | null): void {
  if (!level || !layout) return;
  const cell = cellAt(layout.grid, x, y);
  if (!cell || cell.fixed) return;
  if (piece !== null && cell.piece === null && placedCount(layout.grid) >= level.pieceBudget) {
    message = `Piece budget reached: ${level.pieceBudget} pieces.`;
    return;
  }
  message = '';
  layout = { ...layout, grid: setPiece(layout.grid, x, y, piece) };
}

function advance(): void {
  if (!run) {
    stopTimer();
    return;
  }
  run = level ? tickWithLimit(run, level.maxTicks) : run;
  if (run.status !== 'running') stopTimer();
  refresh();
}

function togglePlay(): void {
  if (!level || !layout) return;
  if (timer !== null) {
    stopTimer();
    refresh();
    return;
  }
  const current = run ?? layout;
  if (current.status !== 'running') return;
  run = current;
  timer = window.setInterval(advance, TICK_MS);
  refresh();
}

canvas.addEventListener('click', (ev) => {
  if (!level || !layout) return;
  const pos = renderer.cellFromClient(ev.clientX, ev.clientY);
  if (!pos) return;
  if (run) {
    message = 'Reset the run to edit the layout.';
    refresh();
    return;
  }
  const cell = cellAt(layout.grid, pos.x, pos.y);
  if (!cell) return;
  if (ev.shiftKey) {
    // Signals cycle none -> red -> green -> none on player cells; fixed cells are locked.
    message = cell.fixed ? 'That cell is fixed by the level.' : '';
    layout = toggleSignal(layout, pos.x, pos.y);
  } else if (!cell.fixed) {
    placePiece(pos.x, pos.y, nextPiece(cell.piece));
  }
  refresh();
});

canvas.addEventListener('contextmenu', (ev) => {
  ev.preventDefault();
  if (!level || !layout || run) return;
  const pos = renderer.cellFromClient(ev.clientX, ev.clientY);
  if (!pos) return;
  placePiece(pos.x, pos.y, null);
  refresh();
});

canvas.addEventListener('mousemove', (ev) => {
  const next = renderer.cellFromClient(ev.clientX, ev.clientY);
  if (!sameCell(hover, next)) {
    hover = next;
    refresh();
  }
});

canvas.addEventListener('mouseleave', () => {
  if (hover !== null) {
    hover = null;
    refresh();
  }
});

playBtn.addEventListener('click', togglePlay);

stepBtn.addEventListener('click', () => {
  if (!level || !layout) return;
  stopTimer();
  const current = run ?? layout;
  run = current.status === 'running' ? tickWithLimit(current, level.maxTicks) : current;
  refresh();
});

resetBtn.addEventListener('click', () => {
  stopTimer();
  run = null;
  message = '';
  refresh();
});

window.addEventListener('resize', layoutBoard);

const [first] = levels;
if (!first) {
  statusEl.textContent = 'No levels found in levels/.';
  playBtn.disabled = true;
  stepBtn.disabled = true;
  resetBtn.disabled = true;
  levelSelect.disabled = true;
} else {
  levels.forEach((l, i) => {
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = l.name;
    levelSelect.append(opt);
  });
  levelSelect.addEventListener('change', () => {
    const picked = levels[Number(levelSelect.value)];
    if (picked) chooseLevel(picked);
  });
  chooseLevel(first);
}
