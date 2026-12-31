import { BoxGeometry, type Bone, BufferAttribute, Color, ConeGeometry, CylinderGeometry, Group, Mesh, type MeshStandardMaterial, SkinnedMesh, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry, type Material, type Object3D } from 'three';
import { PATTERNS, type HatId, type Skin } from '@fgmo/shared';

/** Space the head takes, measured from its bone: where hats go. */
export interface HeadSize { top: number; x: number; z: number; r: number }

/** Marks in every vertex how much of it is clothing, and where it is at rest, so the pattern stays on the cloth. Head, hands and boots keep their look. */
export function prepareCloth(scene: Object3D): HeadSize {
  const min = new Vector3(Infinity, Infinity, Infinity); const max = min.clone().negate();
  const v = new Vector3();
  scene.traverse((o) => {
    if (!(o instanceof SkinnedMesh)) return;
    const { geometry, skeleton, bindMatrix } = o;
    const { position, skinIndex, skinWeight } = geometry.attributes as Record<string, BufferAttribute>;
    const bones: Bone[] = skeleton.bones;
    const bare = bones.map((b) => /Head|Hand|Foot/.test(b.name));
    const head = bones.findIndex((b) => b.name === 'Head');
    const neck = bones[head]!.getWorldPosition(new Vector3());
    const cloth = new Float32Array(position!.count); const rest = new Float32Array(position!.count * 3);
    for (let i = 0; i < cloth.length; i++) {
      let skin = 0; let onHead = 0;
      for (let k = 0; k < 4; k++) { const b = skinIndex!.getComponent(i, k); const w = skinWeight!.getComponent(i, k); if (bare[b]) skin += w; if (b === head) onHead += w; }
      // The chin moves a little with the chest, and is still the face.
      cloth[i] = 1 - Math.min(1, skin + onHead * 3);
      v.fromBufferAttribute(position!, i).applyMatrix4(bindMatrix).toArray(rest, i * 3);
      if (onHead > 0.8) { v.sub(neck); min.min(v); max.max(v); }
    }
    geometry.setAttribute('cloth', new BufferAttribute(cloth, 1));
    geometry.setAttribute('rest', new BufferAttribute(rest, 3));
  });
  return { top: max.y, x: (min.x + max.x) / 2, z: (min.z + max.z) / 2, r: Math.min(max.x - min.x, max.z - min.z) / 2 };
}

/** Dyes the clothes, keeping the folds and shadows of the original texture. */
export function dye(shader: Parameters<Material['onBeforeCompile']>[0], skin: Skin): void {
  Object.assign(shader.uniforms, { uMain: { value: new Color(`#${skin.main}`) }, uAccent: { value: new Color(`#${skin.accent}`) }, uPattern: { value: PATTERNS.indexOf(skin.pattern) } });
  shader.vertexShader = `attribute float cloth;\nattribute vec3 rest;\nvarying float vCloth;\nvarying vec3 vRest;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCloth = cloth; vRest = rest;')}`;
  shader.fragmentShader = `uniform vec3 uMain;\nuniform vec3 uAccent;\nuniform int uPattern;\nvarying float vCloth;\nvarying vec3 vRest;\n${shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{
  float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) / 0.16;
  float k = 0.0;
  if (uPattern == 0) k = smoothstep(0.75, 1.25, lum);
  else if (uPattern == 2) k = step(0.5, fract(vRest.y * 9.0));
  else if (uPattern == 3) k = mod(floor(vRest.y * 11.0) + floor(vRest.z * 11.0) + floor(vRest.x * 11.0), 2.0);
  else if (uPattern == 4) k = 1.0 - smoothstep(0.24, 0.28, length(fract(vec2(vRest.z + vRest.x, vRest.y) * 12.0) - 0.5));
  else if (uPattern == 5) k = step(0.5, fract(vRest.y * 7.0 + abs(fract((vRest.z + vRest.x) * 5.0) - 0.5) * 1.2));
  else if (uPattern == 6) k = step(0.0, vRest.z);
  float folds = clamp(pow(max(lum, 0.0), 0.6), 0.35, 1.6);
  vec3 dyed = mix(uMain, uAccent, k) * mix(1.0, folds, 0.55);
  diffuseColor.rgb = mix(diffuseColor.rgb, dyed, smoothstep(0.35, 0.65, vCloth));
}`)}`;
}

/** Built from simple solids, for a head of radius 1 whose top is at y = 0. +X is the face. */
const HAT_PARTS: Record<HatId, () => { geometry: BufferGeometry; at?: [number, number, number]; turn?: [number, number, number] }[]> = {
  none: () => [],
  crown: () => [{ geometry: new CylinderGeometry(0.82, 0.76, 0.34, 20, 1, true), at: [0, 0, 0] }, ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return { geometry: new ConeGeometry(0.2, 0.42, 4), at: [Math.cos(a) * 0.78, 0.36, Math.sin(a) * 0.78] as [number, number, number] }; })],
  horns: () => [-1, 1].flatMap((s) => [{ geometry: new CylinderGeometry(0.15, 0.24, 0.5, 10), at: [0.1, -0.05, s * 0.72] as [number, number, number], turn: [s * 0.75, 0, 0] as [number, number, number] }, { geometry: new ConeGeometry(0.15, 0.55, 10), at: [0.1, 0.36, s * 0.98] as [number, number, number], turn: [s * 0.12, 0, 0] as [number, number, number] }]),
  halo: () => [{ geometry: new TorusGeometry(0.72, 0.09, 10, 32), at: [0, 0.5, 0], turn: [Math.PI / 2, 0, 0] }],
  ears: () => [-1, 1].map((s) => ({ geometry: new ConeGeometry(0.34, 0.66, 4), at: [0, 0.12, s * 0.58] as [number, number, number], turn: [s * 0.28, 0, 0] as [number, number, number] })),
  mohawk: () => Array.from({ length: 6 }, (_, i) => ({ geometry: new BoxGeometry(0.34, 0.62 - Math.abs(i - 2) * 0.06, 0.16), at: [0.72 - i * 0.3, 0.12 - Math.abs(i - 2) * 0.12, 0] as [number, number, number], turn: [0, 0, 0.35 - i * 0.24] as [number, number, number] })),
  antenna: () => [-1, 1].flatMap((s) => [{ geometry: new CylinderGeometry(0.04, 0.04, 0.8, 6), at: [0, 0.3, s * 0.42] as [number, number, number], turn: [s * 0.35, 0, 0] as [number, number, number] }, { geometry: new SphereGeometry(0.16, 14, 10), at: [0, 0.72, s * 0.57] as [number, number, number] }]),
};
export function buildHat(hat: HatId, head: HeadSize, material: MeshStandardMaterial, shadows: boolean): Group {
  const group = new Group();
  for (const { geometry, at, turn } of HAT_PARTS[hat]()) {
    const mesh = new Mesh(geometry, material);
    if (at) mesh.position.set(...at);
    if (turn) mesh.rotation.set(...turn);
    mesh.castShadow = shadows; mesh.receiveShadow = shadows; mesh.frustumCulled = false;
    group.add(mesh);
  }
  group.position.set(head.x, head.top, head.z);
  group.scale.setScalar(head.r);
  return group;
}
