import { describe, expect, it } from 'vitest';
import { MAX_JUMPS, MAX_TIME, createArcade, nextCourse, restartCourse, stepArcade, type Arcade } from './arcade';
import { PHYS, createBall, stepBall, type BallInput } from './ball';
import { Tile, parseCourse, type CourseDef } from './course';
import { COURSES } from './courses';

const DT = 1 / 60;
const idle: BallInput = { left: false, right: false, up: false, down: false, jumpHeld: false, jumpPressed: false };

function course(layout: string, timeLimit = 30): CourseDef {
  return { name: 'Test', timeLimit, multiplier: 2, layout };
}

/** Runs the ball forward at a fixed speed until it passes `z` or `steps` run out. */
function rollTo(layout: string, z: number, opts: { x?: number; speed?: number; jumpAt?: number } = {}) {
  const c = parseCourse(course(layout));
  const b = createBall(c);
  b.x = opts.x ?? 2.5;
  b.vz = opts.speed ?? 8;
  const events: string[] = [];
  let jumped = false;
  for (let i = 0; i < 2000 && b.z < z && !events.includes('fall'); i++) {
    const press = opts.jumpAt !== undefined && !jumped && b.z >= opts.jumpAt;
    if (press) jumped = true;
    events.push(...stepBall(b, c, { ...idle, jumpPressed: press }, 7, DT));
  }
  return { b, events };
}

describe('parseCourse', () => {
  it('expands repeats and finds the start and finish pads', () => {
    const c = parseCourse(course('=====*2\n.....*3\n..o..\n=====*2'));
    expect(c.rows).toHaveLength(8);
    expect(c.startRow).toBe(2);
    expect(c.finishRow).toBe(6);
    expect(c.rows[5]![2]).toBe(Tile.Hole);
  });

  it('rejects rows of the wrong width and unknown tiles', () => {
    expect(() => parseCourse(course('=====\n....\n====='))).toThrow(/5 tiles/);
    expect(() => parseCourse(course('=====\n..q..\n====='))).toThrow(/unknown tile/);
  });

  it('accepts every shipped course', () => {
    for (const def of COURSES) expect(() => parseCourse(def)).not.toThrow();
  });
});

describe('ball', () => {
  it('respawns past a full-width gap and can finish with no jumps left', () => {
    const layout = '=====\n.....*6\nooooo*4\nrr.rr\n.....*4\n=====';
    const c = parseCourse(course(layout));
    const b = createBall(c);
    b.vz = 6;
    const events: string[] = [];
    for (let i = 0; i < 1200 && b.z < c.finishRow; i++) events.push(...stepBall(b, c, { ...idle, up: true }, 0, DT));
    expect(events).toContain('fall');
    expect(events).toContain('respawn');
    expect(events).not.toContain('rebound');
    expect(b.z).toBeGreaterThanOrEqual(c.finishRow);
  });

  it('respawns beside a partial hole on a plain tile in the same row', () => {
    const c = parseCourse(course('=====\n.....*4\noo...*4\n.....*4\n====='));
    const b = createBall(c);
    b.x = 0.5;
    b.vz = 6;
    for (let i = 0; i < 300 && !stepBall(b, c, idle, 7, DT).includes('respawn'); i++);
    expect(Math.floor(b.z)).toBe(5);
    expect(Math.floor(b.x)).toBe(2);
  });

  it('falls when it rolls off the side of the track', () => {
    const c = parseCourse(course('=====\n.....*30\n====='));
    const b = createBall(c);
    b.vz = 5;
    let fell = false;
    for (let i = 0; i < 300 && !fell; i++) fell = stepBall(b, c, { ...idle, left: true }, 7, DT).includes('fall');
    expect(fell).toBe(true);
  });

  it('clears a gap with a manual jump', () => {
    const { events } = rollTo('=====\n.....*6\nooooo*2\n.....*6\n=====', 12, { jumpAt: 6.2 });
    expect(events).toContain('jump');
    expect(events).not.toContain('fall');
  });

  it('launcher tiles jump without a manual jump', () => {
    const { events } = rollTo('=====\n.....*3\njjjjj\nooooo*3\n.....*6\n=====', 12);
    expect(events).toContain('autojump');
    expect(events).not.toContain('jump');
    expect(events).not.toContain('fall');
  });

  it('cannot jump with no jumps left', () => {
    const c = parseCourse(course('=====\n.....*10\n====='));
    const b = createBall(c);
    expect(stepBall(b, c, { ...idle, jumpPressed: true }, 0, DT)).not.toContain('jump');
    expect(b.vy).toBe(0);
  });

  it('holding jump goes higher than tapping it', () => {
    const peak = (held: boolean) => {
      const c = parseCourse(course('=====\n.....*40\n====='));
      const b = createBall(c);
      let top = 0;
      stepBall(b, c, { ...idle, jumpPressed: true, jumpHeld: held }, 7, DT);
      for (let i = 0; i < 120; i++) {
        stepBall(b, c, { ...idle, jumpHeld: held }, 7, DT);
        top = Math.max(top, b.y);
      }
      return top;
    };
    expect(peak(true)).toBeGreaterThan(peak(false) * 1.2);
  });

  it('boost raises speed above the normal maximum, slow cuts it', () => {
    const boosted = rollTo('=====\n.....*2\nbbbbb\n.....*6\n=====', 4, { speed: PHYS.maxSpeed });
    expect(boosted.events).toContain('boost');
    expect(boosted.b.vz).toBeGreaterThan(PHYS.maxSpeed);
    const slowed = rollTo('=====\n.....*2\nsssss\n.....*6\n=====', 4, { speed: 10 });
    expect(slowed.b.vz).toBeCloseTo(10 * PHYS.slowFactor);
  });

  it('bumpers throw the ball backwards and it recovers', () => {
    const c = parseCourse(course('=====\n.....*4\nrrrrr\n.....*4\n====='));
    const b = createBall(c);
    b.vz = 8;
    let hit = false;
    for (let i = 0; i < 60 && !hit; i++) hit = stepBall(b, c, idle, 7, DT).includes('rebound');
    expect(hit).toBe(true);
    expect(b.vz).toBeLessThan(0);
    for (let i = 0; i < 120; i++) stepBall(b, c, idle, 7, DT);
    expect(b.vz).toBe(0);
  });

  it('mirror tiles swap steering', () => {
    const c = parseCourse(course('=====\nxxxxx*20\n=====\n'));
    const b = createBall(c);
    b.z = 3;
    stepBall(b, c, { ...idle, right: true }, 7, DT);
    expect(b.vx).toBeLessThan(0);
  });

  it('warp holds top speed until a crash', () => {
    const { b, events } = rollTo('=====\n.....*2\n..w..\n.....*30\n=====', 20, { speed: 6 });
    expect(events).toContain('warp');
    expect(b.warp).toBe(true);
    expect(b.vz).toBe(PHYS.warpSpeed);
    const crash = rollTo('=====\n..w..\n.....*10\nooooo*3\n.....*5\n=====', 30, { speed: 6 });
    expect(crash.events).toContain('fall');
    expect(crash.b.warp).toBe(false);
  });
});

