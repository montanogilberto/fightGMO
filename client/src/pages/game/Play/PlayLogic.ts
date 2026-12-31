import { useIonRouter, useIonViewDidEnter, useIonViewWillLeave } from '@ionic/react';
import { BTN, CHARACTERS, LEVELS, sideOf, type CharacterId, type CpuLevel, type Fight, type StageId } from '@fgmo/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FightEngine } from '../../../game/FightEngine';
import { frontOf } from '../../../game/front';
import { LocalSource, OnlineSource, type TrainingOptions } from '../../../game/sources';
import type { StringKey } from '../../../i18n/strings';
import { useT } from '../../../i18n/useT';
import { session } from '../../../net/GameSession';
import { CHAPTERS, HEROES, STORY } from '../../../story';
import type { Shot } from '../../../story/shots';
import { choose, story, win } from '../../../story/progress';
import { goHome } from '../../../utils/home';
import { settings } from '../../../utils/settings';
import { useStore } from '../../../utils/store';
import { useNotify } from '../../../utils/useNotify';
import { InputLog, calloutOf, hudOf, type Callout, type Hud, type Pressed } from './hud';

export type PlayMode = 'online' | 'versus' | 'training' | 'story';
/** A chapter of the story: a scene, the fight, and another scene. */
type Act = 'before' | 'fight' | 'after';
/** After this many defeats in a chapter, an easier rival is offered. */
const HARD_LUCK = 2;
/** The combo on screen; it stays a moment after it ends. */
export interface ComboView { hits: number; dmg: number; side: 0 | 1 }
const COMBO_STAYS = 1300;
const debugging = (): boolean => { try { return localStorage.getItem('fgmo.debug') === '1'; } catch { return false; } };

/** Skins of the people in the room, by slot. */
const worn = (): string[] => { const list: string[] = []; for (const p of session.view.get()?.players ?? []) list[p.slot] = p.skin; return list; };

