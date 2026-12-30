import type { BallInput } from './game/ball';

export type Command = 'confirm' | 'pause' | 'restart';
type Action = Command | 'left' | 'right' | 'up' | 'brake' | 'jump' | 'roll';

const keys = new Map<string, Action>([
  ['ArrowLeft', 'left'], ['ArrowRight', 'right'], ['ArrowUp', 'up'], ['ArrowDown', 'brake'],
  ['Space', 'jump'], ['Enter', 'jump'], ['KeyP', 'pause'], ['Escape', 'pause'], ['KeyR', 'restart'],
]);

export class GameInput {
  private held = new Map<string | number, Action>();
  private rolling = false;
  private jumpQueued = false;
  private commands: Command[] = [];

  constructor(target: Window, private controls: HTMLElement) {
    target.addEventListener('keydown', (e) => {
      const action = keys.get(e.code);
      if (!action) return;
      e.preventDefault();
      if (!e.repeat) this.press(e.code, action);
    });
    target.addEventListener('keyup', (e) => this.held.delete(e.code));
    target.addEventListener('blur', () => {
      this.held.clear();
      this.commands = [];
      this.resetTouch();
    });

    for (const button of controls.querySelectorAll<HTMLButtonElement>('button[data-action]')) {
      const action = button.getAttribute('data-action') as Action;
      button.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        this.press(e.pointerId, action);
        button.classList.add('held');
      });
      const release = (e: PointerEvent) => {
        this.held.delete(e.pointerId);
        if (!this.isHeld(action)) button.classList.remove('held');
      };
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
    }
  }

  private press(source: string | number, action: Action): void {
    this.held.set(source, action);
    switch (action) {
      case 'jump':
        this.jumpQueued = true;
        this.confirm();
        break;
      case 'roll':
        this.setRolling(!this.rolling);
        break;
      case 'confirm':
      case 'pause':
      case 'restart':
        this.commands.push(action);
    }
  }

  confirm(): void {
    this.commands.push('confirm');
  }

  private setRolling(on: boolean): void {
    this.rolling = on;
    this.controls.querySelector('[data-action="roll"]')?.setAttribute('aria-pressed', String(on));
  }

  resetTouch(keepRolling = false): void {
    for (const source of this.held.keys()) if (typeof source === 'number') this.held.delete(source);
    for (const button of this.controls.querySelectorAll('.held')) button.classList.remove('held');
    if (!keepRolling) this.setRolling(false);
    this.jumpQueued = false;
  }

  private isHeld(action: Action): boolean {
    for (const value of this.held.values()) if (value === action) return true;
    return false;
  }

  ballInput(): BallInput {
    const down = this.isHeld('brake');
    const input = {
      left: this.isHeld('left'),
      right: this.isHeld('right'),
      up: this.isHeld('up') || (this.rolling && !down),
      down,
      jumpHeld: this.isHeld('jump'),
      jumpPressed: this.jumpQueued,
    };
    this.jumpQueued = false;
    return input;
  }

  takeCommands(): Command[] {
    const out = this.commands;
    this.commands = [];
    return out;
  }
}
