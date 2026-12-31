import { IonButton, IonContent, IonIcon, IonPage } from '@ionic/react';
import { barbell, book, colorPalette, flash, gameController } from 'ionicons/icons';
import { FullscreenButton } from '../../../components/FullscreenButton';
import { HomeButton } from '../../../components/HomeButton';
import { Loader } from '../../../components/Loader';
import { useMenu } from './MenuLogic';
import { MenuWizard } from './MenuWizard';

export function MenuView() {
  const vm = useMenu();
  const { t } = vm;
  return (
    <IonPage>
      <IonContent className="arena">
        {!vm.wizard && <FullscreenButton slot="fixed" />}
        {!vm.wizard && !vm.restoring && <HomeButton slot="fixed" className="menu-home" fill="outline" disabled={vm.busy} />}
        {vm.wizard && !vm.restoring ? <div className="screen"><MenuWizard vm={vm} wizard={vm.wizard} /></div> : <div className="screen menu">
          <header>
            <h1 className="logo"><span>fight</span>GMO</h1>
            <p className="muted">{t('tagline')}</p>
          </header>
          {vm.restoring ? <Loader text={t('reconnectingGame')} /> : <nav className="menu-actions">
            <IonButton expand="block" size="large" onClick={() => vm.go('/story')} data-testid="menu-story"><IonIcon slot="start" icon={book} aria-hidden="true" />{t('story')}</IonButton>
            <IonButton expand="block" size="large" color="light" onClick={() => vm.prepare('duel')} data-testid="menu-duel"><IonIcon slot="start" icon={gameController} aria-hidden="true" />{t('duel')}</IonButton>
            <IonButton expand="block" size="large" color="light" onClick={() => vm.prepare('brawl')} data-testid="menu-brawl"><IonIcon slot="start" icon={flash} aria-hidden="true" />{t('brawl')}</IonButton>
            <IonButton expand="block" size="large" fill="outline" onClick={() => vm.prepare('training')} data-testid="menu-training"><IonIcon slot="start" icon={barbell} aria-hidden="true" />{t('training')}</IonButton>
            <IonButton expand="block" size="large" fill="outline" onClick={() => vm.go('/skins')} data-testid="menu-skins"><IonIcon slot="start" icon={colorPalette} aria-hidden="true" />{t('skins')}</IonButton>
            <IonButton expand="block" fill="outline" onClick={() => vm.go('/join')} data-testid="menu-code">{t('haveCode')}</IonButton>
            <div className="menu-row">
              <IonButton fill="outline" onClick={() => vm.go('/how-to-play')}>{t('how')}</IonButton>
              <IonButton fill="outline" onClick={() => vm.go('/moves')} data-testid="menu-moves">{t('moves')}</IonButton>
              <IonButton fill="outline" onClick={() => vm.go('/options')}>{t('options')}</IonButton>
            </div>
          </nav>}
        </div>}
      </IonContent>
    </IonPage>
  );
}
