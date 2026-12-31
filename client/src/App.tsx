import { IonApp, IonRouterOutlet, useIonRouter } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { useEffect } from 'react';
import { Navigate, Route, useLocation } from 'react-router-dom';
import { FullscreenKeeper } from './components/FullscreenButton';
import type { StringKey } from './i18n/strings';
import { session } from './net/GameSession';
import HowToPlayPage from './pages/game/HowToPlayPage';
import JoinPage from './pages/game/JoinPage';
import LobbyPage from './pages/game/LobbyPage';
import MenuPage from './pages/game/MenuPage';
import OptionsPage from './pages/game/OptionsPage';
import PlayPage from './pages/game/PlayPage';
import StoryPage from './pages/game/StoryPage';
import MovesPage from './pages/game/MovesPage';
import SkinsPage from './pages/game/SkinsPage';
import { useStore } from './utils/store';
import { useNotify } from './utils/useNotify';

/** Moves both players between lobby, game and menu when the server changes phase or ends the session. */
function SessionNavigator() {
  const router = useIonRouter();
  const { pathname } = useLocation();
  const view = useStore(session.view);
  const phase = view?.phase;
  /** Fighting the computer while nobody has joined. */
  const filling = pathname === '/versus' && phase === 'lobby';
  const alone = view?.size === 1 && view.players.length === 1;
  const ended = useStore(session.ended);
  const notify = useNotify();

  useEffect(() => {
    if (!phase || (filling && alone)) return;
    if (filling) notify.say('rivalArrived');
    const target = phase !== 'lobby' ? '/play' : session.quick && alone ? '/versus' : '/lobby';
    if (target !== '/versus') session.quick = false; // from here on the room is on screen
    if (pathname !== target) router.push(target, 'root', 'replace');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, pathname, alone]);

  useEffect(() => {
    if (!ended) return;
    if (ended !== 'left') notify.say(`end_${ended}` as StringKey, 'danger');
    if (pathname === '/lobby' || pathname === '/play') router.push('/', 'root', 'replace');
    session.ended.set(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ended]);
  return null;
}

export function App() {
  return (
    <IonApp>
      <IonReactRouter>
        <SessionNavigator />
        <FullscreenKeeper />
        <IonRouterOutlet animated={false}>
          <Route path="/" element={<MenuPage />} />
          <Route path="/lobby" element={<LobbyPage />} />
          <Route path="/join" element={<JoinPage />} />
          <Route path="/join/:token" element={<JoinPage />} />
          <Route path="/play" element={<PlayPage mode="online" />} />
          <Route path="/versus" element={<PlayPage mode="versus" />} />
          <Route path="/training" element={<PlayPage mode="training" />} />
          <Route path="/story" element={<StoryPage />} />
          <Route path="/story/play" element={<PlayPage mode="story" />} />
          <Route path="/moves" element={<MovesPage />} />
          <Route path="/skins" element={<SkinsPage />} />
          <Route path="/how-to-play" element={<HowToPlayPage />} />
          <Route path="/options" element={<OptionsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </IonRouterOutlet>
      </IonReactRouter>
    </IonApp>
  );
}
