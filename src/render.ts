/** Procedural canvas renderer: every sprite is drawn with primitives. */

import {
  BARREL_R,
  DEFAULT_PAINT,
  PAINT,
  type Barrel,
  BOSS_TRAITS,
  type BossId,
  type Faller,
  type Game,
  type PaintColor,
  type Player,
  type Splat,
} from './game';
import { faceSprite } from './faces';
import {
  BOSS_GIRDER,
  BOSS_X,
  GIRDERS,
  GIRDER_THICKNESS,
  type Girder,
  H,
  LADDERS,
  type Ladder,
  PAINT_DRUM_X,
  TOP_GIRDER,
  W,
  surfaceY,
} from './level';

type Ctx = CanvasRenderingContext2D;

const C = {
  steel: '#e0a526',
  steelDark: '#8a5a12',
  steelLight: '#ffd25e',
  ladder: '#9fb4c8',
  ladderDark: '#4c5d6e',
  overalls: '#ff7a1a',
  overallsDark: '#c4520a',
  hat: '#ffd21f',
  skin: '#f2b58a',
  boot: '#2a1a10',
  barrel: '#23466e',
  barrelBand: '#9cc3e8',
  metal: '#9aa3ad',
  metalDark: '#5c656e',
  metalHi: '#d5dde4',
  text: '#ffffff',
  hud: '#ff5a3c',
};

const HORIZON = 300;

export class Renderer {
  private readonly bg: HTMLCanvasElement;

  constructor(private readonly ctx: Ctx) {
    ctx.imageSmoothingEnabled = false;
    this.bg = buildBackground();
  }

  draw(game: Game): void {
    const ctx = this.ctx;
    const t = game.tick;
    if (game.phase === 'collapsed') {
      drawCollapsedScreen(ctx, game);
      return;
    }
    if (game.phase === 'collapsing') {
      drawCollapse(ctx, game, this.bg);
      return;
    }
    ctx.drawImage(this.bg, 0, 0);
    drawSea(ctx, t);
    drawFlare(ctx, t);
    drawRigLegs(ctx);

    for (const l of LADDERS) drawLadder(ctx, l);
    GIRDERS.forEach((g, i) => drawGirder(ctx, g, i === TOP_GIRDER));
    for (const s of game.splats) drawSplat(ctx, s);
    drawCorrosion(ctx, game, t);
    drawPaintDrum(ctx, t, game.drumFlare, PAINT[game.drumColor] ?? PAINT[DEFAULT_PAINT]);
    drawBucketStack(ctx);
    drawBoss(ctx, t, game.boss.throwTick, game.phase === 'won', game.bossId, game.boss.paintColor);

    const wet = PAINT[game.lastPaintColor]?.fill ?? PAINT[DEFAULT_PAINT].fill;
    for (const w of game.wrenches) if (!w.taken) drawBrush(ctx, w.x, w.y + Math.sin(t / 12) * 2, -0.6, wet);
    for (const b of game.barrels) drawBucket(ctx, b);

    if (game.phase !== 'title' && game.phase !== 'select') {
      const deathTick = game.phase === 'dying' ? game.phaseTick : -1;
      const paintTick = game.phase === 'fixing' ? game.phaseTick : -1;
      drawPlayer(ctx, game.player, t, deathTick, paintTick, wet);
    }

    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    for (const p of game.popups) {
      ctx.fillStyle = '#ffffff';
      ctx.fillText(p.text, p.x, p.y - (50 - Math.min(p.ttl, 50)) * 0.4);
    }

    drawHud(ctx, game);
    drawOverlay(ctx, game);
  }
}

// ------------------------------------------------------------------ background

