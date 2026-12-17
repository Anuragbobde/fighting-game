import { GROUND, H, MAXHP, MOVES, SPECIAL_COST, W } from './constants';
import type { Fireball, Particle } from './constants';
import type { Fighter } from './engine';

type V = [number, number];
const FONT = "'Russo One', Impact, 'Arial Black', sans-serif";

/* ------------------------------------------------------------------ */
/* Stage                                                               */
/* ------------------------------------------------------------------ */
export function buildStage(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const horizon = GROUND - 30;

  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#0d0626');
  sky.addColorStop(0.45, '#3b0f5e');
  sky.addColorStop(0.8, '#b6296b');
  sky.addColorStop(1, '#ff7a45');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon);

  // stars
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 70; i++) {
    ctx.globalAlpha = 0.3 + rnd() * 0.6;
    ctx.fillRect(rnd() * W, rnd() * 220, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;

  // striped sun
  const sx = W / 2;
  const sy = 270;
  const sr = 120;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, sy);
  let yy = sy;
  let gap = 3;
  let band = 8;
  while (yy < sy + sr) {
    ctx.rect(0, yy + gap, W, band);
    yy += gap + band;
    gap += 2.2;
    band = Math.max(3, band - 0.7);
  }
  ctx.clip();
  const sun = ctx.createLinearGradient(0, sy - sr, 0, sy + sr);
  sun.addColorStop(0, '#fff176');
  sun.addColorStop(0.55, '#ff8a65');
  sun.addColorStop(1, '#ec407a');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // glow around sun
  const glow = ctx.createRadialGradient(sx, sy, sr * 0.8, sx, sy, sr * 2.2);
  glow.addColorStop(0, 'rgba(255,120,120,0.35)');
  glow.addColorStop(1, 'rgba(255,120,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, horizon);

  // far skyline
  const skyline = (base: number, minH: number, maxH: number, color: string, windows: boolean) => {
    ctx.fillStyle = color;
    let x = -10;
    while (x < W) {
      const bw = 30 + rnd() * 55;
      const bh = minH + rnd() * (maxH - minH);
      ctx.fillRect(x, base - bh, bw, bh);
      if (windows) {
        for (let wy = base - bh + 8; wy < base - 6; wy += 11) {
          for (let wx = x + 5; wx < x + bw - 6; wx += 9) {
            if (rnd() > 0.72) {
              ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,230,140,0.85)' : 'rgba(120,230,255,0.8)';
              ctx.fillRect(wx, wy, 3.5, 5);
            }
          }
        }
        ctx.fillStyle = color;
      }
      x += bw + rnd() * 6;
    }
  };
  skyline(horizon + 4, 50, 150, '#2a0e4a', false);
  skyline(horizon + 4, 25, 105, '#17082e', true);

  // floor
  const floor = ctx.createLinearGradient(0, horizon, 0, H);
  floor.addColorStop(0, '#2b1050');
  floor.addColorStop(1, '#0a0418');
  ctx.fillStyle = floor;
  ctx.fillRect(0, horizon, W, H - horizon);

  // perspective grid
  ctx.strokeStyle = 'rgba(255,80,200,0.35)';
  ctx.lineWidth = 1;
  for (let i = -14; i <= 14; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 22, horizon);
    ctx.lineTo(W / 2 + i * 130, H);
    ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const y = horizon + Math.pow(t, 1.8) * (H - horizon);
    ctx.globalAlpha = 0.15 + t * 0.35;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // neon horizon line
  ctx.shadowColor = '#ff4fd8';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = '#ff7ae8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.lineTo(W, horizon);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // side pillars
  for (const px of [0, W - 26]) {
    const g = ctx.createLinearGradient(px, 0, px + 26, 0);
    g.addColorStop(0, '#120726');
    g.addColorStop(1, '#2a1250');
    ctx.fillStyle = g;
    ctx.fillRect(px, 0, 26, H);
    ctx.fillStyle = '#00e5ff';
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 12;
    ctx.fillRect(px === 0 ? 24 : px, 0, 2, H);
    ctx.shadowBlur = 0;
  }
  return c;
}

/* ------------------------------------------------------------------ */
/* Fighter                                                             */
/* ------------------------------------------------------------------ */
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp2 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

