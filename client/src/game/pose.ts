import type { Anim, Limb } from '@fgmo/shared';

/**
 * Poses as numbers. Space: the fighter stands at the origin looking to +X, Y is up, his right is +Z. Metres and radians.
 * Hands: `t` = relative to the chest (they follow it), `r` = a fixed point in front of him (what an attack wants).
 * Feet: `r` = a point on the ground plane; `b` = relative to the hips, for bodies in the air or lying down.
 */
export type V3 = readonly [number, number, number];
export interface Hand { s: 't' | 'r'; p: V3; /** Where the elbow points, from the chest. */ e?: V3 }
export interface Foot { s: 'r' | 'b'; p: V3; /** Toe up (+) or heel up (-). */ toe?: number; yaw?: number }
export interface Pose {
  /** Hips: position, lean back (+), turn (+ = to his left) and roll. */
  hip: V3; tilt: number; yaw: number; roll: number;
  /** Chest from the hips: twist, lean back (+), and to the side. */
  twist: number; lean: number; side: number;
  /** Chin up (+). */
  nod: number;
  hL: Hand; hR: Hand; fL: Foot; fR: Foot;
}

export const t = (x: number, y: number, z: number, e?: V3): Hand => ({ s: 't', p: [x, y, z], e });
export const r = (x: number, y: number, z: number, e?: V3): Hand => ({ s: 'r', p: [x, y, z], e });
export const g = (x: number, y: number, z: number, toe = 0, yaw = 0): Foot => ({ s: 'r', p: [x, y, z], toe, yaw });
const b = (x: number, y: number, z: number, toe = -0.5): Foot => ({ s: 'b', p: [x, y, z], toe });

/** Left foot in front, fists up. */
export const STANCE: Pose = { hip: [0, 0.8, 0], tilt: 0, yaw: -0.6, roll: 0, twist: 0.12, lean: -0.1, side: 0, nod: -0.05, hL: t(0.36, 0.37, -0.05), hR: t(0.25, 0.38, 0.08), fL: g(0.24, 0, -0.12, 0, -0.15), fR: g(-0.28, 0, 0.13, 0, -0.85) };
const from = (base: Pose, p: Partial<Pose>): Pose => ({ ...base, ...p });
/** The stance with some changes. */
export const S = (p: Partial<Pose>) => from(STANCE, p);

