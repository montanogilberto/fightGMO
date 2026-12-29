import {
  BackSide, BoxGeometry, CanvasTexture, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Fog, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PointLight, Quaternion, RepeatWrapping, SRGBColorSpace, Scene, SphereGeometry, Vector3, type BufferGeometry, type Material,
} from 'three';
import { RULES, type StageId } from '@fgmo/shared';
import type { Score } from './Music';

const WALL = RULES.ring + 0.42;

/** Repeatable, so a stage looks the same for both players. */
function seeded(n: number): () => number { return () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32; }; }
function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D, rnd: () => number) => void): CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!, seeded(7));
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

interface Look {
  sky: [string, string, string]; fog: number; fogFar: number;
  sun: number; sunPower: number; sunAt: [number, number, number]; above: number; below: number; ambient: number;
  stone: number; line: number; crack: string; wall: number; trim: number;
  build(s: Group, rnd: () => number, add: Add): ((time: number) => void) | void;
  score: Score;
}
type Add = (geo: BufferGeometry, mat: Material, x: number, y: number, z: number, shadow?: boolean) => Mesh;
const std = (color: number, o: { glow?: number; rough?: number; metal?: number } = {}) => new MeshStandardMaterial({ color, emissive: o.glow ?? 0, emissiveIntensity: o.glow ? 1.6 : 0, roughness: o.rough ?? 0.9, metalness: o.metal ?? 0, flatShading: true });
const around = (rnd: () => number, near: number, far: number): [number, number] => { const a = rnd() * Math.PI * 2; const d = near + rnd() * (far - near); return [Math.cos(a) * d, Math.sin(a) * d]; };

