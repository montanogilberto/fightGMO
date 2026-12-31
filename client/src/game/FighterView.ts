import { Color, MathUtils, Vector3 } from 'three';
import { RULES, currentMove, hasRage, lengthOf, moveOf, sideOf, type CharacterId, type Fighter } from '@fgmo/shared';
import { BURST, CROUCH, FLYING, GUARD, GUARD_LOW, HELD, HIT, HOLD, HURL, JUMP, KNEEL, LYING, POWER, SPLAT, STANCE, TUCK, attackPose, mix, type Pose } from './pose';
import { Rig } from './rig';
import { ROSTER } from './roster';

const clamp = (v: number) => MathUtils.clamp(v, 0, 1);
const up = (p: Pose, y: number, x = 0): Pose => ({ ...p, hip: [p.hip[0] + x, p.hip[1] + y, p.hip[2]] });
const WHITE = new Color(0xffffff);
const RED = new Color(0xff2a12);
const BLUE = new Color(0x2aa8ff);
const VIOLET = new Color(0x9a4dff);
const GOLD = new Color(0xffb02e);

/** Turns the state of one fighter into a pose, every frame. It never decides anything: it only shows. */
export class FighterView {
  readonly rig: Rig;
  /** Where it is drawn: follows the simulation, softening the corrections of an online match. */
  readonly at = new Vector3();
  private stride = 0;
  private walk = 0;
  private readonly heading = { x: 0, z: 0 };
  private flash = 0;
  private yaw = 0;
  private shake = 0;
  private first = true;
  private readonly slot: number;

  private readonly echo: boolean;
  constructor(id: CharacterId, slot: number, shadows: boolean, echo = false, skin = '') { this.rig = new Rig(id, sideOf(slot), shadows, echo, skin); this.slot = slot; this.echo = echo; }

  hit(strength: number): void { this.flash = 1; this.shake = strength; }

  update(f: Fighter, dt: number, time: number, stopped: boolean): void {
    const k = (perFrame: number) => 1 - (1 - perFrame) ** (dt * 60);
    const { root } = this.rig;
    const far = this.first || Math.hypot(f.x - this.at.x, f.z - this.at.z) > 1.6;
    const [ox, oz] = [this.at.x, this.at.z];
    const pull = far ? 1 : k(0.6);
    this.at.x += (f.x - ox) * pull; this.at.z += (f.z - oz) * pull; // The point of the simulation is at the feet; a body lying in the air is drawn lower, where the hits are.
    const height = f.st === 'air' ? f.y * 0.68 : f.y;
    this.at.y += (height - this.at.y) * (far ? 1 : k(0.7));
    const yaw = -Math.atan2(f.fz, f.fx);
    this.yaw += Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * (far ? 1 : k(0.35));

    // Steps: the real movement, seen from the fighter.
    const [mx, mz] = far ? [0, 0] : [this.at.x - ox, this.at.z - oz];
    const [c, s] = [Math.cos(this.yaw), Math.sin(this.yaw)];
    const [lx, lz] = [mx * c - mz * s, mx * s + mz * c];
    const dist = Math.hypot(lx, lz);
    const moving = dist / Math.max(dt, 0.001) > 0.35 && ['forward', 'back', 'dash', 'backdash', 'step', 'crouch'].includes(f.st);
    this.walk += ((moving ? 1 : 0) - this.walk) * k(0.25);
    if (moving) { this.stride += dist * 6.2; this.heading.x += (lx / dist - this.heading.x) * k(0.3); this.heading.z += (lz / dist - this.heading.z) * k(0.3); }

    const { pose, quick } = this.poseOf(f, time);
    this.rig.apply(pose, stopped ? k(0.12) : k(quick));

    // During hit-stop the one who was hit trembles.
    this.shake *= stopped ? 1 : 0.6;
    const tremble = stopped ? Math.sin(time * 190) * 0.028 * this.shake : 0;
    root.position.set(this.at.x + tremble * s, 0, this.at.z + tremble * c);
    root.rotation.y = this.yaw;
    this.first = false;

    this.flash = Math.max(0, this.flash - dt * 9);
    const m = currentMove(f);
    const armored = m?.armor && f.mf >= m.armor && f.mf < m.i + m.a;
    if (this.flash > 0) this.rig.glow(WHITE, this.flash * 0.9);
    else if (armored) this.rig.glow(GOLD, 0.55);
    else if (f.sup > 0 || (f.st === 'power' && f.kind === 'super')) this.rig.glow(GOLD, 0.95 + Math.sin(time * 14) * 0.2);
    else if (f.heat > 0) this.rig.glow(BLUE, 0.4 + Math.sin(time * 9) * 0.12);
    else if (hasRage(f)) this.rig.glow(RED, 0.5 + Math.sin(time * 7) * 0.2);
    else if (this.echo) this.rig.glow(VIOLET, 0.6 + Math.sin(time * 5) * 0.15);
    else this.rig.glow(WHITE, 0);
  }

