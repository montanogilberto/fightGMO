import { IonButton, IonContent, IonLabel, IonPage, IonSegment, IonSegmentButton, useIonRouter } from '@ionic/react';
import { CHARACTERS, type CharacterId } from '@fgmo/shared';
import { useState } from 'react';
import { MoveTable } from '../../../components/MoveTable';
import { ROSTER } from '../../../game/roster';
import { useT } from '../../../i18n/useT';
import { settings } from '../../../utils/settings';
import { useStore } from '../../../utils/store';

export function MovesView() {
  const t = useT();
  const router = useIonRouter();
  const { lang } = useStore(settings);
  const [who, setWho] = useState<CharacterId>(settings.get().character ?? 'gael');
  return (
    <IonPage>
      <IonContent className="arena">
        <div className="screen moves">
          <h1>{t('moves')}</h1>
          <IonSegment value={who} scrollable={CHARACTERS.length > 3} onIonChange={(e) => setWho(e.detail.value as CharacterId)}>
            {CHARACTERS.map((c) => <IonSegmentButton key={c} value={c} data-testid={`moves-${c}`}><IonLabel>{ROSTER[c].short}</IonLabel></IonSegmentButton>)}
          </IonSegment>
          <p className="muted">{ROSTER[who].style[lang]}</p>
          <MoveTable who={who} />
          <IonButton onClick={() => router.push('/', 'back', 'replace')}>{t('back')}</IonButton>
        </div>
      </IonContent>
    </IonPage>
  );
}
