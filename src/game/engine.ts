import {
  GROUND,
  H,
  HURT_H,
  HURT_HALF_W,
  MAXHP,
  MOVES,
  ROUND_FRAMES,
  SPECIAL_COST,
  W,
  emptyInput,
} from './constants';
import type { Act, AttackKind, Fireball, Input, Palette, Particle } from './constants';
import { buildStage, drawFighter, drawFireball, drawHUD, drawParticles, drawText, drawVignette } from './render';
import type { Sfx } from './sfx';

export type Mode = 'cpu' | 'versus';
export type Difficulty = 'easy' | 'normal' | 'hard';
type Phase = 'intro' | 'fight' | 'roundEnd' | 'matchOver';

const PALETTES: [Palette, Palette] = [
  {
    gi: '#e53935',
    trim: '#1c1c1c',
    pants: '#f5f5f5',
    skin: '#f0c08a',
    hair: '#1a1a1a',
    band: '#ffffff',
    glove: '#ffca28',
    glow: '#ff5252',
    style: 'spiky',
  },
  {
    gi: '#1e88e5',
    trim: '#f5f5f5',
    pants: '#263238',
    skin: '#d9a066',
    hair: '#eceff1',
    band: '#ffd600',
    glove: '#00e5ff',
    glow: '#40c4ff',
    style: 'pony',
  },
];

/* ------------------------------------------------------------------ */
/* Fighter                                                             */
/* ------------------------------------------------------------------ */
export class Fighter {
  x = 0;
  h = 0;
  vx = 0;
  vy = 0;
  facing: 1 | -1 = 1;
  hp = MAXHP;
  shownHp = MAXHP;
  meter = 0;
  act: Act = 'idle';
  t = 0;
  stun = 0;
  blockHit = false;
  hitDone = false;
  blocking = false;
  dead = false;
  buf: AttackKind | null = null;
  bufT = 0;
  prev: Input = emptyInput();
  inv = 0;
  flash = 0;
  clock = 0;
  comboTaken = 0;
  combo = 0;
  comboT = 0;
  wins = 0;
  palette: Palette;

  constructor(
    public idx: 0 | 1,
    public name: string,
  ) {
    this.palette = PALETTES[idx];
  }

  reset(x: number, facing: 1 | -1) {
    this.x = x;
    this.h = 0;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = MAXHP;
    this.shownHp = MAXHP;
    this.act = 'idle';
    this.t = 0;
    this.stun = 0;
    this.blockHit = false;
    this.hitDone = false;
    this.blocking = false;
    this.dead = false;
    this.buf = null;
    this.bufT = 0;
    this.inv = 0;
    this.flash = 0;
    this.comboTaken = 0;
    this.combo = 0;
    this.comboT = 0;
  }

  get isFree() {
    return this.act === 'idle' || this.act === 'walk' || this.act === 'jump';
  }

  get isAttacking() {
    return this.act === 'punch' || this.act === 'kick' || this.act === 'special';
  }

  get vulnerable() {
    return this.inv <= 0 && !this.dead && this.act !== 'knock' && this.act !== 'down' && this.act !== 'ko';
  }

  guarding(attX: number) {
    if (this.h > 0) return false;
    const on = this.blocking || (this.act === 'hit' && this.blockHit);
    return on && (attX - this.x) * this.facing > -4;
  }

