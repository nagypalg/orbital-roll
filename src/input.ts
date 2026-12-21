import type { BallInput } from './game/ball';

export type Command = 'confirm' | 'pause' | 'restart';

const GAME_KEYS: Record<string, true> = {
  ArrowLeft: true,
  ArrowRight: true,
  ArrowUp: true,
  ArrowDown: true,
  Space: true,
  Enter: true,
  KeyP: true,
  Escape: true,
  KeyR: true,
};

/** Tracks held keys plus one-shot presses consumed once per fixed step. */
export class Keyboard {
  private held = new Set<string>();
  private jumpQueued = false;
  private commands: Command[] = [];

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      if (!GAME_KEYS[e.code]) return;
      e.preventDefault();
      if (e.repeat) return;
      this.held.add(e.code);
      if (e.code === 'Space' || e.code === 'Enter') {
        this.jumpQueued = true;
        this.commands.push('confirm');
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        this.commands.push('pause');
      } else if (e.code === 'KeyR') {
        this.commands.push('restart');
      }
    });
    target.addEventListener('keyup', (e) => this.held.delete(e.code));
    target.addEventListener('blur', () => this.held.clear());
  }

  /** Snapshot for one physics step; the jump press is consumed. */
  ballInput(): BallInput {
    const input: BallInput = {
      left: this.held.has('ArrowLeft'),
      right: this.held.has('ArrowRight'),
      up: this.held.has('ArrowUp'),
      down: this.held.has('ArrowDown'),
      jumpHeld: this.held.has('Space') || this.held.has('Enter'),
      jumpPressed: this.jumpQueued,
    };
    this.jumpQueued = false;
    return input;
  }

  /** Commands since the last call; clears any pending jump so menu keys don't leak into play. */
  takeCommands(): Command[] {
    const out = this.commands;
    this.commands = [];
    return out;
  }

  clearJump(): void {
    this.jumpQueued = false;
  }
}
