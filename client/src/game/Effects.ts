import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PointLight, Quaternion, RingGeometry, Sprite, SpriteMaterial, Vector3 } from 'three';

function glowTexture(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.65)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}
interface Spark { p: Vector3; v: Vector3; life: number; long: number; size: number; color: Color }
interface Puff { s: Sprite; life: number; long: number; from: number; to: number; alpha: number; rise: number }
interface Wave { m: Mesh<RingGeometry, MeshBasicMaterial>; life: number; long: number; to: number }
const SPARKS = 220;
const AXIS = new Vector3(1, 0, 0);

/** Sparks, flashes, dust and shock rings. Everything is reused, so nothing is created during a fight. */
export class Effects {
  readonly root = new Group();
  readonly texture = glowTexture();
  private readonly sparks: Spark[] = [];
  private readonly mesh: InstancedMesh;
  private readonly puffs: Puff[] = [];
  private readonly waves: Wave[] = [];
  private readonly lamp = new PointLight(0xffaa55, 0, 7);

  constructor() {
    this.mesh = new InstancedMesh(new BoxGeometry(1, 0.022, 0.022), new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false }), SPARKS);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.root.add(this.mesh, this.lamp);
  }

  private spray(at: Vector3, n: number, speed: number, color: number, size: number): void {
    for (let i = 0; i < n && this.sparks.length < SPARKS; i++) {
      const v = new Vector3(Math.random() * 2 - 1, Math.random() * 1.7 - 0.5, Math.random() * 2 - 1).normalize().multiplyScalar(speed * (0.35 + Math.random()));
      this.sparks.push({ p: at.clone(), v, life: 0, long: 0.16 + Math.random() * 0.3, size: size * (0.5 + Math.random()), color: new Color(color) });
    }
  }

  private puff(at: Vector3, color: number, from: number, to: number, long: number, alpha: number, add: boolean, rise = 0): void {
    let p = this.puffs.find((x) => x.life >= x.long && (x.s.material.blending === AdditiveBlending) === add);
    if (!p) {
      if (this.puffs.length > 60) return;
      p = { s: new Sprite(new SpriteMaterial({ map: this.texture, transparent: true, depthWrite: false, ...(add && { blending: AdditiveBlending }) })), life: 1, long: 0, from, to, alpha, rise };
      this.puffs.push(p); this.root.add(p.s);
    }
    p.s.position.copy(at); p.s.material.color.setHex(color); p.s.visible = true;
    Object.assign(p, { life: 0, long, from, to, alpha, rise });
  }

  private wave(at: Vector3, color: number, to: number, facing: Quaternion | null): void {
    let w = this.waves.find((x) => x.life >= x.long);
    if (!w) {
      const m = new Mesh(new RingGeometry(0.82, 1, 48), new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }));
      w = { m, life: 1, long: 0, to }; this.waves.push(w); this.root.add(m);
    }
    w.m.position.copy(at); w.m.material.color.setHex(color); w.m.visible = true;
    if (facing) w.m.quaternion.copy(facing); else w.m.rotation.set(-Math.PI / 2, 0, 0);
    Object.assign(w, { life: 0, long: 0.34, to });
  }

  hit(at: Vector3, power: number, counter: boolean, camera: Quaternion): void {
    const color = counter ? 0xc66bff : power === 2 ? 0xff7a1f : 0xffb347;
    this.spray(at, 12 + power * 14, 4 + power * 2.4, color, 0.2 + power * 0.08);
    this.puff(at, color, 0.35, 1.1 + power * 0.7, 0.16 + power * 0.05, 1, true);
    this.puff(at, 0xffffff, 0.25, 0.6 + power * 0.25, 0.1, 1, true);
    if (power === 2 || counter) this.wave(at, color, 0.9 + power * 0.45, camera);
    this.lamp.position.copy(at); this.lamp.color.setHex(color); this.lamp.intensity = 6 + power * 9;
  }
  block(at: Vector3): void { this.spray(at, 9, 3.2, 0x9fd4ff, 0.14); this.puff(at, 0x6db8ff, 0.4, 0.95, 0.15, 0.9, true); }
  special(at: Vector3, color: number, camera: Quaternion): void { this.spray(at, 46, 7, color, 0.32); this.wave(at, color, 2.4, camera); this.puff(at, color, 0.8, 3.4, 0.36, 0.9, true); this.lamp.position.copy(at); this.lamp.color.setHex(color); this.lamp.intensity = 26; }
  dust(at: Vector3, amount: number): void {
    for (let i = 0; i < 3 + amount * 5; i++) { const a = Math.random() * 6.3; this.puff(new Vector3(at.x + Math.cos(a) * 0.35 * amount, 0.08, at.z + Math.sin(a) * 0.35 * amount), 0xb9a88c, 0.2, 0.7 + amount * 0.5, 0.45 + Math.random() * 0.3, 0.22, false, 0.35); }
    if (amount >= 1) this.wave(new Vector3(at.x, 0.03, at.z), 0x8d7d62, 1.5, null);
  }

  update(dt: number): void {
    const m = new Matrix4(); const q = new Quaternion(); const dir = new Vector3(); const scale = new Vector3();
    let n = 0;
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]!;
      s.life += dt;
      if (s.life >= s.long) { this.sparks.splice(i, 1); continue; }
      s.v.y -= 9 * dt; s.v.multiplyScalar(1 - 3 * dt); s.p.addScaledVector(s.v, dt);
      if (s.p.y < 0.02) { s.p.y = 0.02; s.v.y *= -0.4; }
      const left = 1 - s.life / s.long;
      q.setFromUnitVectors(AXIS, dir.copy(s.v).normalize());
      m.compose(s.p, q, scale.set(s.size * left + 0.02, left + 0.2, left + 0.2));
      this.mesh.setMatrixAt(n, m); this.mesh.setColorAt(n, s.color); n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    for (const p of this.puffs) {
      p.life += dt;
      const k = p.life / p.long;
      p.s.visible = k < 1;
      if (k >= 1) continue;
      p.s.scale.setScalar(p.from + (p.to - p.from) * (1 - (1 - k) ** 2)); p.s.position.y += p.rise * dt;
      p.s.material.opacity = p.alpha * (1 - k);
    }
    for (const w of this.waves) {
      w.life += dt;
      const k = w.life / w.long;
      w.m.visible = k < 1;
      if (k < 1) { w.m.scale.setScalar(0.15 + w.to * (1 - (1 - k) ** 3)); w.m.material.opacity = 0.75 * (1 - k); }
    }
    this.lamp.intensity *= Math.max(0, 1 - dt * 12);
  }
  dispose(): void { this.texture.dispose(); this.root.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshBasicMaterial).dispose(); } else if (o instanceof Sprite) o.material.dispose(); }); this.mesh.dispose(); }
}

