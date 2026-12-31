import { ACESFilmicToneMapping, Color, Mesh, MeshBasicMaterial, PCFSoftShadowMap, PerspectiveCamera, Quaternion, RingGeometry, Scene, Vector2, Vector3, WebGLRenderer } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { currentMove, sideOf, type CharacterId, type Fight, type FightFx, type StageId } from '@fgmo/shared';
import type { Shot } from '../story/shots';
import type { Settings } from '../utils/settings';
import { Cinema } from './Cinema';
import { Effects, Trail } from './Effects';
import { FighterView } from './FighterView';
import { frontOf } from './front';
import { Input } from './Input';
import { KI_COLORS, Ki, SUPER_COLOR } from './Ki';
import { loadFighters } from './rig';
import { Sound, type SoundName } from './Sound';
import type { Source } from './sources';
import { buildStage, scoreOf, type Stage } from './stages';

const FRAME = 1 / 60;
/** After a pause of the browser, play at most this many frames at once. */
const CATCH_UP = 6;
const QUALITY: Record<Settings['quality'], { ratio: number; shadow: number; bloom: boolean; antialias: boolean }> = {
  low: { ratio: 1.25, shadow: 0, bloom: false, antialias: false }, medium: { ratio: 1.5, shadow: 1024, bloom: true, antialias: true }, high: { ratio: 2, shadow: 2048, bloom: true, antialias: true },
};
const WHITE_BLUE = new Color(0.35, 0.8, 1.5);
const ORANGE = new Color(1, 0.45, 0.14);
const SOFT = new Color(0.13, 0.12, 0.1);

/** The fight on screen: asks its source for 60 frames per second and draws them. */
export class FightEngine {
  readonly input = new Input();
  /** What happened, for the texts over the fight. */
  onFx: ((events: FightFx[]) => void) | null = null;
  /** After each drawn frame. */
  onFrame: ((fight: Fight) => void) | null = null;
  paused = false;
  /** Skin of each slot; the computer wears the original. */
  skins: readonly string[] = [];

  private readonly echo: boolean;
  private readonly source: Source;
  private readonly host: HTMLElement;
  private readonly renderer: WebGLRenderer;
  private composer: EffectComposer | null = null;
  private readonly pass: RenderPass;
  /** A scene of the story, instead of the fight. */
  private cinema: Cinema | null = null;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(38, 1, 0.1, 260);
  private readonly stage: Stage;
  private readonly effects = new Effects();
  private readonly ki = new Ki(this.effects.texture);
  private readonly sound: Sound;
  private views: FighterView[] | null = null;
  private readonly trails: Trail[] = [];
  /** Brawl: on the floor, under this player and under the rival they are looking at. */
  private readonly marks: Mesh<RingGeometry, MeshBasicMaterial>[] = [];
  /** Slots the camera follows: [left, right]. */
  private front: [number, number] = [0, 1];
  private who = '';
  private readonly quality: (typeof QUALITY)[Settings['quality']];
  private readonly resize: ResizeObserver;
  private last = 0;
  private owed = 0;
  private time = 0;
  /** Seconds left of slow motion after a K.O. */
  private slow = 0;
  private quake = 0;
  private readonly eye = new Vector3();
  private readonly aim = new Vector3(0, 1, 0);
  private angle = 0;
  private distance = 5;
  private cameraReady = false;

  static load(who: readonly CharacterId[]): Promise<void> { return loadFighters(who); }

