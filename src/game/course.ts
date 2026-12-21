/** Number of lanes across the track. */
export const LANES = 5;

export enum Tile {
  Normal,
  Pad,
  Hole,
  Slow,
  Boost,
  Jump,
  Rebound,
  Swap,
  Warp,
}

/**
 * Course text format: one line per row, nearest row first. Each row is exactly
 * LANES characters; an optional `*N` suffix repeats it N times.
 * Blank lines and lines starting with `;` are ignored.
 */
const TILE_CHARS: Record<string, Tile> = {
  '.': Tile.Normal,
  '=': Tile.Pad,
  o: Tile.Hole,
  s: Tile.Slow,
  b: Tile.Boost,
  j: Tile.Jump,
  r: Tile.Rebound,
  x: Tile.Swap,
  w: Tile.Warp,
};

export interface CourseDef {
  name: string;
  /** Seconds added to the clock when the course begins. */
  timeLimit: number;
  /** Multiplier applied to the time bonus when the course is cleared. */
  multiplier: number;
  layout: string;
}

export interface Course {
  name: string;
  timeLimit: number;
  multiplier: number;
  rows: Tile[][];
  /** First row past the starting pad; the clock starts when the ball reaches it. */
  startRow: number;
  /** First row of the finishing pad; reaching it clears the course. */
  finishRow: number;
}

export function parseCourse(def: CourseDef): Course {
  const rows: Tile[][] = [];
  def.layout.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (line === '' || line.startsWith(';')) return;
    const match = /^(\S+?)(?:\*(\d+))?$/.exec(line);
    const pattern = match?.[1];
    if (pattern === undefined || pattern.length !== LANES) {
      throw new Error(`${def.name}: line ${i + 1} must have ${LANES} tiles: "${line}"`);
    }
    const row = [...pattern].map((ch) => {
      const tile = TILE_CHARS[ch];
      if (tile === undefined) throw new Error(`${def.name}: unknown tile "${ch}" on line ${i + 1}`);
      return tile;
    });
    const count = match?.[2] === undefined ? 1 : Number(match[2]);
    for (let n = 0; n < count; n++) rows.push(row);
  });

  let startRow = 0;
  while (startRow < rows.length && rows[startRow]!.every((t) => t === Tile.Pad)) startRow++;
  let finishRow = rows.length;
  while (finishRow > startRow && rows[finishRow - 1]!.every((t) => t === Tile.Pad)) finishRow--;
  if (startRow === 0 || finishRow === rows.length || finishRow <= startRow) {
    throw new Error(`${def.name}: course needs a starting pad, a track and a finishing pad`);
  }
  return { name: def.name, timeLimit: def.timeLimit, multiplier: def.multiplier, rows, startRow, finishRow };
}

/** Tile at a world position; outside the track counts as a hole. */
export function tileAt(course: Course, x: number, z: number): Tile {
  if (x < 0 || x >= LANES || z < 0) return Tile.Hole;
  const row = course.rows[Math.floor(z)];
  if (row === undefined) return Tile.Pad;
  return row[Math.floor(x)]!;
}