function buildBackground(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, '#02040c');
  sky.addColorStop(0.7, '#0a1530');
  sky.addColorStop(1, '#1b2747');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, HORIZON);

  // Deterministic star field.
  let seed = 1337;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.6})`;
    ctx.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * HORIZON * 0.85), rnd() < 0.15 ? 2 : 1, 1);
  }

  // Moon.
  ctx.fillStyle = '#f4f1d8';
  ctx.beginPath();
  ctx.arc(128, 64, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0a1530';
  ctx.beginPath();
  ctx.arc(135, 59, 12, 0, Math.PI * 2);
  ctx.fill();

  // Distant rigs on the horizon.
  ctx.fillStyle = '#0c1426';
  for (const [x, s] of [
    [30, 0.6],
    [300, 0.45],
    [380, 0.7],
  ] as const) {
    distantRig(ctx, x, HORIZON, s);
  }

  // Large derrick silhouette behind the playfield.
  ctx.strokeStyle = '#16233d';
  ctx.lineWidth = 3;
  derrick(ctx, 300, HORIZON + 40, 70, 250);
  return c;
}

function distantRig(ctx: Ctx, x: number, base: number, s: number): void {
  ctx.fillRect(x, base - 20 * s, 60 * s, 6 * s);
  ctx.fillRect(x + 6 * s, base - 14 * s, 4 * s, 14 * s);
  ctx.fillRect(x + 50 * s, base - 14 * s, 4 * s, 14 * s);
  ctx.beginPath();
  ctx.moveTo(x + 18 * s, base - 20 * s);
  ctx.lineTo(x + 28 * s, base - 70 * s);
  ctx.lineTo(x + 38 * s, base - 20 * s);
  ctx.fill();
  ctx.fillStyle = '#ff5a2a';
  ctx.fillRect(x + 27 * s, base - 72 * s, 2, 2);
  ctx.fillStyle = '#0c1426';
}

function derrick(ctx: Ctx, cx: number, base: number, halfW: number, height: number): void {
  const top = base - height;
  const tw = 10;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, base);
  ctx.lineTo(cx - tw, top);
  ctx.lineTo(cx + tw, top);
  ctx.lineTo(cx + halfW, base);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const y0 = base - (height * i) / n;
    const y1 = base - (height * (i + 1)) / n;
    const w0 = halfW - ((halfW - tw) * i) / n;
    const w1 = halfW - ((halfW - tw) * (i + 1)) / n;
    ctx.moveTo(cx - w0, y0);
    ctx.lineTo(cx + w1, y1);
    ctx.moveTo(cx + w0, y0);
    ctx.lineTo(cx - w1, y1);
    ctx.moveTo(cx - w1, y1);
    ctx.lineTo(cx + w1, y1);
  }
  ctx.stroke();
  ctx.fillStyle = '#16233d';
  ctx.fillRect(cx - 16, top - 8, 32, 8);
}

function drawSea(ctx: Ctx, t: number): void {
  const sea = ctx.createLinearGradient(0, HORIZON, 0, H);
  sea.addColorStop(0, '#0d1d3a');
  sea.addColorStop(1, '#030915');
  ctx.fillStyle = sea;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);

  // Flare reflection.
  const flick = 0.5 + 0.25 * Math.sin(t / 5) + 0.15 * Math.sin(t / 2.3);
  ctx.fillStyle = `rgba(255,120,40,${0.12 * flick})`;
  for (let y = HORIZON + 4; y < H; y += 6) {
    const w = 6 + (y - HORIZON) * 0.12 + Math.sin(t / 9 + y) * 4;
    ctx.fillRect(410 - w / 2, y, w, 2);
  }

  // Wave lines.
  for (let row = 0; row < 14; row++) {
    const y = HORIZON + 6 + row * row * 1.1;
    const amp = 1 + row * 0.25;
    ctx.strokeStyle = `rgba(120,170,230,${0.08 + row * 0.012})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const yy = y + Math.sin(x / (14 + row * 2) + t / (30 - row) + row) * amp;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
}

function drawFlare(ctx: Ctx, t: number): void {
  // Flare boom from the right edge.
  ctx.strokeStyle = '#3a4a62';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W, 200);
  ctx.lineTo(420, 70);
  ctx.moveTo(W, 186);
  ctx.lineTo(426, 70);
  for (let i = 0; i < 6; i++) {
    const a = i / 6;
    const b = (i + 1) / 6;
    ctx.moveTo(W + (420 - W) * a, 200 + (70 - 200) * a);
    ctx.lineTo(W + (426 - W) * b, 186 + (70 - 186) * b);
  }
  ctx.stroke();

  const x = 423;
  const y = 66;
  const glow = ctx.createRadialGradient(x, y - 10, 2, x, y - 10, 60);
  const f = 0.75 + 0.25 * Math.sin(t / 4) * Math.sin(t / 7.3);
  glow.addColorStop(0, `rgba(255,170,60,${0.45 * f})`);
  glow.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 60, y - 70, 120, 120);

  const layers: [string, number][] = [
    ['#ff3d10', 1],
    ['#ff8a1c', 0.7],
    ['#ffe27a', 0.4],
  ];
  for (const [col, s] of layers) {
    const h = (26 + Math.sin(t / 3 + s * 5) * 6 + Math.sin(t / 1.7) * 3) * s;
    const w = 9 * s + 2;
    const lean = Math.sin(t / 20) * 4 * s - 4 * s; // wind
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x - w, y - h * 0.5, x + lean, y - h);
    ctx.quadraticCurveTo(x + w, y - h * 0.5, x + w, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#5a6a80';
  ctx.fillRect(x - 4, y, 8, 5);
}

function drawRigLegs(ctx: Ctx): void {
  ctx.fillStyle = '#2a3346';
  for (const x of [40, 220, 400]) {
    ctx.fillRect(x - 6, 494, 12, H - 494);
    ctx.fillStyle = '#3a465e';
    ctx.fillRect(x - 6, 494, 3, H - 494);
    ctx.fillStyle = '#2a3346';
  }
}

// ------------------------------------------------------------------ structures

function drawGirder(ctx: Ctx, g: Girder, isTop: boolean): void {
  const th = GIRDER_THICKNESS;
  ctx.fillStyle = C.steel;
  ctx.beginPath();
  ctx.moveTo(g.x1, g.y1);
  ctx.lineTo(g.x2, g.y2);
  ctx.lineTo(g.x2, g.y2 + th);
  ctx.lineTo(g.x1, g.y1 + th);
  ctx.closePath();
  ctx.fill();

  // Top/bottom flanges.
  ctx.strokeStyle = C.steelLight;
  ctx.lineWidth = 1;
  line(ctx, g.x1, g.y1 + 0.5, g.x2, g.y2 + 0.5);
  ctx.strokeStyle = C.steelDark;
  line(ctx, g.x1, g.y1 + th - 0.5, g.x2, g.y2 + th - 0.5);

  // Truss zig-zag.
  ctx.beginPath();
  const step = 10;
  for (let x = g.x1; x < g.x2; x += step) {
    const x2 = Math.min(x + step, g.x2);
    const xm = (x + x2) / 2;
    ctx.moveTo(x, surfaceY(g, x) + th - 2);
    ctx.lineTo(xm, surfaceY(g, xm) + 2);
    ctx.lineTo(x2, surfaceY(g, x2) + th - 2);
  }
  ctx.stroke();

  if (isTop) {
    // Helideck-style hazard edge on the rescue platform.
    for (let x = g.x1; x < g.x2; x += 8) {
      ctx.fillStyle = (x / 8) % 2 === 0 ? '#111' : '#ffd21f';
      ctx.fillRect(x, g.y1 - 3, 8, 3);
    }
  }
}

