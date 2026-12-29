import { Cpu, cloneFight, currentMove, bitsFor, newFight, setTerms, step, type CharacterId, type CpuLevel, type Dir, type Fight, type FightFx, type InputWire, type Snapshot } from '@fgmo/shared';

/** Where the fight comes from. The engine asks for one frame at a time and draws `fight`. */
export interface Source {
  readonly fight: Fight | null;
  /** Slot of whoever holds this device. */
  readonly me: number;
  /** Runs only here, so it can pause and slow down. */
  readonly local: boolean;
  advance(bits: number): FightFx[];
}

export type Dummy = 'stand' | 'crouch' | 'guard' | 'cpu';
export interface TrainingOptions { dummy: Dummy; rage: boolean }

/** What is special about a fight of the story. */
export interface Terms { need: number; charged: boolean }

/** Against the computer, or training. No server involved. */
export class LocalSource implements Source {
  readonly me = 0;
  readonly local = true;
  fight: Fight;
  private cpu: Cpu;
  private level: CpuLevel;
  readonly training: TrainingOptions | null;
  private readonly who: [CharacterId, CharacterId];

  private readonly terms: Terms | null;

  constructor(who: [CharacterId, CharacterId], level: CpuLevel, training: TrainingOptions | null, terms: Terms | null = null) {
    this.who = who; this.level = level; this.training = training; this.terms = terms;
    this.cpu = new Cpu(level, 1);
    this.fight = this.fresh();
  }
  private fresh(): Fight {
    const s = newFight(...this.who, this.training ? 1 : 0);
    if (this.terms) setTerms(s, this.terms.need, this.terms.charged);
    return s;
  }
  /** `level`: another one from now on. */
  restart(level = this.level): void { this.level = level; this.cpu = new Cpu(level, 1); this.fight = this.fresh(); }

  advance(bits: number): FightFx[] {
    const s = this.fight;
    if (this.training) s.training = this.training.rage ? 2 : 1;
    return step(s, bits, this.training && this.training.dummy !== 'cpu' ? this.puppet(this.training.dummy) : this.cpu.next(s));
  }

  private puppet(dummy: 'stand' | 'crouch' | 'guard'): number {
    if (dummy === 'stand') return 0;
    let dir: Dir = 'd';
    if (dummy === 'guard') {
      // Blocks everything that can be blocked, without walking away.
      const [a, b] = this.fight.p; const m = currentMove(a);
      dir = m && a.st === 'attack' && !a.done ? (m.h === 'l' ? 'db' : 'b') : b.st === 'block' && b.low ? 'db' : 'n';
    }
    return bitsFor(dir, 0, 1);
  }
}

/** More than this many frames ahead of the server (about a third of a second), it waits. */
const FURTHEST = 20;
/** The same event predicted a few frames earlier or later is still the same. */
const SAME = 5;

/**
 * An online match with rollback. This browser never waits for the network to move: it plays its own input at once and
 * supposes everyone else keeps doing the same. When the server's version arrives, it starts again from there and replays
 * the inputs the server hadn't used yet.
 */
export class OnlineSource implements Source {
  readonly local = false;
  me = 0;
  fight: Fight | null = null;
  /** The server is running the fight. */
  running = false;
  private match = -1;
  /** Never goes back, not even between matches: the server ignores numbers it has already seen. */
  private n = Math.floor(Date.now() / 10) % 1e9;
  private pending: { n: number; bits: number }[] = [];
  private outbox: number[] = [];
  private late: FightFx[] = [];
  private readonly told = new Map<string, number>();
  private readonly send: (m: InputWire) => void;

  constructor(send: (m: InputWire) => void) { this.send = send; }

  /** How many frames ahead of the server this screen is. */
  get ahead(): number { return this.pending.length; }

  snapshot(m: Snapshot): void {
    if (m.match < this.match) return;
    if (m.match > this.match) { this.match = m.match; this.told.clear(); this.pending = []; }
    this.fight = m.s;
    this.pending = this.pending.filter((p) => p.n > m.ack);
    const held = m.s.p.map((f) => f.bits);
    for (const p of this.pending) this.late.push(...this.fresh(this.play(p.bits, held)));
  }
  /** Paused, or between matches. */
  stop(): void { this.running = false; this.pending = []; this.outbox = []; }

  advance(bits: number): FightFx[] {
    const out = this.late;
    this.late = [];
    // The match is decided: only the winner keeps moving.
    if (!this.running && this.fight?.phase === 'over') return [...out, ...step(this.fight)];
    if (!this.running || !this.fight || this.pending.length >= FURTHEST) return out;
    this.n++;
    this.pending.push({ n: this.n, bits });
    this.outbox.push(bits);
    if (this.outbox.length === 2) { this.send([this.n - 1, ...this.outbox]); this.outbox = []; }
    return [...out, ...this.fresh(this.play(bits, this.fight.p.map((f) => f.bits)))];
  }

  /** `held`: what each slot is pressing. */
  private play(mine: number, held: readonly number[]): FightFx[] { return step(this.fight!, ...held.map((bits, i) => (i === this.me ? mine : bits))); }
  /** Without what was already shown the first time these frames were played. */
  private fresh(events: FightFx[]): FightFx[] {
    return events.filter((e) => {
      const key = `${e.k}:${e.who}`;
      const last = this.told.get(key);
      if (last !== undefined && e.f <= last + SAME) return false;
      this.told.set(key, e.f);
      return true;
    });
  }
  /** For tests: an independent copy of what is on screen. */
  copy(): Fight | null { return this.fight && cloneFight(this.fight); }
}