function ik(a: V, t: V, l1: number, l2: number, bend: number): { j: V; e: V } {
  let dx = t[0] - a[0];
  let dy = t[1] - a[1];
  let d = Math.hypot(dx, dy) || 0.001;
  const maxd = l1 + l2 - 0.5;
  if (d > maxd) {
    dx = (dx / d) * maxd;
    dy = (dy / d) * maxd;
    d = maxd;
  }
  const aa = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - aa * aa));
  const ux = dx / d;
  const uy = dy / d;
  return {
    j: [a[0] + ux * aa - uy * h * bend, a[1] + uy * aa + ux * h * bend],
    e: [a[0] + dx, a[1] + dy],
  };
}

interface Pose {
  hip: V;
  sh: V;
  head: V;
  hF: V;
  hB: V;
  fF: V;
  fB: V;
  mouth: boolean;
  swing: number; // 0..1 when attack active
  swingKind: 'punch' | 'kick' | 'special' | null;
}

function computePose(f: Fighter): Pose {
  const bob = Math.sin(f.clock * 0.12) * 1.6;
  let hipY = -56 + bob * 0.5;
  let hipX = 0;
  let lean = 0;
  const guardF: V = [24, -98 + bob];
  const guardB: V = [14, -86 + bob];
  let hF: V = guardF;
  let hB: V = guardB;
  let fF: V = [16, 0];
  let fB: V = [-14, 0];
  let mouth = false;
  let swing = 0;
  let swingKind: Pose['swingKind'] = null;

  const guarding = f.h <= 0 && (f.blocking || (f.act === 'hit' && f.blockHit));

  switch (f.act) {
    case 'walk': {
      const dirSign = Math.sign(f.vx) * f.facing || 1;
      const ph = f.clock * 0.28 * dirSign;
      fF = [8 + Math.sin(ph) * 20, -Math.max(0, Math.cos(ph)) * 12];
      fB = [-8 - Math.sin(ph) * 20, -Math.max(0, -Math.cos(ph)) * 12];
      hipY = -54 + Math.abs(Math.sin(ph)) * 2.5;
      break;
    }
    case 'jump':
      fF = [20, -22];
      fB = [-6, -34];
      hF = [28, -108];
      hB = [8, -98];
      hipY = -62;
      break;
    case 'punch': {
      const m = MOVES.punch;
      const t = f.t;
      let e: number;
      if (t < m.startup) e = -0.4 * (t / m.startup);
      else if (t < m.startup + m.active) e = 1;
      else e = 1 - (t - m.startup - m.active) / m.recovery;
      hF = lerp2(guardF, [m.reach * 0.9, -96], e);
      lean = 6 * Math.max(0, e);
      fF = [24, 0];
      fB = [-24, 0];
      hipY = -52;
      if (e >= 1) {
        swing = 1;
        swingKind = 'punch';
      }
      break;
    }
    case 'kick': {
      const m = MOVES.kick;
      const t = f.t;
      let k: number;
      if (t < m.startup) k = 0.45 * (t / m.startup);
      else if (t < m.startup + m.active) k = 1;
      else k = 1 - (t - m.startup - m.active) / m.recovery;
      fF = lerp2([16, 0], [m.reach * 0.86, -50], k);
      hipX = 12 * k;
      lean = -9 * k;
      hF = [10, -102];
      hB = [-10, -92];
      if (k >= 1) {
        swing = 1;
        swingKind = 'kick';
      }
      break;
    }
    case 'special': {
      const m = MOVES.special;
      const t = f.t;
      const total = m.startup + m.active + m.recovery;
      const pullF: V = [2, -86];
      const pullB: V = [-4, -80];
      const pushF: V = [64, -92];
      const pushB: V = [56, -88];
      if (t < m.startup) {
        const k = t / m.startup;
        hF = lerp2(guardF, pullF, k);
        hB = lerp2(guardB, pullB, k);
        lean = -4 * k;
      } else {
        const kk = Math.min(1, (t - m.startup) / 3);
        const back = Math.max(0, (t - (total - 8)) / 8);
        hF = lerp2(lerp2(pullF, pushF, kk), guardF, back);
        hB = lerp2(lerp2(pullB, pushB, kk), guardB, back);
        lean = 7 * kk * (1 - back);
        swing = 0.6;
        swingKind = 'special';
      }
      fF = [26, 0];
      fB = [-26, 0];
      hipY = -50;
      break;
    }
    case 'hit':
      if (f.blockHit) break;
      lean = -10;
      hF = [4, -86];
      hB = [-12, -76];
      fF = [22, 0];
      fB = [-22, 0];
      hipY = -50;
      mouth = true;
      break;
    case 'knock':
    case 'down':
    case 'ko':
      hF = [20, -66];
      hB = [-18, -74];
      fF = [22, f.h > 0 ? -24 : -6];
      fB = [-16, f.h > 0 ? -32 : -10];
      mouth = true;
      break;
    case 'win': {
      const b = Math.abs(Math.sin(f.clock * 0.15)) * 6;
      hF = [22, -134 - b];
      hB = [-10, -130 - b];
      hipY = -56 - b * 0.4;
      break;
    }
    default:
      break;
  }

  if (guarding && f.act !== 'punch' && f.act !== 'kick' && f.act !== 'special') {
    hF = [26, -108];
    hB = [34, -92];
    hipY = -48;
    lean = -3;
    fF = [24, 0];
    fB = [-20, 0];
  }

  const hip: V = [hipX, hipY];
  const sh: V = [hipX + lean, hipY - 42];
  const head: V = [sh[0] + lean * 0.35 + 2, sh[1] - 19];
  return { hip, sh, head, hF, hB, fF, fB, mouth, swing, swingKind };
}

