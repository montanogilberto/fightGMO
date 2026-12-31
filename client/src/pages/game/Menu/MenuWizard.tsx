import { LEVELS, STAGES, TEAM_SIZES } from '@fgmo/shared';
import { arrowBack, arrowForward, play } from 'ionicons/icons';
import { useEffect, useRef } from 'react';
import { BusyButton } from '../../../components/BusyButton';
import { CharacterPicker } from '../../../components/CharacterPicker';
import { ChoicePicker } from '../../../components/ChoicePicker';
import { STAGE_ART } from '../../../game/roster';
import { stepsOf, type MenuVM } from './MenuLogic';

/** Prepares a fight one decision at a time. Every step already has a choice made, so Next always works. */
export function MenuWizard({ vm, wizard }: { vm: MenuVM; wizard: NonNullable<MenuVM['wizard']> }) {
  const { t } = vm;
  const busy = vm.busy !== null;
  const { goal, step } = wizard;
  const steps = stepsOf(goal);
  const now = steps[step];
  const level = <ChoicePicker label={t('chooseLevel')} testId="level" value={vm.level} onChange={vm.setLevel} options={LEVELS.map((value) => ({ value, name: t(`level_${value}`) }))} />;
  const progress = useRef<HTMLParagraphElement>(null);
  // Screen readers announce the new step, and the keyboard continues from its top.
  useEffect(() => { progress.current?.focus({ preventScroll: true }); }, [step]);

  return (
    <section className="wizard" data-testid="wizard" data-step={now}>
      <header className="wizard-head">
        <h1>{t(goal)}</h1>
        <p ref={progress} className="muted" tabIndex={-1}>{t('step')} {step + 1} {t('of')} {steps.length}</p>
        <div className="wizard-bar" aria-hidden="true">{steps.map((s, i) => <i key={s} className={i <= step ? 'is-done' : ''} />)}</div>
      </header>
      {now === 'rival' && <CharacterPicker label={t('chooseRival')} value={vm.rival} onChange={vm.setRival} />}
      {now === 'rival' && goal === 'versus' && level}
      {now === 'size' && <>
        <ChoicePicker label={t('chooseSize')} testId="size" value={`${vm.size}`} onChange={(n) => vm.setSize(TEAM_SIZES.find((x) => `${x}` === n)!)} options={TEAM_SIZES.filter((n) => n > 1).map((n) => ({ value: `${n}`, name: `${n} ${t('against')} ${n}` }))} />
        {level}
        <p className="muted">{t('brawlHelp')}</p>
      </>}
      {now === 'stage' && <ChoicePicker label={t('chooseStage')} testId="stage" value={vm.stage} disabled={busy} onChange={vm.setStage} options={STAGES.map((value) => ({ value, name: t(`stage_${value}`), image: STAGE_ART[value] }))} />}
      <div className="wizard-nav">
        <BusyButton size="large" fill="outline" icon={arrowBack} disabled={busy} onClick={vm.previousStep} testId="wizard-back">{t('back')}</BusyButton>
        {step === steps.length - 1
          ? <BusyButton key="start" size="large" icon={play} busy={busy} onClick={() => void vm.enter(goal)} testId="wizard-start">{t(goal === 'training' ? 'trainNow' : goal === 'versus' ? 'play' : 'createRoom')}</BusyButton>
          : <BusyButton key="next" size="large" icon={arrowForward} onClick={vm.nextStep} testId="wizard-next">{t('next')}</BusyButton>}
      </div>
    </section>
  );
}
