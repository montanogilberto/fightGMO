import { IonButton, IonIcon } from '@ionic/react';
import { chatbox, chatboxOutline, playSkipForward } from 'ionicons/icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ROSTER } from '../game/roster';
import { useT } from '../i18n/useT';
import { lineOf, type Chapter, type HeroId, type Scene } from '../story';
import { shotsOf, type Shot } from '../story/shots';
import { preload, readingTime, speak, warmVoices } from '../story/voice';
import { settings, updateSettings } from '../utils/settings';
import { useStore } from '../utils/store';
import './SceneView.css';

/** Silence between two lines, in seconds. */
const PAUSE = 0.35;
interface Props {
  scenes: readonly Scene[]; hero: HeroId; chapter: Chapter; number: number; act: 'before' | 'after';
  /** Films a line; `null` gives the stage back to the fight. */
  film: (shot: Shot | null) => void;
  /** Moves whoever is speaking. */
  talk: (on: boolean) => void;
  onDone: () => void;
}

/** A scene as in a film: the fighters act it on the stage and say their lines. Text appears only if asked for, or if nothing can be heard. */
export function SceneView({ scenes, hero, chapter, number, act, film, talk, onDone }: Props) {
  const t = useT();
  const { lang, subtitles } = useStore(settings);
  const [at, setAt] = useState({ scene: 0, line: 0 });
  const [silent, setSilent] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  const finished = useRef(false);
  const shots = useMemo(() => shotsOf(scenes, hero, chapter, act), [scenes, hero, chapter, act]);
  const scene = scenes[at.scene]!;
  const line = useMemo(() => lineOf(scene.lines[at.line]!), [scene, at.line]);

  const finish = () => { if (!finished.current) { finished.current = true; onDone(); } };
  const next = () => {
    if (at.line + 1 < scene.lines.length) setAt({ ...at, line: at.line + 1 });
    else if (at.scene + 1 < scenes.length) setAt({ scene: at.scene + 1, line: 0 });
    else finish();
  };
  const go = useRef(next);
  go.current = next;

  useEffect(() => { warmVoices(); const see = () => setHidden(document.hidden); document.addEventListener('visibilitychange', see); return () => document.removeEventListener('visibilitychange', see); }, []);
  useEffect(() => () => film(null), []);
  useEffect(() => film(shots[at.scene]![at.line]!), [shots, at]);
  // Hiding the tab stops the line; it is said again on return.
  useEffect(() => {
    if (hidden) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const then = (s: number) => { timer = setTimeout(() => go.current(), s * 1000); };
    const key = (s: number, l: number) => `${hero}-${number}-${act}-${s + 1}-${l + 1}`;
    if (at.line + 1 < scene.lines.length) preload(key(at.scene, at.line + 1), lang); else preload(key(at.scene + 1, 0), lang);
    const stop = speak(key(at.scene, at.line), line, lang, {
      onStart: () => { setSilent(false); talk(true); },
      onEnd: () => { talk(false); then(PAUSE); },
      onSilent: () => { setSilent(true); talk(true); then(readingTime(line.text)); },
    });
    return () => { stop(); clearTimeout(timer); talk(false); };
  }, [line, lang, hidden, at]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!['Enter', 'Space', 'ArrowRight'].includes(e.code) || e.repeat || (e.target instanceof Element && e.target.closest('ion-button'))) return;
      e.preventDefault(); go.current();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const name = line.who === 'narrator' ? '' : line.who === 'commander' ? t('who_commander') : line.who === 'nebula' ? t('who_nebula') : `${line.echo ? `${t('echo')} ` : ''}${ROSTER[line.who].short}`;
  return (
    <section className="scene" aria-label={scene.title} data-testid="scene" data-line={`${at.scene}-${at.line}`} data-silent={silent} onClick={next}>
      <div key={`fade${at.scene}`} className="scene-fade" aria-hidden="true" />
      <i className="scene-bar" /><i className="scene-bar is-low" />
      {at.scene === 0 && at.line === 0 && <h1><small>{t('chapter')} {number}</small>{scene.title}</h1>}
      {(subtitles || silent) && <p className="scene-line" aria-live="polite" data-testid="subtitle">{name && <strong>{name}: </strong>}{line.text}</p>}
      <div className="scene-actions" onClick={(e) => e.stopPropagation()}>
        <IonButton fill="clear" color="light" aria-pressed={subtitles} onClick={() => updateSettings({ subtitles: !subtitles })} data-testid="subtitles"><IonIcon slot="start" icon={subtitles ? chatbox : chatboxOutline} aria-hidden="true" />{t('subtitles')}</IonButton>
        <IonButton fill="clear" color="light" onClick={finish} data-testid="scene-skip">{t('skip')}<IonIcon slot="end" icon={playSkipForward} aria-hidden="true" /></IonButton>
      </div>
    </section>
  );
}
