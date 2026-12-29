/** Frames kept waiting at most. Beyond this the oldest are merged, so the delay can't grow. */
const LONGEST = 10;
/** Frames of play after which spare waiting frames are given up. */
const REVIEW = 180;

/**
 * The inputs of one player, waiting for their turn: one per frame. It keeps a small cushion against an uneven
 * network, which grows when the queue runs dry and shrinks when it was never needed.
 */
export class InputQueue {
  private frames: number[] = [];
  private held = 0;
  private next = 0;
  private started = false;
  private lowest = LONGEST;
  private seen = 0;
  /** Number of the last frame used. */
  ack = -1;

  clear(): void { this.frames = []; this.held = 0; this.started = false; this.lowest = LONGEST; this.seen = 0; }

  /** `[n, bits, bits...]`, straight from the network. Anything malformed is ignored. */
  push(raw: unknown, most: number): void {
    if (!Array.isArray(raw) || raw.length < 2 || raw.length > most + 1 || !raw.every((v) => Number.isSafeInteger(v) && v >= 0)) return;
    const [n, ...bits] = raw as [number, ...number[]];
    // The browser numbers its frames; after a pause the first message says where it goes on.
    if (!this.started) { if (n <= this.ack) return; this.started = true; this.next = n; this.ack = n - 1; }
    if (n > this.next) this.next = n;
    for (let i = 0; i < bits.length; i++) {
      if (n + i < this.next) continue;
      this.frames.push(bits[i]! & 0x1ff);
      this.next = n + i + 1;
    }
    while (this.frames.length > LONGEST) this.merge();
  }

  /** The input of this frame. Without one, the player is still holding the same buttons. */
  take(): number {
    if (!this.started) return 0;
    this.lowest = Math.min(this.lowest, this.frames.length);
    if (++this.seen >= REVIEW) { if (this.lowest > 2) this.merge(); this.lowest = LONGEST; this.seen = 0; }
    const bits = this.frames.shift();
    if (bits !== undefined) { this.held = bits; this.ack = this.next - 1 - this.frames.length; }
    return this.held;
  }

  /** Joins the two oldest frames without losing a press. */
  private merge(): void {
    const [a, b] = this.frames;
    if (a === undefined || b === undefined) return;
    this.frames.splice(0, 2, (a & 0x1f0) | b);
  }
}
