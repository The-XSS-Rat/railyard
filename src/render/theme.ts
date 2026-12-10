import type { Color } from '../core/types';

/** Canvas palette. Kept in one place so the board can be re-skinned without touching draw code. */
export const THEME = {
  background: '#0b0e14',
  fixedTint: 'rgba(255, 209, 102, 0.05)',
  cellLine: 'rgba(255, 255, 255, 0.06)',
  hoverFill: 'rgba(110, 168, 255, 0.16)',
  hoverStroke: 'rgba(110, 168, 255, 0.8)',
  ballast: '#262c38',
  sleeper: '#6b4f3a',
  rail: '#aab4c3',
  signalRed: '#ff4d4f',
  signalGreen: '#3ddc84',
  lampHousing: '#0f131b',
  crashed: '#ff5d5d',
  carEdge: 'rgba(0, 0, 0, 0.45)',
  carWindow: 'rgba(255, 255, 255, 0.35)',
  carNose: '#ffffff',
} as const;

/** Hex colour for each train colour and for each station colour. */
export const COLOR_HEX: Record<Color, string> = {
  red: '#e5484d',
  blue: '#3b82f6',
  yellow: '#f5c542',
  green: '#30a46c',
};