export function usePlay(mode: PlayMode) {
  const t = useT();
  const router = useIonRouter();
  const notify = useNotify();
  const online = mode === 'online';
  const view = useStore(session.view);
  const connection = useStore(session.connection);
  const values = useStore(settings);
  const told = mode === 'story';
  const run = useStore(story);
  const chapter = told ? CHAPTERS[run.who][run.chapter]! : null;
  const chapterKey = told ? `${run.who}${run.chapter}` : '';
  const [act, setAct] = useState<Act>('before');
  const [lost, setLost] = useState(0);
  const [level, setLevel] = useState<CpuLevel>('normal');
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<FightEngine | null>(null);
  const source = useRef<LocalSource | OnlineSource | null>(null);
  const [visible, setVisible] = useState(false);
  /** Match on screen; 0 = still loading. Without a server there is only one. */
  const [loaded, setLoaded] = useState(0);
  const [failed, setFailed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<Hud | null>(null);
  const [callouts, setCallouts] = useState<Callout[]>([]);
  const [combo, setCombo] = useState<ComboView | null>(null);
  const [pressed, setPressed] = useState<Pressed[]>([]);
  const training = useRef<TrainingOptions>({ dummy: 'stand', rage: false });
  const [options, setOptions] = useState(training.current);

  useIonViewDidEnter(() => {
    setVisible(true); setLeaving(false); setFailed(false); setPaused(false); setAct('before');
    if (online) void session.restore().then((ok) => { if (!ok) router.push('/', 'root', 'replace'); });
    // The room this fight fills the wait of, after a reload.
    else if (mode === 'versus') void session.restore();
  });
  useIonViewWillLeave(() => setVisible(false));

  const phase = view?.phase;
  const match = online ? view?.match ?? 0 : 1;
  const stage: StageId | undefined = online ? view?.stage : chapter?.stage ?? values.stage;
  const brawl = online && (view?.size ?? 1) > 1;
  const slot = (online ? view?.players.find((p) => p.me)?.slot ?? 0 : 0);

  // Ionic keeps pages mounted: the engine (GPU, loop, listeners) lives only while the page is on screen.
  useEffect(() => {
    if (!visible || !stage || !host.current || (online && !match)) return;
    const place = host.current;
    const { quality, ...own } = settings.get();
    const { character, rival, level } = chapter ? { character: run.who, rival: chapter.rival, level: chapter.level } : own;
    const fighters: [CharacterId, CharacterId] = [character ?? 'gael', rival];
    const terms = chapter && { need: chapter.need, charged: chapter.as === 'nebula' };
    setLost(0); setLevel(level);
    let cancelled = false;
    let stop = () => {};
    // The 3D engine is most of the download, so the menu and the invitation page don't wait for it.
    void import('../../../game/FightEngine').then(async ({ FightEngine: Engine }) => {
      // Nobody can change fighter once a match has started.
      const full = view !== null && view.players.length >= view.size * 2;
      // The computer takes the empty seats of a room, with anyone.
      await Engine.load(chapter ? HEROES : !online ? fighters : full ? view.players.map((p) => p.character) : CHARACTERS);
      if (cancelled) return;
      const from = online ? new OnlineSource((m) => session.sendInput(m)) : new LocalSource(fighters, level, mode === 'training' ? training.current : null, terms);
      const game = new Engine(place, from, stage, quality, chapter !== null && chapter.as !== 'cousin');
      game.skins = online ? worn() : [settings.get().skin];
      // Waits for the first scene.
      if (chapter) game.paused = true;
      source.current = from; engine.current = game;
      if (from instanceof OnlineSource) {
        from.me = slot;
        if (session.snapshot) from.snapshot(session.snapshot);
        session.onSnapshot = (m) => { from.snapshot(m); setLoaded((n) => Math.max(n, m.match)); };
        if (session.snapshot) setLoaded(session.snapshot.match);
      } else setLoaded(1);
      stop = watch(game, from);
    }).catch((e: unknown) => { console.error('[fight] could not start', e); if (!cancelled) setFailed(true); });

    const watch = (game: FightEngine, from: LocalSource | OnlineSource): (() => void) => {
      let key = ''; let id = 0; let ended = 0; let showing = ''; let inputs = '';
      const log = new InputLog();
      const timers = new Set<ReturnType<typeof setTimeout>>();
      game.input.onPause = () => { if (!online) setPaused((p) => !p); };
      game.onFx = (events) => {
        for (const e of events) {
          if (from.fight && !frontOf(from.fight, from.me).includes(e.who)) continue;
          const said = calloutOf(e, from.fight);
          if (!said) continue;
          const c = { ...said, id: ++id };
          setCallouts((l) => [...l.filter((x) => x.side !== c.side || x.say !== c.say).slice(-3), c]);
          const timer = setTimeout(() => { timers.delete(timer); setCallouts((l) => l.filter((x) => x.id !== c.id)); }, 1100);
          timers.add(timer);
        }
      };
      game.onFrame = (s: Fight) => {
        const next = hudOf(s, from.me);
        const k = JSON.stringify(next);
        if (k !== key) { key = k; setHud(next); }
        const hit = next.front.find((i) => s.p[i]!.combo.hits >= 2);
        if (hit !== undefined) {
          const { hits, dmg } = s.p[hit]!.combo;
          ended = performance.now() + COMBO_STAYS;
          const now = `${hits}:${dmg}:${hit}`;
          if (now !== showing) { showing = now; setCombo({ hits, dmg, side: (1 - sideOf(hit)) as 0 | 1 }); }
        } else if (showing && performance.now() > ended) { showing = ''; setCombo(null); }
        if (s.training) {
          if (!game.paused) log.push(s.p[0].bits);
          const now = log.rows.map((r) => r.id).join();
          if (now !== inputs || s.f % 10 === 0) { inputs = now; setPressed(log.rows); }
        }
      };
      if (debugging()) Object.assign(window, { fgmo: { engine: game, source: from } });
      return () => {
        timers.forEach(clearTimeout);
        session.onSnapshot = null; engine.current = null; source.current = null;
        setLoaded(0); setHud(null); setCallouts([]); setCombo(null); setPressed([]);
        game.dispose();
      };
    };
    return () => { cancelled = true; stop(); };
    // The players keep their seats, and a rematch goes on in the same scene.
  }, [visible, stage, online, mode, slot, chapterKey, online && match === 0]);

  // Nobody moves until both screens show the fight.
  const ready = loaded !== 0 && loaded >= match;
  useEffect(() => { if (online && ready && phase === 'loading' && connection === 'CONNECTED') session.send('loaded', match); }, [online, ready, phase, connection, match]);
  useEffect(() => {
    const from = source.current;
    if (!(from instanceof OnlineSource)) return;
    if (ready && phase === 'playing' && connection === 'CONNECTED') from.running = true; else from.stop();
  }, [ready, phase, connection]);

  // A new match may have other people in the seats. During one nobody changes clothes, not even when the computer covers for someone.
  useEffect(() => { if (online && ready && engine.current) engine.current.skins = worn(); }, [online, ready, match]);

  const over = online ? phase === 'over' : hud?.phase === 'over';
  useEffect(() => {
    const game = engine.current;
    if (!game) return;
    // The menus over the fight are used with the same keyboard.
    const waiting = told && act !== 'fight';
    game.input.enabled = !paused && !over && !waiting;
    game.input.release();
    if (!online) game.pause(paused);
    // During a scene the fight waits, but the music goes on.
    if (waiting) game.paused = true;
  }, [paused, over, online, ready, told, act]);
  const beaten = told && over === true && hud !== null && hud.wins[0] > hud.wins[1];
  const defeated = told && over === true && !beaten;
  useEffect(() => { if (defeated) setLost((n) => n + 1); }, [defeated]);
  useEffect(() => {
    if (!beaten) return;
    win();
    const timer = setTimeout(() => setAct('after'), 1600);
    return () => clearTimeout(timer);
  }, [beaten]);
  useEffect(() => {
    if (!visible || online || !ready || over || (told && act !== 'fight')) return;
    const onKey = (e: KeyboardEvent) => { if (e.code === 'Escape' && !e.repeat) setPaused((p) => !p); };
    const onHide = () => { if (document.hidden) setPaused(true); };
    addEventListener('keydown', onKey); document.addEventListener('visibilitychange', onHide);
    return () => { removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onHide); };
  }, [visible, online, ready, over, told, act]);
  // Nothing sounds while there is a winner on screen but the one who won.
  useEffect(() => { if (over) engine.current?.sing('win'); }, [over]);

  const steer = useCallback((x: number, y: number) => {
    const touch = engine.current?.input.touch;
    if (!touch) return;
    // Eight directions of the same size.
    const len = Math.hypot(x, y); const c = len ? x / len : 0; const s = len ? y / len : 0;
    touch.dir = len < 0.3 ? 0 : (c < -0.383 ? BTN.left : c > 0.383 ? BTN.right : 0) | (s < -0.383 ? BTN.up : s > 0.383 ? BTN.down : 0);
  }, []);
  const press = useCallback((btn: number, on: boolean) => engine.current?.input.press(btn, on), []);
  /** Against the computer while the room waits for a rival. */
  const inRoom = mode === 'versus' && view !== null;
  const exitLabel: StringKey = told ? 'toStory' : inRoom && !session.quick ? 'toLobby' : 'toMenu';
  const leave = () => {
    if (inRoom && session.quick) { setLeaving(true); void session.leave().then(() => router.push('/', 'back', 'replace')); return; }
    if (!online) { router.push(told ? '/story' : inRoom ? '/lobby' : '/', 'back', 'replace'); return; }
    setLeaving(true); void session.leave();
  };
  const film = useCallback((shot: Shot | null) => engine.current?.film(shot), []);
  const talk = useCallback((on: boolean) => engine.current?.talk(on), []);
  const text = told ? STORY[values.lang][run.who][run.chapter]! : null;
  const sceneDone = () => {
    if (act === 'before') { setAct('fight'); return; }
    if (run.chapter + 1 >= CHAPTERS[run.who].length) { leave(); return; }
    choose(run.who, run.chapter + 1); setAct('before');
  };
  const again = (easier = false) => {
    if (online) { session.send('rematch'); return; }
    const next = easier ? LEVELS[Math.max(0, LEVELS.indexOf(level) - 1)]! : level;
    setLevel(next); setLost((n) => (easier ? 0 : n));
    (source.current as LocalSource).restart(next); setPaused(false);
  };
  const me = view?.players.find((p) => p.me); const mate = view?.players.find((p) => !p.me);
  return {
    t, mode, online, brawl, view, connection, visible, host, failed, ready, hud, callouts, combo, pressed, paused, leaving, over: over === true, me, mate, slot, options, character: told ? run.who : values.character ?? 'gael', rival: chapter?.rival ?? values.rival,
    chapter, beaten, sceneDone, scene: text && chapter && ready && act !== 'fight' ? { scenes: text[act], hero: run.who, chapter, number: run.chapter + 1, act, film, talk } : null, sceneKey: `${chapterKey}${act}`,
    canEase: told && lost >= HARD_LUCK && level !== 'easy', ease: () => again(true),
    steer, press, leave, exitLabel, pause: setPaused,
    askLeave: () => { if (online) notify.confirm(brawl ? 'confirmLeaveBrawl' : 'confirmForfeit', leave); else setPaused(true); },
    /** To the manuGames menu. Asks what the other exits ask; a room that waits for a rival would close too. */
    askHome: () => {
      const home = () => void goHome();
      if (online && !over) notify.confirm(brawl ? 'confirmLeaveBrawl' : 'confirmForfeit', home); else if (inRoom && !session.quick) notify.confirm('confirmLeave', home); else home();
    },
    again: () => again(),
    toLobby: () => session.send('lobby'),
    /** Training: what the rival does. The fight in progress goes on. */
    train: (patch: Partial<TrainingOptions>) => { Object.assign(training.current, patch); setOptions({ ...training.current }); },
  };
}
export type PlayVM = ReturnType<typeof usePlay>;
