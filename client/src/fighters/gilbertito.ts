import model from '../assets/gilbertito-boy.glb?url';
import portrait from '../assets/gilbertito-portrait.webp';
import { S, g, t } from '../game/pose';
import type { Character } from '../game/roster';

export const gilbertito: Character = {
  name: 'Gilbertito Soldier', short: 'Gilbertito', portrait, model,
  style: { es: 'Pateador: alcance, barridas y giros', en: 'Kicker: range, sweeps and spins' },
  win: S({ hip: [0, 0.87, 0], yaw: -0.1, twist: 0, lean: 0.05, nod: 0.1, hL: t(0.05, 0.02, -0.26, [-0.3, 0, -1]), hR: t(0.05, 0.02, 0.26, [-0.3, 0, 1]), fL: g(0.05, 0, -0.18), fR: g(-0.05, 0, 0.18, 0, -0.3) }),
};