function drawLadder(ctx: Ctx, l: Ladder): void {
  const top = l.top + GIRDER_THICKNESS;
  const x0 = l.x - 7;
  const x1 = l.x + 7;
  ctx.fillStyle = C.ladderDark;
  for (let y = l.bottom - 5; y > top; y -= 7) ctx.fillRect(x0, y, x1 - x0, 2);
  ctx.fillStyle = C.ladder;
  ctx.fillRect(x0 - 1, top, 2, l.bottom - top);
  ctx.fillRect(x1 - 1, top, 2, l.bottom - top);
}

function paintOf(i: number): PaintColor {
  return PAINT[((i % PAINT.length) + PAINT.length) % PAINT.length]!;
}

function drawPaintDrum(ctx: Ctx, t: number, flare: number, paint: PaintColor): void {
  const g = GIRDERS[0];
  const base = surfaceY(g, PAINT_DRUM_X);
  const x = PAINT_DRUM_X;
  // Spill tray with a little pooled colour even when idle.
  ctx.fillStyle = '#6a7180';
  ctx.fillRect(x - 16, base - 8, 36, 8);
  ctx.fillStyle = '#4a5160';
  ctx.fillRect(x - 16, base - 2, 36, 2);
  ctx.fillStyle = flare > 0 ? paint.fill : '#3dcc4a';
  ctx.globalAlpha = flare > 0 ? 1 : 0.55;
  ctx.fillRect(x - 13, base - 6, 30, 4);
  ctx.globalAlpha = 1;
  if (flare > 0) {
    ctx.fillStyle = paint.hi;
    ctx.globalAlpha = Math.min(1, flare / 20);
    ctx.fillRect(x - 13, base - 6, 30, 2);
    ctx.globalAlpha = 1;
  }
  // Open mixing drum, paint-stained.
  const y = base - 28;
  ctx.fillStyle = '#8a929c';
  ctx.fillRect(x - 11, y + 6, 24, 16);
  ctx.fillStyle = '#e23b2e';
  ctx.fillRect(x - 11, y + 10, 4, 7);
  ctx.fillStyle = '#2e6fe2';
  ctx.fillRect(x + 9, y + 12, 4, 6);
  ctx.fillStyle = '#f0d21a';
  ctx.fillRect(x - 2, y + 18, 5, 3);
  ctx.fillStyle = '#d8dee4';
  ctx.beginPath();
  ctx.ellipse(x + 1, y + 6, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flare > 0 ? paint.fill : '#2a2420';
  ctx.beginPath();
  ctx.ellipse(x + 1, y + 6, 9, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('MIX', x + 1, y + 19);
  // Splash droplets when a bucket lands in the mixer.
  if (flare > 0) {
    const big = flare / 18;
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + t / 6;
      const h = (6 + (i % 3) * 4) * big * Math.abs(Math.sin(t / 3 + i));
      ctx.fillStyle = i % 2 ? paint.hi : paint.fill;
      const dx = Math.cos(a) * (4 + i);
      ctx.beginPath();
      ctx.ellipse(x + dx, y + 4 - h, 2, 3 + big, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBucketStack(ctx: Ctx): void {
  const g = GIRDERS[BOSS_GIRDER];
  const by = surfaceY(g, 14);
  const colors = [0, 2, 4];
  for (const [i, [dx, dy]] of (
    [
      [6, 0],
      [20, 0],
      [13, 1],
    ] as const
  ).entries()) {
    uprightBucket(ctx, dx, by - 16 - dy * 16, paintOf(colors[i]!));
  }
}

function uprightBucket(ctx: Ctx, x: number, y: number, paint: PaintColor): void {
  // Wooden-looking? No: metal pail, lid, handle, drips.
  ctx.fillStyle = C.metalDark;
  ctx.beginPath();
  ctx.moveTo(x - 6, y + 2);
  ctx.lineTo(x - 7, y + 16);
  ctx.lineTo(x + 7, y + 16);
  ctx.lineTo(x + 6, y + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = paint.fill;
  ctx.beginPath();
  ctx.moveTo(x - 5, y + 5);
  ctx.lineTo(x - 6, y + 15);
  ctx.lineTo(x + 6, y + 15);
  ctx.lineTo(x + 5, y + 5);
  ctx.closePath();
  ctx.fill();
  // Drips.
  ctx.fillStyle = paint.shade;
  ctx.fillRect(x - 3, y + 8, 2, 6);
  ctx.fillRect(x + 2, y + 7, 2, 5);
  // Lid.
  ctx.fillStyle = C.metalHi;
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 7, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.metalDark;
  ctx.lineWidth = 1;
  ctx.stroke();
  // Handle.
  ctx.strokeStyle = '#2a2a2e';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y + 4, 7, Math.PI + 0.3, -0.3);
  ctx.stroke();
}

function drawBucket(ctx: Ctx, b: Barrel): void {
  const paint = paintOf(b.color);
  ctx.save();
  ctx.translate(Math.round(b.x), Math.round(b.y));
  if (b.state === 'ladder') {
    ctx.fillStyle = C.metal;
    ctx.beginPath();
    ctx.ellipse(0, 0, BARREL_R + 2, BARREL_R - 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = paint.fill;
    ctx.beginPath();
    ctx.ellipse(0, 0, BARREL_R - 1, BARREL_R - 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.metalDark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, BARREL_R + 2, BARREL_R - 2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#2a2a2e';
    ctx.beginPath();
    ctx.arc(0, -2, BARREL_R, Math.PI + 0.4, -0.4);
    ctx.stroke();
  } else {
    ctx.rotate(b.spin);
    // Paint-filled pail with a thin metal rim, tumbling on its side.
    ctx.fillStyle = C.metal;
    ctx.beginPath();
    ctx.arc(0, 0, BARREL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = paint.fill;
    ctx.beginPath();
    ctx.arc(0, 0, BARREL_R - 1.5, 0, Math.PI * 2);
    ctx.fill();
    // Small lid cap, not a half-circle.
    ctx.fillStyle = C.metalHi;
    ctx.beginPath();
    ctx.arc(0, 0, BARREL_R - 0.5, -0.45, 0.45);
    ctx.lineTo(0, 0);
    ctx.fill();
    ctx.strokeStyle = C.metalDark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, BARREL_R, 0, Math.PI * 2);
    ctx.stroke();
    // Paint drips running down the side (rotate with the bucket).
    ctx.fillStyle = paint.shade;
    ctx.beginPath();
    ctx.ellipse(-3, 3, 1.5, 3.4, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(2, 4, 1.3, 3.8, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = paint.hi;
    ctx.fillRect(-4, -1, 2, 2);
    // Wire handle.
    ctx.strokeStyle = '#2a2a2e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, BARREL_R + 3, -2.5, -0.6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSplat(ctx: Ctx, s: Splat): void {
  const paint = paintOf(s.color);
  const g = GIRDERS[s.girder];
  if (!g) return;
  const y = surfaceY(g, s.x);
  ctx.save();
  ctx.translate(Math.round(s.x), Math.round(y));
  let seed = s.seed | 0;
  const rnd = (): number => {
    seed = (seed * 16807 + 0) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 6; i++) {
    const ox = (rnd() - 0.5) * 16;
    const oy = (rnd() - 0.6) * 5;
    const rx = 3 + rnd() * 5;
    const ry = 2 + rnd() * 3;
    ctx.fillStyle = i % 2 ? paint.fill : paint.shade;
    ctx.beginPath();
    ctx.ellipse(ox, oy, rx, ry, (rnd() - 0.5) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Drips down the girder face.
  ctx.fillStyle = paint.shade;
  for (let i = 0; i < 3; i++) {
    const dx = (rnd() - 0.5) * 10;
    const h = 4 + rnd() * 7;
    ctx.fillRect(dx - 1, 1, 2, h);
    ctx.beginPath();
    ctx.arc(dx, 1 + h, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x + seed * 13, 374761393) + Math.imul(y - seed, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function drawCorrosion(ctx: Ctx, game: Game, t: number): void {
  const g = GIRDERS[TOP_GIRDER];
  const y = g.y1;
  const amount = game.corrosion;
  if (amount <= 0 && game.phase !== 'won' && game.phase !== 'fixing') return;
  const front = game.corrosionFrontX();
  const fixing = game.phase === 'fixing';
  const won = game.phase === 'won';
  const paintTick = fixing ? game.phaseTick : won ? 200 : 0;
  const cover = fixing || won ? Math.min(1, Math.max(0, (paintTick - 18) / 90)) : 0;
  const paint = paintOf(game.lastPaintColor);
  const drop = 4 + Math.min(1, amount) * 10;

  const stamp = (kind: 'corrosion' | 'paint' | 'metal', x0: number, x1: number): void => {
    const step = 2;
    const d = kind === 'metal' ? 6 : drop;
    for (let x = Math.floor(x0) - 4; x <= x1 + 2; x += step) {
      const along = (x - x0) / Math.max(8, x1 - x0);
      const frontJitter = (hash2(x, 3, 11) - 0.5) * 8;
      if (kind === 'corrosion' && x < x0 + frontJitter) continue;
      for (let dy = -2; dy <= d + 6; dy += step) {
        const n = hash2(x, y + dy, 7);
        const flake = hash2(Math.floor(x / 3), y + Math.floor(dy / 3), 19);
        // Irregular underside drips, denser toward the right end.
        const dripChance = dy > 6 ? 0.35 + along * 0.25 + flake * 0.2 : 1;
        if (dy > 4 && n > dripChance) continue;
        if (dy < 0 && hash2(x, dy, 5) > 0.7) continue;
        const pit = hash2(x, y + dy, 31) > 0.86;
        let color: string;
        if (kind === 'metal') {
          color = pit ? '#8a96a2' : flake > 0.6 ? '#e8eef4' : n > 0.5 ? '#c5ced6' : '#a8b2bc';
        } else if (kind === 'paint') {
          color = pit ? paint.shade : n > 0.65 ? paint.hi : paint.fill;
        } else if (pit) color = '#3a1a0c';
        else if (flake > 0.72) color = '#e08a2e';
        else if (n > 0.6) color = '#c45a1a';
        else if (n > 0.3) color = '#8a3a12';
        else color = '#6a2a10';
        ctx.fillStyle = color;
        ctx.fillRect(x, y + dy, step, step);
      }
    }
  };

  const right = g.x2;
  if (won || (fixing && cover >= 1)) {
    stamp('metal', front, right);
    if (won || paintTick > 110) {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 10; i++) {
        const tw = (Math.floor(t / 6) + i) % 8 < 5;
        if (!tw) continue;
        const sx = Math.floor(front + hash2(i, 2, 4) * (right - front));
        const sy = y - 4 + Math.floor(hash2(i, 3, 9) * 8);
        ctx.fillRect(sx, sy, 2, 2);
        ctx.fillRect(sx - 1, sy + 1, 4, 1);
        ctx.fillRect(sx + 1, sy - 1, 1, 4);
      }
    }
  } else if (fixing && cover > 0) {
    stamp('corrosion', front, right);
    ctx.save();
    ctx.beginPath();
    ctx.rect(front - 6, y - 8, (right - front + 12) * cover, drop + 20);
    ctx.clip();
    stamp('paint', front, right);
    ctx.restore();
  } else if (right - front > 2) {
    stamp('corrosion', front, right);
  }

  if (!fixing && !won && amount > 0.04 && Math.floor(t / 40) % 3 !== 0) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('CREAK!', Math.min(right - 48, front + 6), y - 10);
  }
}

function drawHardHat(ctx: Ctx, hatTop: number): void {
  const brimY = hatTop + 7;
  ctx.fillStyle = C.hat;
  // Rounded dome.
  ctx.beginPath();
  ctx.ellipse(0, brimY - 1, 11, 8, 0, Math.PI, 0);
  ctx.fill();
  // Brim.
  ctx.beginPath();
  ctx.ellipse(0, brimY, 14, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Centre ridge.
  ctx.fillStyle = '#c99a00';
  ctx.beginPath();
  ctx.ellipse(0, hatTop + 5, 1.6, 5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawCollapse(ctx: Ctx, game: Game, bg: HTMLCanvasElement): void {
  const tick = game.phaseTick;
  const amp = tick < 24 ? 6 : Math.max(0, 5 - tick / 28);
  const sx = Math.round(Math.sin(tick * 1.7) * amp);
  const sy = Math.round(Math.cos(tick * 2.1) * amp * 0.6);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.drawImage(bg, 0, 0);
  drawSea(ctx, game.tick);
  drawFlare(ctx, game.tick);
  drawRigLegs(ctx);
  for (const f of game.fallers) drawFaller(ctx, f, game);
  ctx.restore();
  if (tick > 100) {
    ctx.fillStyle = `rgba(0,0,0,${Math.min(1, (tick - 100) / 50)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawFaller(ctx: Ctx, f: Faller, game: Game): void {
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.rot);
  switch (f.kind) {
    case 'girder': {
      const g = GIRDERS[f.i]!;
      const mx = (g.x1 + g.x2) / 2;
      const my = (g.y1 + g.y2) / 2;
      ctx.translate(-mx, -my);
      drawGirder(ctx, g, false);
      break;
    }
    case 'beam': {
      ctx.fillStyle = C.steel;
      ctx.fillRect(-f.w / 2, 0, f.w, f.h);
      ctx.fillStyle = C.steelLight;
      ctx.fillRect(-f.w / 2, 0, f.w, 1);
      if (f.color === 1) {
        // Right half still looks corroded as it falls.
        ctx.fillStyle = '#8a3a12';
        ctx.fillRect(-f.w / 2, 0, f.w, 6);
        ctx.fillStyle = '#c45a1a';
        for (let i = 0; i < f.w; i += 5) ctx.fillRect(-f.w / 2 + i, 6, 3, 4 + (i % 3));
      }
      break;
    }
    case 'ladder': {
      const l = LADDERS[f.i]!;
      ctx.translate(-l.x, -(l.top + l.bottom) / 2);
      drawLadder(ctx, l);
      break;
    }
    case 'player': {
      const wet = paintOf(game.lastPaintColor).fill;
      drawPlayer(ctx, { ...game.player, x: 0, y: 0, dir: 1, state: 'air' }, game.tick, 20, -1, wet);
      break;
    }
    case 'boss': {
      ctx.translate(-BOSS_X, 0);
      // drawBoss translates by BOSS_X and feet; we already moved to faller x,y (feet).
      // Shift back x, keep y at 0 relative? drawBoss uses surfaceY for feet.
      // Instead draw a compact boss at origin:
      drawBossAtOrigin(ctx, game);
      break;
    }
    case 'bucket':
      drawBucket(ctx, {
        x: 0, y: 0, vx: 0, vy: 0, dir: 1, state: 'roll', girder: 0,
        ladder: null, spin: 0, bounced: false, color: f.color,
      });
      break;
    case 'brush':
      drawBrush(ctx, 0, 0, f.rot, paintOf(game.lastPaintColor).fill);
      break;
    case 'drum':
      ctx.fillStyle = '#8a929c';
      ctx.fillRect(-12, -8, 24, 16);
      ctx.fillStyle = '#d8dee4';
      ctx.beginPath();
      ctx.ellipse(0, -8, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'shard': {
      ctx.fillStyle = f.color === 0 ? C.steel : f.color === 1 ? '#c45a1a' : C.steelDark;
      ctx.fillRect(-f.w / 2, -f.h / 2, f.w, f.h);
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

function drawBossAtOrigin(ctx: Ctx, game: Game): void {
  // Reuse drawBoss by faking a translate inverse: drawBoss translates to BOSS_X, feet.
  // We'll just call drawBoss after translating back so feet land on 0.
  const feet = surfaceY(GIRDERS[BOSS_GIRDER], BOSS_X);
  ctx.translate(-BOSS_X, -Math.round(feet));
  drawBoss(ctx, game.tick, 0, false, game.bossId, game.boss.paintColor);
}

function drawCollapsedScreen(ctx: Ctx, game: Game): void {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  const blink = Math.floor(game.tick / 30) % 2 === 0;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff4a4a';
  ctx.font = 'bold 28px monospace';
  ctx.fillText('GAME OVER', W / 2, H / 2 - 24);
  ctx.fillStyle = blink ? C.hud : '#fff';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('TRY AGAIN', W / 2, H / 2 + 12);
  ctx.fillStyle = '#9fd0ff';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('B or ESC to choose boss', W / 2, H / 2 + 40);
}

// ------------------------------------------------------------------ actors

function drawBrush(ctx: Ctx, x: number, y: number, angle: number, wet: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Wooden handle.
  ctx.fillStyle = '#6a4218';
  ctx.fillRect(-2, 0, 4, 16);
  ctx.fillStyle = '#8a5a28';
  ctx.fillRect(-1, 0, 2, 16);
  // Metal ferrule.
  ctx.fillStyle = '#c9d3dd';
  ctx.fillRect(-3, -4, 6, 5);
  ctx.fillStyle = '#8a96a0';
  ctx.fillRect(-3, -2, 6, 1);
  // Bristles, wet at the tip.
  ctx.fillStyle = '#5a3a18';
  ctx.fillRect(-3, -11, 6, 7);
  ctx.fillStyle = wet;
  ctx.fillRect(-3, -13, 2, 4);
  ctx.fillRect(-1, -14, 2, 5);
  ctx.fillRect(1, -12, 2, 3);
  ctx.restore();
}

function drawPlayer(ctx: Ctx, p: Player, t: number, deathTick: number, paintTick: number, wet: string): void {
  ctx.save();
  ctx.translate(Math.round(p.x), Math.round(p.y));

  if (deathTick >= 0) {
    // Spin, then lie flat.
    if (deathTick < 60) ctx.rotate((Math.floor(deathTick / 6) * Math.PI) / 2);
    else {
      ctx.rotate(Math.PI / 2);
      ctx.translate(-8, 0);
    }
    if (deathTick < 60) ctx.translate(0, 14);
  } else if (p.dir < 0) ctx.scale(-1, 1);

  const climbing = p.state === 'ladder';
  const stride = Math.floor(p.walkDist / 6) % 2;

  // Legs & boots.
  ctx.fillStyle = C.overallsDark;
  if (climbing) {
    const s = stride ? 3 : -3;
    ctx.fillRect(-6, -10 + s, 5, 8);
    ctx.fillRect(1, -10 - s, 5, 8);
    ctx.fillStyle = C.boot;
    ctx.fillRect(-6, -3 + s, 5, 3);
    ctx.fillRect(1, -3 - s, 5, 3);
  } else if (p.state === 'air') {
    ctx.fillRect(-6, -10, 5, 7);
    ctx.fillRect(2, -11, 5, 6);
    ctx.fillStyle = C.boot;
    ctx.fillRect(-7, -3, 7, 3);
    ctx.fillRect(3, -6, 7, 3);
  } else {
    const s = stride ? 2 : 0;
    ctx.fillRect(-6 + s, -10, 5, 8);
    ctx.fillRect(1 - s, -10, 5, 8);
    ctx.fillStyle = C.boot;
    ctx.fillRect(-6 + s, -3, 6, 3);
    ctx.fillRect(1 - s, -3, 7, 3);
  }

  // Torso: orange overalls with reflective strip.
  ctx.fillStyle = C.overalls;
  ctx.fillRect(-7, -18, 14, 9);
  ctx.fillStyle = '#e8f0ff';
  ctx.fillRect(-7, -14, 14, 2);
  ctx.fillStyle = C.overallsDark;
  ctx.fillRect(-4, -18, 2, 4);
  ctx.fillRect(2, -18, 2, 4);

  // Arms.
  ctx.fillStyle = C.overalls;
  if (climbing) {
    const s = stride ? -3 : 3;
    ctx.fillRect(-9, -24 + s, 3, 8);
    ctx.fillRect(6, -24 - s, 3, 8);
  } else if (p.wrench > 0 || paintTick >= 0) {
    ctx.fillRect(3, -20, 7, 3);
  } else {
    ctx.fillRect(-9, -18, 3, 7);
    ctx.fillRect(5, -18, 4, 7);
    ctx.fillStyle = C.skin;
    ctx.fillRect(5, -12, 4, 2);
  }

  // Head.
  ctx.fillStyle = C.skin;
  ctx.fillRect(-5, -24, 10, 7);
  if (!climbing) {
    ctx.fillStyle = '#000';
    ctx.fillRect(2, -23, 2, 2);
    ctx.fillStyle = '#5a3015';
    ctx.fillRect(1, -19, 5, 2); // moustache
  }

  // Hard hat.
  ctx.fillStyle = C.hat;
  ctx.fillRect(-6, -29, 12, 5);
  ctx.fillRect(-7, -25, 16, 2);
  ctx.fillStyle = '#fff3a0';
  ctx.fillRect(-3, -28, 3, 2);

  if ((p.wrench > 0 || paintTick >= 0) && deathTick < 0) {
    const up = paintTick >= 0
      ? Math.floor(paintTick / 9) % 2 === 0
      : Math.floor(t / 8) % 2 === 0;
    if (up) drawBrush(ctx, 9, -34, -0.4, wet);
    else drawBrush(ctx, 18, -16, Math.PI / 2 - 0.15, wet);
  }
  ctx.restore();
}

function drawBoss(ctx: Ctx, t: number, throwTick: number, defeated: boolean, bossId: BossId, paintColor: number): void {
  const g = GIRDERS[BOSS_GIRDER];
  const feet = surfaceY(g, BOSS_X);
  ctx.save();
  ctx.translate(BOSS_X, Math.round(feet));
  const lifting = throwTick > 0 && throwTick < 36;
  const thrown = throwTick >= 36;
  const beat = !lifting && !thrown && !defeated && Math.floor(t / 10) % 6 < 2;

  const face = faceSprite(bossId);
  const neck = 34; // bottom of the face, above the feet
  const faceX = Math.round(-face.w / 2);
  const faceY = -neck - face.h;
  // Hat sits on the crown, covering the top hair but not the eyes.
  const hatTop = faceY + 1;
  const suit = '#2a3d55';
  const suitLite = '#3d5474';
  const hand = '#d48458';

  // Boots and legs.
  ctx.fillStyle = '#1a1a22';
  ctx.fillRect(-14, -8, 11, 8);
  ctx.fillRect(3, -8, 11, 8);
  ctx.fillStyle = suit;
  ctx.fillRect(-14, -16, 11, 10);
  ctx.fillRect(3, -16, 11, 10);

  // Torso in navy coveralls with a reflective stripe.
  ctx.fillStyle = suit;
  ctx.fillRect(-18, -38, 36, 24);
  ctx.fillStyle = suitLite;
  ctx.fillRect(-12, -34, 24, 14);
  ctx.fillStyle = C.overalls;
  ctx.fillRect(-18, -22, 36, 4);
  // Short neck so the chin meets the coveralls.
  ctx.fillStyle = hand;
  ctx.fillRect(-5, -40, 10, 8);

  // Arms, with the barrel held above the hard hat while winding up.
  const armTop = hatTop - 8;
  if (lifting) {
    ctx.fillStyle = suit;
    ctx.fillRect(-26, armTop, 9, -armTop - 20);
    ctx.fillRect(17, armTop, 9, -armTop - 20);
    ctx.fillStyle = hand;
    ctx.fillRect(-26, armTop, 9, 7);
    ctx.fillRect(17, armTop, 9, 7);
    const by = hatTop - 18;
    uprightBucket(ctx, 0, by, paintOf(paintColor));
  } else if (thrown) {
    ctx.fillStyle = suit;
    ctx.fillRect(-26, -38, 9, 22);
    ctx.fillRect(18, -32, 26, 8);
    ctx.fillStyle = hand;
    ctx.fillRect(-26, -20, 9, 6);
    ctx.fillRect(38, -32, 6, 8);
  } else if (beat) {
    ctx.fillStyle = suit;
    ctx.fillRect(-24, -42, 9, 18);
    ctx.fillRect(15, -42, 9, 18);
    ctx.fillStyle = hand;
    ctx.fillRect(-24, -46, 9, 7);
    ctx.fillRect(15, -46, 9, 7);
  } else {
    ctx.fillStyle = suit;
    ctx.fillRect(-26, -36, 9, 28);
    ctx.fillRect(17, -36, 9, 28);
    ctx.fillStyle = hand;
    ctx.fillRect(-26, -12, 9, 6);
    ctx.fillRect(17, -12, 9, 6);
  }

  // Pixel-art face in place of the old gorilla head.
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(face.canvas, faceX, faceY);

  // Rounded hard hat: dome + brim, sitting on the hair.
  drawHardHat(ctx, hatTop);
  ctx.restore();
}

function drawSelect(ctx: Ctx, game: Game): void {
  const blink = Math.floor(game.tick / 30) % 2 === 0;
  const scale = 8;
  const slotW = 18 * scale + 28;
  const slotH = 22 * scale + 28;
  const gap = 24;
  const totalW = slotW * 2 + gap;
  const panelW = totalW + 40;
  const panelH = 70 + slotH + 78;
  const px = (W - panelW) / 2;
  const py = (H - panelH) / 2 - 10;

  ctx.fillStyle = 'rgba(0,0,0,0.78)';
  ctx.fillRect(px, py, panelW, panelH);
  ctx.strokeStyle = C.hat;
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, panelW, panelH);

  ctx.textAlign = 'center';
  ctx.font = 'bold 16px monospace';
  ctx.fillStyle = C.hat;
  ctx.fillText('CHOOSE YOUR BOSS', W / 2, py + 28);
  ctx.font = 'bold 11px monospace';
  ctx.fillStyle = '#9fd0ff';
  ctx.fillText(game.pendingNextLevel ? `Who throws on level ${game.level + 1}?` : 'Who throws the paint buckets?', W / 2, py + 46);

  const ids: readonly BossId[] = [1, 2];
  const labels = ['Boss 1', 'Boss 2'];
  const startX = (W - totalW) / 2;
  ctx.imageSmoothingEnabled = false;
  ids.forEach((id, i) => {
    const face = faceSprite(id);
    const sx = startX + i * (slotW + gap);
    const sy = py + 58;
    const selected = game.bossId === id;
    ctx.fillStyle = selected ? 'rgba(255,210,31,0.18)' : 'rgba(20,30,48,0.9)';
    ctx.fillRect(sx, sy, slotW, slotH);
    ctx.strokeStyle = selected ? C.hat : '#4c5d6e';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.strokeRect(sx + 0.5, sy + 0.5, slotW - 1, slotH - 1);

    const dw = face.w * scale;
    const dh = face.h * scale;
    const dx = Math.round(sx + (slotW - dw) / 2);
    const dy = Math.round(sy + (slotH - dh) / 2);
    ctx.drawImage(face.canvas, 0, 0, face.w, face.h, dx, dy, dw, dh);

    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = selected ? C.hat : C.text;
    ctx.textAlign = 'center';
    ctx.fillText(labels[i]!, sx + slotW / 2, sy + slotH + 18);
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#9fd0ff';
    ctx.fillText(BOSS_TRAITS[id].label, sx + slotW / 2, sy + slotH + 31);
  });

  ctx.font = 'bold 11px monospace';
  ctx.fillStyle = '#fff';
  ctx.fillText('Left / Right  or  A / D', W / 2, py + panelH - 36);
  ctx.fillStyle = C.hud;
  ctx.font = 'bold 13px monospace';
  ctx.fillText(blink ? 'PRESS ENTER' : '', W / 2, py + panelH - 16);
}

// ------------------------------------------------------------------ HUD & overlays

function drawHud(ctx: Ctx, game: Game): void {
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = C.hud;
  ctx.fillText('1UP', 12, 16);
  ctx.fillText('HIGH', 170, 16);
  ctx.fillStyle = C.text;
  ctx.fillText(pad(game.score), 12, 30);
  ctx.fillText(pad(game.high), 170, 30);
  ctx.fillStyle = C.hud;
  ctx.fillText('LEVEL', 268, 16);
  ctx.fillStyle = C.text;
  ctx.fillText(String(game.level), 268, 30);

  // Bonus box.
  ctx.strokeStyle = '#4ea3ff';
  ctx.lineWidth = 2;
  ctx.strokeRect(338, 6, 62, 30);
  ctx.fillStyle = '#4ea3ff';
  ctx.font = 'bold 9px monospace';
  ctx.fillText('BONUS', 352, 17);
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = game.bonus <= 1000 && game.tick % 30 < 15 ? '#ff4040' : C.text;
  ctx.fillText(String(game.bonus).padStart(4, '0'), 354, 31);

  // Lives as little hard hats.
  for (let i = 0; i < game.lives - (game.phase === 'dying' ? 1 : 0); i++) {
    ctx.fillStyle = C.hat;
    ctx.fillRect(12 + i * 16, 38, 10, 4);
    ctx.fillRect(11 + i * 16, 41, 13, 2);
  }

  // Corrosion spread meter (left, clear of the top beam).
  const corrBar = (game.phase === 'won' || (game.phase === 'fixing' && game.phaseTick > 110))
    ? 0
    : game.corrosion;
  ctx.fillStyle = '#c45a1a';
  ctx.font = 'bold 7px monospace';
  ctx.fillText('CORROSION', 12, 58);
  ctx.strokeStyle = '#c45a1a';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 62, 80, 10);
  ctx.fillStyle = corrBar > 0.75 && game.tick % 30 < 15 ? '#ff4040' : '#c45a1a';
  ctx.fillRect(14, 64, Math.max(0, 76 * corrBar), 6);
}


function drawOverlay(ctx: Ctx, game: Game): void {
  const panel = (lines: [string, string, number][]) => {
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    const h = lines.length * 22 + 26;
    ctx.fillRect(40, H / 2 - h / 2 - 20, W - 80, h);
    ctx.strokeStyle = C.hat;
    ctx.lineWidth = 2;
    ctx.strokeRect(40, H / 2 - h / 2 - 20, W - 80, h);
    ctx.textAlign = 'center';
    lines.forEach(([text, color, size], i) => {
      ctx.font = `bold ${size}px monospace`;
      ctx.fillStyle = color;
      ctx.fillText(text, W / 2, H / 2 - h / 2 + 8 + i * 22);
    });
  };
  const blink = Math.floor(game.tick / 30) % 2 === 0;
  switch (game.phase) {
    case 'title':
      panel([
        ['RINKEY DING', C.hat, 26],
        ['Offshore Repaint', '#9fd0ff', 13],
        ['', '#fff', 12],
        ['Arrows/WASD move & climb', '#fff', 12],
        ['Space jump   P pause   M mute', '#fff', 12],
        [blink ? 'PRESS ENTER' : '', C.hud, 14],
      ]);
      break;
    case 'select':
      drawSelect(ctx, game);
      break;
    case 'won':
      panel([
        ['CORROSION FIXED!', '#7dff8a', 20],
        [`Bonus ${game.bonus}   Corrosion ${game.corrosionBonus}`, '#fff', 12],
        [`Score ${game.score}`, '#fff', 14],
        [blink ? `PRESS ENTER FOR LEVEL ${game.level + 1}` : '', C.hud, 12],
        ['then choose your boss', '#9fd0ff', 12],
      ]);
      break;
    case 'gameover':
      panel([
        ['GAME OVER', '#ff4a4a', 24],
        [`Score ${game.score}`, '#fff', 14],
        [blink ? 'PRESS ENTER TO RESTART' : '', C.hud, 12],
        ['B or ESC to choose boss', '#9fd0ff', 12],
      ]);
      break;
    case 'playing':
      if (game.paused) panel([['PAUSED', '#fff', 20]]);
      break;
    default:
      break;
  }
}

function pad(n: number): string {
  return String(n).padStart(6, '0');
}

function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
