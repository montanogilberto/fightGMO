import { AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PointLight, Points, PointsMaterial, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector3, type Material } from 'three';
import type { Role, Shot } from '../story/shots';
import { KNEEL, STANCE, g, mix, t, type Hand, type Pose } from './pose';
import { Rig } from './rig';

const VIOLET = new Color(0x9a4dff);
const WHITE = new Color(0xffffff);
/** Standing at ease, arms down. */
const EASE: Pose = { hip: [0, 0.87, 0], tilt: 0, yaw: 0, roll: 0, twist: 0, lean: 0.02, side: 0, nod: 0, hL: t(0.05, -0.14, -0.27), hR: t(0.05, -0.14, 0.27), fL: g(0.05, 0, -0.14, 0, 0.16), fR: g(-0.05, 0, 0.14, 0, -0.16) };
type Arms = Pick<Pose, 'hL' | 'hR'> & { lean?: number; side?: number };
/** What the hands do while speaking; they go up to it and come back, in time with the voice. */
const GESTURES: readonly Arms[] = [
  { hL: t(0.3, 0.14, -0.3), hR: t(0.3, 0.16, 0.3) }, // open hands
  { hL: EASE.hL, hR: t(0.5, 0.3, 0.08), lean: -0.06 }, // pointing at the other
  { hL: t(0.07, 0.03, -0.27, [-0.4, -0.3, -1]), hR: t(0.32, 0.2, 0.24) }, // a hand on the hip
  { hL: EASE.hL, hR: t(0.2, 0.26, 0.05), side: 0.05 }, // hand on the chest
  { hL: t(0.34, 0.24, -0.1), hR: t(0.3, 0.12, 0.12), lean: -0.04 }, // counting with the hands
];
const RADIO: Hand = t(0.14, 0.22, -0.13, [0.3, -1, -0.8]);

/** Smooth noise from 0 to 1. */
function noise(x: number, y: number, z: number): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const s = (v: number) => v * v * (3 - 2 * v);
  const [u, v, w] = [s(x - i), s(y - j), s(z - k)];
  const at = (a: number, b: number, c: number) => { const n = Math.sin((i + a) * 127.1 + (j + b) * 311.7 + (k + c) * 74.7) * 43758.5453; return n - Math.floor(n); };
  const row = (b: number, c: number) => at(0, b, c) + (at(1, b, c) - at(0, b, c)) * u;
  const [near, far] = [0, 1].map((c) => row(0, c) + (row(1, c) - row(0, c)) * v) as [number, number];
  return near + (far - near) * w;
}
const fbm = (x: number, y: number, z: number): number => [0.5, 0.25, 0.125, 0.0625, 0.0625].reduce((sum, a, i) => sum + a * noise(x * 2 ** i, y * 2 ** i, z * 2 ** i), 0);

interface Place { x: number; z: number; from: number }
const PLACES: Record<Role, Place> = { hero: { x: -0.8, z: 0, from: -3.6 }, cousin: { x: 0.8, z: 0, from: 4.4 }, echo: { x: 1.05, z: 0, from: 2.6 } };
/** The cousin, when the copy is in front of both. */
const BESIDE: Place = { x: -1.25, z: -0.95, from: -4.4 };
const WALK = 2.4;

class Actor {
  readonly rig: Rig;
  readonly root;
  x = 0; z = 0; facing = 1; alpha = 1;
  private stride = 0;
  private readonly head = new Vector3();
  readonly id: string;
  readonly copy: boolean;
  constructor(id: Shot['hero'], role: Role, shadows: boolean) {
    this.id = id; this.copy = role === 'echo';
    // Blue for the hero and red for the cousin, as in the fight.
    this.rig = new Rig(id, role === 'hero' ? 0 : 1, shadows, this.copy);
    this.root = this.rig.root;
  }
  eyes(): Vector3 { return this.rig.eyes(this.head); }

