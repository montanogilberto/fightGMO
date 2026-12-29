import { settings } from '../utils/settings';
import { Music, type Score } from './Music';

export type SoundName = 'swing' | 'light' | 'medium' | 'heavy' | 'counter' | 'block' | 'armor' | 'parry' | 'grab' | 'break' | 'land' | 'splat' | 'heat' | 'rage' | 'tornado' | 'step' | 'gong' | 'bell' | 'ko' | 'win' | 'charge' | 'super' | 'blast' | 'beam';

/** Synthesized effects and music: no audio files to download. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private music: Music | null = null;
  private readonly last = new Map<SoundName, number>();
  private readonly score: Score;
  private calm = 0;
  constructor(score: Score) { this.score = score; }

  /** Browsers only allow audio after a user gesture. */
  unlock = (): void => {
    if (!this.ctx) {
      try { this.ctx = new AudioContext(); } catch { return; }
      const limit = this.ctx.createDynamicsCompressor();
      limit.threshold.value = -10; limit.ratio.value = 8; limit.attack.value = 0.002; limit.release.value = 0.1;
      this.out = this.ctx.createGain();
      this.out.connect(limit).connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.music = new Music(this.ctx, this.noise, this.score);
      this.music.tension = this.calm;
    }
    this.ctx.resume().catch(() => undefined);
  };
  /** Rejected when the fight closes before it is done. */
  pause(on: boolean): void { (on ? this.ctx?.suspend() : this.ctx?.resume())?.catch(() => undefined); }
  /** 0 calm, 1 fight, 2 last moments: the music follows. */
  set tension(v: number) { this.calm = v; if (this.music) this.music.tension = v; }

  /** `pan`: from -1 (left) to 1 (right). */
  play(name: SoundName, pan = 0): void {
    const { ctx, out } = this;
    if (!ctx || !out || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (t - (this.last.get(name) ?? -1) < 0.04) return;
    this.last.set(name, t);
    out.gain.value = settings.get().volume;
    const bus = ctx.createStereoPanner();
    bus.pan.value = Math.max(-0.7, Math.min(0.7, pan));
    bus.connect(out);
    const pitch = 0.93 + Math.random() * 0.14;
    const tone = (type: OscillatorType, a: number, b: number, dur: number, vol: number, at = 0) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(a * pitch, t + at); o.frequency.exponentialRampToValueAtTime(b * pitch, t + at + dur);
      g.gain.setValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.001, t + at + dur);
      o.connect(g).connect(bus); o.start(t + at); o.stop(t + at + dur);
    };
    const hiss = (type: BiquadFilterType, a: number, b: number, dur: number, vol: number, at = 0, rise = 0.002) => {
      const s = ctx.createBufferSource(); const f = ctx.createBiquadFilter(); const g = ctx.createGain();
      s.buffer = this.noise; f.type = type; f.Q.value = type === 'bandpass' ? 1.2 : 0.7;
      f.frequency.setValueAtTime(a * pitch, t + at); f.frequency.exponentialRampToValueAtTime(b * pitch, t + at + dur);
      g.gain.setValueAtTime(0.0001, t + at); g.gain.linearRampToValueAtTime(vol, t + at + rise); g.gain.exponentialRampToValueAtTime(0.001, t + at + dur);
      s.connect(f).connect(g).connect(bus); s.start(t + at, Math.random() * 0.5, dur);
    };
    switch (name) {
      case 'swing': hiss('bandpass', 700, 2300, 0.15, 0.3, 0, 0.05); break;
      case 'step': hiss('lowpass', 600, 200, 0.07, 0.14); break;
      case 'light': hiss('bandpass', 2600, 900, 0.07, 0.8); tone('sine', 230, 90, 0.09, 0.55); break;
      case 'medium': hiss('bandpass', 2000, 500, 0.11, 1); tone('sine', 190, 60, 0.15, 0.85); hiss('highpass', 5200, 4000, 0.03, 0.4); break;
      case 'heavy': hiss('lowpass', 3600, 200, 0.24, 1.1); tone('sine', 160, 36, 0.32, 1.1); hiss('highpass', 4200, 3000, 0.05, 0.6); tone('triangle', 90, 40, 0.26, 0.5, 0.01); break;
      case 'counter': tone('sawtooth', 900, 180, 0.2, 0.26); tone('square', 1500, 700, 0.09, 0.14); break;
      case 'block': hiss('bandpass', 1100, 500, 0.08, 0.7); tone('triangle', 330, 160, 0.09, 0.4); break;
      case 'armor': tone('square', 240, 190, 0.18, 0.24); tone('sine', 1240, 900, 0.22, 0.24); hiss('bandpass', 3000, 1500, 0.08, 0.5); break;
      case 'parry': case 'break': tone('sine', 1400, 2100, 0.16, 0.32); hiss('highpass', 4000, 6000, 0.09, 0.4); break;
      case 'grab': hiss('lowpass', 1500, 300, 0.12, 0.7); tone('sine', 140, 80, 0.12, 0.6); break;
      case 'land': hiss('lowpass', 900, 90, 0.2, 0.8); tone('sine', 110, 40, 0.18, 0.8); break;
      case 'splat': hiss('lowpass', 2600, 100, 0.4, 1.1); tone('sine', 120, 30, 0.4, 1.1); tone('triangle', 420, 90, 0.12, 0.4); break;
      case 'heat': hiss('bandpass', 300, 4200, 0.5, 0.7, 0, 0.3); tone('sawtooth', 110, 660, 0.45, 0.2); tone('sine', 660, 1320, 0.4, 0.2, 0.2); break;
      case 'rage': tone('sawtooth', 70, 210, 0.7, 0.35); tone('sawtooth', 73, 214, 0.7, 0.3); hiss('lowpass', 400, 3000, 0.7, 0.8, 0, 0.4); break;
      case 'charge': tone('sawtooth', 70, 240, 0.75, 0.16); tone('sine', 220, 760, 0.75, 0.16); hiss('bandpass', 400, 2600, 0.75, 0.45, 0, 0.45); break;
      case 'super': tone('sawtooth', 65, 520, 0.9, 0.3); tone('sine', 130, 40, 0.9, 1); hiss('lowpass', 900, 6000, 1, 0.9, 0, 0.2); for (const f of [523, 784, 1047]) tone('triangle', f, f * 1.02, 0.9, 0.12, 0.15); break;
      case 'blast': tone('square', 1300, 260, 0.16, 0.16); tone('sine', 700, 120, 0.2, 0.5); hiss('bandpass', 3200, 900, 0.14, 0.5); break;
      case 'beam': tone('sawtooth', 420, 90, 0.7, 0.28); tone('sine', 170, 45, 0.75, 1); hiss('bandpass', 2400, 700, 0.7, 0.9, 0, 0.05); break;
      case 'tornado': hiss('bandpass', 500, 2600, 0.45, 0.7, 0, 0.12); break;
      case 'gong': for (const f of [98, 147, 233, 311]) tone('sine', f, f * 0.98, 1.6, 0.2); hiss('bandpass', 1400, 400, 0.7, 0.2); break;
      case 'bell': for (const f of [660, 990, 1485]) tone('triangle', f, f, 0.6, 0.16); break;
      case 'ko': tone('sine', 120, 26, 1.1, 1.2); hiss('lowpass', 5000, 80, 0.9, 1); for (const f of [147, 175, 220]) tone('sawtooth', f, f * 0.5, 1.1, 0.1, 0.05); break;
      case 'win': [0, 4, 7, 12].forEach((n, i) => tone('triangle', 392 * 2 ** (n / 12), 392 * 2 ** (n / 12), 0.35, 0.24, i * 0.11)); break;
    }
  }
  dispose(): void { this.music?.dispose(); void this.ctx?.close(); this.ctx = null; }
}