  update(g: Game, o: Fighter, inp: Input, canAct: boolean) {
    this.clock++;
    this.t++;
    if (this.inv > 0) this.inv--;
    if (this.flash > 0) this.flash--;
    if (this.comboT > 0) this.comboT--;
    this.shownHp += (this.hp - this.shownHp) * 0.08;
    if (Math.abs(this.shownHp - this.hp) < 0.3) this.shownHp = this.hp;
    if (canAct) this.meter = Math.min(100, this.meter + 0.03);

    if (canAct) {
      (['special', 'kick', 'punch'] as AttackKind[]).forEach((k) => {
        if (inp[k] && !this.prev[k]) {
          this.buf = k;
          this.bufT = 9;
        }
      });
    }
    if (this.bufT > 0) {
      this.bufT--;
      if (this.bufT === 0) this.buf = null;
    }
    this.prev = { ...inp };

    this.blocking = false;
    switch (this.act) {
      case 'idle':
      case 'walk':
      case 'jump':
        this.freeMove(g, o, inp, canAct);
        break;
      case 'punch':
      case 'kick':
      case 'special':
        this.attackUpdate(g);
        break;
      case 'hit':
        this.stun--;
        if (this.h <= 0) this.vx *= 0.85;
        if (this.stun <= 0) {
          this.act = this.h > 0 ? 'jump' : 'idle';
          this.blockHit = false;
          this.t = 0;
        }
        break;
      case 'down':
        this.vx = 0;
        if (this.t >= 45) {
          this.act = 'idle';
          this.inv = 25;
          this.t = 0;
          this.comboTaken = 0;
        }
        break;
      case 'ko':
        this.vx *= 0.8;
        break;
      case 'win':
        this.vx = 0;
        break;
      case 'knock':
        break;
    }

    // physics
    this.x += this.vx;
    if (this.h > 0 || this.vy > 0) {
      this.vy -= 0.75;
      this.h += this.vy;
      if (this.h <= 0) {
        this.h = 0;
        this.vy = 0;
        this.onLand(g, o);
      }
    }
    const lo = 34;
    const hi = W - 34;
    if (this.x < lo) {
      this.x = lo;
      if (this.act === 'hit' || this.act === 'knock') this.vx = 0;
    }
    if (this.x > hi) {
      this.x = hi;
      if (this.act === 'hit' || this.act === 'knock') this.vx = 0;
    }
  }

  private onLand(g: Game, o: Fighter) {
    g.dust(this.x, 6);
    g.sfx.play('land');
    switch (this.act) {
      case 'knock':
        this.vx = 0;
        this.t = 0;
        this.act = this.dead ? 'ko' : 'down';
        g.shake = Math.max(g.shake, 5);
        break;
      case 'jump':
      case 'punch':
      case 'kick':
      case 'special':
        this.act = 'idle';
        this.vx = 0;
        this.t = 0;
        this.facing = o.x >= this.x ? 1 : -1;
        break;
      case 'hit':
        this.act = 'idle';
        this.t = 0;
        break;
      default:
        break;
    }
  }

  private freeMove(g: Game, o: Fighter, inp: Input, canAct: boolean) {
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    this.comboTaken = 0;
    if (this.h <= 0) {
      this.facing = o.x >= this.x ? 1 : -1;
      const backHeld = dir !== 0 && dir !== this.facing;
      if (inp.down) {
        this.vx = 0;
        this.act = 'idle';
        this.blocking = true;
      } else if (dir !== 0) {
        this.vx = dir * (dir === this.facing ? 3.5 : 2.8);
        this.act = 'walk';
        this.blocking = backHeld;
      } else {
        this.vx = 0;
        this.act = 'idle';
      }
      if (canAct && inp.up && !inp.down) {
        this.vy = 14.5;
        this.h = 0.5;
        this.vx = dir * 3.8;
        this.act = 'jump';
        this.blocking = false;
        g.sfx.play('jump');
        g.dust(this.x, 5);
      }
    } else {
      this.act = 'jump';
    }

    if (this.buf && canAct) {
      const k = this.buf;
      this.buf = null;
      if (k === 'special') {
        if (this.meter >= SPECIAL_COST && this.h <= 0) this.startAttack('special');
      } else {
        this.startAttack(k);
      }
    }
  }

  private startAttack(k: AttackKind) {
    this.act = k;
    this.t = 0;
    this.hitDone = false;
    this.blocking = false;
    if (this.h <= 0) this.vx = 0;
    this.buf = null;
    if (k === 'special') this.meter -= SPECIAL_COST;
  }