  act(shot: Shot, role: Role, dt: number, time: number, since: number, talking: boolean): void {
    const beside = role === 'cousin' && shot.cast.includes('echo');
    const place = beside ? BESIDE : PLACES[role];
    const alone = shot.cast.length === 1;
    this.facing = place.x < 0 ? 1 : -1;
    const walked = shot.enter ? MathUtils.smoothstep(since, 0, WALK) : 1;
    const x = MathUtils.lerp(place.from, alone ? -0.3 : place.x, walked);
    const speed = Math.abs(x - this.x) / Math.max(dt, 0.001);
    const moving = MathUtils.clamp(speed / 1.2, 0, 1) * (speed < 12 ? 1 : 0);
    this.stride += dt * 8.5 * moving;
    this.x = x; this.z = place.z;

    const seed = shot.take * 2.4 + (role === 'hero' ? 0 : 1.7);
    let pose: Pose = this.copy ? { ...EASE, nod: -0.08 } : { ...EASE, hip: [0, EASE.hip[1] + Math.sin(time * 1.9 + seed) * 0.005, 0], lean: EASE.lean + Math.sin(time * 1.9 + seed) * 0.012, side: Math.sin(time * 0.7 + seed) * 0.025, nod: Math.sin(time * 0.9 + seed) * 0.03 };
    if (this.copy && shot.state !== 'stand') pose = KNEEL;
    else if (talking) {
      // The copies hardly move: that is how they are told apart from the cousins.
      const lively = this.copy ? 0.25 : 1;
      const up = MathUtils.smoothstep(Math.sin(since * 2.3 - 0.6) * 0.6 + 0.55, 0, 1) * lively;
      const arms = GESTURES[shot.take % GESTURES.length]!;
      pose = mix(pose, { ...pose, hL: arms.hL, hR: arms.hR, lean: pose.lean + (arms.lean ?? 0), side: pose.side + (arms.side ?? 0) }, up);
      pose = { ...pose, nod: pose.nod + (Math.sin(since * 8.1) * 0.035 + Math.sin(since * 5.3) * 0.03) * lively };
    } else if (role === 'hero' && shot.radio) pose = { ...pose, hL: RADIO, nod: -0.12, side: -0.06 };
    else if (role !== 'echo' && shot.state === 'stand' && shot.cast.includes('echo') && !beside) pose = mix(pose, STANCE, 0.55); // on guard
    if (moving > 0.02) {
      const s = Math.sin(this.stride); const c = Math.cos(this.stride);
      const foot = (dir: number) => g(s * 0.26 * dir * moving, Math.max(0, c * dir) * 0.11 * moving, dir * -0.11, -0.25 * Math.max(0, -s * dir) * moving, 0);
      pose = { ...pose, hip: [0, 0.85 + Math.abs(c) * 0.02, 0], fL: foot(1), fR: foot(-1), hL: t(0.05 - s * 0.2 * moving, -0.1, -0.26), hR: t(0.05 + s * 0.2 * moving, -0.1, 0.26) };
    }
    this.rig.apply(pose, 1 - 0.86 ** (dt * 60));
    // A copy trembles for an instant now and then, like a bad signal.
    const glitch = this.copy && Math.sin(time * 3.1) + Math.sin(time * 7.7) > 1.72 ? Math.sin(time * 130) * 0.03 : 0;
    this.root.position.set(x, 0, place.z + glitch);
    this.root.rotation.y = this.facing > 0 ? (beside ? -0.35 : 0) : Math.PI;
    const alpha = this.copy && shot.state === 'gone' ? 0 : 1;
    this.alpha += (alpha - this.alpha) * (1 - Math.exp(-dt * 1.4));
    this.root.visible = this.alpha > 0.02;
    if (this.copy) { this.rig.glow(VIOLET, 0.6 + Math.sin(time * 5) * 0.15 + (1 - this.alpha) * 3); this.rig.fade(this.alpha > 0.99 ? 1 : this.alpha); } else this.rig.glow(WHITE, 0);
    this.root.updateMatrixWorld(true);
  }
}