  /** `echo`: the rival is a copy made of light. */
  constructor(host: HTMLElement, source: Source, stage: StageId, quality: Settings['quality'], echo = false) {
    this.echo = echo; this.host = host; this.source = source; this.quality = QUALITY[quality];
    const { ratio, shadow, bloom, antialias } = this.quality;
    this.renderer = new WebGLRenderer({ antialias: antialias && !bloom, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, ratio));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = shadow > 0;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);
    this.stage = buildStage(this.scene, stage, shadow);
    this.sound = new Sound(scoreOf(stage));
    this.scene.add(this.effects.root, this.ki.root);
    this.pass = new RenderPass(this.scene, this.camera);
    if (bloom) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.renderTarget1.samples = this.composer.renderTarget2.samples = 4;
      this.composer.addPass(this.pass);
      this.composer.addPass(new UnrealBloomPass(new Vector2(256, 256), 0.42, 0.5, 0.86));
      this.composer.addPass(new OutputPass());
    }
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(host);
    this.fit();
    for (const e of ['pointerdown', 'keydown'] as const) addEventListener(e, this.sound.unlock);
    this.sound.unlock();
    this.renderer.setAnimationLoop((now) => this.loop(now / 1000));
  }

  private fit(): void {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.composer?.setSize(w, h);
    this.camera.aspect = w / h;
    // Narrow screens open the lens so both fighters fit.
    this.camera.fov = w / h < 1 ? 52 : 38;
    this.camera.updateProjectionMatrix();
  }

  private loop(now: number): void {
    const dt = Math.min(0.1, Math.max(0, now - this.last || 0));
    this.last = now;
    if (!this.paused) {
      this.slow = Math.max(0, this.slow - dt);
      this.owed = Math.min(this.owed + dt * (this.source.local && this.slow > 0 ? 0.32 : 1), CATCH_UP * FRAME);
      // A hair of tolerance, so a 60 Hz screen shows exactly one frame each time.
      while (this.owed >= FRAME * 0.98) {
        this.owed -= FRAME;
        const events = this.source.advance(this.input.sample());
        if (events.length) { this.show(events); this.onFx?.(events); }
      }
      this.time += dt;
    }
    if (this.cinema) { this.play(this.cinema, dt); return; }
    const { fight } = this.source;
    if (fight) this.draw(fight, this.paused ? 0 : dt);
  }

  /** Films a line of the story; `null` goes back to the fight. */
  film(shot: Shot | null): void {
    if (shot) (this.cinema ??= new Cinema(this.scene, this.camera, this.quality.shadow > 0, this.skins[0] ?? '')).cut(shot);
    else if (this.cinema) { this.cinema.dispose(); this.cinema = null; this.pass.scene = this.scene; this.cameraReady = false; }
    this.views?.forEach((v) => { v.rig.root.visible = !shot; });
    this.trails.forEach((t) => { t.mesh.visible = !shot; });
  }
  /** Whoever speaks in the scene moves while they are heard. */
  talk(on: boolean): void { if (this.cinema) this.cinema.talking = on; }
  private play(cinema: Cinema, dt: number): void {
    this.time += dt;
    cinema.update(dt);
    this.stage.update(this.time, this.camera.position);
    this.sound.tension = 0;
    this.pass.scene = cinema.scene;
    if (this.composer) this.composer.render(dt); else this.renderer.render(cinema.scene, this.camera);
    if (this.source.fight) this.onFrame?.(this.source.fight);
  }

  private cast(fight: Fight): FighterView[] {
    const who = fight.p.map((p, i) => `${p.c} ${this.skins[i] ?? ''}`).join();
    if (this.views && who === this.who) return this.views;
    this.views?.forEach((v) => { this.scene.remove(v.rig.root); v.dispose(); });
    this.who = who;
    while (this.trails.length < fight.p.length) { const trail = new Trail(); this.trails.push(trail); this.scene.add(trail.mesh); }
    if (fight.p.length > 2 && this.marks.length === 0) for (const [color, size] of [[0xffd23f, 0.5], [0xffffff, 0.42]] as const) {
      const mark = new Mesh(new RingGeometry(size - 0.07, size, 40), new MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false }));
      mark.rotation.x = -Math.PI / 2; this.marks.push(mark); this.scene.add(mark);
    }
    this.views = fight.p.map((f, slot) => { const v = new FighterView(f.c as CharacterId, slot, this.quality.shadow > 0, this.echo && slot === 1, this.skins[slot]); this.scene.add(v.rig.root); return v; });
    return this.views;
  }

  private draw(fight: Fight, dt: number): void {
    const views = this.cast(fight);
    this.front = frontOf(fight, this.source.me);
    const step = dt * (this.source.local && this.slow > 0 ? 0.32 : 1);
    if (dt > 0) fight.p.forEach((f, i) => {
      const v = views[i]!;
      const frozen = fight.stop > 0 || f.stop > 0;
      v.update(f, step, this.time, frozen);
      v.rig.root.updateMatrixWorld(true);
      const m = currentMove(f);
      const swinging = m && m.h !== 't' && f.mf >= m.i - 5 && f.mf <= m.i + m.a + 1;
      const [tip, inner] = [new Vector3(), new Vector3()];
      if (swinging) v.rig.limb(m.limb, tip, inner);
      if (!frozen || !swinging) this.trails[i]!.update(swinging ? tip : null, inner, m?.homing ? WHITE_BLUE : m && (m.tornado || m.unblockable || m.special) ? ORANGE : SOFT);
    });
    this.effects.update(step);
    if (dt > 0) this.quake = Math.max(this.quake, this.ki.update(fight, views, this.time, step));
    this.shoot(fight, dt);
    if (views.length > 2) this.crowd(fight, views);
    this.stage.update(this.time, this.camera.position);
    this.sound.tension = fight.phase === 'fight' ? (this.front.some((i) => fight.p[i]!.hp < 45) || (fight.clock < 600 && !fight.training) ? 2 : 1) : 0;
    if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
    this.onFrame?.(fight);
  }

  /** Brawl: marks who is who, and nobody else hides the two in front. */
  private crowd(fight: Fight, views: FighterView[]): void {
    const { me } = this.source;
    const mine = this.front.includes(me) && fight.p[me]!.hp > 0;
    [me, fight.p[me]!.foe].forEach((slot, i) => {
      const mark = this.marks[i]!; const { at } = views[slot]!;
      mark.visible = mine && fight.phase !== 'over'; mark.position.set(at.x, 0.03, at.z);
    });
    const eye = this.camera.position;
    const depth = (v: FighterView) => Math.hypot(v.at.x - eye.x, v.at.z - eye.z);
    const nearest = Math.min(...this.front.map((i) => depth(views[i]!)));
    views.forEach((v, i) => v.rig.fade(!this.front.includes(i) && depth(v) < nearest - 0.25 ? 0.28 : 1));
  }

  /** Always from the side of the line between both, so side 0 stays on the left however much they circle. */
  private shoot(fight: Fight, dt: number): void {
    const many = fight.p.length > 2;
    const [a, b] = this.front.map((i) => this.views![i]!.at) as [Vector3, Vector3];
    const pair = this.front.map((i) => fight.p[i]!);
    const k = (rate: number) => (this.cameraReady ? 1 - Math.exp(-rate * dt) : 1);
    const angle = Math.atan2(b.z - a.z, b.x - a.x);
    this.angle += Math.atan2(Math.sin(angle - this.angle), Math.cos(angle - this.angle)) * k(many ? 5 : 9);
    const apart = Math.hypot(b.x - a.x, b.z - a.z);
    const close = pair.some((p) => p.st === 'grab' && p.t > 20) || (fight.phase === 'ko' && fight.t > 90) || pair.some((p) => p.mv === 'rage' && p.done);
    const narrow = this.camera.aspect < 1 ? 1.2 / Math.max(0.45, this.camera.aspect) : this.camera.aspect < 1.5 ? 1.5 / this.camera.aspect : 1;
    // A brawl is seen from further back and higher, to know who else is coming.
    let wanted = (many ? 1.3 : 0) + Math.max(3.5, 2.75 + apart * 0.98 + Math.max(0, Math.max(a.y, b.y) - 0.5) * 1.1) * narrow * (close ? 0.78 : 1);
    let swing = close ? 0.35 : 0;
    let height = many ? 2.3 : 1.42;
    if (fight.phase === 'intro' && !fight.training) { const t = Math.max(0, fight.t / 130); swing = t * t * 1.1; wanted += t * t * 3; height += t * 1.1; }
    const won = (i: number) => fight.p[i]!.st === 'win';
    const winner = fight.phase !== 'intro' && fight.phase !== 'fight' ? (won(this.source.me) ? this.source.me : fight.p.findIndex((p) => p.st === 'win')) : -1;
    const aim = new Vector3((a.x + b.x) / 2, 0.98 + Math.max(a.y, b.y) * 0.3, (a.z + b.z) / 2);
    if (winner >= 0) { aim.lerp(this.views![winner]!.at, 0.85).setY(1.12); wanted = 3.1 * narrow; swing = sideOf(winner) === 0 ? -0.5 : 0.5; height = 1.25; }
    this.aim.lerp(aim, k(8));
    this.distance += (wanted - this.distance) * k(close || winner >= 0 ? 4 : 6);
    this.eye.lerp(new Vector3(swing, height, 0), k(4));
    const t = this.angle + Math.PI / 2 + this.eye.x;
    this.camera.position.set(this.aim.x + Math.cos(t) * this.distance, this.eye.y, this.aim.z + Math.sin(t) * this.distance);
    this.quake = Math.max(0, this.quake - dt * 3.4);
    const shake = this.quake ** 2 * 0.13;
    this.camera.position.x += Math.sin(this.time * 71) * shake; this.camera.position.y += Math.sin(this.time * 83 + 1) * shake;
    this.camera.lookAt(this.aim);
    this.camera.updateMatrixWorld();
    this.cameraReady = true;
  }

  private show(events: FightFx[]): void {
    const facing = new Quaternion().copy(this.camera.quaternion);
    for (const e of events) {
      const at = new Vector3(e.x, e.y, e.z);
      const pan = at.clone().project(this.camera).x * 0.7;
      const play = (n: SoundName) => this.sound.play(n, pan);
      // What happens to others is seen and heard, but doesn't shake this screen.
      const ours = this.front.includes(e.who) || (e.k === 'hit' && this.front.includes(e.to));
      const quake = (n: number) => { if (ours) this.quake = Math.max(this.quake, n); };
      switch (e.k) {
        case 'hit':
          this.effects.hit(at, e.power, e.counter, facing); this.views?.[e.to]?.hit(1 + e.power * 0.6);
          play((['light', 'medium', 'heavy'] as const)[e.power]); if (e.counter) play('counter');
          quake([0.2, 0.45, 0.85][e.power]!);
          break;
        case 'block': this.effects.block(at); play('block'); break;
        case 'armor': this.effects.special(at, 0xffb02e, facing); play('armor'); break;
        case 'parry': this.effects.special(at, 0x7dffb0, facing); play('parry'); break;
        case 'break': this.effects.special(at, 0xbfe6ff, facing); play('break'); break;
        case 'grab': play('grab'); break;
        case 'swing': play('swing'); break;
        case 'step': play('step'); this.effects.dust(at, 0.2); break;
        case 'land': this.effects.dust(at, this.source.fight?.p[e.who]?.st === 'jump' ? 0.3 : 1); play('land'); quake(0.3); break;
        case 'tech': this.effects.dust(at, 0.4); play('step'); break;
        case 'splat': this.effects.special(at.setY(1), 0xffe0a0, facing); this.effects.dust(at, 1); play('splat'); quake(1); break;
        case 'tornado': play('tornado'); this.effects.special(at, 0x5ad1ff, facing); break;
        case 'heat': this.effects.special(at.setY(1.1), 0x2aa8ff, facing); play('heat'); quake(0.5); break;
        case 'rage': this.effects.special(at.setY(1.1), 0xff2a12, facing); play('rage'); quake(0.7); break;
        case 'out': play('ko'); quake(0.8); this.effects.hit(at, 2, false, facing); break;
        case 'charge': play('charge'); this.effects.dust(at, 0.6); break;
        case 'super': this.effects.special(at.setY(1.1), SUPER_COLOR, facing); this.effects.dust(at.setY(0), 1); play('super'); quake(1); break;
        case 'blast': play('blast'); break;
        case 'beam': this.effects.special(at, KI_COLORS[sideOf(e.who)], facing); play('beam'); quake(0.8); break;
        case 'clash': this.effects.special(at, 0xe8f4ff, facing); play('break'); break;
        case 'round': this.sound.play('bell'); break;
        case 'fight': this.sound.play('gong'); break;
        case 'ko': this.sound.play('ko'); this.slow = 1.1; this.quake = 1; this.effects.special(at, 0xffd9a0, facing); break;
      }
    }
  }
  /** For the menus of the page over the fight. */
  sing(name: SoundName): void { this.sound.play(name); }
  pause(on: boolean): void { this.paused = on; this.sound.pause(on); this.input.release(); }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    for (const e of ['pointerdown', 'keydown'] as const) removeEventListener(e, this.sound.unlock);
    this.resize.disconnect(); this.input.dispose(); this.sound.dispose();
    this.cinema?.dispose();
    this.views?.forEach((v) => v.dispose()); this.trails.forEach((t) => t.dispose()); this.marks.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
    this.ki.dispose(); this.effects.dispose(); this.stage.dispose(); this.composer?.dispose();
    this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove();
  }
}
