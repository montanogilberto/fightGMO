import { IonButton, IonIcon, IonSpinner } from '@ionic/react';
import { home } from 'ionicons/icons';
import type { ComponentProps } from 'react';
import { useT } from '../i18n/useT';
import { goHome, goingHome } from '../utils/home';
import { useStore } from '../utils/store';

type Props = Omit<ComponentProps<typeof IonButton>, 'onClick'> & { /** Without the word, where there is no room for it. */ compact?: boolean; /** Asks first; otherwise it goes right away. */ onPress?: () => void };
/** Back to the manuGames menu, where every game is chosen. */
export function HomeButton({ compact = false, disabled, onPress = () => void goHome(), ...rest }: Props) {
  const t = useT();
  const busy = useStore(goingHome);
  const slot = compact ? 'icon-only' : 'start';
  return (
    <IonButton data-testid="home" {...rest} disabled={disabled || busy} aria-busy={busy} aria-label={t('homeLabel')} title={t('homeLabel')} onClick={onPress}>
      {busy ? <IonSpinner slot={slot} name="crescent" /> : <IonIcon slot={slot} icon={home} aria-hidden="true" />}
      {!compact && t('home')}
    </IonButton>
  );
}