/** Plays the scenes of the story with the fighters and the stage of the fight that comes next. */
export class Cinema {
  /** Where to look: the stage, or space. */
  scene: Scene;
  /** Whoever speaks moves while their voice is heard. */
  talking = false;
  private readonly stage: Scene;
  private readonly camera: PerspectiveCamera;
  private readonly shadows: boolean;
  private readonly actors = new Map<Role, Actor>();
  private space: Space | null = null;
  private shot: Shot | null = null;
  private since = 0;
  private time = 0;

  constructor(stage: Scene, camera: PerspectiveCamera, shadows: boolean) { this.stage = this.scene = stage; this.camera = camera; this.shadows = shadows; }

  cut(shot: Shot): void {
    this.shot = shot; this.since = 0;
    for (const role of ['hero', 'cousin', 'echo'] as const) {
      const id = shot[role];
      const now = this.actors.get(role);
      if (!shot.cast.includes(role)) { if (now) now.root.visible = false; continue; }
      if (now?.id === id) continue;
      if (now) { this.stage.remove(now.root); now.rig.dispose(); }
      const actor = new Actor(id, role, this.shadows);
      this.actors.set(role, actor); this.stage.add(actor.root);
    }
    this.scene = shot.set === 'stage' ? this.stage : (this.space ??= new Space()).scene;
  }

  update(dt: number): void {
    const { shot } = this;
    if (!shot) return;
    this.since += dt; this.time += dt;
    if (shot.set !== 'stage') { this.space!.update(shot.set, this.since, this.time, this.camera); return; }
    for (const role of shot.cast) this.actors.get(role)!.act(shot, role, dt, this.time, this.since, this.talking && shot.speaker === role);
    this.film(shot);
    this.camera.updateMatrixWorld();
  }

  private film(shot: Shot): void {
    const { camera, since: s } = this;
    // A narrow screen sees less to the sides.
    const narrow = Math.max(1, 1.45 / camera.aspect);
    const creep = 1 - Math.min(0.12, s * 0.014);
    const sway = new Vector3(Math.sin(this.time * 0.9) * 0.012, Math.sin(this.time * 1.3) * 0.009, 0);
    if (shot.cast.length === 0) {
      const a = 0.6 + s * 0.06;
      camera.position.set(Math.cos(a) * 9.4, 3.1 - Math.min(1, s * 0.12), Math.sin(a) * 9.4);
      camera.lookAt(0, 1.7, 0); return;
    }
    const subject = this.actors.get(shot.speaker ?? 'hero')!;
    const head = subject.eyes().clone();
    const others = shot.cast.filter((r) => this.actors.get(r) !== subject).map((r) => this.actors.get(r)!);
    const other = others.find((a) => a.facing !== subject.facing) ?? others[0];
    const f = subject.facing;
    if (shot.frame === 'wide') {
      const solo = !other || shot.state === 'gone';
      const d = (solo ? 3 : 3.9) * creep * narrow;
      camera.position.set(solo ? subject.x + 1.6 : 0.5, 1.45, d).add(sway);
      camera.lookAt(solo ? subject.x + 0.2 : 0, 1.05, -0.2); return;
    }
    // Whoever stands beside would be hidden by the copy.
    if (shot.frame === 'over' && other && other.facing !== f && subject.z === other.z) {
      const from = other.eyes();
      camera.position.set(from.x + f * 0.85 * narrow, from.y + 0.12, from.z + 0.5).add(sway);
      camera.lookAt(head.x, head.y - 0.12, head.z + 0.1); return;
    }
    const low = shot.frame === 'low';
    const d = (low ? 1.75 : 1.35) * creep * Math.min(1.5, narrow);
    const angle = low ? 0.75 : 0.42;
    camera.position.set(head.x + f * Math.cos(angle) * d, head.y + (low ? -0.42 : 0.02), head.z + Math.sin(angle) * d).add(sway);
    camera.lookAt(head.x + f * 0.05, head.y - (low ? 0.06 : 0.1), head.z);
  }

  dispose(): void {
    this.actors.forEach((a) => { this.stage.remove(a.root); a.rig.dispose(); });
    this.actors.clear(); this.space?.dispose();
  }
}

