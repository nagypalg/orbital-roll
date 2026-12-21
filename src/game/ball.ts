import { LANES, Tile, tileAt, type Course } from './course';

export const PHYS = {
  maxSpeed: 11, // rows/s reachable by holding Up
  accel: 6,
  brake: 12,
  boostKick: 5,
  boostCap: 17,
  overspeedDecay: 2.5, // rows/s² back down to maxSpeed after a boost
  slowFactor: 0.4,
  warpSpeed: 24,
  reboundSpeed: 5,
  reboundRecover: 9,
  steerSpeed: 4.5, // lanes/s
  steerResponse: 28,
  airSteer: 0.6,
  gravity: 24,
  heldGravity: 11, // while Jump is held during the rise
  maxHold: 0.22,
  jumpVelocity: 6,
  autoJumpVelocity: 7.5,
  fallTime: 1.1,
  respawnSpeed: 3,
  radius: 0.32,
} as const;

export interface BallInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpHeld: boolean;
  /** True only on the step the jump key went down. */
  jumpPressed: boolean;
}

export type BallEvent =
  | 'jump'
  | 'autojump'
  | 'land'
  | 'boost'
  | 'slow'
  | 'warp'
  | 'rebound'
  | 'swap'
  | 'fall'
  | 'respawn';

export interface Ball {
  x: number; // lanes from left edge, 0..LANES
  z: number; // rows along the course
  y: number; // height above the track
  vx: number;
  vz: number;
  vy: number;
  holdTime: number; // seconds of extra lift still allowed
  warp: boolean;
  falling: number; // seconds left in a fall, 0 when not falling
  /** Key of the last tile whose effect fired, so each tile fires once per entry. */
  lastTile: number;
  /** Rolling angle for rendering, radians. */
  spin: number;
}

export function createBall(course: Course): Ball {
  return {
    x: LANES / 2,
    z: Math.max(0, course.startRow - 1.5),
    y: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    holdTime: 0,
    warp: false,
    falling: 0,
    lastTile: -1,
    spin: 0,
  };
}

export const grounded = (b: Ball): boolean => b.y <= 0 && b.vy <= 0 && b.falling === 0;

/**
 * Advances the ball by dt. `jumps` is the number of manual jumps left; the
 * returned events tell the caller what happened (e.g. 'jump' costs one jump).
 */
export function stepBall(b: Ball, course: Course, input: BallInput, jumps: number, dt: number): BallEvent[] {
  const events: BallEvent[] = [];

  if (b.falling > 0) {
    b.falling -= dt;
    b.vy -= PHYS.gravity * dt;
    b.y += b.vy * dt;
    if (b.falling <= 0) {
      respawn(b, course);
      events.push('respawn');
    }
    return events;
  }

  // Forward speed.
  if (b.warp) {
    b.vz = PHYS.warpSpeed;
  } else if (b.vz < 0) {
    b.vz = Math.min(0, b.vz + PHYS.reboundRecover * dt);
  } else {
    if (input.up && b.vz < PHYS.maxSpeed) b.vz = Math.min(PHYS.maxSpeed, b.vz + PHYS.accel * dt);
    if (b.vz > PHYS.maxSpeed) b.vz = Math.max(PHYS.maxSpeed, b.vz - PHYS.overspeedDecay * dt);
    if (input.down) b.vz = Math.max(0, b.vz - PHYS.brake * dt);
  }

  // Steering; swap tiles mirror it while the ball is over them.
  const under = tileAt(course, b.x, b.z);
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const target = dir * PHYS.steerSpeed * (under === Tile.Swap ? -1 : 1) * (grounded(b) ? 1 : PHYS.airSteer);
  b.vx += (target - b.vx) * Math.min(1, PHYS.steerResponse * dt);

  // Manual jump.
  if (input.jumpPressed && grounded(b) && jumps > 0) {
    b.vy = PHYS.jumpVelocity;
    b.holdTime = PHYS.maxHold;
    events.push('jump');
  }

  // Vertical motion.
  const wasAirborne = b.y > 0 || b.vy > 0;
  if (wasAirborne) {
    const lift = input.jumpHeld && b.vy > 0 && b.holdTime > 0;
    if (lift) b.holdTime -= dt;
    b.vy -= (lift ? PHYS.heldGravity : PHYS.gravity) * dt;
  }

  b.x += b.vx * dt;
  b.z += b.vz * dt;
  b.y += b.vy * dt;
  b.spin += (b.vz * dt) / PHYS.radius;

  if (wasAirborne && b.y <= 0) {
    b.y = 0;
    b.vy = 0;
    b.holdTime = 0;
    b.lastTile = -1; // landing re-arms the tile underneath
    events.push('land');
  }

  if (b.y > 0) return events;

  // On the ground: apply the tile under the ball's centre.
  const tile = tileAt(course, b.x, b.z);
  const key = Math.floor(b.z) * LANES + Math.floor(b.x);
  if (tile === Tile.Hole) {
    b.falling = PHYS.fallTime;
    b.warp = false;
    b.vy = 0;
    b.vx *= 0.3;
    events.push('fall');
    return events;
  }
  if (key === b.lastTile) return events;
  b.lastTile = key;

  switch (tile) {
    case Tile.Boost:
      if (!b.warp && b.vz >= 0) {
        b.vz = Math.min(PHYS.boostCap, Math.max(b.vz, 3) + PHYS.boostKick);
        events.push('boost');
      }
      break;
    case Tile.Slow:
      if (!b.warp) {
        b.vz *= PHYS.slowFactor;
        events.push('slow');
      }
      break;
    case Tile.Jump:
      b.vy = PHYS.autoJumpVelocity;
      b.holdTime = 0;
      events.push('autojump');
      break;
    case Tile.Rebound:
      if (b.vz > 0) {
        b.warp = false;
        b.vz = -Math.max(PHYS.reboundSpeed, b.vz * 0.5);
        events.push('rebound');
      }
      break;
    case Tile.Warp:
      if (!b.warp) {
        b.warp = true;
        events.push('warp');
      }
      break;
    case Tile.Swap:
      events.push('swap');
      break;
    default:
      break;
  }
  return events;
}

/**
 * Puts the ball back on the nearest plain tile at or past where it fell, so a
 * gap never has to be jumped from a standstill. The fall itself costs the time.
 */
function respawn(b: Ball, course: Course): void {
  let row = Math.max(0, Math.floor(b.z));
  for (; row < course.rows.length; row++) {
    const tiles = course.rows[row]!;
    let best = -1;
    for (let lane = 0; lane < LANES; lane++) {
      if (tiles[lane] !== Tile.Normal && tiles[lane] !== Tile.Pad) continue;
      if (best < 0 || Math.abs(lane + 0.5 - b.x) < Math.abs(best + 0.5 - b.x)) best = lane;
    }
    if (best >= 0) {
      b.x = best + 0.5;
      break;
    }
  }
  b.z = row + 0.5;
  b.y = 0;
  b.vx = 0;
  b.vy = 0;
  b.vz = PHYS.respawnSpeed;
  b.falling = 0;
  b.lastTile = Math.floor(b.z) * LANES + Math.floor(b.x);
}
