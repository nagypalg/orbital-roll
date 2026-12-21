import { Tile } from '../game/course';

export interface TileStyle {
  fill: string;
  edge: string;
  /** Whether the tile glows. */
  glow: boolean;
}

export const TILE_STYLE: Record<Tile, TileStyle> = {
  [Tile.Normal]: { fill: '#1d1747', edge: '#3c3494', glow: false },
  [Tile.Pad]: { fill: '#5c6488', edge: '#c7d0f5', glow: false },
  [Tile.Hole]: { fill: '#000000', edge: '#000000', glow: false },
  [Tile.Slow]: { fill: '#b3123d', edge: '#ff5c86', glow: true },
  [Tile.Boost]: { fill: '#0e9e5a', edge: '#5bffad', glow: true },
  [Tile.Jump]: { fill: '#1a5fd6', edge: '#7fc0ff', glow: true },
  [Tile.Rebound]: { fill: '#7a1fb8', edge: '#d98cff', glow: true },
  [Tile.Swap]: { fill: '#c98a00', edge: '#ffe066', glow: true },
  [Tile.Warp]: { fill: '#d8f6ff', edge: '#ffffff', glow: true },
};

/** Alternate shade for the checkerboard on normal tiles. */
export const NORMAL_ALT = '#261e5c';

export const TRACK_RAIL = '#39e6ff';
export const SLAB_SIDE = '#0d0a26';
export const HUD_TEXT = '#e8ecff';
export const HUD_ACCENT = '#39e6ff';
export const HUD_WARN = '#ff5c86';