  private attackUpdate(g: Game) {
    const m = MOVES[this.act as AttackKind];
    if (this.h <= 0) this.vx = 0;
    if (this.t === m.startup) {
      if (this.act === 'special') g.spawnFireball(this);
      else g.sfx.play('whoosh');
    }
    if (this.t >= m.startup + m.active + m.recovery) {
      this.act = this.h > 0 ? 'jump' : 'idle';
      this.t = 0;
    }
  }
}

/* ------------------------------------------------------------------ */
/* AI                                                                  */
/* ------------------------------------------------------------------ */
interface Level {
  block: number;
  react: number;
  fire: number;
  aggr: number;
  cd: number;
}
const LEVELS: Record<Difficulty, Level> = {
  easy: { block: 0.03, react: 0.02, fire: 0.12, aggr: 0.4, cd: 55 },
  normal: { block: 0.07, react: 0.05, fire: 0.25, aggr: 0.6, cd: 34 },
  hard: { block: 0.15, react: 0.12, fire: 0.38, aggr: 0.78, cd: 20 },
};

class AI {
  level: Level;
  cd = 40;
  mode: 'approach' | 'retreat' | 'wait' | 'attack' | 'fire' | 'jumpin' = 'approach';
  modeT = 30;
  blockT = 0;

  constructor(d: Difficulty) {
    this.level = LEVELS[d];
  }

  think(me: Fighter, opp: Fighter, g: Game): Input {
    const i = emptyInput();
    const L = this.level;
    const dx = opp.x - me.x;
    const dist = Math.abs(dx);
    const dir = dx >= 0 ? 1 : -1;
    if (this.cd > 0) this.cd--;
    if (this.modeT > 0) this.modeT--;

    const toward = () => {
      if (dir > 0) i.right = true;
      else i.left = true;
    };
    const away = () => {
      if (dir > 0) i.left = true;
      else i.right = true;
    };

    if (this.blockT > 0) {
      this.blockT--;
      i.down = true;
      return i;
    }
    if (!me.isFree) return i;

    // defence
    if (opp.isAttacking && dist < 135 && me.h <= 0 && Math.random() < L.block) {
      this.blockT = 20 + Math.random() * 16;
      i.down = true;
      return i;
    }
    const fb = g.fireballs.find(
      (f) => f.owner !== me.idx && !f.dead && Math.abs(f.x - me.x) < 280 && Math.sign(me.x - f.x) === Math.sign(f.vx),
    );
    if (fb && me.h <= 0 && Math.random() < L.react * 1.4) {
      if (Math.random() < 0.5) {
        this.blockT = 36;
        i.down = true;
      } else {
        i.up = true;
        if (Math.abs(fb.x - me.x) > 120) {
          if (dir > 0) i.right = true;
          else i.left = true;
        }
      }
      return i;
    }

    // air attacks
    if (me.h > 0) {
      if (dist < 110 && this.cd <= 0 && Math.random() < 0.3) {
        i.kick = true;
        this.cd = L.cd;
      }
      return i;
    }

    if (this.modeT <= 0) {
      const r = Math.random();
      if (dist > 320) this.mode = me.meter >= SPECIAL_COST && r < L.fire + 0.15 ? 'fire' : 'approach';
      else if (dist > 130) {
        if (r < 0.55) this.mode = 'approach';
        else if (r < 0.7) this.mode = 'jumpin';
        else if (r < 0.82 && me.meter >= SPECIAL_COST) this.mode = 'fire';
        else this.mode = 'wait';
      } else {
        if (r < L.aggr) this.mode = 'attack';
        else if (r < L.aggr + 0.15) this.mode = 'retreat';
        else this.mode = 'wait';
      }
      this.modeT = 18 + Math.random() * 30;
    }

    switch (this.mode) {
      case 'approach':
        toward();
        if (dist < 100) {
          this.mode = 'attack';
          this.modeT = 20 + Math.random() * 20;
        }
        break;
      case 'retreat':
        away();
        if (me.x < 70 || me.x > W - 70) this.mode = 'attack';
        break;
      case 'wait':
        if (Math.random() < 0.01) i.down = true;
        break;
      case 'jumpin':
        i.up = true;
        toward();
        this.mode = 'attack';
        this.modeT = 25;
        break;
      case 'fire':
        if (this.cd <= 0 && me.meter >= SPECIAL_COST) {
          i.special = true;
          this.cd = L.cd + 15;
        }
        this.mode = 'wait';
        this.modeT = 15;
        break;
      case 'attack':
        if (dist > 92) toward();
        else if (this.cd <= 0) {
          if (dist < 76 && Math.random() < 0.6) i.punch = true;
          else i.kick = true;
          this.cd = L.cd + Math.random() * 14;
        } else if (Math.random() < 0.02) away();
        break;
    }
    return i;
  }
}

