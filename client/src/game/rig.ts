import { Bone, type BufferAttribute, Color, DoubleSide, Euler, Group, Mesh, MeshStandardMaterial, Quaternion, SkinnedMesh, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { parseSkin, type CharacterId } from '@fgmo/shared';
import type { Foot, Hand, Pose, V3 } from './pose';
import { ROSTER } from './roster';
import { buildHat, dye, prepareCloth, type HeadSize } from './skins';

export const SLOT_COLORS = [0x3b8cff, 0xff4d4d] as const;
/** The copies made by NÉBULA: vest and body. */
const ECHO = [0x8f3dff, 0x9d8ad6] as const;
/** What every model needs. */
export const BONES = ['Hips', 'Spine', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'] as const;
const loaded: Partial<Record<CharacterId, Group>> = {};
const heads: Partial<Record<CharacterId, HeadSize>> = {};

/** Downloads the ones who are going to fight. Throws when one can't be had: there is no fight without fighters. */
export async function loadFighters(who: readonly CharacterId[]): Promise<void> {
  await Promise.all([...new Set(who)].map(async (id) => {
    if (loaded[id]) return;
    const res = await fetch(ROSTER[id].model, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { scene } = await new GLTFLoader().parseAsync(await res.arrayBuffer(), '');
    const missing = BONES.filter((b) => !scene.getObjectByName(b));
    if (missing.length) throw new Error(`the model of ${id} has no ${missing.join(', ')}`);
    straighten(scene);
    heads[id] = prepareCloth(scene);
    loaded[id] = scene;
  }));
}

/** Blender bones point along the limb. Turns them all to the world axes without moving the body, so the rig can work with plain offsets. */
function straighten(scene: Group): void {
  scene.updateMatrixWorld(true);
  const joints = new Map<Object3D, Vector3>();
  const skins = new Set<SkinnedMesh>();
  scene.traverse((o) => { if (o instanceof Bone) joints.set(o, o.getWorldPosition(new Vector3())); else if (o instanceof SkinnedMesh) skins.add(o); });
  for (const [bone, at] of joints) { bone.quaternion.identity(); bone.position.copy(at).sub(joints.get(bone.parent!) ?? new Vector3()); }
  scene.updateMatrixWorld(true);
  for (const skin of skins) { skin.skeleton.calculateInverses(); separate(skin); }
}

/**
 * The bodies were modelled with the arms down, so in places the sleeve is one piece with the waist, and a punch would stretch the
 * cloth between them. Leaves each vertex with the arm or with the body, and removes the triangles in between.
 */
function separate(skin: SkinnedMesh): void {
  const { geometry, skeleton } = skin;
  const { skinIndex, skinWeight } = geometry.attributes as { skinIndex?: BufferAttribute; skinWeight?: BufferAttribute };
  const { index } = geometry;
  if (!index || !skinIndex || !skinWeight) return;
  const part = skeleton.bones.map((b) => (/ForeArm|Hand/.test(b.name) ? 1 : /Hips|Spine|Leg|Foot/.test(b.name) ? 2 : 0));
  const of = new Uint8Array(skinIndex.count);
  for (let v = 0; v < of.length; v++) {
    const sum = [0, 0, 0];
    for (let i = 0; i < 4; i++) { const kind = part[skinIndex.getComponent(v, i)] ?? 0; sum[kind] = sum[kind]! + skinWeight.getComponent(v, i); }
    const [, arm, body] = sum as [number, number, number];
    of[v] = Math.max(arm, body) < 0.35 ? 0 : arm > body ? 1 : 2;
    if (arm < 0.02 || body < 0.02) continue;
    const gone = arm > body ? 2 : 1;
    const left = 1 - sum[gone]!;
    for (let i = 0; i < 4; i++) skinWeight.setComponent(v, i, part[skinIndex.getComponent(v, i)] === gone ? 0 : skinWeight.getComponent(v, i) / left);
  }
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const parts = [of[a], of[b], of[c]];
    if (parts.includes(1) && parts.includes(2)) continue;
    kept.push(a, b, c);
  }
  geometry.setIndex(kept);
}

const Z = new Vector3(0, 0, 1);
const Y = new Vector3(0, 1, 0);
/** Bends a two-bone limb so its end reaches `target`, in the space of its parent. Bones rest unrotated, so directions are plain offsets. */
function reach(upper: Object3D, fore: Object3D, end: Object3D, target: Vector3, bend: Vector3): void {
  const a = fore.position.length();
  const b = end.position.length();
  const line = target.clone().sub(upper.position);
  const d = Math.max(Math.abs(a - b) + 0.02, Math.min(line.length(), (a + b) * 0.995));
  line.normalize();
  const along = (a * a - b * b + d * d) / (2 * d);
  const out = bend.clone().addScaledVector(line, -bend.dot(line));
  if (out.lengthSq() < 1e-6) out.set(0, 1, 0).addScaledVector(line, -line.y);
  out.normalize();
  const elbow = line.clone().multiplyScalar(along).addScaledVector(out, Math.sqrt(Math.max(0, a * a - along * along)));
  const wrist = line.multiplyScalar(d);
  upper.quaternion.setFromUnitVectors(fore.position.clone().normalize(), elbow.clone().normalize());
  const world = new Quaternion().setFromUnitVectors(end.position.clone().normalize(), wrist.sub(elbow).normalize());
  fore.quaternion.copy(upper.quaternion).invert().multiply(world);
}

const ELBOW = { L: new Vector3(-0.1, -1, -0.45), R: new Vector3(-0.1, -1, 0.45) };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
type Side = 'L' | 'R';

/** Keeps the light of the body to its edge. */
const outline = (shader: Parameters<MeshStandardMaterial['onBeforeCompile']>[0]): void => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 0.22 + 2.4 * pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 2.2);');
};

