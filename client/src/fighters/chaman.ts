import model from '../assets/chaman.glb?url';
import portrait from '../assets/chaman-portrait.webp';
import { S, g, r, t } from '../game/pose';
import type { Character } from '../game/roster';

export const chaman: Character = {
  name: 'Chamán', short: 'Chamán', portrait, model,
  style: { es: 'Evasivo: rápido, bajo y difícil de tocar', en: 'Evasive: quick, low and hard to touch' },
  // Head down, one palm offered.
  win: S({ hip: [0, 0.86, 0], yaw: -0.3, twist: 0.2, lean: -0.08, nod: -0.25, hL: r(0.5, 1.25, -0.2), hR: t(0.05, 0.02, 0.3), fL: g(0.14, 0, -0.14), fR: g(-0.14, 0, 0.16, 0, -0.5) }),
};
