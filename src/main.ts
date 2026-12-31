import { createArcade, nextCourse, restartCourse, stepArcade, togglePause, type Arcade } from './game/arcade';
import { COURSES } from './game/courses';
import { GameInput } from './input';
import { Renderer, type Screen } from './render/renderer';

const STEP = 1 / 60;
const HIGH_SCORE_KEY = 'orbital-roll.highscore';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new Renderer(canvas);
const stage = document.getElementById('stage')!;
const startupTouch = new URLSearchParams(location.search).has('touch') ||
  navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
let touch = startupTouch;
const input = new GameInput(window, document.getElementById('controls')!);

let screen: Screen = 'title';
function launchFromTitle(event: MouseEvent): void {
  if (screen !== 'title') return;
  if (event.isTrusted && startupTouch && document.fullscreenEnabled && !document.fullscreenElement) {
    void document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  }
  touch = true;
  input.confirm();
}
canvas.addEventListener('click', launchFromTitle);
document.querySelector<HTMLButtonElement>('#controls .launch')?.addEventListener('click', launchFromTitle);
let arcade: Arcade = createArcade(COURSES);
let highScore = Number(localStorage.getItem(HIGH_SCORE_KEY)) || 0;
let courseTime = 0;
let courseIndex = 0;
let time = 0;
let acc = 0;
let last = performance.now();

function saveHighScore(): void {
  if (arcade.score <= highScore) return;
  highScore = arcade.score;
  localStorage.setItem(HIGH_SCORE_KEY, String(highScore));
}

function handleCommands(): void {
  for (const cmd of input.takeCommands()) {
    if (screen === 'title') {
      if (cmd === 'confirm') {
        arcade = createArcade(COURSES);
        screen = 'game';
        courseTime = 0;
        courseIndex = 0;
        input.resetTouch();
      }
      continue;
    }
    switch (arcade.phase) {
      case 'playing':
      case 'paused':
        if (cmd === 'pause') {
          togglePause(arcade);
          input.resetTouch(true);
        } else if (cmd === 'restart') {
          restartCourse(arcade);
          input.resetTouch();
          courseTime = 0;
        }
        break;
      case 'cleared':
        if (cmd === 'confirm') {
          nextCourse(arcade);
          input.resetTouch();
        }
        break;
      case 'gameover':
      case 'victory':
        if (cmd === 'confirm') screen = 'title';
        break;
    }
  }
}

function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;

  handleCommands();
  if (screen === 'game') {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      stepArcade(arcade, input.ballInput(), STEP);
      renderer.onEvents(arcade.events, arcade);
      if (arcade.phase === 'gameover' || arcade.phase === 'victory') saveHighScore();
    }
    if (arcade.index !== courseIndex) {
      courseIndex = arcade.index;
      courseTime = 0;
    }
    if (arcade.phase === 'playing') courseTime += dt;
  } else {
    acc = 0;
  }

  if (touch) {
    const mode = screen === 'title' ? screen : arcade.phase;
    if (document.body.dataset.mode !== mode) {
      document.body.dataset.mode = mode;
      if (mode !== 'playing' && mode !== 'paused') input.resetTouch();
    }
  }
  renderer.render({ touch, screen, arcade, highScore, courseTime, time }, dt);
  requestAnimationFrame(frame);
}

function resize(): void {
  renderer.resize(stage.clientWidth, stage.clientHeight);
}
new ResizeObserver(resize).observe(stage);
resize();
canvas.focus();
requestAnimationFrame(frame);
