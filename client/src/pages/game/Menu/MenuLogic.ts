import { useIonRouter, useIonViewDidLeave, useIonViewWillEnter } from '@ionic/react';
import { useState } from 'react';
import type { CharacterId, CpuLevel, StageId, TeamSize } from '@fgmo/shared';
import { createRoom } from '../../../api/roomsApi';
import { useT } from '../../../i18n/useT';
import { session } from '../../../net/GameSession';
import { settings, updateSettings } from '../../../utils/settings';
import { useStore } from '../../../utils/store';
import { useNotify } from '../../../utils/useNotify';

export type Goal = 'duel' | 'training' | 'brawl';
type Step = 'character' | 'rival' | 'size' | 'stage';
/** What is decided before a fight, one screen each. In a duel, the rival is whoever comes, or the computer meanwhile. */
export const stepsOf = (goal: Goal): readonly Step[] => (goal === 'duel' ? ['character', 'stage'] : goal === 'brawl' ? ['character', 'size', 'stage'] : ['character', 'rival', 'stage']);

export function useMenu() {
  const t = useT();
  const router = useIonRouter();
  const notify = useNotify();
  const [busy, setBusy] = useState(false);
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

  const play = async () => {
    if (busy || restoring || !wizard) return;
    updateSettings({ character });
    if (wizard.goal === 'training') { router.push('/training'); return; }
    const brawl = wizard.goal === 'brawl';
    setBusy(true);
    try { await session.join(await createRoom({ name: values.name.trim(), character, skin: values.skin, stage: values.stage, ...(brawl && { size: values.size, level: values.level }) })); } catch (e) {
      notify.error(e);
      // Without a room nobody can join, but the computer is always there.
      if (!brawl) router.push('/versus');
    } finally { setBusy(false); }
  };
  return {
    t, busy, restoring, wizard, play, character, rival: values.rival, level: values.level, stage: values.stage, size: values.size,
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
