export const W = 960;
export const H = 540;
export const GROUND = 470;
export const MAXHP = 100;
export const ROUND_FRAMES = 60 * 60;
export const SPECIAL_COST = 25;
export const HURT_H = 125;
export const HURT_HALF_W = 20;

export type Act =
  | 'idle'
  | 'walk'
  | 'jump'
  | 'punch'
  | 'kick'
  | 'special'
  | 'hit'
  | 'knock'
  | 'down'
  | 'ko'
  | 'win';

export type AttackKind = 'punch' | 'kick' | 'special';

export interface Input {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  punch: boolean;
  kick: boolean;
  special: boolean;
}

export const emptyInput = (): Input => ({
  left: false,
  right: false,
  up: false,
  down: false,
  punch: false,
  kick: false,
  special: false,
});

export interface Move {
  startup: number;
  active: number;
  recovery: number;
  dmg: number;
  reach: number;
  top: number;
  bot: number;
  stun: number;
  blockStun: number;
  kb: number;
}

export const MOVES: Record<AttackKind, Move> = {
  punch: { startup: 4, active: 3, recovery: 9, dmg: 6, reach: 74, top: 112, bot: 60, stun: 15, blockStun: 9, kb: 5 },
  kick: { startup: 8, active: 4, recovery: 14, dmg: 10, reach: 92, top: 80, bot: 4, stun: 20, blockStun: 12, kb: 9 },
  special: { startup: 14, active: 1, recovery: 24, dmg: 12, reach: 0, top: 0, bot: 0, stun: 22, blockStun: 14, kb: 7 },
};

export interface Palette {
  gi: string;
  trim: string;
  pants: string;
  skin: string;
  hair: string;
  band: string;
  glove: string;
  glow: string;
  style: 'spiky' | 'pony';
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: 'spark' | 'dust' | 'ring' | 'text';
  g: number;
  text?: string;
}

export interface Fireball {
  x: number;
  h: number;
  vx: number;
  owner: 0 | 1;
  age: number;
  dead: boolean;
}