/** The Earth, and the broken satellite on the far side of the Moon. */
class Space {
  readonly scene = new Scene();
  private readonly earth = new Group();
  private readonly far = new Group();
  private readonly satellite = new Group();
  private readonly lamp = new MeshBasicMaterial({ color: 0x4dff9a });
  private readonly halo = new MeshBasicMaterial({ color: 0x2bff88, transparent: true, blending: AdditiveBlending, depthWrite: false });
  private readonly light = new PointLight(0x3dff8f, 0, 9);

  constructor() {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.scene.background = new Color(0x020308);
    const at = new Float32Array(1400 * 3);
    for (let i = 0; i < 1400; i++) { const v = new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(120); at.set([v.x, v.y, v.z], i * 3); }
    const stars = new BufferGeometry(); stars.setAttribute('position', new BufferAttribute(at, 3));
    this.scene.add(new Points(stars, new PointsMaterial({ color: 0xdfe8ff, size: 0.35, transparent: true, opacity: 0.85 })));
    const sun = new DirectionalLight(0xfff1dc, 3.2); sun.position.set(-6, 3, 4);
    this.scene.add(sun, new HemisphereLight(0x334466, 0x050508, 0.35), this.earth, this.far);

    const paint = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const x = new CanvasTexture(c); x.colorSpace = SRGBColorSpace; return x; };
    const blots = (c: CanvasRenderingContext2D, n: number, size: number, color: () => string) => { for (let i = 0; i < n; i++) { c.fillStyle = color(); c.beginPath(); c.ellipse(rnd() * 1024, rnd() * 512, size * (0.3 + rnd()), size * (0.2 + rnd() * 0.5), rnd() * 3, 0, 7); c.fill(); } };
    // Continents and clouds: smooth noise on the sphere itself, so there is no seam.
    const world = paint(768, 384, (c) => {
      const img = c.createImageData(768, 384);
      const tone = new Color();
      for (let y = 0, i = 0; y < 384; y++) for (let x = 0; x < 768; x++, i += 4) {
        const [v, u] = [(y / 384) * Math.PI, (x / 768) * Math.PI * 2];
        const [px, py, pz] = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)];
        const land = fbm(px * 1.7 + 5, py * 1.7, pz * 1.7) - 0.5;
        const dry = fbm(px * 3 + 40, py * 3, pz * 3);
        if (land > 0.025) tone.setRGB(0.2 + dry * 0.42, 0.33 + dry * 0.16, 0.14 + dry * 0.12); else tone.setRGB(0.02, 0.14 + Math.max(0, 0.1 + land) * 1.6, 0.34 + Math.max(0, 0.1 + land) * 2);
        const cloud = Math.max(0, fbm(px * 2.6 + 90, py * 5.2, pz * 2.6) - 0.5) * 4.2 + Math.max(0, Math.abs(py) - 0.88) * 9;
        tone.lerp(WHITE, Math.min(0.92, cloud));
        img.data.set([tone.r * 255, tone.g * 255, tone.b * 255, 255], i);
      }
      c.putImageData(img, 0, 0);
    });
    this.earth.add(new Mesh(new SphereGeometry(5, 64, 40), new MeshStandardMaterial({ map: world, roughness: 0.8 })));
    // The air: brightest at the edge of the planet, gone a little further out.
    this.earth.add(new Mesh(new SphereGeometry(5.75, 64, 40), new ShaderMaterial({
      transparent: true, side: BackSide, blending: AdditiveBlending, depthWrite: false,
      vertexShader: 'varying vec3 n; varying vec3 e; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 n; varying vec3 e; void main() { float a = pow(clamp(dot(n, e) * 1.75, 0.0, 1.0), 3.0); gl_FragColor = vec4(vec3(0.2, 0.5, 1.0) * a * 0.9, a); }',
    })));

    const dust = paint(1024, 512, (c) => { c.fillStyle = '#8b8b90'; c.fillRect(0, 0, 1024, 512); blots(c, 130, 60, () => `rgba(40,42,50,${rnd() * 0.16})`); for (let i = 0; i < 190; i++) { const [x, y, r] = [rnd() * 1024, rnd() * 512, 2 + rnd() ** 3 * 26]; c.fillStyle = 'rgba(38,38,46,.5)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = 'rgba(225,225,235,.45)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r, 2.4, 5); c.stroke(); } });
    const moon = new Mesh(new SphereGeometry(7, 64, 40), new MeshStandardMaterial({ map: dust, roughness: 1 })); moon.position.set(4.5, -6.2, -7);
    const metal = new MeshStandardMaterial({ color: 0xb9a26a, metalness: 0.7, roughness: 0.42 });
    const grey = new MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.6, roughness: 0.5 });
    const cells = new MeshStandardMaterial({ map: paint(256, 128, (c) => { c.fillStyle = '#14275c'; c.fillRect(0, 0, 256, 128); c.strokeStyle = '#8fa4d8'; for (let x = 0; x <= 256; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 128); c.stroke(); } for (let y = 0; y <= 128; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); } }), metalness: 0.4, roughness: 0.35, side: 2 });
    const part = (geo: BufferGeometry, mat: Material, x: number, y: number, z: number) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); this.satellite.add(m); return m; };
    part(new BoxGeometry(0.8, 0.9, 0.8), metal, 0, 0, 0);
    part(new CylinderGeometry(0.03, 0.03, 1.3), grey, 0.9, 0, 0).rotation.z = Math.PI / 2;
    part(new PlaneGeometry(1.9, 0.8), cells, 2.1, 0, 0);
    // The other panel was torn off.
    part(new CylinderGeometry(0.03, 0.03, 0.5), grey, -0.6, 0, 0).rotation.z = 1.2;
    part(new PlaneGeometry(0.9, 0.7), cells, -1.5, -0.5, 0.35).rotation.set(0.7, 0.4, 0.6);
    part(new CylinderGeometry(0.5, 0.12, 0.24, 24, 1, true), new MeshStandardMaterial({ color: 0xd8dbe0, roughness: 0.6, side: 2 }), 0, 0.72, 0.1).rotation.x = 0.5;
    part(new SphereGeometry(0.055, 16, 12), this.lamp, 0.18, 0.2, 0.44);
    part(new SphereGeometry(0.2, 16, 12), this.halo, 0.18, 0.2, 0.44);
    this.light.position.set(0.3, 0.3, 0.9); this.satellite.add(this.light);
    this.far.add(moon, this.satellite);
  }

  update(set: Shot['set'], since: number, time: number, camera: PerspectiveCamera): void {
    const home = set === 'earth';
    this.earth.visible = home; this.far.visible = !home;
    const narrow = Math.max(1, 1.45 / camera.aspect);
    if (home) {
      this.earth.rotation.set(0.35, 1 + time * 0.03, 0);
      camera.position.set(-2.4 + since * 0.1, 3.4, (12.5 - since * 0.25) * Math.min(1.5, narrow)); camera.lookAt(0, 1.2, 0);
    } else {
      this.satellite.rotation.set(0.25 + time * 0.03, -0.5 + Math.sin(time * 0.1) * 0.3, 0.2 + time * 0.02);
      // The light wakes up after a moment. At the end it blinks once more and goes out.
      const on = set === 'signal' ? (since < 0.9 ? 0 : 0.35 + 0.65 * Math.max(0, Math.sin((since - 0.9) * 4.2))) : since < 2 ? 0.35 + 0.65 * Math.abs(Math.sin(since * 2.4)) : Math.max(0, 0.5 - (since - 2) * 2);
      this.lamp.color.setRGB(0.05 + on * 0.6, 0.08 + on * 2.2, 0.06 + on * 1.1); this.halo.opacity = on * 0.4; this.light.intensity = on * 7;
      const d = Math.max(3.4, 6.2 - since * 0.42) * Math.min(1.7, narrow);
      camera.position.set(-1.1, 0.7, d); camera.lookAt(0.2, 0.05, 0);
    }
    camera.updateMatrixWorld();
  }

  dispose(): void {
    this.scene.traverse((o) => { if (o instanceof Mesh || o instanceof Points) { o.geometry.dispose(); const m = o.material as MeshStandardMaterial; m.map?.dispose(); m.dispose(); } });
  }
}
