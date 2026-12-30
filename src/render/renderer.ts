import { MAX_JUMPS, clockRunning, type Arcade } from '../game/arcade';
import { PHYS, type BallEvent } from '../game/ball';
import { LANES, Tile } from '../game/course';
import { HUD_ACCENT, HUD_TEXT, HUD_WARN, NORMAL_ALT, SLAB_SIDE, TILE_STYLE, TRACK_RAIL } from './palette';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const HORIZON = 232;
const FOCAL = 430;
const CAM_HEIGHT = 1.9;
const CAM_BACK = 2.4; // camera distance behind the ball, in rows
const NEAR = 0.35;
const DRAW_ROWS = 46;
const SLAB = 0.35; // track thickness
const FOG = '#070518';

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  color: string;
}

interface Star {
  x: number;
  y: number;
  z: number;
  b: number;
}

export type Screen = 'title' | 'game';

export interface FrameInfo {
  touch: boolean;
  screen: Screen;
  arcade: Arcade;
  highScore: number;
  /** Seconds since the current course began (for the name banner). */
  courseTime: number;
  time: number;
}

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private sky: HTMLCanvasElement;
  private stars: Star[] = [];
  private particles: Particle[] = [];
  private camZ = 0;
  private shake = 0;
  private flash = 0;
  private flashColor = '#ffffff';

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.sky = paintSky();
    for (let i = 0; i < 260; i++) this.stars.push(randomStar(Math.random() * 140));
  }

  resize(width: number, height: number): void {
    const dpr = window.devicePixelRatio || 1;
    const scale = Math.min(width / VIEW_W, height / VIEW_H);
    this.canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
    this.canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
    this.canvas.width = Math.floor(VIEW_W * scale * dpr);
    this.canvas.height = Math.floor(VIEW_H * scale * dpr);
    this.ctx.setTransform(this.canvas.width / VIEW_W, 0, 0, this.canvas.height / VIEW_H, 0, 0);
  }

  /** Spawns effects for ball events; called once per physics step. */
  onEvents(events: BallEvent[], a: Arcade): void {
    const b = a.ball;
    for (const e of events) {
      switch (e) {
        case 'boost':
          this.burst(b.x, 0.05, b.z, TILE_STYLE[Tile.Boost].edge, 26, 2);
          break;
        case 'slow':
          this.burst(b.x, 0.05, b.z, TILE_STYLE[Tile.Slow].edge, 18, 1);
          break;
        case 'autojump':
        case 'jump':
          this.burst(b.x, 0.05, b.z, e === 'jump' ? HUD_ACCENT : TILE_STYLE[Tile.Jump].edge, 14, 1.2);
          break;
        case 'land':
          this.burst(b.x, 0.02, b.z, '#a9b4ff', 8, 0.8);
          break;
        case 'rebound':
          this.burst(b.x, 0.2, b.z + 0.4, TILE_STYLE[Tile.Rebound].edge, 30, 2.5);
          this.shake = 0.25;
          break;
        case 'warp':
          this.flash = 0.35;
          this.flashColor = '#d8f6ff';
          this.burst(b.x, 0.2, b.z, '#ffffff', 40, 3);
          break;
        case 'fall':
          this.shake = 0.3;
          this.flash = 0.2;
          this.flashColor = '#ff2d6a';
          break;
        default:
          break;
      }
    }
  }

  render(f: FrameInfo, dt: number): void {
    const { ctx } = this;
    const a = f.arcade;
    const b = a.ball;

    // Camera follows the ball smoothly, but never lets it drift off.
    const targetZ = b.z - CAM_BACK;
    this.camZ += (targetZ - this.camZ) * Math.min(1, dt * 14);
    if (Math.abs(targetZ - this.camZ) > 1.5) this.camZ = targetZ;
    if (f.screen === 'title') this.camZ = (f.time * 7) % (a.course.rows.length - DRAW_ROWS);

    ctx.save();
    if (this.shake > 0) {
      const m = this.shake * 18;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
      this.shake = Math.max(0, this.shake - dt);
    }
    ctx.drawImage(this.sky, 0, 0, VIEW_W, VIEW_H);
    const speed = f.screen === 'title' ? 7 : Math.abs(b.vz);
    this.drawStars(dt, speed, b.warp);

    const ballRow = f.screen === 'title' ? -1 : Math.floor(b.z);
    const farRow = Math.floor(this.camZ + DRAW_ROWS);
    const nearRow = Math.max(0, Math.floor(this.camZ + NEAR));
    for (let r = Math.min(farRow, a.course.rows.length - 1); r >= nearRow; r--) {
      this.drawRow(a, r, f.time);
      if (r === ballRow) this.drawBall(a);
    }
    if (ballRow >= 0 && (ballRow < nearRow || ballRow > farRow || ballRow >= a.course.rows.length)) this.drawBall(a);
    this.drawParticles(dt);

    if (this.flash > 0) {
      ctx.globalAlpha = Math.min(1, this.flash * 1.6);
      ctx.fillStyle = this.flashColor;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      this.flash = Math.max(0, this.flash - dt);
    }
    ctx.restore();

    if (f.screen === 'title') {
      this.drawTitle(f);
      return;
    }
    this.drawHud(f);
    this.drawOverlay(f);
  }

  // ---- projection -------------------------------------------------------

  private project(x: number, y: number, z: number): [number, number, number] {
    const dz = Math.max(NEAR, z - this.camZ);
    const s = FOCAL / dz;
    return [VIEW_W / 2 + (x - LANES / 2) * s, HORIZON + (CAM_HEIGHT - y) * s, s];
  }

  private quad(p: [number, number, number][], fill: string): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(p[0]![0], p[0]![1]);
    for (let i = 1; i < p.length; i++) ctx.lineTo(p[i]![0], p[i]![1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  // ---- track ------------------------------------------------------------

  private drawRow(a: Arcade, r: number, time: number): void {
    const { ctx } = this;
    const row = a.course.rows[r]!;
    const prev = a.course.rows[r - 1];
    const z0 = Math.max(r, this.camZ + NEAR);
    const z1 = r + 1;
    if (z1 <= z0) return;
    const fog = Math.min(1, Math.max(0, (z0 - this.camZ) / DRAW_ROWS));
    ctx.globalAlpha = 1 - fog * fog * 0.85;

    for (let lane = 0; lane < LANES; lane++) {
      const tile = row[lane]!;
      if (tile === Tile.Hole) continue;
      const style = TILE_STYLE[tile];
      const a0 = this.project(lane, 0, z0);
      const b0 = this.project(lane + 1, 0, z0);
      const b1 = this.project(lane + 1, 0, z1);
      const a1 = this.project(lane, 0, z1);

      // Front face where the row in front of it is missing.
      if (z0 === r && (prev === undefined || prev[lane] === Tile.Hole)) {
        this.quad([a0, b0, this.project(lane + 1, -SLAB, z0), this.project(lane, -SLAB, z0)], SLAB_SIDE);
      }

      let fill = style.fill;
      if (tile === Tile.Normal && (r + lane) % 2 === 1) fill = NORMAL_ALT;
      if (tile === Tile.Warp) fill = (Math.floor(time * 8) + lane) % 2 ? '#ffffff' : '#9fe8ff';
      this.quad([a0, b0, b1, a1], fill);

      // Neon edge inset on every tile; stronger on specials.
      ctx.strokeStyle = style.edge;
      ctx.lineWidth = Math.max(0.6, a0[2] * (style.glow ? 0.03 : 0.012));
      if (style.glow) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha *= 0.85;
      }
      ctx.beginPath();
      ctx.moveTo(a0[0], a0[1]);
      ctx.lineTo(b0[0], b0[1]);
      ctx.lineTo(b1[0], b1[1]);
      ctx.lineTo(a1[0], a1[1]);
      ctx.closePath();
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1 - fog * fog * 0.85;
    }

    // Side walls of the slab and glowing rails.
    const left = row[0] !== Tile.Hole;
    const right = row[LANES - 1] !== Tile.Hole;
    if (left) this.side(0, z0, z1);
    if (right) this.side(LANES, z0, z1);
    ctx.globalAlpha = 1;
  }

  private side(x: number, z0: number, z1: number): void {
    const { ctx } = this;
    const t0 = this.project(x, 0, z0);
    const t1 = this.project(x, 0, z1);
    this.quad([t0, t1, this.project(x, -SLAB, z1), this.project(x, -SLAB, z0)], SLAB_SIDE);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = TRACK_RAIL;
    ctx.lineWidth = Math.max(0.8, t0[2] * 0.02);
    ctx.beginPath();
    ctx.moveTo(t0[0], t0[1]);
    ctx.lineTo(t1[0], t1[1]);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---- ball -------------------------------------------------------------

  private drawBall(a: Arcade): void {
    const { ctx } = this;
    const b = a.ball;
    const R = PHYS.radius;
    const falling = b.falling > 0;

    if (!falling) {
      const [sx, sy, s] = this.project(b.x, 0, b.z);
      const k = 1 / (1 + b.y * 0.6);
      ctx.fillStyle = `rgba(0,0,0,${0.55 * k})`;
      ctx.beginPath();
      ctx.ellipse(sx, sy, R * s * 1.05 * k, R * s * 0.32 * k, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const [cx, cy, s] = this.project(b.x, b.y + R, b.z);
    const r = R * s;
    ctx.save();
    if (falling) ctx.globalAlpha = Math.max(0, b.falling / PHYS.fallTime);

    // Halo.
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * (b.warp ? 2.6 : 1.7));
    halo.addColorStop(0, b.warp ? 'rgba(200,245,255,0.55)' : 'rgba(57,230,255,0.28)');
    halo.addColorStop(1, 'rgba(57,230,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * (b.warp ? 2.6 : 1.7), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // Body.
    const body = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.25, '#9ff3ff');
    body.addColorStop(0.7, '#2a6fd6');
    body.addColorStop(1, '#0b1a4a');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Orbit bands: two tilted rings of beads that roll with the ball.
    ctx.clip();
    const roll = b.spin;
    const tilt = Math.max(-0.6, Math.min(0.6, b.vx * 0.12));
    for (let ring = 0; ring < 2; ring++) {
      const offset = ring * 0.9;
      for (let i = 0; i < 16; i++) {
        const t = (i / 16) * Math.PI * 2;
        // Ring around the X axis, shifted by `offset` in the YZ plane, then rolled.
        const px = Math.sin(offset) * Math.cos(t) * 0.35;
        let py = Math.cos(t);
        let pz = Math.sin(t);
        const cr = Math.cos(roll + offset);
        const sr = Math.sin(roll + offset);
        const y2 = py * cr - pz * sr;
        const z2 = py * sr + pz * cr;
        py = y2;
        pz = z2;
        const x3 = px * Math.cos(tilt) - py * Math.sin(tilt);
        const y3 = px * Math.sin(tilt) + py * Math.cos(tilt);
        if (pz > 0.05) continue; // back side
        const depth = -pz;
        ctx.fillStyle = ring === 0 ? `rgba(255,92,200,${0.35 + depth * 0.6})` : `rgba(255,224,102,${0.3 + depth * 0.6})`;
        ctx.beginPath();
        ctx.arc(cx + x3 * r * (ring === 0 ? 1 : 0.9), cy - y3 * r, r * 0.09 * (0.5 + depth), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // ---- background and particles ----------------------------------------

  private drawStars(dt: number, speed: number, warp: boolean): void {
    const { ctx } = this;
    const v = speed * 1.4 + 2;
    ctx.globalCompositeOperation = 'lighter';
    for (const st of this.stars) {
      const zPrev = st.z;
      st.z -= v * dt;
      if (st.z < 1) Object.assign(st, randomStar(140));
      const s = 360 / st.z;
      const x = VIEW_W / 2 + st.x * s;
      const y = HORIZON - 40 + st.y * s;
      const sp = 360 / zPrev;
      const xp = VIEW_W / 2 + st.x * sp;
      const yp = HORIZON - 40 + st.y * sp;
      const alpha = Math.min(1, (140 - st.z) / 50) * st.b;
      ctx.strokeStyle = `rgba(210,225,255,${alpha})`;
      ctx.lineWidth = Math.min(2.4, 0.6 + s * 0.04);
      ctx.beginPath();
      const trail = warp ? 6 : 1.5;
      ctx.moveTo(x, y);
      ctx.lineTo(x + (xp - x) * trail, y + (yp - y) * trail + 0.01);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  private burst(x: number, y: number, z: number, color: string, n: number, power: number): void {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = (0.5 + Math.random()) * power;
      const life = 0.35 + Math.random() * 0.4;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(ang) * sp,
        vy: Math.random() * power * 1.5,
        vz: Math.sin(ang) * sp,
        life,
        max: life,
        color,
      });
    }
  }

  private drawParticles(dt: number): void {
    const { ctx } = this;
    ctx.globalCompositeOperation = 'lighter';
    this.particles = this.particles.filter((p) => (p.life -= dt) > 0);
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 6 * dt;
      if (p.z - this.camZ < NEAR) continue;
      const [sx, sy, s] = this.project(p.x, Math.max(0, p.y), p.z);
      ctx.globalAlpha = p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(0.8, s * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---- HUD and overlays -------------------------------------------------

  private drawHud(f: FrameInfo): void {
    const { ctx } = this;
    const a = f.arcade;
    panel(ctx, 24, 18, 300, 74);
    panel(ctx, VIEW_W / 2 - 200, 18, 400, 74);
    panel(ctx, VIEW_W - 324, 18, 300, 74);

    label(ctx, 'SCORE', 44, 44);
    value(ctx, String(a.score).padStart(7, '0'), 44, 80, 30, HUD_TEXT);

    label(ctx, `COURSE ${a.index + 1}/${a.courses.length}  ×${a.course.multiplier}`, VIEW_W / 2 - 180, 44);
    value(ctx, a.course.name.toUpperCase(), VIEW_W / 2 - 180, 80, 26, HUD_ACCENT);

    label(ctx, clockRunning(a) || a.elapsed > 0 ? 'TIME' : 'TIME  ·  CLOCK STARTS OFF THE PAD', VIEW_W - 304, 44);
    const low = a.timeLeft < 5;
    value(ctx, a.timeLeft.toFixed(2).padStart(5, '0'), VIEW_W - 304, 80, 30, low && Math.floor(f.time * 4) % 2 ? HUD_WARN : HUD_TEXT);

    // Jumps.
    panel(ctx, 24, VIEW_H - 64, 300, 44);
    label(ctx, 'JUMPS', 44, VIEW_H - 36);
    for (let i = 0; i < MAX_JUMPS; i++) {
      ctx.beginPath();
      ctx.arc(130 + i * 20, VIEW_H - 42, 6, 0, Math.PI * 2);
      ctx.fillStyle = i < a.jumps ? HUD_ACCENT : 'rgba(120,130,200,0.25)';
      ctx.fill();
    }

    // Speed meter.
    panel(ctx, VIEW_W - 324, VIEW_H - 64, 300, 44);
    label(ctx, a.ball.warp ? 'WARP' : 'SPEED', VIEW_W - 304, VIEW_H - 36);
    const frac = Math.min(1, Math.max(0, a.ball.vz) / PHYS.boostCap);
    ctx.fillStyle = 'rgba(120,130,200,0.25)';
    ctx.fillRect(VIEW_W - 220, VIEW_H - 50, 176, 16);
    ctx.fillStyle = a.ball.warp ? '#ffffff' : a.ball.vz > PHYS.maxSpeed ? TILE_STYLE[Tile.Boost].edge : HUD_ACCENT;
    ctx.fillRect(VIEW_W - 220, VIEW_H - 50, 176 * (a.ball.warp ? 1 : frac), 16);

    // Course banner.
    if (f.courseTime < 2.6 && a.phase === 'playing') {
      ctx.globalAlpha = Math.min(1, (2.6 - f.courseTime) * 1.5);
      center(ctx, a.course.name.toUpperCase(), VIEW_H / 2 - 40, 54, HUD_TEXT);
      center(ctx, f.touch ? 'Tap Roll to accelerate' : 'Hold ↑ to roll', VIEW_H / 2 + 6, f.touch ? 32 : 22, HUD_ACCENT);
      ctx.globalAlpha = 1;
    }
  }

  private drawOverlay(f: FrameInfo): void {
    const { ctx } = this;
    const a = f.arcade;
    if (a.phase === 'playing') return;
    ctx.fillStyle = 'rgba(4,3,16,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const mid = VIEW_H / 2;
    switch (a.phase) {
      case 'paused':
        center(ctx, 'PAUSED', mid - 20, 60, HUD_TEXT);
        center(ctx, f.touch ? 'Resume or restart the course' : 'P / Esc to resume   ·   R to restart the course', mid + 30, 22, HUD_ACCENT);
        break;
      case 'cleared':
        center(ctx, 'COURSE CLEAR', mid - 70, 60, TILE_STYLE[Tile.Boost].edge);
        center(ctx, `Time left ${a.timeLeft.toFixed(2)}s  ×${a.course.multiplier}   →   +${a.lastBonus}`, mid - 10, 26, HUD_TEXT);
        center(ctx, `Carried into the next course: ${a.timeLeft.toFixed(2)}s and ${a.jumps} jump${a.jumps === 1 ? '' : 's'}`, mid + 30, 22, HUD_ACCENT);
        center(ctx, f.touch ? 'Tap Continue' : 'Press Enter', mid + 90, 24, HUD_TEXT);
        break;
      case 'gameover':
        center(ctx, 'OUT OF TIME', mid - 70, 64, HUD_WARN);
        center(ctx, `Score ${a.score}`, mid - 10, 30, HUD_TEXT);
        center(ctx, a.score >= f.highScore && a.score > 0 ? 'New high score!' : `High score ${f.highScore}`, mid + 30, 22, HUD_ACCENT);
        center(ctx, f.touch ? 'Tap Continue' : 'Press Enter', mid + 90, 24, HUD_TEXT);
        break;
      case 'victory':
        center(ctx, 'ALL ORBITS COMPLETE', mid - 70, 58, TILE_STYLE[Tile.Swap].edge);
        center(ctx, `Final score ${a.score}  (last bonus +${a.lastBonus})`, mid - 10, 30, HUD_TEXT);
        center(ctx, a.score >= f.highScore ? 'New high score!' : `High score ${f.highScore}`, mid + 30, 22, HUD_ACCENT);
        center(ctx, f.touch ? 'Tap Continue' : 'Press Enter', mid + 90, 24, HUD_TEXT);
        break;
      default:
        break;
    }
  }

  private drawTitle(f: FrameInfo): void {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(4,3,16,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const glow = 0.6 + Math.sin(f.time * 2) * 0.2;
    ctx.save();
    ctx.shadowColor = HUD_ACCENT;
    ctx.shadowBlur = 30 * glow;
    center(ctx, 'ORBITAL ROLL', 190, 96, HUD_TEXT);
    ctx.restore();
    center(ctx, 'Roll the length of each course before the clock runs out.', 250, 22, HUD_ACCENT);

    const rows: [Tile, string][] = [
      [Tile.Boost, 'Boost — speeds you up'],
      [Tile.Slow, 'Drag — slows you down'],
      [Tile.Jump, 'Launcher — free jump'],
      [Tile.Rebound, 'Bumper — knocks you back'],
      [Tile.Swap, 'Mirror — left/right swapped'],
      [Tile.Warp, 'Warp — top speed until you crash'],
    ];
    rows.forEach(([tile, text], i) => {
      const x = i < 3 ? 300 : 680;
      const y = 300 + (i % 3) * 44;
      ctx.fillStyle = TILE_STYLE[tile].fill;
      ctx.strokeStyle = TILE_STYLE[tile].edge;
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, 34, 26);
      ctx.strokeRect(x, y, 34, 26);
      ctx.font = '600 20px system-ui, sans-serif';
      ctx.fillStyle = HUD_TEXT;
      ctx.textAlign = 'left';
      ctx.fillText(text, x + 48, y + 20);
    });
    if (f.touch) {
      center(ctx, 'Tap Roll to accelerate · Tap again to coast', 470, 38, HUD_TEXT);
      center(ctx, 'Steer with ◀ ▶ · Hold Brake to slow down', 522, 38, HUD_ACCENT);
      center(ctx, 'Hold Jump for more height', 574, 38, HUD_TEXT);
    } else {
      center(ctx, '← →  steer     ↑ ↓  speed     Space / Enter  jump (hold = higher)     P  pause     R  restart', 470, 19, HUD_TEXT);
      center(ctx, '7 jumps per course · leftover time and jumps carry over · black gaps are holes', 502, 18, HUD_ACCENT);
      if (Math.floor(f.time * 2) % 2 === 0) center(ctx, 'PRESS ENTER TO LAUNCH', 580, 30, HUD_TEXT);
    }
    if (f.highScore > 0) center(ctx, `High score ${f.highScore}`, 630, 20, HUD_ACCENT);
  }
}

// ---- helpers --------------------------------------------------------------

function randomStar(z: number): Star {
  return { x: (Math.random() - 0.5) * 9, y: (Math.random() - 0.62) * 5, z, b: 0.4 + Math.random() * 0.6 };
}

function paintSky(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = VIEW_W;
  c.height = VIEW_H;
  const g = c.getContext('2d')!;
  g.fillStyle = FOG;
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  const blobs: [number, number, number, string][] = [
    [260, 150, 420, 'rgba(140,40,200,0.30)'],
    [980, 110, 380, 'rgba(30,140,220,0.26)'],
    [640, 260, 520, 'rgba(255,60,160,0.12)'],
    [1100, 420, 300, 'rgba(60,40,180,0.22)'],
  ];
  for (const [x, y, r, col] of blobs) {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  // A distant ringed planet on the horizon.
  const px = 1010;
  const py = 170;
  const pr = 54;
  const pg = g.createRadialGradient(px - 18, py - 20, 6, px, py, pr);
  pg.addColorStop(0, '#ffb3e6');
  pg.addColorStop(0.6, '#7a2fa8');
  pg.addColorStop(1, '#1a0a33');
  g.fillStyle = pg;
  g.beginPath();
  g.arc(px, py, pr, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,224,160,0.55)';
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(px, py, pr * 1.9, pr * 0.42, -0.25, 0, Math.PI * 2);
  g.stroke();
  // Horizon glow.
  const hg = g.createLinearGradient(0, HORIZON - 60, 0, HORIZON + 40);
  hg.addColorStop(0, 'rgba(57,230,255,0)');
  hg.addColorStop(0.6, 'rgba(57,230,255,0.10)');
  hg.addColorStop(1, 'rgba(57,230,255,0)');
  g.fillStyle = hg;
  g.fillRect(0, HORIZON - 60, VIEW_W, 100);
  return c;
}

function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(10,8,34,0.72)';
  ctx.strokeStyle = 'rgba(57,230,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number): void {
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,210,255,0.7)';
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
}

function value(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string): void {
  ctx.font = `700 ${size}px ui-monospace, "SFMono-Regular", Menlo, monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
}

function center(ctx: CanvasRenderingContext2D, text: string, y: number, size: number, color: string): void {
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW_W / 2, y);
}