/** A character that takes poses. Faces +X with the feet at y = 0. */
export class Rig {
  readonly root = new Group();
  private readonly body: Object3D;
  private readonly hips: Object3D;
  private readonly chest: Object3D;
  private readonly head: Object3D;
  private readonly arms: Record<Side, [Object3D, Object3D, Object3D]>;
  private readonly legs: Record<Side, [Object3D, Object3D, Object3D]>;
  /** Height of the ankle over the sole. */
  private readonly ankle: number;
  private readonly mats: MeshStandardMaterial[] = [];
  private readonly hat: Group | null = null;
  /** From the floor to the top of what is worn on the head, standing. */
  readonly height: number;

  // What is on screen now; every frame moves it towards the pose.
  private fresh = true;
  private readonly hipQ = new Quaternion();
  private readonly chestQ = new Quaternion();
  private readonly headQ = new Quaternion();
  private readonly hands: Record<Side, Vector3> = { L: new Vector3(), R: new Vector3() };
  private readonly bends: Record<Side, Vector3> = { L: ELBOW.L.clone(), R: ELBOW.R.clone() };
  private readonly feet: Record<Side, { p: Vector3; q: Quaternion; knee: Vector3 }> = { L: { p: new Vector3(), q: new Quaternion(), knee: new Vector3(1, 0, 0) }, R: { p: new Vector3(), q: new Quaternion(), knee: new Vector3(1, 0, 0) } };

  constructor(id: CharacterId, slot: number, shadows: boolean, echo = false, skinCode = '') {
    // The copies made by NÉBULA only have their own colour.
    const skin = echo ? null : parseSkin(skinCode);
    this.body = clone(loaded[id]!);
    this.root.add(this.body);
    this.body.traverse((o) => {
      if (!(o instanceof SkinnedMesh)) return;
      const { name, map } = o.material as MeshStandardMaterial;
      // Whatever has a texture is shaded smoothly; anything painted by vertex, flat. The vest takes the colour of the side.
      const m = new MeshStandardMaterial({ color: name === 'Team' ? (echo ? ECHO[0] : SLOT_COLORS[slot]!) : echo ? ECHO[1] : 0xffffff, map, vertexColors: !map, roughness: 0.78, flatShading: !map, side: DoubleSide, emissive: 0 });
      // The glow follows the outline, so the body can still be read under it.
      const dyed = skin !== null && name !== 'Team' && name !== 'Head';
      m.onBeforeCompile = (shader) => { outline(shader); if (dyed) dye(shader, skin); };
      m.customProgramCacheKey = () => (dyed ? 'dyed' : 'plain');
      o.material = m;
      o.castShadow = shadows;
      o.receiveShadow = shadows;
      o.frustumCulled = false; // its bounds are those of the resting pose
      this.mats.push(m);
    });
    const bone = (n: (typeof BONES)[number]) => this.body.getObjectByName(n)!;
    [this.hips, this.chest, this.head] = [bone('Hips'), bone('Spine'), bone('Head')];
    this.arms = { L: [bone('LeftArm'), bone('LeftForeArm'), bone('LeftHand')], R: [bone('RightArm'), bone('RightForeArm'), bone('RightHand')] };
    this.legs = { L: [bone('LeftUpLeg'), bone('LeftLeg'), bone('LeftFoot')], R: [bone('RightUpLeg'), bone('RightLeg'), bone('RightFoot')] };
    if (skin && skin.hat !== 'none') {
      const m = new MeshStandardMaterial({ color: `#${skin.hatColor}`, roughness: 0.45, metalness: 0.15, side: DoubleSide, emissive: 0 });
      m.onBeforeCompile = outline;
      this.hat = buildHat(skin.hat, heads[id]!, m, shadows);
      this.head.add(this.hat); this.mats.push(m);
    }
    const [a, b, c] = this.legs.L;
    const { top, r } = heads[id]!;
    this.height = this.hips.position.y + this.chest.position.y + this.head.position.y + top + (this.hat ? r * 0.8 : 0);
    this.ankle = this.hips.position.y + a.position.y + b.position.y + c.position.y;
  }