export const CROUCH = S({ hip: [-0.04, 0.46, 0], lean: -0.32, yaw: -0.5, fL: g(0.24, 0, -0.16, 0, -0.1), fR: g(-0.24, 0, 0.16, -0.75, -0.5), hL: t(0.34, 0.36, -0.08), hR: t(0.28, 0.34, 0.08) });
export const GUARD = S({ hip: [-0.06, 0.78, 0], lean: 0.02, yaw: -0.4, hL: t(0.26, 0.52, -0.07, [0.6, -1, -0.5]), hR: t(0.23, 0.5, 0.06, [0.6, -1, 0.5]), nod: -0.25 });
export const GUARD_LOW = from(CROUCH, { lean: -0.2, hL: t(0.32, 0.12, -0.1, [0.4, -0.4, -1]), hR: t(0.28, 0.34, 0.06) });
export const HIT: Record<string, Pose> = {
  h: S({ hip: [-0.14, 0.78, 0], lean: 0.42, twist: 0.5, nod: 0.7, hL: t(0.2, 0.05, -0.42), hR: t(0.1, 0.1, 0.4), fL: g(0.28, 0, -0.12, 0.25) }),
  m: S({ hip: [-0.22, 0.7, 0], lean: -0.72, twist: 0.15, nod: -0.35, hL: t(0.2, 0.02, -0.08), hR: t(0.2, 0, 0.1) }),
  l: S({ hip: [-0.04, 0.62, 0.05], lean: -0.36, side: 0.22, nod: -0.4, hL: t(0.3, 0.1, -0.3), hR: t(0.2, 0.2, 0.3), fL: g(0.02, 0.05, -0.14, -0.6) }),
  break: S({ hip: [-0.16, 0.74, 0], lean: 0.2, hL: t(0.42, 0.3, -0.3), hR: t(0.42, 0.3, 0.3) }),
};
export const JUMP = S({ hip: [0, 0.92, 0], lean: -0.15, hL: t(0.34, 0.3, -0.16), hR: t(0.28, 0.34, 0.16), fL: b(0.22, -0.46, -0.1), fR: b(-0.02, -0.5, 0.1) });
/** On his back. */
export const LYING: Pose = { hip: [0, 0.16, 0], tilt: Math.PI / 2, yaw: 0, roll: 0, twist: 0, lean: 0, side: 0, nod: 0.05, hL: t(0.02, 0, -0.46), hR: t(0.04, 0.08, 0.46), fL: b(0.03, -0.72, -0.17), fR: b(0.13, -0.64, 0.13) };
export const FLYING: Pose = { hip: [0, 0.32, 0], tilt: 1.32, yaw: 0, roll: 0, twist: 0, lean: 0.2, side: 0, nod: 0.45, hL: t(0.16, 0.5, -0.3), hR: t(0.1, 0.42, 0.36), fL: b(0.3, -0.58, -0.12), fR: b(0.16, -0.7, 0.12) };
export const TUCK: Pose = { hip: [0, 0.36, 0], tilt: 0, yaw: 0, roll: 0, twist: 0, lean: -0.7, side: 0, nod: -0.5, hL: t(0.34, 0.02, -0.12), hR: t(0.34, 0.02, 0.12), fL: b(0.2, -0.32, -0.1), fR: b(0.16, -0.34, 0.1) };
export const SPLAT: Pose = { hip: [0.12, 0.66, 0], tilt: 0.06, yaw: 0, roll: 0, twist: 0, lean: 0.1, side: 0, nod: -0.4, hL: t(-0.02, 0.16, -0.5), hR: t(0, 0.3, 0.5), fL: b(0.1, -0.68, -0.14), fR: b(0.02, -0.7, 0.14) };
export const KNEEL = S({ hip: [-0.06, 0.42, 0], lean: -0.62, nod: -0.5, hL: t(0.2, 0, -0.08), hR: t(0.22, 0.02, 0.08), fL: g(0.2, 0, -0.14), fR: g(-0.4, 0.02, 0.12, -1.2) });
export const HOLD = S({ hip: [0.1, 0.78, 0], yaw: 0, twist: 0, lean: -0.12, hL: r(0.56, 1.36, -0.16), hR: r(0.56, 1.36, 0.16) });
export const HURL = S({ hip: [0.06, 0.62, 0], yaw: 0.9, twist: 0.4, lean: -0.55, hL: r(0.5, 0.7, -0.1), hR: r(0.55, 0.6, 0.25) });
/** Gathering ki: wide on the ground, fists at the waist, chest out. */
export const POWER = S({ hip: [0, 0.68, 0], yaw: 0, twist: 0, lean: 0.06, nod: 0.12, hL: t(0.16, 0.06, -0.36, [-0.6, -0.3, -1]), hR: t(0.16, 0.06, 0.36, [-0.6, -0.3, 1]), fL: g(0.06, 0, -0.34, 0, 0.4), fR: g(-0.06, 0, 0.34, 0, -0.4) });
/** The burst of Super: arms open, looking up. */
export const BURST = S({ hip: [0, 0.8, 0], yaw: 0, twist: 0, lean: 0.24, nod: 0.45, hL: t(0.05, 0.12, -0.56), hR: t(0.05, 0.12, 0.56), fL: g(0.04, 0, -0.32, 0, 0.4), fR: g(-0.04, 0, 0.32, 0, -0.4) });
export const HELD = S({ hip: [-0.04, 0.8, 0], yaw: 0, twist: 0, lean: 0.12, nod: 0.25, hL: r(0.36, 1.25, -0.2), hR: r(0.36, 1.25, 0.2) });

/** The same pose with left and right swapped. */
export function mirror(p: Pose): Pose {
  const h = (x: Hand): Hand => ({ s: x.s, p: [x.p[0], x.p[1], -x.p[2]], e: x.e && [x.e[0], x.e[1], -x.e[2]] });
  const f = (x: Foot): Foot => ({ s: x.s, p: [x.p[0], x.p[1], -x.p[2]], toe: x.toe, yaw: -(x.yaw ?? 0) });
  return { ...p, hip: [p.hip[0], p.hip[1], -p.hip[2]], yaw: -p.yaw, roll: -p.roll, twist: -p.twist, side: -p.side, hL: h(p.hR), hR: h(p.hL), fL: f(p.fR), fR: f(p.fL) };
}

