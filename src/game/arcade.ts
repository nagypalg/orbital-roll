import { createBall, stepBall, type Ball, type BallEvent, type BallInput } from './ball';
import { parseCourse, type Course, type CourseDef } from './course';

export const START_JUMPS = 7;
export const MAX_JUMPS = 9;
export const MAX_TIME = 99.99;
export const POINTS_PER_ROW = 10;
export const WARP_POINTS_PER_ROW = 100;
/** Bonus points per second left, before the course multiplier. */
export const TIME_BONUS_PER_SECOND = 100;

export type Phase = 'playing' | 'paused' | 'cleared' | 'gameover' | 'victory';

export interface Arcade {
  courses: Course[];
  index: number;
  course: Course;
  ball: Ball;
  phase: Phase;
  score: number;
  timeLeft: number;
  jumps: number;
  /** Seconds spent on the current course (clock running). */
  elapsed: number;
  /** Highest row index already scored. */
  scoredRow: number;
  lastBonus: number;
  /** Score, time and jumps when the current course began, for restarts. */
  entry: { score: number; timeLeft: number; jumps: number };
  /** Events from the most recent step, for effects. */
  events: BallEvent[];
}

export function createArcade(defs: CourseDef[]): Arcade {
  const courses = defs.map(parseCourse);
  const course = courses[0]!;
  return {
    courses,
    index: 0,
    course,
    ball: createBall(course),
    phase: 'playing',
    score: 0,
    timeLeft: Math.min(MAX_TIME, course.timeLimit),
    jumps: START_JUMPS,
    elapsed: 0,
    scoredRow: course.startRow - 1,
    lastBonus: 0,
    entry: { score: 0, timeLeft: Math.min(MAX_TIME, course.timeLimit), jumps: START_JUMPS },
    events: [],
  };
}

/** Restarts the current course with the score, time and jumps it began with. */
export function restartCourse(a: Arcade): void {
  if (a.phase !== 'playing' && a.phase !== 'paused') return;
  a.ball = createBall(a.course);
  a.score = a.entry.score;
  a.timeLeft = a.entry.timeLeft;
  a.jumps = a.entry.jumps;
  a.elapsed = 0;
  a.scoredRow = a.course.startRow - 1;
  a.phase = 'playing';
}

export function clockRunning(a: Arcade): boolean {
  return a.phase === 'playing' && a.ball.z >= a.course.startRow;
}

export function stepArcade(a: Arcade, input: BallInput, dt: number): void {
  a.events = [];
  if (a.phase !== 'playing') return;

  a.events = stepBall(a.ball, a.course, input, a.jumps, dt);
  if (a.events.includes('jump')) a.jumps--;
  // Rows skipped by a respawn past a hole are not scored.
  if (a.events.includes('respawn')) a.scoredRow = Math.max(a.scoredRow, Math.min(Math.floor(a.ball.z), a.course.finishRow));

  const row = Math.min(Math.floor(a.ball.z), a.course.finishRow);
  if (row > a.scoredRow) {
    a.score += (row - a.scoredRow) * (a.ball.warp ? WARP_POINTS_PER_ROW : POINTS_PER_ROW);
    a.scoredRow = row;
  }

  if (a.ball.z >= a.course.finishRow && a.ball.falling === 0) {
    a.lastBonus = Math.floor(a.timeLeft * TIME_BONUS_PER_SECOND) * a.course.multiplier;
    a.score += a.lastBonus;
    a.phase = a.index === a.courses.length - 1 ? 'victory' : 'cleared';
    return;
  }

  if (clockRunning(a)) {
    a.elapsed += dt;
    a.timeLeft = Math.max(0, a.timeLeft - dt);
    if (a.timeLeft === 0) a.phase = 'gameover';
  }
}

/** Moves to the next course, carrying leftover time and jumps over. */
export function nextCourse(a: Arcade): void {
  if (a.phase !== 'cleared') return;
  a.index++;
  a.course = a.courses[a.index]!;
  a.ball = createBall(a.course);
  a.timeLeft = Math.min(MAX_TIME, a.timeLeft + a.course.timeLimit);
  a.jumps = Math.min(MAX_JUMPS, a.jumps + START_JUMPS);
  a.elapsed = 0;
  a.scoredRow = a.course.startRow - 1;
  a.lastBonus = 0;
  a.entry = { score: a.score, timeLeft: a.timeLeft, jumps: a.jumps };
  a.phase = 'playing';
}

export function togglePause(a: Arcade): void {
  if (a.phase === 'playing') a.phase = 'paused';
  else if (a.phase === 'paused') a.phase = 'playing';
}
