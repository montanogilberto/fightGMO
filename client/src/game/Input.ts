import { BTN } from '@fgmo/shared';

const { left, right, up, down, b1, b2, b3, b4, swap } = BTN;
/** By position on the keyboard, whatever the language. */
const KEYS: Record<string, number> = {
  KeyA: left, KeyD: right, KeyW: up, KeyS: down, ArrowLeft: left, ArrowRight: right, ArrowUp: up, ArrowDown: down,
  KeyU: b1, KeyI: b2, KeyJ: b3, KeyK: b4,
  KeyO: b1 | b2, KeyL: b3 | b4, KeyY: b1 | b3, KeyH: b2 | b4, Space: b2 | b3, KeyP: b1 | b2 | BTN.down, KeyQ: swap,
  // Ki: L (3+4) charges and turns Super.
  KeyN: b3 | b4 | BTN.down, KeyM: b3 | b4 | BTN.up,
};
/** Standard gamepad: X Y A B are 1 2 3 4; bumpers and triggers, the pairs. */
const PAD: Record<number, number> = { 2: b1, 3: b2, 0: b3, 1: b4, 5: b1 | b2, 7: b3 | b4, 4: b2 | b3, 6: b1 | b3, 8: swap, 12: up, 13: down, 14: left, 15: right };

/** Keyboard, gamepad and touch as one frame of input. A press shorter than a frame still counts. */
export class Input {
  /** Set by the touch controls. */
  touch = { dir: 0, btn: 0 };
  enabled = true;
  /** Start on a gamepad. */
  onPause: (() => void) | null = null;
  private start = false;
  private readonly held = new Map<string, number>();
  private tapped = 0;
  private readonly abort = new AbortController();

  constructor() {
    const o = { signal: this.abort.signal };
    addEventListener('keydown', (e) => {
      const bits = KEYS[e.code];
      if (!bits || !this.enabled || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
      e.preventDefault();
      if (e.repeat) return;
      this.held.set(e.code, bits); this.tapped |= bits;
    }, o);
    addEventListener('keyup', (e) => { this.held.delete(e.code); }, o);
    addEventListener('blur', () => this.release(), o);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); }, o);
  }
  press(btn: number, on: boolean): void { if (on) { this.touch.btn |= btn; this.tapped |= btn; } else this.touch.btn &= ~btn; }
  release(): void { this.held.clear(); this.tapped = 0; this.touch.dir = this.touch.btn = 0; }

  sample(): number {
    let bits = this.tapped | this.touch.dir | this.touch.btn;
    this.tapped = 0;
    for (const b of this.held.values()) bits |= b;
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad?.connected) continue;
      for (const [i, b] of Object.entries(PAD)) if (pad.buttons[Number(i)]?.pressed) bits |= b;
      const start = pad.buttons[9]?.pressed ?? false;
      if (start && !this.start) this.onPause?.();
      this.start = start;
      const [x = 0, y = 0] = pad.axes;
      if (x < -0.45) bits |= left; else if (x > 0.45) bits |= right;
      if (y < -0.45) bits |= up; else if (y > 0.45) bits |= down;
    }
    return this.enabled ? bits : 0;
  }
  dispose(): void { this.abort.abort(); }
}
