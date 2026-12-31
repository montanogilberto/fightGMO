/** Paints the Earth of the story: npx tsx tools/bake-earth.ts. Needs ffmpeg. Doing it in the game would freeze it for seconds. */
import { execFileSync } from 'node:child_process';

const [W, H] = [1024, 512];
/** Smooth noise from 0 to 1, on the sphere itself so there is no seam. */
function noise(x: number, y: number, z: number): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const s = (v: number) => v * v * (3 - 2 * v);
  const [u, v, w] = [s(x - i), s(y - j), s(z - k)];
  const at = (a: number, b: number, c: number) => { const n = Math.sin((i + a) * 127.1 + (j + b) * 311.7 + (k + c) * 74.7) * 43758.5453; return n - Math.floor(n); };
  const row = (b: number, c: number) => at(0, b, c) + (at(1, b, c) - at(0, b, c)) * u;
  const plane = (c: number) => row(0, c) + (row(1, c) - row(0, c)) * v;
  return plane(0) + (plane(1) - plane(0)) * w;
}
const fbm = (x: number, y: number, z: number): number => [0.5, 0.25, 0.125, 0.0625, 0.0625].reduce((sum, a, i) => sum + a * noise(x * 2 ** i, y * 2 ** i, z * 2 ** i), 0);

const pixels = Buffer.alloc(W * H * 3);
for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 3) {
  const [v, u] = [(y / H) * Math.PI, (x / W) * Math.PI * 2];
  const [px, py, pz] = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)];
  const land = fbm(px * 1.7 + 5, py * 1.7, pz * 1.7) - 0.5;
  const dry = fbm(px * 3 + 40, py * 3, pz * 3);
  const coast = Math.max(0, 0.1 + land);
  const tone = land > 0.025 ? [0.2 + dry * 0.42, 0.33 + dry * 0.16, 0.14 + dry * 0.12] : [0.02, 0.14 + coast * 1.6, 0.34 + coast * 2];
  // Clouds, and ice at the poles.
  const white = Math.min(0.92, Math.max(0, fbm(px * 2.6 + 90, py * 5.2, pz * 2.6) - 0.5) * 4.2 + Math.max(0, Math.abs(py) - 0.88) * 9);
  tone.forEach((t, c) => { pixels[i + c] = Math.round(Math.min(1, t + (1 - t) * white) * 255); });
}
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-i', '-', '-q:v', '4', 'client/src/assets/earth.jpg'], { input: pixels });