describe('arcade', () => {
  const twoCourses: CourseDef[] = [course('=====*2\n.....*20\n=====*2', 30), course('=====*2\n.....*20\n=====*2', 30)];
  const run = (a: Arcade, input: Partial<BallInput>, maxSteps = 5000) => {
    for (let i = 0; i < maxSteps && a.phase === 'playing'; i++) stepArcade(a, { ...idle, ...input }, DT);
  };

  it('the clock waits on the starting pad', () => {
    const a = createArcade(twoCourses);
    run(a, {}, 120);
    expect(a.timeLeft).toBe(30);
  });

  it('carries leftover time and jumps, capped', () => {
    const a = createArcade(twoCourses);
    a.timeLeft = 80;
    a.jumps = 4;
    a.entry = { score: 0, timeLeft: 80, jumps: 4 };
    run(a, { up: true });
    expect(a.phase).toBe('cleared');
    const left = a.timeLeft;
    expect(a.lastBonus).toBe(Math.floor(left * 100) * 2);
    nextCourse(a);
    expect(a.timeLeft).toBe(Math.min(MAX_TIME, left + 30));
    expect(a.jumps).toBe(MAX_JUMPS);
  });

  it('ends the game when time runs out', () => {
    const a = createArcade(twoCourses);
    a.timeLeft = 0.5;
    run(a, { up: true });
    expect(a.phase).toBe('gameover');
  });

  it('scores rows rolled, then the time bonus, and ends with victory', () => {
    const a = createArcade(twoCourses);
    run(a, { up: true });
    const rowsScore = 21 * 10; // 20 track rows plus reaching the finish line
    expect(a.score).toBe(rowsScore + a.lastBonus);
    nextCourse(a);
    run(a, { up: true });
    expect(a.phase).toBe('victory');
  });

  it('does not score rows skipped by a respawn', () => {
    const a = createArcade([course('=====*2\nooooo*10\n.....*2\n=====*2', 30), course('=====*2\n.....*2\n=====*2', 30)]);
    a.ball.vz = 6;
    run(a, { up: true });
    expect(a.phase).toBe('cleared');
    // Only the hole's first row, the two rows after the gap and the finish line count.
    expect(a.score - a.lastBonus).toBeLessThanOrEqual(4 * 10);
  });

  it('restart puts back the score, time and jumps the course began with', () => {
    const a = createArcade(twoCourses);
    run(a, { up: true }, 150);
    a.jumps = 2;
    restartCourse(a);
    expect(a.score).toBe(0);
    expect(a.timeLeft).toBe(30);
    expect(a.jumps).toBe(7);
    expect(a.ball.z).toBeLessThan(a.course.startRow);
  });
});
