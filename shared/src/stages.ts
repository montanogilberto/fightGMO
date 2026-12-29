/** Where a fight takes place. Only the look changes; the ring is the same size everywhere. */
export const STAGES = ['jungle', 'volcano', 'rooftop'] as const;
export type StageId = (typeof STAGES)[number];
export function stageOf(raw: unknown): StageId { return STAGES.find((s) => s === raw) ?? 'jungle'; }