/* ------------------------------------------------------------------ */
/* Game                                                                */
/* ------------------------------------------------------------------ */
export interface GameOptions {
  mode: Mode;
  difficulty: Difficulty;
  sfx: Sfx;
  onMatchEnd: (winner: 0 | 1 | null, wins: [number, number]) => void;
}

interface HitParams {
  dmg: number;
  stun: number;
  blockStun: number;
  kb: number;
  knock: boolean;
  proj: boolean;
}

export class Game {
  p1 = new Fighter(0, 'KAZE');
  p2 = new Fighter(1, 'RAIJIN');
  fireballs: Fireball[] = [];
  particles: Particle[] = [];
  sfx: Sfx;
  shake = 0;
  paused = false;
  touch: Input = emptyInput();

  private ctx: CanvasRenderingContext2D;
  private stage: HTMLCanvasElement;
  private keys = new Set<string>();
  private ai: AI | null;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private frame = 0;
  private hitstop = 0;
  private phase: Phase = 'intro';
  private phaseT = 0;
  private round = 1;
  private roundTimer = ROUND_FRAMES;
  private endText = '';
  private roundWinner: Fighter | null = null;
  private koSlow = false;
  private matchDone = false;
  private mode: Mode;
  private onMatchEnd: GameOptions['onMatchEnd'];
  private destroyed = false;