const lerp = (a: number, z: number, k: number) => a + (z - a) * k;
const mix3 = (a: V3, z: V3, k: number): V3 => [lerp(a[0], z[0], k), lerp(a[1], z[1], k), lerp(a[2], z[2], k)];
/** Between two poses. When a hand or foot changes of space the change happens half way, and the rig smooths it. */
export function mix(a: Pose, z: Pose, k: number): Pose {
  if (k <= 0) return a;
  if (k >= 1) return z;
  const hand = (x: Hand, y: Hand): Hand => (x.s === y.s ? { s: x.s, p: mix3(x.p, y.p, k), e: k < 0.5 ? x.e : y.e } : k < 0.4 ? x : y);
  const foot = (x: Foot, y: Foot): Foot => (x.s === y.s ? { s: x.s, p: mix3(x.p, y.p, k), toe: lerp(x.toe ?? 0, y.toe ?? 0, k), yaw: lerp(x.yaw ?? 0, y.yaw ?? 0, k) } : k < 0.5 ? x : y);
  return {
    hip: mix3(a.hip, z.hip, k), tilt: lerp(a.tilt, z.tilt, k), yaw: lerp(a.yaw, z.yaw, k), roll: lerp(a.roll, z.roll, k), twist: lerp(a.twist, z.twist, k), lean: lerp(a.lean, z.lean, k), side: lerp(a.side, z.side, k), nod: lerp(a.nod, z.nod, k),
    hL: hand(a.hL, z.hL), hR: hand(a.hR, z.hR), fL: foot(a.fL, z.fL), fR: foot(a.fR, z.fR),
  };
}

/** An attack: how it loads and how it hits. `end`: pose it returns from, for spins that finish a whole turn. */
interface Strike { /** Limb it was drawn for; the other side is its mirror. */ limb: Limb; wind: Pose; hit: Pose; /** Part of the startup spent loading. */ load?: number; turn?: number }
const TURN = Math.PI * 2;
const plant = g(0.1, 0, -0.06, 0, 0.5);

