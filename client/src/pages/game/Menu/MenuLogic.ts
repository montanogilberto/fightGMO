import { useIonRouter, useIonViewDidLeave, useIonViewWillEnter } from '@ionic/react';
import { useState } from 'react';
import type { CharacterId, CpuLevel, StageId, TeamSize } from '@fgmo/shared';
import { createRoom } from '../../../api/roomsApi';
import { useT } from '../../../i18n/useT';
import { session } from '../../../net/GameSession';
import { platformPass } from '../../../utils/platform';
import { settings, updateSettings } from '../../../utils/settings';
import { useStore } from '../../../utils/store';
import { useNotify } from '../../../utils/useNotify';

/** `versus`: against the computer. `duel`: a room to challenge somebody. */
export type Goal = 'versus' | 'duel' | 'training' | 'brawl';
type Step = 'rival' | 'size' | 'stage';
/** What may be decided before a fight, one screen each. The fighter is chosen in the main menu, once for every mode, and the stage of a duel in its room. */
export const stepsOf = (goal: Goal): readonly Step[] => (goal === 'brawl' ? ['size', 'stage'] : ['rival', 'stage']);

export function useMenu() {
  const t = useT();
  const router = useIonRouter();
  const notify = useNotify();
  /** What is being opened. */
  const [busy, setBusy] = useState<Goal | null>(null);
  /** null = the main menu. */
  const [wizard, setWizard] = useState<{ goal: Goal; step: number } | null>(null);
  const values = useStore(settings);
  const character = values.character ?? 'gael';
  const [restoring, setRestoring] = useState(session.canRestore);
  useIonViewDidLeave(() => setWizard(null)); // after the transition, so the menu doesn't flash

  // A reload in the middle of an online match returns to it. Nothing else can start meanwhile.
  useIonViewWillEnter(() => {
    setRestoring(session.canRestore);
    if (!session.active) void session.restore().finally(() => setRestoring(false));
  });

  /** Straight in, with what was chosen last. */
  const enter = async (goal: Goal) => {
    if (busy || restoring) return;
    updateSettings({ character });
    // From the menu, a room stays open during the fight so its people can join. On its own, the game doesn't need one.
    const quick = goal === 'versus';
    if (goal === 'training' || (quick && !platformPass())) { router.push(`/${goal}`); return; }
    const brawl = goal === 'brawl';
    setBusy(goal);
    try { await session.join(await createRoom({ name: values.name.trim(), character, skin: values.skin, stage: values.stage, ...(brawl && { size: values.size, level: values.level }) }), quick); } catch (e) {
      notify.error(e);
      if (quick) router.push('/versus'); // nobody can join, but the computer is always there
    } finally { setBusy(null); }
  };
  return {
    t, busy, restoring, wizard, enter, lang: values.lang, character, rival: values.rival, level: values.level, stage: values.stage, size: values.size,
    setSize: (size: TeamSize) => updateSettings({ size }),
    setCharacter: (c: CharacterId) => updateSettings({ character: c }), setRival: (rival: CharacterId) => updateSettings({ rival }),
    setLevel: (level: CpuLevel) => updateSettings({ level }), setStage: (stage: StageId) => updateSettings({ stage }),
    prepare: (goal: Goal) => setWizard({ goal, step: 0 }),
    nextStep: () => setWizard((w) => w && { ...w, step: Math.min(w.step + 1, stepsOf(w.goal).length - 1) }),
    previousStep: () => setWizard((w) => (w && w.step > 0 ? { ...w, step: w.step - 1 } : null)),
    go: (path: string) => router.push(path),
  };
}
export type MenuVM = ReturnType<typeof useMenu>;