  constructor(canvas: HTMLCanvasElement, opts: GameOptions) {
    this.ctx = canvas.getContext('2d')!;
    this.sfx = opts.sfx;
    this.mode = opts.mode;
    this.onMatchEnd = opts.onMatchEnd;
    this.ai = opts.mode === 'cpu' ? new AI(opts.difficulty) : null;
    if (opts.mode === 'cpu') this.p2.name = 'RAIJIN';
    this.stage = buildStage();
    canvas.width = W;
    canvas.height = H;
    this.resetRound();
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  get names(): [string, string] {
    return this.mode === 'cpu' ? ['P1 · KAZE', 'CPU · RAIJIN'] : ['P1 · KAZE', 'P2 · RAIJIN'];
  }

  start() {
    this.last = performance.now();
    const loop = (now: number) => {
      if (this.destroyed) return;
      const dt = Math.min(100, now - this.last);
      this.last = now;
      const scale = this.phase === 'roundEnd' && this.koSlow && this.phaseT < 70 ? 0.35 : 1;
      this.acc += dt * scale;
      const step = 1000 / 60;
      while (this.acc >= step) {
        this.acc -= step;
        if (!this.paused) this.step();
      }
      this.render();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }

  setPaused(p: boolean) {
    this.paused = p;
    if (p) this.keys.clear();
  }

  /* ---------------- input ---------------- */
  private static GAME_KEYS = new Set([
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    'Space',
    'Semicolon',
    'Quote',
  ]);
  private onKeyDown = (e: KeyboardEvent) => {
    if (Game.GAME_KEYS.has(e.code)) e.preventDefault();
    this.keys.add(e.code);
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };
  private onBlur = () => {
    this.keys.clear();
  };

  private readInput(idx: 0 | 1): Input {
    const k = this.keys;
    const has = (...c: string[]) => c.some((x) => k.has(x));
    if (idx === 0) {
      const cpu = this.mode === 'cpu';
      const t = cpu ? this.touch : emptyInput();
      return {
        left: has('KeyA') || (cpu && has('ArrowLeft')) || t.left,
        right: has('KeyD') || (cpu && has('ArrowRight')) || t.right,
        up: has('KeyW') || (cpu && has('ArrowUp')) || t.up,
        down: has('KeyS') || (cpu && has('ArrowDown')) || t.down,
        punch: has('KeyF') || (cpu && has('KeyZ')) || t.punch,
        kick: has('KeyG') || (cpu && has('KeyX')) || t.kick,
        special: has('KeyH') || (cpu && has('KeyC')) || t.special,
      };
    }
    return {
      left: has('ArrowLeft'),
      right: has('ArrowRight'),
      up: has('ArrowUp'),
      down: has('ArrowDown'),
      punch: has('KeyK'),
      kick: has('KeyL'),
      special: has('Semicolon'),
    };
  }

  /* ---------------- round flow ---------------- */
  private resetRound() {
    this.p1.reset(300, 1);
    this.p2.reset(660, -1);
    this.fireballs = [];
    this.roundTimer = ROUND_FRAMES;
    this.phase = 'intro';
    this.phaseT = 0;
    this.koSlow = false;
    this.roundWinner = null;
    this.endText = '';
    this.hitstop = 0;
  }

  private endRound(text: string, winner: Fighter | null, ko: boolean) {
    this.phase = 'roundEnd';
    this.phaseT = 0;
    this.endText = text;
    this.roundWinner = winner;
    this.koSlow = ko;
    if (winner) winner.wins++;
    if (ko) {
      this.sfx.play('ko');
      this.shake = 14;
    }
  }

  private step() {
    this.frame++;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - 0.6);
    if (this.hitstop > 0) {
      this.hitstop--;
      return;
    }
    this.updateParticles();
    const none = emptyInput();

    if (this.phase === 'intro') {
      this.phaseT++;
      if (this.phaseT === 5) this.sfx.play('round');
      if (this.phaseT === 75) this.sfx.play('fight');
      this.p1.update(this, this.p2, none, false);
      this.p2.update(this, this.p1, none, false);
      if (this.phaseT >= 125) {
        this.phase = 'fight';
        this.phaseT = 0;
      }
      return;
    }

    if (this.phase === 'fight') {
      const i1 = this.readInput(0);
      const i2 = this.ai ? this.ai.think(this.p2, this.p1, this) : this.readInput(1);
      this.p1.update(this, this.p2, i1, true);
      this.p2.update(this, this.p1, i2, true);
      this.separate();
      this.resolveMelee();
      this.updateFireballs(true);
      this.roundTimer--;

      const d1 = this.p1.hp <= 0;
      const d2 = this.p2.hp <= 0;
      if (d1 || d2) {
        const winner = d1 && d2 ? null : d1 ? this.p2 : this.p1;
        this.endRound(winner ? 'K.O.' : 'DOUBLE K.O.', winner, true);
      } else if (this.roundTimer <= 0) {
        if (this.p1.hp === this.p2.hp) this.endRound('DRAW', null, false);
        else this.endRound('TIME UP', this.p1.hp > this.p2.hp ? this.p1 : this.p2, false);
      }
      return;
    }

    if (this.phase === 'roundEnd' || this.phase === 'matchOver') {
      this.phaseT++;
      this.p1.update(this, this.p2, none, false);
      this.p2.update(this, this.p1, none, false);
      this.separate();
      this.updateFireballs(false);
      const w = this.roundWinner;
      if (w && this.phaseT > 55 && w.isFree && w.h <= 0 && w.act !== 'win') {
        w.act = 'win';
        w.t = 0;
        this.sfx.play('win');
      }
      if (this.phase === 'roundEnd' && this.phaseT > 170) {
        const champ = this.p1.wins >= 2 ? this.p1 : this.p2.wins >= 2 ? this.p2 : null;
        if (champ) {
          this.phase = 'matchOver';
          this.phaseT = 0;
        } else {
          this.round++;
          this.resetRound();
        }
      }
      if (this.phase === 'matchOver' && this.phaseT > 90 && !this.matchDone) {
        this.matchDone = true;
        this.onMatchEnd(this.p1.wins >= 2 ? 0 : 1, [this.p1.wins, this.p2.wins]);
      }
    }
  }

  /* ---------------- combat ---------------- */
  private separate() {
    const a = this.p1;
    const b = this.p2;
    if (a.h > 55 || b.h > 55) return;
    const minDist = 40;
    const dx = a.x - b.x;
    const dist = Math.abs(dx);
    if (dist < minDist) {
      const s = dx === 0 ? -a.facing : Math.sign(dx);
      const push = (minDist - dist) / 2;
      a.x += s * push;
      b.x -= s * push;
      a.x = Math.max(34, Math.min(W - 34, a.x));
      b.x = Math.max(34, Math.min(W - 34, b.x));
    }
  }

  private resolveMelee() {
    const hits: [Fighter, Fighter, 'punch' | 'kick'][] = [];
    for (const [a, d] of [
      [this.p1, this.p2],
      [this.p2, this.p1],
    ] as [Fighter, Fighter][]) {
      if ((a.act !== 'punch' && a.act !== 'kick') || a.hitDone) continue;
      const m = MOVES[a.act];
      if (a.t < m.startup || a.t >= m.startup + m.active) continue;
      if (!d.vulnerable) continue;
      const x0 = Math.min(a.x, a.x + a.facing * m.reach);
      const x1 = Math.max(a.x, a.x + a.facing * m.reach);
      if (x1 < d.x - HURT_HALF_W || x0 > d.x + HURT_HALF_W) continue;
      const y0 = a.h + m.bot;
      const y1 = a.h + m.top;
      if (y1 < d.h || y0 > d.h + HURT_H) continue;
      hits.push([a, d, a.act]);
    }
    for (const [a, d, kind] of hits) {
      const m = MOVES[kind];
      a.hitDone = true;
      const knock = kind === 'kick' && (d.comboTaken >= 2 || d.h > 0);
      this.applyHit(a, d, { dmg: m.dmg, stun: m.stun, blockStun: m.blockStun, kb: m.kb, knock, proj: false }, kind);
    }
  }

  private applyHit(a: Fighter, d: Fighter, p: HitParams, kind: 'punch' | 'kick' | 'special') {
    const cx = d.x - a.facing * 6;
    const cy = GROUND - d.h - 78;
    if (d.guarding(a.x)) {
      const chip = Math.max(1, Math.round(p.dmg * 0.12));
      d.hp = Math.max(1, d.hp - chip);
      d.act = 'hit';
      d.blockHit = true;
      d.stun = p.blockStun;
      d.t = 0;
      d.vx = a.facing * p.kb * 0.7;
      if (!p.proj) a.vx = -a.facing * 2.5;
      d.comboTaken = 0;
      a.meter = Math.min(100, a.meter + 3);
      d.meter = Math.min(100, d.meter + 4);
      this.sfx.play('block');
      this.sparks(cx + a.facing * 12, cy, '#7fdcff', 6);
      this.floatText(d.x, cy - 40, 'BLOCK', '#7fdcff', 18);
      this.hitstop = Math.max(this.hitstop, 3);
      this.shake = Math.max(this.shake, 2);
      return;
    }

    const scale = Math.max(0.4, 1 - 0.12 * d.comboTaken);
    const dmg = Math.max(1, Math.round(p.dmg * scale));
    d.hp = Math.max(0, d.hp - dmg);
    d.comboTaken++;
    a.combo = d.comboTaken;
    a.comboT = 100;
    d.blockHit = false;
    d.t = 0;
    d.flash = 4;
    d.buf = null;
    a.meter = Math.min(100, a.meter + 9);
    d.meter = Math.min(100, d.meter + 6);

    if (d.hp <= 0) {
      d.dead = true;
      d.act = 'knock';
      d.h = Math.max(d.h, 1);
      d.vy = 10;
      d.vx = a.facing * 5.5;
      this.hitstop = Math.max(this.hitstop, 20);
      this.shake = 16;
    } else if (p.knock || d.h > 0) {
      d.act = 'knock';
      d.h = Math.max(d.h, 1);
      d.vy = 9;
      d.vx = a.facing * 4.8;
      this.hitstop = Math.max(this.hitstop, 9);
      this.shake = Math.max(this.shake, 8);
    } else {
      d.act = 'hit';
      d.stun = p.stun;
      d.vx = a.facing * p.kb;
      this.hitstop = Math.max(this.hitstop, 6);
      this.shake = Math.max(this.shake, kind === 'kick' ? 6 : 3.5);
    }
    this.sfx.play(kind === 'punch' ? 'punch' : 'kick');
    this.sparks(cx + a.facing * 10, cy, kind === 'punch' ? '#fff3a0' : '#ffb15c', kind === 'special' ? 18 : 12);
    this.rings(cx + a.facing * 10, cy, '#ffffff');
  }

  spawnFireball(f: Fighter) {
    this.fireballs.push({ x: f.x + f.facing * 46, h: 72, vx: f.facing * 8.5, owner: f.idx, age: 0, dead: false });
    this.sfx.play('fire');
  }

  private updateFireballs(canHit: boolean) {
    for (const fb of this.fireballs) {
      fb.x += fb.vx;
      fb.age++;
      if (fb.x < -60 || fb.x > W + 60) fb.dead = true;
      if (fb.dead || !canHit) continue;
      const a = fb.owner === 0 ? this.p1 : this.p2;
      const d = fb.owner === 0 ? this.p2 : this.p1;
      if (!d.vulnerable) continue;
      if (Math.abs(fb.x - d.x) < HURT_HALF_W + 16 && fb.h > d.h - 14 && fb.h < d.h + HURT_H + 14) {
        fb.dead = true;
        const m = MOVES.special;
        this.applyHit(a, d, { dmg: m.dmg, stun: m.stun, blockStun: m.blockStun, kb: m.kb, knock: true, proj: true }, 'special');
      }
    }
    // fireball clash
    for (const a of this.fireballs) {
      for (const b of this.fireballs) {
        if (a.owner === 0 && b.owner === 1 && !a.dead && !b.dead && Math.abs(a.x - b.x) < 34) {
          a.dead = b.dead = true;
          const x = (a.x + b.x) / 2;
          this.sparks(x, GROUND - a.h, '#ffffff', 16);
          this.rings(x, GROUND - a.h, '#ffd54a');
          this.sfx.play('block');
          this.shake = Math.max(this.shake, 5);
        }
      }
    }
    this.fireballs = this.fireballs.filter((f) => !f.dead);
  }

  /* ---------------- effects ---------------- */
  dust(x: number, n: number) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 30,
        y: GROUND + 2,
        vx: (Math.random() - 0.5) * 3,
        vy: -Math.random() * 1.2,
        life: 22,
        max: 22,
        size: 5 + Math.random() * 4,
        color: 'rgba(220,200,255,0.6)',
        kind: 'dust',
        g: 0,
      });
    }
  }

  private sparks(x: number, y: number, color: string, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 3 + Math.random() * 7;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 14 + Math.random() * 8,
        max: 22,
        size: 3 + Math.random() * 3,
        color,
        kind: 'spark',
        g: 0.15,
      });
    }
  }

  private rings(x: number, y: number, color: string) {
    this.particles.push({ x, y, vx: 0, vy: 0, life: 14, max: 14, size: 46, color, kind: 'ring', g: 0 });
  }

  private floatText(x: number, y: number, text: string, color: string, size: number) {
    this.particles.push({ x, y, vx: 0, vy: -0.8, life: 36, max: 36, size, color, kind: 'text', g: 0, text });
  }

  private updateParticles() {
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.g;
      p.vx *= 0.97;
      p.life--;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  /* ---------------- rendering ---------------- */
  private render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    ctx.drawImage(this.stage, 0, 0);

    const downed = (f: Fighter) => f.act === 'knock' || f.act === 'down' || f.act === 'ko';
    const score = (f: Fighter) => (downed(f) ? 0 : f.isAttacking ? 2 : 1);
    const order: Fighter[] = [this.p1, this.p2].sort((x, y) => score(x) - score(y));
    for (const f of order) drawFighter(ctx, f);

    for (const fb of this.fireballs) {
      if (fb.owner === 0) drawFireball(ctx, fb, '#ff5a3c', '#ffd27a');
      else drawFireball(ctx, fb, '#2aa8ff', '#aef2ff');
    }
    drawParticles(ctx, this.particles);
    ctx.restore();

    drawVignette(ctx);
    drawHUD(ctx, [this.p1, this.p2], this.names, Math.max(0, Math.ceil(this.roundTimer / 60)), this.round, this.frame);

    // combo counters
    for (const f of [this.p1, this.p2]) {
      if (f.combo >= 2 && f.comboT > 0) {
        const left = f.idx === 0;
        const a = Math.min(1, f.comboT / 20);
        ctx.globalAlpha = a;
        drawText(ctx, `${f.combo} HITS`, left ? 40 : W - 40, 180, 34, '#ffd54a', left ? 'left' : 'right');
        ctx.globalAlpha = 1;
      }
    }

    this.renderBanner(ctx);
  }

  private banner(ctx: CanvasRenderingContext2D, text: string, size: number, color: string, y = H / 2 - 30, t = 99) {
    const pop = 1 + Math.max(0, 1 - t / 8) * 0.9;
    ctx.save();
    ctx.translate(W / 2, y);
    ctx.scale(pop, pop);
    ctx.shadowColor = color;
    ctx.shadowBlur = 24;
    drawText(ctx, text, 0, 0, size, color, 'center', '#1a0830');
    ctx.restore();
  }

  private renderBanner(ctx: CanvasRenderingContext2D) {
    if (this.phase === 'intro') {
      if (this.phaseT < 70) this.banner(ctx, `ROUND ${this.round}`, 76, '#ffffff', H / 2 - 30, this.phaseT);
      else this.banner(ctx, 'FIGHT!', 104, '#ff5e5e', H / 2 - 30, this.phaseT - 70);
    } else if (this.phase === 'fight' && this.phaseT < 1) {
      // nothing
    } else if (this.phase === 'roundEnd' || this.phase === 'matchOver') {
      this.banner(ctx, this.endText, 96, this.endText.includes('K.O.') ? '#ff4d4d' : '#ffd54a', H / 2 - 50, this.phaseT);
      if (this.phaseT > 60 && this.roundWinner) {
        const nm = this.roundWinner.idx === 0 ? this.names[0] : this.names[1];
        drawText(ctx, `${nm.split('·')[1].trim()} WINS`, W / 2, H / 2 + 20, 38, '#ffffff');
      } else if (this.phaseT > 60 && !this.roundWinner) {
        drawText(ctx, 'NO WINNER', W / 2, H / 2 + 20, 34, '#ffffff');
      }
    }
  }
}
