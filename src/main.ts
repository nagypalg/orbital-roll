import { createArcade, nextCourse, restartCourse, stepArcade, togglePause, type Arcade } from './game/arcade';
import { COURSES } from './game/courses';
import { Keyboard } from './input';
import { Renderer, type Screen } from './render/renderer';

const STEP = 1 / 60;
const HIGH_SCORE_KEY = 'orbital-roll.highscore';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new Renderer(canvas);
const keyboard = new Keyboard(window);

let screen: Screen = 'title';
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
  for (const cmd of keyboard.takeCommands()) {
    if (screen === 'title') {
      if (cmd === 'confirm') {
        arcade = createArcade(COURSES);
        screen = 'game';
        courseTime = 0;
        courseIndex = 0;
        keyboard.clearJump();
      }
      continue;
    }
    switch (arcade.phase) {
      case 'playing':
      case 'paused':
        if (cmd === 'pause') togglePause(arcade);
        else if (cmd === 'restart') {
          restartCourse(arcade);
          courseTime = 0;
        }
        break;
      case 'cleared':
        if (cmd === 'confirm') {
          nextCourse(arcade);
          keyboard.clearJump();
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
      stepArcade(arcade, keyboard.ballInput(), STEP);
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

  renderer.render({ screen, arcade, highScore, courseTime, time }, dt);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => renderer.resize());
renderer.resize();
canvas.focus();
requestAnimationFrame(frame);
