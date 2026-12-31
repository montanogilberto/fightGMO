import { ACESFilmicToneMapping, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { CharacterId } from '@fgmo/shared';
import { EASE } from './Cinema';
import { Rig, loadFighters } from './rig';

/** One fighter turning on the spot, for the skin editor. Drag to turn it by hand. */
export class SkinPreview {
  private readonly host: HTMLElement;
  private readonly renderer = new WebGLRenderer({ antialias: true, alpha: true });
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(30, 1, 0.1, 20);
  private readonly resize: ResizeObserver;
  private rig: Rig | null = null;
  private yaw = -Math.PI / 2 + 0.5;
  private held: number | null = null;
  private wanted = '';
  private disposed = false;

  constructor(host: HTMLElement) {
    this.host = host;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    host.appendChild(this.renderer.domElement);
    const sun = new DirectionalLight(0xfff1dd, 2.6); sun.position.set(2, 4, 4);
    const back = new DirectionalLight(0xff8a5c, 1.6); back.position.set(-3, 2, -3);
    this.scene.add(new HemisphereLight(0xdfe8ff, 0x5a3036, 1.5), sun, back);
    this.resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    });
    this.resize.observe(host);
    host.addEventListener('pointerdown', this.down); host.addEventListener('pointermove', this.move);
    host.addEventListener('pointerup', this.up); host.addEventListener('pointercancel', this.up);
    let last = 0;
    this.renderer.setAnimationLoop((ms) => {
      const dt = Math.min(0.1, (ms - last) / 1000); last = ms;
      if (this.held === null && !matchMedia('(prefers-reduced-motion: reduce)').matches) this.yaw += dt * 0.5;
      if (this.rig) this.rig.root.rotation.y = this.yaw;
      this.renderer.render(this.scene, this.camera);
    });
  }
  private readonly down = (e: PointerEvent) => { this.held = e.clientX; this.host.setPointerCapture(e.pointerId); };
  private readonly move = (e: PointerEvent) => { if (this.held === null) return; this.yaw += (e.clientX - this.held) * 0.012; this.held = e.clientX; };
  private readonly up = () => { this.held = null; };

  /** Throws when the model can't be downloaded. */
  async show(id: CharacterId, skin: string): Promise<void> {
    const key = `${id} ${skin}`; this.wanted = key;
    await loadFighters([id]);
    if (this.disposed || this.wanted !== key) return;
    if (this.rig) { this.scene.remove(this.rig.root); this.rig.dispose(); }
    this.rig = new Rig(id, 0, false, false, skin);
    this.rig.apply(EASE, 1);
    this.scene.add(this.rig.root);
    const { height } = this.rig;
    this.camera.position.set(0, height * 0.62, Math.max(4.3, height * 2.3)); this.camera.lookAt(0, height * 0.49, 0);
  }
  dispose(): void {
    this.disposed = true;
    this.resize.disconnect();
    for (const [name, f] of [['pointerdown', this.down], ['pointermove', this.move], ['pointerup', this.up], ['pointercancel', this.up]] as const) this.host.removeEventListener(name, f as EventListener);
    this.rig?.dispose();
    this.renderer.setAnimationLoop(null); this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove();
  }
}
