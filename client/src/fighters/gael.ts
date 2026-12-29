import model from '../assets/soldier.glb?url';
import portrait from '../assets/gael-portrait.webp';
import { S, g, r, t } from '../game/pose';
import type { Character } from '../game/roster';

export const gael: Character = {
  name: 'Gael Soldier', short: 'Gael', portrait, model,
  style: { es: 'Boxeador: manos rápidas y contragolpes', en: 'Boxer: fast hands and counter-hits' },
  win: S({ hip: [0, 0.86, 0], yaw: -0.2, twist: 0.1, lean: 0.12, nod: 0.25, hL: t(0.12, 0.05, -0.3), hR: r(0.12, 2.1, 0.22), fL: g(0.1, 0, -0.15), fR: g(-0.1, 0, 0.15, 0, -0.4) }),
};