  /** Feet that step in the direction of travel, over a pose that stands on the ground. */
  private stepping(p: Pose, length = 0.2): Pose {
    if (this.walk < 0.02) return p;
    const swing = Math.sin(this.stride) * length * this.walk; const lift = Math.cos(this.stride) * 0.09 * this.walk;
    const move = (f: Pose['fL'], dir: number): Pose['fL'] => (f.s === 'r' ? { ...f, p: [f.p[0] + this.heading.x * swing * dir, f.p[1] + Math.max(0, lift * dir), f.p[2] + this.heading.z * swing * dir] } : f);
    return { ...p, hip: [p.hip[0], p.hip[1] - 0.02 * this.walk + Math.abs(Math.sin(this.stride)) * 0.015, p.hip[2]], lean: p.lean - this.heading.x * 0.09 * this.walk, fL: move(p.fL, 1), fR: move(p.fR, -1) };
  }

  /** The guard that everything starts from and returns to, breathing. Each one bounces in his own way. */
  private rest(time: number): Pose {
    const breath = Math.sin(time * 4.2 + this.slot * 1.3);
    return { ...STANCE, hip: [0, STANCE.hip[1] + breath * 0.012, 0], lean: STANCE.lean + breath * 0.012, hL: { s: 't', p: [0.36, 0.37 + breath * 0.012, -0.05] } };
  }

  private poseOf(f: Fighter, time: number): { pose: Pose; quick: number } {
    const rest = this.rest(time);
    const y = this.at.y;
    switch (f.st) {
      case 'forward': case 'back': case 'step': return { pose: this.stepping(rest), quick: 0.4 };
      case 'dash': return { pose: this.stepping({ ...rest, hip: [0.05, 0.72, 0], lean: -0.36 }, 0.3), quick: 0.4 };
      case 'backdash': return { pose: this.stepping({ ...rest, hip: [-0.06, 0.7, 0], lean: 0.1 }, 0.26), quick: 0.4 };
      case 'crouch': return { pose: this.stepping(CROUCH, 0.1), quick: 0.4 };
      case 'jump': return { pose: up(JUMP, y), quick: 0.4 };
      case 'attack': {
        const m = currentMove(f);
        if (!m) return { pose: rest, quick: 0.4 };
        return { pose: attackPose(m.anim, m.limb, f.mf, m.i, m.a, lengthOf(m), m.low || m.anim === 'wakelow' ? CROUCH : rest), quick: 0.72 };
      }
      case 'block': {
        const base = f.low ? GUARD_LOW : GUARD;
        const jolt = clamp(1 - f.t / 9);
        return { pose: { ...base, hip: [base.hip[0] - 0.08 * jolt, base.hip[1] - 0.03 * jolt, 0], lean: base.lean + 0.18 * jolt }, quick: 0.6 };
      }
      case 'stun': {
        const w = clamp(1.25 - f.t / 22);
        return { pose: mix(f.low ? CROUCH : rest, HIT[f.kind] ?? HIT['h']!, w), quick: f.t < 6 ? 0.55 : 0.25 };
      }
      case 'power': {
        const tremble = Math.sin(time * 75) * 0.006;
        const strain = f.kind === 'super' && f.t >= RULES.superBurst ? BURST : POWER;
        return { pose: up(strain, tremble, -tremble), quick: 0.3 };
      }
      case 'crumple': return { pose: mix(HIT['m']!, KNEEL, clamp(f.t / 26)), quick: 0.25 };
      case 'air': {
        // Falls backwards, turning as it goes up; the last part is flat on the back.
        const lift = f.kind === 'slide' ? 1 : clamp((f.t + 3) / 12);
        const flat = f.vy < 0 && y < 0.5 ? clamp(1 - y / 0.5) : 0;
        let pose = mix(up(HIT['h']!, 0), FLYING, lift);
        pose = mix(pose, LYING, flat);
        if (f.kind === 'spin') pose = { ...pose, tilt: 1.62, yaw: f.t * 0.34 * (1 - flat) };
        return { pose: up(pose, y), quick: 0.5 };
      }
      case 'splat': return { pose: up(f.stun < 14 ? mix(SPLAT, KNEEL, 1 - f.stun / 14) : SPLAT, y * 0.8), quick: 0.5 };
      case 'down': case 'ko': return { pose: LYING, quick: 0.35 };
      case 'getup': return { pose: this.gettingUp(f, rest), quick: 0.45 };
      case 'grab': case 'grabbed': return { pose: this.throwing(f, rest), quick: 0.4 };
      case 'win': {
        const { win } = ROSTER[f.c];
        return { pose: mix(rest, { ...win, hip: [0, win.hip[1] + Math.sin(time * 3) * 0.008, 0] }, clamp(f.t / 24)), quick: 0.2 };
      }
      default: return { pose: this.stepping(rest), quick: 0.3 };
    }
  }