const POINTS = 12;
/** The light left behind by the fist or the foot. Brighter for homing attacks: it says that a sidestep won't help. */
export class Trail {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly line: [Vector3, Vector3][] = [];
  private swinging = false;
  private readonly pos = new Float32Array(POINTS * 6);
  private readonly col = new Float32Array(POINTS * 6);
  constructor() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage));
    g.setAttribute('color', new BufferAttribute(this.col, 3).setUsage(DynamicDrawUsage));
    const index: number[] = [];
    for (let i = 0; i < POINTS - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(index);
    this.mesh = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
    this.mesh.frustumCulled = false;
  }
  /** `tip` null: nothing is swinging, and the trail fades. */
  update(tip: Vector3 | null, inner: Vector3, color: Color): void {
    if (tip && !this.swinging) this.line.length = 0; // another swing, another trail
    this.swinging = tip !== null;
    if (tip) this.line.unshift([tip.clone(), inner.clone()]); else this.line.pop();
    if (this.line.length > POINTS) this.line.pop();
    this.mesh.visible = this.line.length > 1;
    if (!this.mesh.visible) return;
    for (let i = 0; i < POINTS; i++) {
      const [a, b] = this.line[Math.min(i, this.line.length - 1)]!;
      const k = Math.max(0, 1 - i / (this.line.length - 1 || 1));
      a.toArray(this.pos, i * 6); b.toArray(this.pos, i * 6 + 3);
      for (let j = 0; j < 3; j++) { const v = color.toArray()[j]! * k; this.col[i * 6 + j] = v; this.col[i * 6 + 3 + j] = v * 0.12; }
    }
    this.mesh.geometry.attributes['position']!.needsUpdate = true;
    this.mesh.geometry.attributes['color']!.needsUpdate = true;
  }
  clear(): void { this.line.length = 0; this.mesh.visible = false; }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