const punch = (p: Partial<Pose>) => S({ hip: [0.16, 0.78, 0], yaw: 0.25, twist: 0.5, lean: -0.14, fL: g(0.32, 0, -0.12), fR: g(-0.2, 0, 0.13, -0.6, -0.3), ...p });
export const STRIKES: Record<Anim, Strike> = {
  jab: { limb: 1, wind: S({ hip: [0.04, 0.79, 0] }), hit: S({ hip: [0.17, 0.79, 0], yaw: -0.85, twist: -0.4, lean: -0.1, hL: r(1.02, 1.44, 0), fL: g(0.36, 0, -0.1) }) },
  cross: { limb: 2, wind: S({ hip: [0.02, 0.78, 0], yaw: -0.8, twist: -0.1 }), hit: punch({ hR: r(1.06, 1.42, -0.02) }) },
  hook: { limb: 2, wind: S({ hip: [0, 0.74, 0], yaw: -1.05, twist: -0.3, hR: r(0.05, 1.28, 0.5, [-0.4, 0.2, 1]) }), hit: punch({ yaw: 0.5, twist: 0.7, hR: r(0.72, 1.38, -0.16, [0.1, 0.3, 1]) }) },
  uppercut: { limb: 2, load: 0.55, wind: S({ hip: [0.06, 0.58, 0], yaw: -0.8, twist: -0.3, lean: -0.42, hR: r(0.16, 0.66, 0.26) }), hit: punch({ hip: [0.2, 0.93, 0], yaw: 0.45, twist: 0.45, lean: 0.14, nod: 0.3, hR: r(0.55, 1.95, -0.02, [0.8, -0.8, 0.2]), fR: g(-0.14, 0, 0.12, -0.9) }) },
  elbow: { limb: 2, wind: S({ yaw: -0.9, twist: -0.2 }), hit: punch({ hip: [0.34, 0.74, 0], yaw: 0.6, twist: 0.6, lean: -0.2, hR: t(0.2, 0.34, -0.1, [1, 0.2, 0.5]) }) },
  body: { limb: 2, wind: S({ hip: [0.04, 0.66, 0], yaw: -0.85, lean: -0.3, hR: r(0.12, 0.95, 0.28) }), hit: punch({ hip: [0.18, 0.62, 0], yaw: 0.35, twist: 0.5, lean: -0.42, hR: r(0.98, 1.04, 0) }) },
  backfist: { limb: 2, turn: -TURN, wind: S({ hip: [0.08, 0.74, 0], yaw: -3.2, twist: -0.3, hR: t(0.2, 0.3, -0.1) }), hit: S({ hip: [0.22, 0.79, 0], yaw: -5.6, twist: -0.1, lean: -0.05, hR: r(0.98, 1.46, 0.04), hL: t(0.2, 0.3, -0.12), fL: g(0.3, 0, -0.1), fR: g(-0.18, 0, 0.16, -0.4) }) },
  overhead: { limb: 2, load: 0.6, wind: S({ hip: [0.04, 0.86, 0], yaw: -1, twist: -0.4, lean: 0.2, hR: r(-0.22, 1.86, 0.3, [-0.6, 0.6, 1]), fL: g(0.3, 0.2, -0.12, 0.3) }), hit: punch({ hip: [0.36, 0.62, 0], yaw: 0.4, twist: 0.6, lean: -0.6, hR: r(1.08, 1.0, 0, [0, 0.6, 1]), fL: g(0.5, 0, -0.12) }) },
  hammer: { limb: 2, load: 0.62, wind: S({ hip: [-0.02, 0.84, 0], yaw: -1, twist: -0.4, lean: 0.24, hR: r(-0.1, 1.95, 0.22, [-0.6, 0.6, 1]), hL: r(0.0, 1.85, 0.1) }), hit: punch({ hip: [0.3, 0.64, 0], yaw: 0.1, twist: 0.3, lean: -0.62, hR: r(1.0, 0.95, 0.04), hL: r(0.98, 0.98, -0.06) }) },
  lowjab: { limb: 1, wind: CROUCH, hit: from(CROUCH, { hip: [0.08, 0.44, 0], yaw: -0.8, twist: -0.4, hL: r(0.96, 0.78, 0) }) },
  palms: { limb: 1, load: 0.55, wind: S({ hip: [-0.04, 0.66, 0], yaw: -0.5, lean: -0.1, hL: r(-0.02, 1, -0.05), hR: r(-0.12, 1, 0.18) }), hit: S({ hip: [0.3, 0.7, 0], yaw: 0, twist: 0, lean: -0.2, hL: r(1.05, 1.24, -0.1), hR: r(1.05, 1.18, 0.1), fL: g(0.46, 0, -0.12), fR: g(-0.24, 0, 0.14, -0.4, -0.3) }) },
  shoulder: { limb: 2, wind: S({ hip: [0, 0.62, 0], lean: -0.35, yaw: -0.8 }), hit: punch({ hip: [0.42, 0.66, 0], yaw: 1.05, twist: 0.2, lean: -0.34, hR: t(0.2, 0.02, 0.16), hL: t(0.24, 0.3, -0.05), fL: g(0.5, 0, -0.1), fR: g(-0.1, 0, 0.12, -0.6) }) },
  frontkick: { limb: 4, wind: S({ hip: [0.06, 0.84, 0], lean: 0.04, yaw: -0.2, fL: plant, fR: g(0.22, 0.5, 0.06, -0.3) }), hit: S({ hip: [0.24, 0.87, 0], tilt: 0.12, yaw: 0.3, lean: 0.16, twist: -0.2, hL: t(0.26, 0.3, -0.2), hR: t(0.16, 0.2, 0.24), fL: plant, fR: g(1.08, 0.86, 0, 1.1) }) },
  highkick: { limb: 4, wind: S({ hip: [0.04, 0.86, 0], yaw: 0, fL: plant, fR: g(0.16, 0.6, 0.34, -0.5) }), hit: S({ hip: [0.2, 0.9, 0], tilt: 0.34, yaw: 1.1, twist: -0.4, lean: 0.12, hL: t(0.26, 0.34, -0.1), hR: t(-0.05, 0.05, 0.38), fL: g(0.1, 0, -0.04, -0.3, 1.4), fR: g(0.92, 1.42, 0, 0.2, 0.9) }) },
  roundhouse: { limb: 4, wind: S({ hip: [0.02, 0.8, 0], yaw: -1, twist: -0.3, fR: g(-0.2, 0.45, 0.5, -0.6) }), hit: S({ hip: [0.24, 0.86, 0], tilt: 0.28, yaw: 1.35, twist: -0.5, lean: 0.1, hL: t(0.24, 0.32, -0.1), hR: t(-0.1, 0.02, 0.4), fL: g(0.12, 0, -0.02, -0.3, 1.7), fR: g(1.08, 1.0, -0.05, 0.1, 1.2) }) },
  lowkick: { limb: 4, wind: S({ hip: [0.02, 0.74, 0], yaw: -0.4, fR: g(-0.05, 0.28, 0.4, -0.5) }), hit: S({ hip: [0.14, 0.7, 0], tilt: 0.1, yaw: 0.9, twist: -0.3, lean: 0.05, fL: g(0.1, 0, -0.06, 0, 1), fR: g(1.02, 0.12, -0.02, 0.1, 0.9) }) },
  crouchkick: { limb: 4, wind: from(CROUCH, { fR: g(0, 0.12, 0.2) }), hit: from(CROUCH, { hip: [0.06, 0.42, 0], yaw: 0.5, lean: 0.18, twist: -0.3, hR: r(-0.3, 0.12, 0.34), fL: g(0.12, 0, -0.12, -0.6), fR: g(1.08, 0.1, 0, 0.5) }) },
  sweep: { limb: 4, turn: TURN, wind: from(CROUCH, { hip: [0, 0.4, 0], yaw: 2, lean: -0.3, hL: r(0.1, 0.1, -0.35), fR: g(-0.55, 0.04, 0.45) }), hit: from(CROUCH, { hip: [0.1, 0.38, 0], yaw: 5.7, lean: -0.1, hL: r(-0.25, 0.1, -0.3), hR: t(0.1, 0.2, 0.4), fL: g(0.08, 0, -0.1, -0.7), fR: g(1.16, 0.04, 0.05, 0.4, -0.6) }) },
  knee: { limb: 4, wind: S({ hip: [0.04, 0.78, 0], hL: r(0.6, 1.4, -0.1), hR: r(0.6, 1.4, 0.12) }), hit: S({ hip: [0.36, 0.96, 0], tilt: 0.12, yaw: 0.35, lean: 0.12, twist: -0.1, hL: r(0.42, 1.05, -0.24), hR: r(0.42, 1.05, 0.3), fL: g(0.18, 0, -0.08, -0.6, 0.4), fR: g(0.36, 0.5, 0.05, -0.9) }) },
  hopkick: { limb: 4, load: 0.5, wind: S({ hip: [0.02, 0.54, 0], lean: -0.36, yaw: -0.3 }), hit: S({ hip: [0.2, 1.28, 0], tilt: 0.5, yaw: 0.35, lean: 0.12, hL: t(0.06, 0.12, -0.42), hR: t(-0.1, 0.02, 0.36), fL: b(0.16, -0.5, -0.09), fR: g(0.86, 1.62, 0, 0.9) }) },
  spinkick: { limb: 4, turn: -TURN, wind: S({ hip: [0.06, 0.8, 0], yaw: -3.4, twist: -0.3, fL: g(0.12, 0, -0.04, -0.3), fR: g(-0.35, 0.4, -0.1, -0.4) }), hit: S({ hip: [0.2, 0.9, 0], tilt: 0.32, yaw: -5.2, twist: 0.3, lean: 0.12, hL: t(0.22, 0.3, -0.14), hR: t(-0.06, 0.08, 0.4), fL: g(0.12, 0, -0.04, -0.4), fR: g(1.04, 1.36, 0, 0.3, 0.7) }) },
  axekick: { limb: 4, load: 0.68, wind: S({ hip: [0.12, 0.94, 0], tilt: 0.3, yaw: 0.2, fL: g(0.12, 0, -0.05, -0.5), fR: g(0.55, 1.78, 0.05, 0.7) }), hit: S({ hip: [0.34, 0.84, 0], tilt: 0, yaw: 0.35, lean: -0.24, hL: t(0.1, 0.1, -0.36), hR: t(0, 0.05, 0.36), fL: g(0.16, 0, -0.06, -0.3), fR: g(1.06, 0.78, 0, 0.35) }) },
  sidekick: { limb: 4, wind: S({ hip: [0.06, 0.84, 0], yaw: 1.2, twist: -0.5, fL: g(0.08, 0, -0.04, 0, 1.6), fR: g(0.3, 0.62, 0.04, 0, 1.2) }), hit: S({ hip: [0.28, 0.88, 0], tilt: 0.3, yaw: 1.5, twist: -0.8, lean: 0.24, hL: t(0.26, 0.34, -0.08), hR: t(0.14, 0.02, 0.3), fL: g(0.12, 0, -0.02, 0, 1.9), fR: g(1.24, 1.0, 0, 0, 1.4) }) },
  grab: { limb: 1, wind: S({ hip: [0.06, 0.76, 0], yaw: 0, hL: r(0.4, 1.3, -0.3), hR: r(0.4, 1.3, 0.3) }), hit: S({ hip: [0.26, 0.76, 0], yaw: 0, twist: 0, lean: -0.2, hL: r(0.9, 1.34, -0.14), hR: r(0.9, 1.34, 0.14), fL: g(0.42, 0, -0.12) }) },
  rage: { limb: 2, load: 0.7, wind: S({ hip: [-0.08, 0.52, 0], yaw: -1.2, twist: -0.5, lean: -0.36, hR: r(-0.3, 0.7, 0.4), hL: r(0.35, 1.1, -0.1) }), hit: punch({ hip: [0.44, 0.9, 0], yaw: 0.6, twist: 0.6, lean: 0.02, hR: r(1.15, 1.62, 0), fL: g(0.52, 0, -0.12), fR: g(-0.1, 0, 0.12, -0.9) }) },
  blast: { limb: 2, wind: S({ hip: [-0.02, 0.76, 0], yaw: -0.9, twist: -0.3, hR: r(-0.05, 1.2, 0.36) }), hit: punch({ yaw: 0.1, twist: 0.4, lean: -0.06, hR: r(0.98, 1.32, 0), hL: t(0.1, 0.04, -0.2) }) },
  beam: { limb: 1, load: 0.8, wind: S({ hip: [-0.1, 0.64, 0], yaw: -0.95, twist: -0.45, lean: -0.08, hL: r(-0.18, 0.98, 0.34), hR: r(-0.24, 0.92, 0.42), fL: g(0.32, 0, -0.16), fR: g(-0.36, 0, 0.16, 0, -0.8) }), hit: S({ hip: [0.12, 0.68, 0], yaw: 0, twist: 0, lean: -0.14, hL: r(0.9, 1.27, -0.07), hR: r(0.9, 1.17, 0.07), fL: g(0.42, 0, -0.14), fR: g(-0.38, 0, 0.16, -0.2, -0.5) }) },
  wakelow: { limb: 3, wind: from(CROUCH, { hip: [-0.1, 0.32, 0], lean: 0.2 }), hit: mirror(from(CROUCH, { hip: [0.06, 0.36, 0], yaw: 0.5, lean: 0.3, hR: r(-0.3, 0.1, 0.34), fL: g(0.12, 0, -0.12, -0.6), fR: g(1.12, 0.08, 0, 0.5) })) },
  wakemid: { limb: 4, wind: from(CROUCH, { hip: [-0.08, 0.38, 0], lean: 0.1 }), hit: S({ hip: [0.2, 0.8, 0], tilt: 0.3, yaw: 0.3, lean: 0.16, hL: t(0.2, 0.2, -0.3), hR: t(0.1, 0.1, 0.34), fL: plant, fR: g(1.06, 0.95, 0, 1) }) },
};