function stroke(ctx: CanvasRenderingContext2D, pts: V[], color: string, w: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

export function drawFighter(ctx: CanvasRenderingContext2D, f: Fighter) {
  const p = f.palette;
  const flash = f.flash > 0;
  const C = (c: string) => (flash ? '#ffffff' : c);

  // shadow
  const sh = Math.max(0.35, 1 - f.h / 260);
  ctx.fillStyle = `rgba(0,0,0,${0.4 * sh})`;
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND + 4, 36 * sh, 8 * sh, 0, 0, Math.PI * 2);
  ctx.fill();

  const pose = computePose(f);

  // aura when meter ready
  ctx.save();
  ctx.translate(f.x, GROUND - f.h);
  ctx.scale(f.facing, 1);

  let rot = 0;
  if (f.act === 'knock') rot = Math.min(1.57, f.t * 0.1);
  else if (f.act === 'ko') rot = 1.57;
  else if (f.act === 'down') rot = f.t > 32 ? 1.57 * Math.max(0, 1 - (f.t - 32) / 13) : 1.57;
  if (rot) {
    ctx.translate(0, 46 * (rot / 1.57));
    ctx.translate(0, -60);
    ctx.rotate(-rot);
    ctx.translate(0, 60);
  }

  const armF = ik(pose.sh, pose.hF, 31, 31, 1);
  const armB = ik(pose.sh, pose.hB, 31, 31, 1);
  const legF = ik(pose.hip, pose.fF, 34, 34, -1);
  const legB = ik(pose.hip, pose.fB, 34, 34, -1);

  const drawArm = (arm: { j: V; e: V }, dark: boolean) => {
    ctx.globalAlpha = 1;
    stroke(ctx, [pose.sh, arm.j], C(dark ? shade(p.gi, -25) : p.gi), 11);
    stroke(ctx, [arm.j, arm.e], C(p.skin), 8);
    ctx.fillStyle = C(p.glove);
    ctx.beginPath();
    ctx.arc(arm.e[0], arm.e[1], 7.5, 0, Math.PI * 2);
    ctx.fill();
  };
  const drawLeg = (leg: { j: V; e: V }, dark: boolean) => {
    stroke(ctx, [pose.hip, leg.j, leg.e], C(dark ? shade(p.pants, -20) : p.pants), 13);
    stroke(ctx, [leg.e, [leg.e[0] + 10, leg.e[1] + 1]], C(p.trim), 9);
  };

  drawArm(armB, true);
  drawLeg(legB, true);

  // torso
  stroke(ctx, [pose.hip, pose.sh], C(p.gi), 24);
  // belt
  ctx.strokeStyle = C(p.trim);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(pose.hip[0] - 12, pose.hip[1] - 3);
  ctx.lineTo(pose.hip[0] + 12, pose.hip[1] - 3);
  ctx.stroke();
  // gi lapel
  ctx.strokeStyle = C(shade(p.gi, 40));
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pose.sh[0] + 5, pose.sh[1] + 2);
  ctx.lineTo(pose.hip[0] - 3, pose.hip[1] - 4);
  ctx.stroke();

  // head
  const hx = pose.head[0];
  const hy = pose.head[1];
  ctx.fillStyle = C(p.skin);
  ctx.beginPath();
  ctx.arc(hx, hy, 13.5, 0, Math.PI * 2);
  ctx.fill();
  // hair
  ctx.fillStyle = C(p.hair);
  ctx.beginPath();
  ctx.arc(hx - 1, hy - 1, 14.5, Math.PI * 1.02, Math.PI * 1.95);
  ctx.closePath();
  ctx.fill();
  if (p.style === 'spiky') {
    for (let i = 0; i < 4; i++) {
      const ax = hx - 12 + i * 7;
      ctx.beginPath();
      ctx.moveTo(ax - 4, hy - 11);
      ctx.lineTo(ax - 7 + (i % 2) * 3, hy - 26 - (i % 2) * 4);
      ctx.lineTo(ax + 5, hy - 12);
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.arc(hx - 2, hy - 9, 9, 0, Math.PI * 2);
    ctx.fill();
    const sw = Math.sin(f.clock * 0.15) * 3;
    stroke(ctx, [[hx - 12, hy - 4], [hx - 24 + sw, hy + 6], [hx - 28 + sw * 1.4, hy + 22]], C(p.hair), 6);
  }
  // headband
  const bandCol = C(p.band);
  stroke(ctx, [[hx - 14, hy - 3], [hx + 14, hy - 3]], bandCol, 5);
  const tail = Math.sin(f.clock * 0.2) * 3;
  stroke(ctx, [[hx - 13, hy - 3], [hx - 22, hy + 1 + tail], [hx - 30, hy + 3 + tail * 1.5]], bandCol, 3.5);
  // eye + mouth
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(hx + 7, hy + 2, 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hx + 3, hy - 2);
  ctx.lineTo(hx + 10, hy - 0.5);
  ctx.stroke();
  if (pose.mouth) {
    ctx.beginPath();
    ctx.arc(hx + 8, hy + 8, 2.4, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawLeg(legF, false);
  drawArm(armF, false);

  // swoosh
  if (pose.swingKind === 'punch' || pose.swingKind === 'kick') {
    const tip = pose.swingKind === 'punch' ? armF.e : legF.e;
    const g = ctx.createLinearGradient(tip[0] - 50, 0, tip[0] + 10, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,0.8)');
    ctx.strokeStyle = g;
    ctx.lineWidth = pose.swingKind === 'punch' ? 7 : 11;
    ctx.beginPath();
    ctx.moveTo(tip[0] - 50, tip[1] + (pose.swingKind === 'kick' ? 20 : 4));
    ctx.quadraticCurveTo(tip[0] - 20, tip[1] + 2, tip[0] + 8, tip[1]);
    ctx.stroke();
  }
  ctx.restore();
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

/* ------------------------------------------------------------------ */
/* Effects                                                             */
/* ------------------------------------------------------------------ */
export function drawFireball(ctx: CanvasRenderingContext2D, fb: Fireball, color: string, core: string) {
  const y = GROUND - fb.h;
  const dir = Math.sign(fb.vx);
  // trail
  for (let i = 5; i >= 1; i--) {
    ctx.globalAlpha = 0.14 * (6 - i);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(fb.x - dir * i * 9, y, 16 - i * 1.5, 11 - i, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const pulse = 1 + Math.sin(fb.age * 0.5) * 0.12;
  const g = ctx.createRadialGradient(fb.x, y, 2, fb.x, y, 32 * pulse);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, core);
  g.addColorStop(0.6, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(fb.x, y, 32 * pulse, 0, Math.PI * 2);
  ctx.fill();
}

export function drawParticles(ctx: CanvasRenderingContext2D, ps: Particle[]) {
  for (const p of ps) {
    const a = Math.max(0, p.life / p.max);
    ctx.globalAlpha = a;
    if (p.kind === 'spark') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size * a + 0.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2);
      ctx.stroke();
    } else if (p.kind === 'dust') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.4 - a * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 4 * a + 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.1 - a), 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'text') {
      ctx.fillStyle = p.color;
      ctx.font = `bold ${p.size}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 4;
      ctx.strokeText(p.text ?? '', p.x, p.y);
      ctx.fillText(p.text ?? '', p.x, p.y);
    }
  }
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------------ */
/* HUD                                                                 */
/* ------------------------------------------------------------------ */
export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  align: CanvasTextAlign = 'center',
  stroke = '#000',
) {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size / 6);
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawHUD(
  ctx: CanvasRenderingContext2D,
  fighters: [Fighter, Fighter],
  names: [string, string],
  seconds: number,
  round: number,
  frame: number,
) {
  const barW = 380;
  const barH = 28;
  const y = 40;
  fighters.forEach((f, i) => {
    const left = i === 0;
    const x = left ? 40 : W - 40 - barW;
    // frame
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    rrect(ctx, x - 4, y - 4, barW + 8, barH + 8, 8);
    ctx.fill();
    const frac = Math.max(0, f.hp / MAXHP);
    const lag = Math.max(0, f.shownHp / MAXHP);
    const fillBar = (fr: number, color: string) => {
      const w = barW * fr;
      ctx.fillStyle = color;
      rrect(ctx, left ? x + barW - w : x, y, w, barH, 5);
      ctx.fill();
    };
    fillBar(lag, '#ffe14d');
    const hg = ctx.createLinearGradient(0, y, 0, y + barH);
    if (frac > 0.3) {
      hg.addColorStop(0, '#7dff7a');
      hg.addColorStop(1, '#1fb53a');
    } else {
      hg.addColorStop(0, '#ff8a80');
      hg.addColorStop(1, '#d32f2f');
    }
    const w = barW * frac;
    ctx.fillStyle = hg;
    rrect(ctx, left ? x + barW - w : x, y, w, barH, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    rrect(ctx, left ? x + barW - w : x, y, w, barH / 2.2, 5);
    ctx.fill();
    ctx.strokeStyle = f.palette.glow;
    ctx.lineWidth = 2;
    rrect(ctx, x - 4, y - 4, barW + 8, barH + 8, 8);
    ctx.stroke();

    drawText(ctx, names[i], left ? x : x + barW, y - 16, 17, '#fff', left ? 'left' : 'right');

    // win pips
    for (let k = 0; k < 2; k++) {
      const px = left ? x + 10 + k * 22 : x + barW - 10 - k * 22;
      ctx.beginPath();
      ctx.arc(px, y + barH + 22, 7, 0, Math.PI * 2);
      ctx.fillStyle = k < f.wins ? '#ffd54a' : 'rgba(255,255,255,0.15)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // meter
    const mw = 200;
    const mx = left ? x + barW - mw : x;
    const my = y + barH + 12;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    rrect(ctx, mx, my, mw, 10, 4);
    ctx.fill();
    const ready = f.meter >= SPECIAL_COST;
    ctx.fillStyle = ready ? (frame % 20 < 10 ? '#7df9ff' : '#2bd4ff') : '#2b7fff';
    const mfill = (mw * Math.min(100, f.meter)) / 100;
    rrect(ctx, left ? mx + mw - mfill : mx, my, mfill, 10, 4);
    ctx.fill();
    // cost tick
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    const tx = left ? mx + mw - (mw * SPECIAL_COST) / 100 : mx + (mw * SPECIAL_COST) / 100;
    ctx.fillRect(tx - 1, my - 1, 2, 12);
    if (ready) drawText(ctx, 'SPECIAL', left ? mx - 8 : mx + mw + 8, my + 6, 12, '#7df9ff', left ? 'right' : 'left');
  });

  // timer
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  rrect(ctx, W / 2 - 38, 14, 76, 62, 10);
  ctx.fill();
  ctx.strokeStyle = '#ff7ae8';
  ctx.lineWidth = 2;
  rrect(ctx, W / 2 - 38, 14, 76, 62, 10);
  ctx.stroke();
  drawText(ctx, String(seconds), W / 2, 50, 38, seconds <= 10 ? '#ff6b6b' : '#fff');
  drawText(ctx, `ROUND ${round}`, W / 2, 90, 13, '#ffd1f4');
}

export function drawVignette(ctx: CanvasRenderingContext2D) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 1.0);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}