  private gettingUp(f: Fighter, rest: Pose): Pose {
    const long = f.kind === 'stand' || f.kind === 'tech' ? 26 : 32;
    const t = f.t / long;
    if (f.kind === 'stand') return t < 0.5 ? mix(LYING, { ...KNEEL, tilt: 0.25 }, t * 2) : mix(KNEEL, rest, t * 2 - 1);
    // Rolling along the body for the sides; head over heels for back and forward.
    if (f.kind === 'in' || f.kind === 'out') return t < 0.6 ? { ...mix(LYING, { ...TUCK, tilt: 1.4 }, clamp(t * 4)), yaw: (f.kind === 'in' ? 1 : -1) * Math.PI * 2 * clamp(t / 0.6) } : mix(KNEEL, rest, (t - 0.6) / 0.4);
    const way = f.kind === 'fwd' ? -1 : 1;
    if (t < 0.65) { const r = t / 0.65; return { ...mix(LYING, TUCK, clamp(r * 4)), tilt: Math.PI / 2 + way * r * (way > 0 ? 1.5 : 0.5) * Math.PI }; }
    return mix({ ...CROUCH, tilt: way > 0 ? Math.PI * 2 : 0 }, { ...rest, tilt: way > 0 ? Math.PI * 2 : 0 }, (t - 0.65) / 0.35);
  }

  /** The grip while it can still be escaped, then over the shoulder and to the floor. */
  private throwing(f: Fighter, rest: Pose): Pose {
    const start = RULES.throwBreakWindow + 8;
    const t = clamp((f.t - start) / (RULES.throwFrames - start));
    if (f.st === 'grab') return t === 0 ? mix(rest, HOLD, clamp(f.t / 5)) : t < 0.35 ? mix(HOLD, { ...HOLD, hip: [0.18, 0.6, 0], lean: -0.4 }, t / 0.35) : mix(HOLD, HURL, clamp((t - 0.35) / 0.5));
    if (t === 0) return HELD;
    const arc = Math.sin(clamp(t) * Math.PI);
    return { ...mix(HELD, LYING, clamp(t * 1.6)), hip: [0.35 * t, 0.8 * (1 - t) + 0.12 + arc * 0.85, 0], tilt: Math.PI / 2 * clamp(t * 1.3) };
  }

  /** Name of the move on screen, for debugging. */
  static label(f: Fighter): string { return f.mv ? moveOf(f.c, f.mv).name : f.st; }
  dispose(): void { this.rig.dispose(); }
}
