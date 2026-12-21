import { describe, expect, it } from 'vitest';
import { START_JUMPS } from './arcade';
import { createBall, stepBall, type Ball } from './ball';
import { parseCourse, type Course } from './course';
import { COURSES } from './courses';

const DT = 1 / 60;
const DECISION_STEPS = 6; // the bot picks new inputs every 0.1 s
const BEAM = 300;

interface Node {
  b: Ball;
  jumps: number;
}

/** Beam search over keyboard inputs; returns the clock time of the best run, or null if no run finishes. */
function solve(c: Course, jumps: number): number | null {
  let beam: Node[] = [{ b: createBall(c), jumps }];
  let clock = 0;
  for (let step = 0; step < 600; step++) {
    const next = new Map<string, Node>();
    for (const s of beam) {
      for (const steer of [-1, 0, 1]) {
        for (const speed of [1, 0, -1]) {
          for (const jump of [false, true]) {
            if (jump && (s.jumps === 0 || s.b.y > 0)) continue;
            const b = { ...s.b };
            let j = s.jumps;
            let fell = false;
            for (let k = 0; k < DECISION_STEPS && !fell; k++) {
              const input = { left: steer < 0, right: steer > 0, up: speed > 0, down: speed < 0, jumpHeld: jump, jumpPressed: jump && k === 0 };
              const events = stepBall(b, c, input, j, DT);
              if (events.includes('jump')) j--;
              fell = events.includes('fall');
            }
            if (fell) continue;
            const key = `${Math.round(b.x * 4)},${Math.round(b.z * 2)},${Math.round(b.vz)},${Math.round(b.y * 2)},${j}`;
            const old = next.get(key);
            if (!old || old.b.z < b.z) next.set(key, { b, jumps: j });
          }
        }
      }
    }
    beam = [...next.values()].sort((p, q) => q.b.z + q.jumps * 0.3 - (p.b.z + p.jumps * 0.3)).slice(0, BEAM);
    if (beam.length === 0) return null;
    if (beam[0]!.b.z >= c.startRow) clock += DECISION_STEPS * DT;
    if (beam.some((s) => s.b.z >= c.finishRow)) return clock;
  }
  return null;
}

describe('shipped courses', () => {
  for (const def of COURSES) {
    it(`${def.name} can be cleared without falling, with time to spare`, () => {
      const clock = solve(parseCourse(def), START_JUMPS);
      expect(clock).not.toBeNull();
      // A perfect run should leave room for human mistakes.
      expect(clock!).toBeLessThan(def.timeLimit * 0.7);
    });
  }
});
