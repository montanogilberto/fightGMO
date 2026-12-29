import model from '../assets/trol.glb?url';
import portrait from '../assets/trol-portrait.webp';
import { S, g, t } from '../game/pose';
import type { Character } from '../game/roster';

export const trol: Character = {
  name: 'Trol', short: 'Trol', portrait, model,
  style: { es: 'Luchador: lento, blindado y con agarres', en: 'Grappler: slow, armored, with throws' },
  // Both arms up, showing off.
  win: S({ hip: [0, 0.8, 0], yaw: 0, twist: 0, lean: 0.14, nod: 0.3, hL: t(0.1, 0.74, -0.74, [0, -1, -0.6]), hR: t(0.1, 0.74, 0.74, [0, -1, 0.6]), fL: g(0.05, 0, -0.26, 0, 0.2), fR: g(-0.05, 0, 0.26, 0, -0.2) }),
};
