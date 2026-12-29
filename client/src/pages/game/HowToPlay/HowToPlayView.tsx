import { IonButton, IonContent, IonPage, useIonRouter } from '@ionic/react';
import type { StringKey } from '../../../i18n/strings';
import { useT } from '../../../i18n/useT';

const ROWS: [StringKey, StringKey][] = (['how_limbs', 'how_move', 'how_guard', 'how_step', 'how_throw', 'how_parry', 'how_frames', 'how_juggle', 'how_ground', 'how_heat', 'how_rage', 'how_ki', 'how_super', 'how_win', 'how_brawl'] as const).map((k) => [k, `${k}_d`]);

export function HowToPlayView() {
  const t = useT();
  const router = useIonRouter();
  return (
    <IonPage>
      <IonContent className="arena">
        <div className="screen">
          <h1>{t('how')}</h1>
          <dl data-testid="how" className="panel how">{ROWS.map(([k, d]) => <div key={k}><dt>{t(k)}</dt><dd>{t(d)}</dd></div>)}</dl>
          <IonButton onClick={() => router.push('/', 'back', 'replace')}>{t('back')}</IonButton>
        </div>
      </IonContent>
    </IonPage>
  );
}
