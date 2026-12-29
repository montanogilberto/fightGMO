import { AdditiveBlending, CylinderGeometry, Color, DoubleSide, Group, LatheGeometry, Mesh, MeshBasicMaterial, ShaderMaterial, Sprite, SpriteMaterial, Vector2, Vector3, type CanvasTexture } from 'three';
import { RULES, currentMove, reachOf, sideOf, type Fight, type Fighter } from '@fgmo/shared';
import type { FighterView } from './FighterView';

/** The energy of each side; Super is golden for both. */
export const KI_COLORS = [0x4fc3ff, 0xff5a8a] as const;
export const SUPER_COLOR = 0xffc42e;
/** Frames that the wave takes to thin out. */
const FADE = 10;

const VERTEX = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }';
/** Tongues of light that climb, brighter at the outline, so the fighter can be read inside. */
const FLAME = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float time; uniform float power; uniform vec3 color;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(vec2(mod(i.x, 14.0), i.y)), hash(vec2(mod(i.x + 1.0, 14.0), i.y)), f.x), mix(hash(vec2(mod(i.x, 14.0), i.y + 1.0)), hash(vec2(mod(i.x + 1.0, 14.0), i.y + 1.0)), f.x), f.y); }
void main() {
  float n = noise(vec2(vUv.x * 14.0, vUv.y * 2.6 - time * 4.2));
  float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
  float a = smoothstep(vUv.y * 0.95, vUv.y * 0.95 + 0.35, n + 0.22) * (0.12 + rim * (0.15 + n * 0.85)) * smoothstep(0.0, 0.08, vUv.y) * (1.0 - vUv.y * 0.6);
  gl_FragColor = vec4(mix(color, vec3(1.0), rim * n * 0.3) * a * power * 1.35, 1.0);
}`;

class Aura {
  readonly mesh: Mesh<LatheGeometry, ShaderMaterial>;
  private power = 0;
  constructor() {
    const outline = [[0.5, 0], [0.64, 0.35], [0.66, 0.8], [0.6, 1.3], [0.46, 1.8], [0.25, 2.25], [0.02, 2.65]].map(([x, y]) => new Vector2(x, y));
    this.mesh = new Mesh(new LatheGeometry(outline, 36), new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FLAME, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { time: { value: 0 }, power: { value: 0 }, color: { value: new Color() } } }));
    this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  update(at: Vector3, wanted: number, color: number, time: number, dt: number): void {
    this.power += (wanted - this.power) * (1 - Math.exp(-dt * 12));
    this.mesh.visible = this.power > 0.02;
    if (!this.mesh.visible) return;
    const { uniforms } = this.mesh.material;
    uniforms['time']!.value = time; uniforms['power']!.value = this.power;
    if (wanted > 0) (uniforms['color']!.value as Color).setHex(color);
    this.mesh.position.set(at.x, at.y, at.z);
    const beat = 1 + Math.sin(time * 23) * 0.025;
    this.mesh.scale.set(beat, (0.75 + this.power * 0.3) * beat, beat);
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** Everything made of ki: auras, the light gathered in the hands, spheres in flight and waves. Drawn from the state, so it is always right after a rollback. */
export class Ki {
  readonly root = new Group();
  private readonly auras: Aura[] = [];
  private readonly orbs: Sprite[] = [];
  private readonly tube = new CylinderGeometry(1, 1, 1, 20, 1, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0);
  private readonly waves: { group: Group; core: Mesh<CylinderGeometry, MeshBasicMaterial>; halo: Mesh<CylinderGeometry, MeshBasicMaterial>; left: number; long: number }[] = [];
  private readonly texture: CanvasTexture;
  private used = 0;

  constructor(texture: CanvasTexture) {
    this.texture = texture;
  }

  /** One aura and one wave per fighter; a brawl has more than two. */
  private grow(slots: number): void {
    for (let slot = this.auras.length; slot < slots; slot++) {
      const color = KI_COLORS[sideOf(slot)];
      const aura = new Aura(); this.auras.push(aura); this.root.add(aura.mesh);
      const make = (c: number, opacity: number) => { const m = new Mesh(this.tube, new MeshBasicMaterial({ color: c, transparent: true, opacity, depthWrite: false, blending: AdditiveBlending, side: DoubleSide })); m.frustumCulled = false; return m; };
      const [core, halo] = [make(0xffffff, 0.95), make(color, 0.42)];
      const group = new Group(); group.add(core, halo); group.visible = false;
      this.root.add(group);
      this.waves.push({ group, core, halo, left: 0, long: 0 });
    }
  }

  private orb(at: Vector3, size: number, color: number, opacity = 1): void {
    let s = this.orbs[this.used++];
    if (!s) { s = new Sprite(new SpriteMaterial({ map: this.texture, transparent: true, depthWrite: false, blending: AdditiveBlending })); this.orbs.push(s); this.root.add(s); }
    s.visible = true; s.position.copy(at); s.scale.setScalar(size); s.material.color.setHex(color); s.material.opacity = opacity;
  }
  private ball(at: Vector3, size: number, color: number): void { this.orb(at, size * 2.6, color, 0.9); this.orb(at, size * 1.25, 0xffffff); }

  /** Returns how much the ground should shake. */
  update(fight: Fight, views: readonly FighterView[], time: number, dt: number): number {
    this.used = 0;
    this.grow(fight.p.length);
    let quake = 0;
    fight.p.forEach((f, i) => {
      const v = views[i]!;
      const color = f.sup > 0 ? SUPER_COLOR : KI_COLORS[sideOf(i)];
      const rising = f.st === 'power' && f.kind === 'super';
      const m = currentMove(f);
      const loading = m?.special === 'beam' && f.mf < m.i + m.a;
      const shown = f.st !== 'ko' && f.st !== 'down';
      this.auras[i]!.update(v.at, !shown ? 0 : rising ? 1.5 : f.st === 'power' ? 1 : loading ? 0.75 : f.sup > 0 ? (f.sup < 90 ? 0.25 + 0.35 * Math.abs(Math.sin(f.sup * 0.2)) : 0.7) : 0, rising ? SUPER_COLOR : color, time, dt);
      if (rising) quake = Math.max(quake, 0.35);
      if (m && (m.special === 'beam' || m.special === 'blast') && f.mf < m.i) {
        const [a, b, inner] = [new Vector3(), new Vector3(), new Vector3()];
        v.rig.limb(2, a, inner);
        if (m.special === 'beam') { v.rig.limb(1, b, inner); a.lerp(b, 0.5); }
        const k = f.mf / m.i;
        this.ball(a, (m.special === 'beam' ? 0.12 + k * 0.3 : 0.1 + k * 0.18) * (1 + Math.sin(time * 60) * 0.1), color);
      }
      this.wave(f, fight.p[f.foe]!, i, v, color, time, dt);
      if (this.waves[i]!.left === FADE) quake = Math.max(quake, 0.55);
    });
    for (const o of fight.shots) {
      const at = new Vector3(o.x, o.y, o.z);
      const color = fight.p[o.by]!.sup > 0 ? SUPER_COLOR : KI_COLORS[sideOf(o.by)];
      for (let n = 3; n > 0; n--) this.orb(new Vector3(o.x - o.fx * n * 0.22, o.y, o.z - o.fz * n * 0.22), 0.75 - n * 0.14, color, 0.6 - n * 0.13);
      this.ball(at, 0.36 * (1 + Math.sin(time * 50 + o.n) * 0.08), color);
    }
    for (let n = this.used; n < this.orbs.length; n++) this.orbs[n]!.visible = false;
    return quake;
  }

  private wave(f: Fighter, rival: Fighter, i: number, v: FighterView, color: number, time: number, dt: number): void {
    const w = this.waves[i]!;
    const m = currentMove(f);
    const on = m?.special === 'beam' && f.mf >= m.i && f.mf < m.i + m.a;
    if (on) {
      const apart = Math.hypot(rival.x - f.x, rival.z - f.z);
      // A guard stops it; anything else is swept away.
      const reach = Math.min(reachOf(f, m), RULES.ring * 2 + 2);
      w.long = Math.max(0.3, (rival.st === 'block' ? Math.min(reach, apart - 0.25) : reach) - 0.95);
      w.left = FADE;
      w.group.position.set(v.at.x + f.fx * 0.95, 1.22, v.at.z + f.fz * 0.95);
      w.group.rotation.y = -Math.atan2(f.fz, f.fx);
      w.halo.material.color.setHex(color);
    } else w.left = Math.max(0, w.left - dt * 60);
    // The fighter was hit, or the round ended: nothing left in the air.
    if (!on && f.st !== 'attack') w.left = Math.min(w.left, FADE / 2);
    w.group.visible = w.left > 0;
    if (!w.group.visible) return;
    const k = w.left / FADE;
    const beat = 1 + Math.sin(time * 70) * 0.09;
    w.core.scale.set(w.long, 0.085 * k * beat, 0.085 * k * beat);
    w.halo.scale.set(w.long, 0.27 * k * beat, 0.27 * k * beat);
    const { x, y, z } = w.group.position;
    this.ball(new Vector3(x, y, z), 0.5 * k * beat, color);
    if (on) this.ball(new Vector3(x + f.fx * w.long, y, z + f.fz * w.long), 0.62 * beat, color);
  }

  dispose(): void {
    this.auras.forEach((a) => a.dispose()); this.tube.dispose();
    for (const w of this.waves) { w.core.material.dispose(); w.halo.material.dispose(); }
    for (const s of this.orbs) s.material.dispose();
  }
}
