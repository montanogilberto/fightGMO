import { CHARACTERS } from '@fgmo/shared';
import { IonButton, IonContent, IonIcon, IonPage } from '@ionic/react';
import { barbell, book, colorPalette, flash, people, play } from 'ionicons/icons';
import { BusyButton } from '../../../components/BusyButton';
import { FullscreenButton } from '../../../components/FullscreenButton';
import { HomeButton } from '../../../components/HomeButton';
import { Loader } from '../../../components/Loader';
import { ROSTER } from '../../../game/roster';
import { useMenu, type MenuVM } from './MenuLogic';
import { MenuWizard } from './MenuWizard';

/** The only choice of who you are: the fighter, and what they wear. */
function Fighter({ vm }: { vm: MenuVM }) {
  const { t } = vm;
  const { name, style } = ROSTER[vm.character];
  return (
    <section className="panel menu-fighter" aria-label={t('yourFighter')}>
      <div className="menu-who" role="group" aria-label={t('chooseCharacter')}>
        {CHARACTERS.map((c) => <button key={c} type="button" aria-pressed={c === vm.character} aria-label={ROSTER[c].name} onClick={() => vm.setCharacter(c)} data-testid={`character-${c}`}><img src={ROSTER[c].portrait} alt="" /></button>)}
      </div>
      <p className="menu-name" aria-live="polite"><strong>{name}</strong><small>{style[vm.lang]}</small></p>
      <IonButton fill="outline" size="small" onClick={() => vm.go('/skins')} data-testid="menu-skins"><IonIcon slot="start" icon={colorPalette} aria-hidden="true" />{t('changeSkin')}</IonButton>
    </section>
  );
}

export function MenuView() {
  const vm = useMenu();
  const { t } = vm;
  const busy = vm.busy !== null;
  return (
    <IonPage>
      <IonContent className="arena">
        {!vm.wizard && <FullscreenButton slot="fixed" />}
        {!vm.wizard && !vm.restoring && <HomeButton slot="fixed" className="menu-home" fill="outline" disabled={busy} />}
        {vm.wizard && !vm.restoring ? <div className="screen"><MenuWizard vm={vm} wizard={vm.wizard} /></div> : <div className="screen menu">
          <header>
            <h1 className="logo"><span>fight</span>GMO</h1>
            <p className="muted">{t('tagline')}</p>
          </header>
          {vm.restoring ? <Loader text={t('reconnectingGame')} /> : <>
            <div className="menu-play">
              <BusyButton expand="block" size="large" icon={play} busy={vm.busy === 'versus'} disabled={busy} onClick={() => void vm.enter('versus')} testId="menu-play">{t('play')}</BusyButton>
              <p className="muted">{t('playAgainst')} {ROSTER[vm.rival].short} · {t(`level_${vm.level}`)} · {t(`stage_${vm.stage}`)}
                <IonButton fill="clear" size="small" disabled={busy} onClick={() => vm.prepare('versus')} data-testid="menu-change">{t('changeCharacter')}</IonButton></p>
            </div>
            <Fighter vm={vm} />
            <nav className="menu-modes" aria-label={t('modes')}>
              <IonButton fill="outline" disabled={busy} onClick={() => vm.go('/story')} data-testid="menu-story"><IonIcon slot="start" icon={book} aria-hidden="true" />{t('story')}</IonButton>
              <BusyButton fill="outline" icon={people} busy={vm.busy === 'duel'} disabled={busy} onClick={() => void vm.enter('duel')} testId="menu-duel">{t('duel')}</BusyButton>
              <IonButton fill="outline" disabled={busy} onClick={() => vm.prepare('brawl')} data-testid="menu-brawl"><IonIcon slot="start" icon={flash} aria-hidden="true" />{t('brawl')}</IonButton>
              <IonButton fill="outline" disabled={busy} onClick={() => vm.prepare('training')} data-testid="menu-training"><IonIcon slot="start" icon={barbell} aria-hidden="true" />{t('training')}</IonButton>
            </nav>
            <nav className="menu-more">
              <IonButton fill="clear" color="light" size="small" disabled={busy} onClick={() => vm.go('/join')} data-testid="menu-code">{t('haveCode')}</IonButton>
              <IonButton fill="clear" color="light" size="small" disabled={busy} onClick={() => vm.go('/how-to-play')}>{t('how')}</IonButton>
              <IonButton fill="clear" color="light" size="small" disabled={busy} onClick={() => vm.go('/moves')} data-testid="menu-moves">{t('moves')}</IonButton>
              <IonButton fill="clear" color="light" size="small" disabled={busy} onClick={() => vm.go('/options')}>{t('options')}</IonButton>
            </nav>
          </>}
        </div>}
      </IonContent>
    </IonPage>
  );
}