const cache = new Map<string, { wind: Pose; hit: Pose; turn: number; load: number }>();
function drawn(anim: Anim, limb: Limb) {
  const key = anim + limb;
  let d = cache.get(key);
  if (!d) {
    const s = STRIKES[anim];
    const same = (s.limb % 2) === (limb % 2);
    d = same ? { wind: s.wind, hit: s.hit, turn: s.turn ?? 0, load: s.load ?? 0.45 } : { wind: mirror(s.wind), hit: mirror(s.hit), turn: -(s.turn ?? 0), load: s.load ?? 0.45 };
    cache.set(key, d);
  }
  return d;
}
const smooth = (k: number) => { const x = Math.max(0, Math.min(1, k)); return x * x * (3 - 2 * x); };

/** The body on frame `f` of an attack that hits on frame `i`, stays `a` frames and ends on `end`. */
export function attackPose(anim: Anim, limb: Limb, f: number, i: number, a: number, end: number, rest: Pose): Pose {
  const { wind, hit, turn, load } = drawn(anim, limb);
  const loaded = i * load;
  if (f <= loaded) return mix(rest, wind, smooth(f / loaded));
  if (f < i) { const k = (f - loaded) / (i - loaded); return mix(wind, hit, k * k * (2 - k)); }
  const still = i + a + 3;
  if (f <= still) return hit;
  return mix(hit, turn ? { ...rest, yaw: rest.yaw + turn } : rest, smooth((f - still) / Math.max(8, end - still)));
}