/** The three places. The jungle and the volcano are the first and the sixth world of superGMO; the rooftop is its city at night. */
const LOOKS: Record<StageId, Look> = {
  jungle: {
    sky: ['#3f86b8', '#bfe0d6', '#f4e6b4'], fog: 0x9cc4a8, fogFar: 46, sun: 0xfff0cf, sunPower: 2.7, sunAt: [5, 9, 6], above: 0xcfe9ff, below: 0x46602f, ambient: 1.25,
    stone: 0x8c8a72, line: 0xd9c98a, crack: 'rgba(48,66,34,.55)', wall: 0x7d7a63, trim: 0x4f7a3a,
    build(_s, rnd, add) {
      const bark = std(0x5c4630); const leaves = [std(0x2f7a35), std(0x3f9440), std(0x23602c)];
      add(new CircleGeometry(60, 40), std(0x3f6b33), 0, -0.24, 0).rotation.x = -Math.PI / 2;
      for (let i = 0; i < 34; i++) {
        const [x, z] = around(rnd, 11, 27); const h = 5 + rnd() * 5;
        add(new CylinderGeometry(0.2, 0.42, h, 7), bark, x, h / 2, z, true);
        for (let j = 0; j < 4; j++) add(new IcosahedronGeometry(1.4 + rnd() * 1.1, 1), leaves[(i + j) % 3]!, x + rnd() * 2.4 - 1.2, h + rnd() * 1.6 - 0.5, z + rnd() * 2.4 - 1.2, true).scale.y = 0.7;
      }
      for (let i = 0; i < 46; i++) { const [x, z] = around(rnd, 8.8, 20); add(new IcosahedronGeometry(0.5 + rnd() * 0.7, 0), leaves[i % 3]!, x, 0.15, z); }
      // Ruins.
      const ruin = std(0x8f8a72);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; const h = i % 3 === 0 ? 1.7 : 3.6; const [x, z] = [Math.cos(a) * 9.6, Math.sin(a) * 9.6]; add(new CylinderGeometry(0.42, 0.5, h, 9), ruin, x, h / 2, z, true); add(new BoxGeometry(1.2, 0.3, 1.2), ruin, x, h + 0.1, z, true); }
    },
    score: { bpm: 124, root: 38, scale: [0, 3, 5, 7, 10], bass: '0..00.3.0..02.1.', lead: '5...7.6.5..3....8...7.5.3..5....', pad: [[0, 2, 4], [3, 5, 7], [1, 3, 5], [0, 2, 4]], kick: 'x...x..xx...x...', snare: '....x.......x..x', hat: 'x.xxx.x.x.xxx.xx', voice: { bass: 'sawtooth', lead: 'square', pad: 'triangle', bright: 2100, ring: 0.24 } },
  },
  volcano: {
    sky: ['#12060a', '#4d1512', '#e2562a'], fog: 0x4a1712, fogFar: 40, sun: 0xffd9b8, sunPower: 3.4, sunAt: [-5, 8, 6], above: 0xffc9b0, below: 0x5a1a10, ambient: 2.1,
    stone: 0x4c4246, line: 0xff7a2a, crack: 'rgba(255,96,24,.5)', wall: 0x3a3034, trim: 0xff5a1f,
    build(s, rnd, add) {
      const lava = new MeshBasicMaterial({ map: paint(512, 512, (g, r) => {
        g.fillStyle = '#ff5a14'; g.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(${40 + r() * 40},8,4,${0.35 + r() * 0.5})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 10 + r() * 46, 6 + r() * 22, r() * 3, 0, 7); g.fill(); }
      }) });
      lava.map!.wrapS = lava.map!.wrapT = RepeatWrapping; lava.map!.repeat.set(7, 7);
      add(new CircleGeometry(60, 40), lava, 0, -1.3, 0).rotation.x = -Math.PI / 2;
      const rock = std(0x2c2327); const hot = std(0x3a2420, { glow: 0x7a1c06 });
      add(new CylinderGeometry(8.6, 7, 1.3, 20), rock, 0, -0.72, 0);
      for (let i = 0; i < 70; i++) { const [x, z] = around(rnd, 11, 30); const h = 1.5 + rnd() * (Math.hypot(x, z) > 18 ? 9 : 3); add(new CylinderGeometry(0.5 + rnd() * 0.5, 0.8 + rnd() * 0.5, h, 6), i % 5 ? rock : hot, x, h / 2 - 1.5, z); }
      add(new ConeGeometry(17, 17, 9), rock, -8, 6, -44); add(new ConeGeometry(4.6, 3, 9), new MeshBasicMaterial({ color: 0xff6a1a }), -8, 13.4, -43.6);
      const glow = new PointLight(0xff5a1f, 60, 34); glow.position.set(0, 0.4, -12); s.add(glow);
      const embers = new InstancedMesh(new BoxGeometry(0.035, 0.035, 0.035), new MeshBasicMaterial({ color: 0xffa040 }), 130);
      const seeds = Array.from({ length: 130 }, () => [rnd() * 26 - 13, rnd() * 9, rnd() * 26 - 13, 0.4 + rnd()] as const);
      embers.frustumCulled = false; s.add(embers);
      const m = new Matrix4();
      return (time) => {
        lava.map!.offset.set(time * 0.006, time * 0.01); glow.intensity = 60 + Math.sin(time * 3) * 14;
        seeds.forEach(([x, y, z, v], i) => { m.makeTranslation(x + Math.sin(time * v + i) * 0.4, (y + time * v) % 9, z + Math.cos(time * v * 0.7 + i) * 0.4); embers.setMatrixAt(i, m); });
        embers.instanceMatrix.needsUpdate = true;
      };
    },
    score: { bpm: 138, root: 36, scale: [0, 1, 4, 5, 7, 8, 10], bass: '0.00.0.0..00.1..', lead: '7..8..4...3.1...4..5..3...1.0...', pad: [[0, 2, 4], [1, 3, 5], [0, 2, 4], [6, 1, 3]], kick: 'x..xx...x.x.x...', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', voice: { bass: 'sawtooth', lead: 'sawtooth', pad: 'sawtooth', bright: 1700, ring: 0.22 } },
  },
  rooftop: {
    sky: ['#050714', '#161a3c', '#5a2f63'], fog: 0x1b1a38, fogFar: 70, sun: 0xdfe6ff, sunPower: 3.1, sunAt: [4, 10, 7], above: 0x9fb4ff, below: 0x5a4a6a, ambient: 2.3,
    stone: 0x4d5264, line: 0xffc93a, crack: 'rgba(10,12,24,.5)', wall: 0x59607a, trim: 0x37d6ff,
    build(s, rnd, add) {
      const windows = paint(128, 256, (g, r) => { g.fillStyle = '#0a0d1c'; g.fillRect(0, 0, 128, 256); for (let y = 6; y < 250; y += 14) for (let x = 6; x < 122; x += 14) if (r() < 0.42) { g.fillStyle = r() < 0.8 ? '#ffd88a' : '#8fd8ff'; g.globalAlpha = 0.35 + r() * 0.65; g.fillRect(x, y, 8, 8); } g.globalAlpha = 1; });
      const tower = new MeshBasicMaterial({ map: windows });
      const base = std(0x2b3042);
      add(new BoxGeometry(24, 16, 24), base, 0, -8.26, 0);
      for (let i = 0; i < 60; i++) { const [x, z] = around(rnd, 24, 60); const h = 14 + rnd() * 34; add(new BoxGeometry(5 + rnd() * 5, h, 5 + rnd() * 5), tower, x, h / 2 - 17 + rnd() * 5, z); }
      const metal = std(0x767d92, { metal: 0.5, rough: 0.5 });
      for (const [x, z] of [[-9.6, -8.6], [9.4, -9], [9.6, 8.8]] as const) { add(new BoxGeometry(2, 1.5, 1.6), metal, x, 0.7, z, true); add(new CylinderGeometry(0.55, 0.55, 0.2, 14), base, x, 1.5, z); }
      const sign = paint(512, 192, (g) => { g.fillStyle = '#12061f'; g.fillRect(0, 0, 512, 192); g.strokeStyle = '#37d6ff'; g.lineWidth = 10; g.strokeRect(12, 12, 488, 168); g.font = '900 118px Impact, "Arial Narrow Bold", sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ff4d9a'; g.fillText('fightGMO', 256, 138); });
      add(new BoxGeometry(9, 3.4, 0.25), new MeshBasicMaterial({ map: sign }), 0, 4.8, -11.4);
      for (const x of [-3.4, 3.4]) add(new CylinderGeometry(0.1, 0.1, 5, 6), metal, x, 1.6, -11.5);
      const pink = new PointLight(0xff4d9a, 45, 22); pink.position.set(0, 4, -9); const cyan = new PointLight(0x37d6ff, 32, 20); cyan.position.set(-8, 3, 6); s.add(pink, cyan);
      return (time) => { pink.intensity = Math.sin(time * 31) > 0.97 ? 12 : 45; };
    },
    score: { bpm: 130, root: 40, scale: [0, 2, 3, 5, 7, 8, 10], bass: '0.0.4.0.5.0.4.3.', lead: '4..7..9.7...4.5.2..4..5.4...2.0.', pad: [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]], kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...xx', voice: { bass: 'square', lead: 'sawtooth', pad: 'sawtooth', bright: 2600, ring: 0.2 } },
  },
};
export const scoreOf = (id: StageId): Score => LOOKS[id].score;