  /** `k`: how much of the way to the pose is covered now, 0 to 1. */
  apply(p: Pose, k: number): void {
    if (this.fresh) { k = 1; this.fresh = false; }
    const { hips, chest, head } = this;
    // Hips: lean in the plane of the fight, then turn, then roll.
    const hq = new Quaternion().setFromEuler(new Euler(p.roll, p.yaw, p.tilt, 'ZYX'));
    this.hipQ.slerp(hq, k);
    hips.position.lerp(new Vector3(...p.hip), k);
    // The chest leans towards the rival however much the hips are turned.
    const turn = p.yaw + p.twist;
    const upright = new Quaternion().setFromEuler(new Euler(p.roll, p.yaw, 0, 'ZYX')).invert();
    const cq = new Quaternion().setFromAxisAngle(Z, p.lean).multiply(new Quaternion().setFromAxisAngle(Y, turn)).multiply(new Quaternion().setFromEuler(new Euler(p.side, 0, 0)));
    this.chestQ.slerp(upright.clone().multiply(cq), k);
    // The eyes stay on the rival as far as the neck allows.
    const neck = Math.max(-1.15, Math.min(1.15, -wrap(turn)));
    const eyes = new Quaternion().setFromAxisAngle(Z, p.nod + p.lean * 0.35).multiply(new Quaternion().setFromAxisAngle(Y, turn + neck));
    this.headQ.slerp(cq.invert().multiply(eyes), k);
    hips.quaternion.copy(this.hipQ);
    chest.quaternion.copy(this.chestQ);
    head.quaternion.copy(this.headQ);

    const toHips = this.hipQ.clone().invert();
    const toChest = this.chestQ.clone().invert();
    this.arm('L', p.hL, toHips, toChest, k);
    this.arm('R', p.hR, toHips, toChest, k);
    this.leg('L', p.fL, toHips, k);
    this.leg('R', p.fR, toHips, k);
  }

  private arm(side: Side, h: Hand, toHips: Quaternion, toChest: Quaternion, k: number): void {
    const target = new Vector3(...h.p);
    if (h.s === 'r') target.sub(this.hips.position).applyQuaternion(toHips).sub(this.chest.position).applyQuaternion(toChest);
    this.hands[side].lerp(target, k);
    this.bends[side].lerp(h.e ? new Vector3(...(h.e satisfies V3)) : ELBOW[side], k);
    reach(...this.arms[side], this.hands[side], this.bends[side]);
  }

  private leg(side: Side, f: Foot, toHips: Quaternion, k: number): void {
    const now = this.feet[side];
    const at = new Vector3(...f.p);
    const sole = new Quaternion().setFromAxisAngle(Y, f.yaw ?? 0).multiply(new Quaternion().setFromAxisAngle(Z, f.toe ?? 0));
    const knee = new Vector3(1, 0.15, 0);
    if (f.s === 'b') { at.applyQuaternion(this.hipQ).add(this.hips.position); sole.premultiply(this.hipQ); knee.applyQuaternion(this.hipQ); } else { at.y += this.ankle; knee.applyAxisAngle(Y, (f.yaw ?? 0) * 0.7); }
    now.p.lerp(at, k); now.q.slerp(sole, k); now.knee.lerp(knee, k);
    const [thigh, shin, foot] = this.legs[side];
    reach(thigh, shin, foot, now.p.clone().sub(this.hips.position).applyQuaternion(toHips), now.knee.clone().applyQuaternion(toHips));
    foot.quaternion.copy(this.hipQ).multiply(thigh.quaternion).multiply(shin.quaternion).invert().multiply(now.q);
  }

  /** Between the eyes, in the world: where a camera looks. */
  eyes(out: Vector3): Vector3 { return out.set(0.04, 0.1, 0).applyMatrix4(this.head.matrixWorld); }

  /** The hand (1, 2) or foot (3, 4) in the world, and a point up the limb. */
  limb(n: number, tip: Vector3, inner: Vector3): void {
    const [, joint, end] = n <= 2 ? this.arms[n === 1 ? 'L' : 'R'] : this.legs[n === 3 ? 'L' : 'R'];
    end.getWorldPosition(tip);
    joint.getWorldPosition(inner);
    tip.addScaledVector(inner.clone().sub(tip).normalize(), n <= 2 ? -0.1 : -0.08);
    inner.lerp(tip, 0.35);
  }

  /** Light of the body itself: white when hit, red with Rage, blue with Heat. */
  glow(color: Color, strength: number): void { for (const m of this.mats) { m.emissive.copy(color); m.emissiveIntensity = strength; } }

  /** Lets what is behind show through. 1 = solid. */
  fade(alpha: number): void {
    for (const m of this.mats) { if (m.transparent !== alpha < 1) { m.transparent = alpha < 1; m.needsUpdate = true; } m.opacity = alpha; }
  }

  dispose(): void {
    this.hat?.traverse((o) => { if (o instanceof Mesh) (o as Mesh).geometry.dispose(); });
    this.body.traverse((o) => { if (o instanceof SkinnedMesh) o.skeleton.dispose(); }); this.mats.forEach((m) => m.dispose()); }
}

