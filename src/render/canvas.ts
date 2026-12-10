import type { Cell, Dir, Grid, Train } from '../core/types';
import { PIECE_LINKS, opposite } from '../core/grid';
import { COLOR_HEX, THEME } from './theme';

/** Everything the board needs to draw one frame. */
export interface BoardView {
  grid: Grid;
  trains: readonly Train[];
  hover: { x: number; y: number } | null;
}

interface Pt {
  x: number;
  y: number;
}

/** A track link as a quadratic bezier in cell-local units (0..1). */
interface Link {
  p0: Pt;
  c: Pt;
  p2: Pt;
}

interface Seg {
  ox: number;
  oy: number;
  link: Link;
}

/** Canvas angle (radians) for each heading; N points up the screen. */
const HEADING_ANGLE: Record<Dir, number> = {
  N: -Math.PI / 2,
  E: 0,
  S: Math.PI / 2,
  W: Math.PI,
};

function edgeMid(d: Dir): Pt {
  switch (d) {
    case 'N':
      return { x: 0.5, y: 0 };
    case 'E':
      return { x: 1, y: 0.5 };
    case 'S':
      return { x: 0.5, y: 1 };
    case 'W':
      return { x: 0, y: 0.5 };
  }
}

/** Straights bend through the cell centre; curves bend through the shared corner, which gives a rounded turn. */
function linkOf(a: Dir, b: Dir): Link {
  const c: Pt =
    opposite(a) === b
      ? { x: 0.5, y: 0.5 }
      : { x: a === 'E' || b === 'E' ? 1 : 0, y: a === 'S' || b === 'S' ? 1 : 0 };
  return { p0: edgeMid(a), c, p2: edgeMid(b) };
}

function bezier(l: Link, t: number): Pt {
  const u = 1 - t;
  return {
    x: u * u * l.p0.x + 2 * u * t * l.c.x + t * t * l.p2.x,
    y: u * u * l.p0.y + 2 * u * t * l.c.y + t * t * l.p2.y,
  };
}

function tangent(l: Link, t: number): Pt {
  const u = 1 - t;
  return {
    x: 2 * u * (l.c.x - l.p0.x) + 2 * t * (l.p2.x - l.c.x),
    y: 2 * u * (l.c.y - l.p0.y) + 2 * t * (l.p2.y - l.c.y),
  };
}

function forEachCell(grid: Grid, fn: (cell: Cell, x: number, y: number) => void): void {
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const cell = grid.cells[y * grid.width + x];
      if (cell) fn(cell, x, y);
    }
  }
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function tracePath(ctx: CanvasRenderingContext2D, seg: Seg, s: number): void {
  const { link: l, ox, oy } = seg;
  ctx.beginPath();
  ctx.moveTo(ox + l.p0.x * s, oy + l.p0.y * s);
  ctx.quadraticCurveTo(ox + l.c.x * s, oy + l.c.y * s, ox + l.p2.x * s, oy + l.p2.y * s);
}

function drawSleepers(ctx: CanvasRenderingContext2D, seg: Seg, s: number): void {
  const { link: l, ox, oy } = seg;
  const half = s * 0.2;
  ctx.strokeStyle = THEME.sleeper;
  ctx.lineWidth = s * 0.07;
  ctx.beginPath();
  for (const t of [0.2, 0.5, 0.8]) {
    const p = bezier(l, t);
    const d = tangent(l, t);
    const len = Math.hypot(d.x, d.y) || 1;
    const nx = -d.y / len;
    const ny = d.x / len;
    const px = ox + p.x * s;
    const py = oy + p.y * s;
    ctx.moveTo(px - nx * half, py - ny * half);
    ctx.lineTo(px + nx * half, py + ny * half);
  }
  ctx.stroke();
}