export interface Stage { group: Group; /** Hides the part of the fence between the camera and the fight. */ update(time: number, camera: Vector3): void; dispose(): void }

export function buildStage(scene: Scene, id: StageId, shadowMap: number): Stage {
  const look = LOOKS[id];
  const group = new Group();
  scene.add(group);
  const rnd = seeded(id.length * 91);
  const add: Add = (geo, mat, x, y, z, shadow = false) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow && shadowMap > 0; m.receiveShadow = shadowMap > 0; group.add(m); return m; };

  scene.background = new Color(look.sky[1]);
  scene.fog = new Fog(look.fog, 14, look.fogFar);
  const sky = paint(8, 256, (g) => { const l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, look.sky[0]); l.addColorStop(0.42, look.sky[1]); l.addColorStop(0.56, look.sky[2]); g.fillStyle = l; g.fillRect(0, 0, 8, 256); });
  add(new SphereGeometry(110, 24, 16), new MeshBasicMaterial({ map: sky, side: BackSide, fog: false }), 0, 0, 0);

  group.add(new HemisphereLight(look.above, look.below, look.ambient));
  const sun = new DirectionalLight(look.sun, look.sunPower);
  sun.position.set(...look.sunAt).multiplyScalar(1.6);
  if (shadowMap > 0) {
    sun.castShadow = true; sun.shadow.mapSize.setScalar(shadowMap); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  }
  const rim = new DirectionalLight(look.trim, 1.1); rim.position.set(-3, 5, -9);
  group.add(sun, sun.target, rim);

  // The ring: slabs, two painted circles and the mark of the game.
  const floor = paint(1024, 1024, (g, r) => {
    g.fillStyle = hex(look.stone); g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 5200; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.05)'; g.fillRect(r() * 1024, r() * 1024, 2 + r() * 9, 2 + r() * 9); }
    g.strokeStyle = look.crack; g.lineWidth = 4;
    for (let ring = 1; ring <= 5; ring++) { const n = ring * 6; g.beginPath(); g.arc(512, 512, ring * 100, 0, 7); g.stroke(); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + ring; g.beginPath(); g.moveTo(512 + Math.cos(a) * (ring - 1) * 100, 512 + Math.sin(a) * (ring - 1) * 100); g.lineTo(512 + Math.cos(a) * ring * 100, 512 + Math.sin(a) * ring * 100); g.stroke(); } }
    g.strokeStyle = hex(look.line); g.globalAlpha = 0.75; g.lineWidth = 10; g.beginPath(); g.arc(512, 512, 455, 0, 7); g.stroke(); g.lineWidth = 5; g.beginPath(); g.arc(512, 512, 170, 0, 7); g.stroke();
    g.font = '900 120px Impact, "Arial Narrow Bold", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = hex(look.line); g.globalAlpha = 0.5; g.fillText('GMO', 512, 520);
  });
  const ground = add(new CylinderGeometry(WALL + 0.3, WALL + 0.5, 0.3, 48), new MeshStandardMaterial({ map: floor, roughness: id === 'rooftop' ? 0.45 : 0.88, metalness: id === 'rooftop' ? 0.15 : 0 }), 0, -0.15, 0);
  ground.rotation.y = Math.PI / 2;

  const tick = look.build(group, rnd, add);

  const N = 24;
  const wall = std(look.wall); const trim = new MeshStandardMaterial({ color: look.trim, emissive: look.trim, emissiveIntensity: 0.7, roughness: 0.5 });
  const wide = 2 * WALL * Math.tan(Math.PI / N);
  const fence: Group[] = [];
  const [slab, cap, post] = [new BoxGeometry(wide * 0.94, 1.05, 0.22), new BoxGeometry(wide * 0.98, 0.09, 0.3), new BoxGeometry(0.2, 1.3, 0.34)];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const part = new Group();
    const parts = [new Mesh(slab, wall), new Mesh(cap, trim), new Mesh(post, wall)];
    parts[0]!.position.y = 0.52; parts[1]!.position.y = 1.09; parts[2]!.position.set(wide / 2, 0.62, 0);
    for (const m of parts) { m.castShadow = m.receiveShadow = shadowMap > 0; part.add(m); }
    part.position.set(Math.cos(a) * WALL, 0, Math.sin(a) * WALL);
    part.quaternion.copy(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2 - a));
    fence.push(part); group.add(part);
  }

  return {
    group,
    update(time, camera) {
      tick?.(time);
      const d = Math.hypot(camera.x, camera.z);
      for (const p of fence) p.visible = d < WALL - 1.5 ? (p.position.x * camera.x + p.position.z * camera.z) / (WALL * Math.max(d, 0.1)) < 0.2 || d < 1 : (p.position.x * camera.x + p.position.z * camera.z) / (WALL * d) < 0.45;
      // Trees and columns that would cover the fight.
      for (const o of group.children) if (o instanceof Mesh && o !== ground && Math.hypot(o.position.x, o.position.z) > 8 && Math.hypot(o.position.x, o.position.z) < 34) o.visible = (o.position.x * camera.x + o.position.z * camera.z) / (Math.hypot(o.position.x, o.position.z) * Math.max(d, 0.1)) < 0.6;
    },
    dispose() {
      scene.remove(group);
      const [geos, mats] = [new Set<BufferGeometry>(), new Set<Material>()];
      group.traverse((o) => { if (o instanceof Mesh) { geos.add(o.geometry as BufferGeometry); mats.add(o.material as Material); } });
      geos.forEach((x) => x.dispose());
      mats.forEach((x) => { (x as MeshStandardMaterial).map?.dispose(); x.dispose(); });
      sun.shadow.map?.dispose();
    },
  };
}