function drawTrain(ctx: CanvasRenderingContext2D, t: Train, s: number): void {
  const cx = (t.x + 0.5) * s;
  const cy = (t.y + 0.5) * s;
  const len = s * 0.62;
  const wid = s * 0.36;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(HEADING_ANGLE[t.heading]);
  ctx.globalAlpha = t.state === 'arrived' ? 0.35 : t.state === 'waiting' ? 0.7 : 1;

  roundRectPath(ctx, -len / 2, -wid / 2, len, wid, wid * 0.4);
  ctx.fillStyle = t.state === 'crashed' ? THEME.crashed : COLOR_HEX[t.color];
  ctx.fill();
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.strokeStyle = THEME.carEdge;
  ctx.stroke();

  // Window strip behind the nose, and a bright nose dot at the front.
  roundRectPath(ctx, -len * 0.2, -wid * 0.28, len * 0.38, wid * 0.56, wid * 0.15);
  ctx.fillStyle = THEME.carWindow;
  ctx.fill();
  ctx.fillStyle = THEME.carNose;
  ctx.beginPath();
  ctx.arc(len / 2 - wid * 0.45, 0, wid * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (t.state === 'crashed') {
    const k = s * 0.22;
    ctx.strokeStyle = THEME.crashed;
    ctx.lineWidth = Math.max(2, s * 0.06);
    ctx.beginPath();
    ctx.moveTo(cx - k, cy - k);
    ctx.lineTo(cx + k, cy + k);
    ctx.moveTo(cx + k, cy - k);
    ctx.lineTo(cx - k, cy + k);
    ctx.stroke();
  }
}

/**
 * Draws a Railyard grid onto a canvas. Sizes itself to fit a CSS width and
 * uses devicePixelRatio for crisp lines. Holds no game state.
 */
export class BoardRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly canvas: HTMLCanvasElement;
  private cell = 1; // CSS px per grid cell
  private cssW = 1;
  private cssH = 1;
  private gridW = 1;
  private gridH = 1;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas is not supported in this browser');
    this.canvas = canvas;
    this.ctx = ctx;
  }

  /** Size the canvas to `availableWidth` CSS px for a grid of gridW x gridH cells. */
  fit(availableWidth: number, gridW: number, gridH: number): void {
    this.gridW = gridW;
    this.gridH = gridH;
    this.cssW = Math.max(1, Math.floor(availableWidth));
    this.cell = this.cssW / gridW;
    this.cssH = this.cell * gridH;
    this.dpr = window.devicePixelRatio || 1;
    this.canvas.style.width = `${this.cssW}px`;
    this.canvas.style.height = `${this.cssH}px`;
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
  }

  /** Maps a pointer position to a grid cell, or null when outside the board. */
  cellFromClient(clientX: number, clientY: number): { x: number; y: number } | null {
    const r = this.canvas.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    const px = (clientX - r.left) * (this.cssW / r.width);
    const py = (clientY - r.top) * (this.cssH / r.height);
    if (px < 0 || py < 0) return null;
    const x = Math.floor(px / this.cell);
    const y = Math.floor(py / this.cell);
    if (x >= this.gridW || y >= this.gridH) return null;
    return { x, y };
  }

  draw(view: BoardView): void {
    const ctx = this.ctx;
    const s = this.cell;
    const g = view.grid;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = THEME.background;
    ctx.fillRect(0, 0, this.cssW, this.cssH);

    // 1. Cell tints, subtle grid lines and hover highlight.
    forEachCell(g, (cell, x, y) => {
      const ox = x * s;
      const oy = y * s;
      if (cell.fixed) {
        ctx.fillStyle = THEME.fixedTint;
        ctx.fillRect(ox, oy, s, s);
      }
      ctx.strokeStyle = THEME.cellLine;
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
    });
    if (view.hover) {
      const hx = view.hover.x * s;
      const hy = view.hover.y * s;
      ctx.fillStyle = THEME.hoverFill;
      ctx.fillRect(hx, hy, s, s);
      ctx.strokeStyle = THEME.hoverStroke;
      ctx.lineWidth = 2;
      ctx.strokeRect(hx + 1, hy + 1, s - 2, s - 2);
    }

    // 2. Station platforms sit under the track.
    forEachCell(g, (cell, x, y) => {
      if (!cell.station) return;
      const pad = s * 0.72;
      const px = x * s + (s - pad) / 2;
      const py = y * s + (s - pad) / 2;
      const hex = COLOR_HEX[cell.station];
      roundRectPath(ctx, px, py, pad, pad, s * 0.12);
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = hex;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = Math.max(2, s * 0.05);
      ctx.strokeStyle = hex;
      ctx.stroke();
    });

    // 3. Track: collect every link, then draw in passes so joins line up.
    const segs: Seg[] = [];
    forEachCell(g, (cell, x, y) => {
      if (!cell.piece) return;
      for (const [a, b] of PIECE_LINKS[cell.piece]) {
        segs.push({ ox: x * s, oy: y * s, link: linkOf(a, b) });
      }
    });

    ctx.lineCap = 'butt';
    ctx.strokeStyle = THEME.ballast;
    ctx.lineWidth = s * 0.34;
    for (const seg of segs) {
      tracePath(ctx, seg, s);
      ctx.stroke();
    }
    for (const seg of segs) drawSleepers(ctx, seg, s);

    ctx.strokeStyle = THEME.rail;
    ctx.lineWidth = s * 0.17;
    for (const seg of segs) {
      tracePath(ctx, seg, s);
      ctx.stroke();
    }
    // Ballast-coloured centre line splits the steel band into two rails.
    ctx.strokeStyle = THEME.ballast;
    ctx.lineWidth = s * 0.06;
    for (const seg of segs) {
      tracePath(ctx, seg, s);
      ctx.stroke();
    }

    // 4. Signals: small lamp near the top-right corner of the cell.
    forEachCell(g, (cell, x, y) => {
      if (!cell.signal) return;
      const cx = x * s + s * 0.8;
      const cy = y * s + s * 0.2;
      const r = s * 0.11;
      const lamp = cell.signal === 'red' ? THEME.signalRed : THEME.signalGreen;
      ctx.beginPath();
      ctx.arc(cx, cy, r + s * 0.04, 0, Math.PI * 2);
      ctx.fillStyle = THEME.lampHousing;
      ctx.fill();
      ctx.shadowColor = lamp;
      ctx.shadowBlur = s * 0.25;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = lamp;
      ctx.fill();
      ctx.shadowBlur = 0;
    });

    // 5. Trains on top.
    for (const t of view.trains) {
      if (t.x < 0 || t.y < 0 || t.x >= g.width || t.y >= g.height) continue;
      drawTrain(ctx, t, s);
    }
  }
}
