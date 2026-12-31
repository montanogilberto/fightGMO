import { IonButton, IonContent, IonIcon, IonPage, IonSegment, IonSegmentButton, IonLabel, IonSpinner, IonToggle } from '@ionic/react';
import { exitOutline, pause, play, refresh } from 'ionicons/icons';
import { RULES, moveOf, sideOf } from '@fgmo/shared';
import { useState } from 'react';
import { BusyButton } from '../../../components/BusyButton';
import { ConnectionBadge } from '../../../components/ConnectionBadge';
import { FullscreenButton } from '../../../components/FullscreenButton';
import { HomeButton } from '../../../components/HomeButton';
import { Loader } from '../../../components/Loader';
import { MoveTable } from '../../../components/MoveTable';
import { SceneView } from '../../../components/SceneView';
import { VoiceControl, VoiceMark } from '../../../components/VoiceControl';
import { platformPass } from '../../../utils/platform';
import { ROSTER } from '../../../game/roster';
import type { Dummy } from '../../../game/sources';
import { useMoveName } from '../../../i18n/moveNames';
import { usePlay, type PlayMode, type PlayVM } from './PlayLogic';
import { TouchControls } from './TouchControls';

const SIDES = [0, 1] as const;
const playerAt = (vm: PlayVM, slot: number) => vm.view?.players.find((p) => p.slot === slot);
const characterAt = (vm: PlayVM, side: number) => (vm.brawl ? vm.hud!.p[side]!.c : vm.online ? playerAt(vm, side)?.character ?? 'gael' : side === 0 ? vm.character : vm.rival);
const isEcho = (vm: PlayVM, side: number) => side === 1 && vm.chapter !== null && vm.chapter.as !== 'cousin';
function nameAt(vm: PlayVM, side: number): string {
  // The computer covers for whoever is away.
  if (vm.brawl) { const p = playerAt(vm, side); return p?.connection === 'CONNECTED' ? p.name : `${p?.name ?? ROSTER[characterAt(vm, side)].short} · ${vm.t('cpu')}`; }
  if (isEcho(vm, side)) return vm.chapter!.as === 'nebula' ? vm.t('who_nebula') : `${vm.t('echo')} ${ROSTER[vm.rival].short}`;
  if (vm.online) return playerAt(vm, side)?.name ?? '';
  return side === 0 ? ROSTER[vm.character].short : `${ROSTER[vm.rival].short}${vm.mode === 'versus' ? ` · ${vm.t('cpu')}` : ''}`;
}

/** Brawl: the rest of a side, in small. */
function Team({ vm, side }: { vm: PlayVM; side: 0 | 1 }) {
  const { hud } = vm;
  return (
    <ul className="team" data-testid={`team-${side}`}>
      {hud!.p.map((f, slot) => sideOf(slot) === side && slot !== hud!.front[side] && (
        <li key={slot} className={f.hp > 0 ? '' : 'is-out'} data-hp={f.hp}><span>{nameAt(vm, slot)}</span><div><i style={{ transform: `scaleX(${f.hp / RULES.hp})` }} /></div></li>
      ))}
    </ul>
  );
}

function Side({ vm, side }: { vm: PlayVM; side: 0 | 1 }) {
  const { t, hud } = vm;
  const slot = hud!.front[side];
  const f = hud!.p[slot]!;
  const p = vm.online ? playerAt(vm, slot) : undefined;
  return (
    <section className={`side side-${side}${f.rage ? ' has-rage' : ''}${isEcho(vm, side) ? ' is-echo' : ''}`} data-testid={`hud-${side}`} data-hp={f.hp} data-wins={hud!.wins[side]}>
      <img src={ROSTER[characterAt(vm, slot)].portrait} alt="" />
      <div className="side-bars">
        <div className="health" role="progressbar" aria-label={nameAt(vm, slot)} aria-valuemin={0} aria-valuemax={RULES.hp} aria-valuenow={f.hp}>
          {/* Another fighter, another bar: it must not slide from one to the other. */}
          <i key={slot} className="health-lost" style={{ transform: `scaleX(${f.hp / RULES.hp})` }} /><i className="health-now" style={{ transform: `scaleX(${f.hp / RULES.hp})` }} />
        </div>
        <div className="side-row">
          <strong className="side-name">{nameAt(vm, slot)}</strong>{p && <VoiceMark p={p} />}
          {f.rage && <b className="rage">{t('rage')}</b>}
          <span className="pips" aria-label={`${hud!.wins[side]}`}>{Array.from({ length: hud!.need }, (_, i) => <i key={i} className={i < hud!.wins[side] ? 'is-won' : ''} />)}</span>
        </div>
        <div className={`heat${f.heat > 0 ? ' is-on' : f.heatUsed ? ' is-spent' : ''}`}><span>{t('heat')}</span><div><i style={{ transform: `scaleX(${f.heat > 0 ? f.heat : f.heatUsed ? 0 : 1})` }} /></div></div>
        <div className={`heat ki${f.sup > 0 ? ' is-super' : f.ki >= RULES.ki ? ' is-full' : ''}`} data-testid={`ki-${side}`} data-ki={f.ki}><span>{t(f.sup > 0 ? 'super' : 'ki')}</span><div><i style={{ transform: `scaleX(${f.ki / RULES.ki})` }} /></div></div>
        {p && p.connection !== 'CONNECTED' && <ConnectionBadge value={p.connection} />}
        {vm.brawl && <Team vm={vm} side={side} />}
      </div>
    </section>
  );
}

function Banner({ vm }: { vm: PlayVM }) {
  const { t, hud } = vm;
  const b = hud?.banner;
  if (!b || vm.over) return null;
  const winner = b.kind === 'winner' ? (vm.brawl ? t(b.who === 0 ? 'teamBlue' : 'teamRed') : vm.mode !== 'versus' ? nameAt(vm, b.who as 0 | 1) : ROSTER[characterAt(vm, b.who as 0 | 1)].short) : '';
  const text = b.kind === 'round' ? (hud.last ? t('lastRound') : `${t('round')} ${hud.round}`) : b.kind === 'fight' ? t('fight') : b.kind === 'ko' ? t('ko') : b.kind === 'double' ? t('doubleKo') : b.kind === 'time' ? t('timeOver') : b.kind === 'perfect' ? t('perfect') : `${winner} ${t('wins')}`;
  return <p key={`${b.kind}${hud.round}`} className={`banner banner-${b.kind}`} role="status" data-testid="banner" data-kind={b.kind}>{text}</p>;
}

function Notice({ vm }: { vm: PlayVM }) {
  const { t, view, connection } = vm;
  if (!vm.online || !view) return null;
  if (connection !== 'CONNECTED') return <div className="notice" role="alert" data-testid="notice-reconnecting"><IonSpinner name="crescent" /><h2>{t('suspended')}</h2><p>{t('meLost')}</p></div>;
  if (view.phase === 'loading') return vm.ready ? <div className="notice" role="status" data-testid="notice-loading"><IonSpinner name="crescent" /><p>{t(vm.brawl ? 'waitOthers' : 'waitMate')}</p></div> : null;
  if (view.phase === 'suspended') return <div className="notice" role="alert" data-testid="notice-suspended"><IonSpinner name="crescent" /><h2>{t('suspended')}</h2><p>{t('peerLost')} <b>{view.countdown} s</b></p></div>;
  if (view.phase === 'resuming') return <div className="notice" role="status"><h2>{t('resuming')}</h2><p className="count">{view.countdown}</p></div>;
  return null;
}

/** Training: what the last hit did, and what is being pressed. */
function Lab({ vm }: { vm: PlayVM }) {
  const { t, hud } = vm;
  const name = useMoveName();
  const d = hud?.data;
  const m = d && moveOf(characterAt(vm, d.by as 0 | 1), d.move);
  return (
    <>
      <ol className="inputs" aria-hidden="true">{vm.pressed.map((r) => <li key={r.id}><b>{r.dir}</b><span>{r.buttons}</span><small>{r.frames}</small></li>)}</ol>
      <section className="lab" data-testid="frame-data">
        <h2>{t('frameData')}</h2>
        {d && m ? <dl>
          <div><dt>{name(m)}</dt><dd>{t(`h_${m.h}`)}</dd></div>
          <div><dt>{t('startup')}</dt><dd>{m.i}</dd></div>
          <div><dt>{t('mv_damage')}</dt><dd>{d.dmg}</dd></div>
          <div><dt>{t('result')}</dt><dd>{t(`result_${d.result}`)}</dd></div>
          <div><dt>{t('advantage')}</dt><dd className={d.adv === null ? '' : d.adv <= -10 ? 'is-bad' : d.adv > 0 ? 'is-good' : ''} data-testid="advantage">{d.adv === null ? t('knock') : `${d.adv > 0 ? '+' : ''}${d.adv}`}{d.adv !== null && d.adv <= -10 && ` ${t('punishable')}`}</dd></div>
        </dl> : <p className="muted">—</p>}
      </section>
    </>
  );
}

function Pause({ vm }: { vm: PlayVM }) {
  const { t } = vm;
  const [moves, setMoves] = useState(false);
  if (!vm.paused || vm.over) return null;
  return (
    <div className="cover" data-testid="pause">
      <div className={`panel${moves ? ' is-wide' : ''}`}>
        <h1>{t(moves ? 'moves' : 'pause')}</h1>
        {moves ? <><MoveTable who={vm.character} /><IonButton expand="block" onClick={() => setMoves(false)}>{t('back')}</IonButton></> : <>
          {vm.mode === 'training' && <div className="lab-options">
            <p className="muted">{t('dummy')}</p>
            <IonSegment value={vm.options.dummy} onIonChange={(e) => vm.train({ dummy: e.detail.value as Dummy })}>
              {(['stand', 'crouch', 'guard', 'cpu'] as const).map((d) => <IonSegmentButton key={d} value={d} data-testid={`dummy-${d}`}><IonLabel>{t(`dummy_${d}`)}</IonLabel></IonSegmentButton>)}
            </IonSegment>
            <IonToggle checked={vm.options.rage} onIonChange={(e) => vm.train({ rage: e.detail.checked })}>{t('alwaysRage')}</IonToggle>
          </div>}
          <BusyButton expand="block" size="large" icon={play} onClick={() => vm.pause(false)} testId="resume">{t('resume')}</BusyButton>
          <BusyButton expand="block" fill="outline" icon={refresh} onClick={vm.again}>{t('restart')}</BusyButton>
          <BusyButton expand="block" fill="outline" onClick={() => setMoves(true)}>{t('moves')}</BusyButton>
          <div className="exits">
            <BusyButton expand="block" fill="outline" busy={vm.leaving} onClick={vm.leave} testId="to-menu">{t(vm.exitLabel)}</BusyButton>
            <HomeButton expand="block" fill="outline" disabled={vm.leaving} onPress={vm.askHome} />
          </div>
          <p className="muted keys">{t('keys')}</p>
        </>}
      </div>
    </div>
  );
}

function Result({ vm }: { vm: PlayVM }) {
  const { t, view, hud, me, mate } = vm;
  // A chapter that is won goes on with its scene.
  if (!vm.over || vm.beaten) return null;
  const winner = vm.online ? view!.winner : (hud!.wins[0] > hud!.wins[1] ? 0 : 1);
  const mine = sideOf(vm.slot);
  const won = winner === mine;
  const waiting = vm.online && me?.ready === true;
  const alone = vm.online && !vm.brawl && (!mate || mate.connection === 'DISCONNECTED');
  return (
    <div className="cover cover-result" data-testid="result" data-won={won}>
      <div className="panel">
        <h1>{t(won ? 'victory' : 'defeat')}</h1>
        {vm.online && view!.forfeit ? <p className="muted">{t('forfeitWin')}</p> : hud && <p className="final num">{hud.wins[mine]} – {hud.wins[mine === 0 ? 1 : 0]}</p>}
        {vm.online && !vm.brawl && !alone && mate?.ready && !waiting && <p className="muted" role="status">{t('rivalWantsMore')}</p>}
        {!alone && <BusyButton expand="block" size="large" icon={refresh} busy={waiting} disabled={vm.leaving} onClick={vm.again} testId="again">{t(waiting ? (vm.brawl ? 'waitOthers' : 'waitRematch') : vm.chapter ? 'retry' : 'again')}</BusyButton>}
        {vm.canEase && <BusyButton expand="block" fill="outline" onClick={vm.ease} testId="easier">{t('easier')}</BusyButton>}
        {vm.online && <BusyButton expand="block" size={alone ? 'large' : 'default'} fill={alone ? 'solid' : 'outline'} disabled={vm.leaving} onClick={vm.toLobby} testId="to-lobby">{t('toLobby')}</BusyButton>}
        <div className="exits">
          <BusyButton expand="block" fill="outline" busy={vm.leaving} onClick={vm.leave} testId="to-menu">{t(vm.exitLabel)}</BusyButton>
          <HomeButton expand="block" fill="outline" disabled={vm.leaving} onPress={vm.askHome} />
        </div>
      </div>
    </div>
  );
}

export function PlayView({ mode }: { mode: PlayMode }) {
  const vm = usePlay(mode);
  const { t, hud, combo } = vm;
  return (
    <IonPage>
      <IonContent scrollY={false} className="play">
        <div className="stage" ref={vm.host} />
        {vm.failed ? <div className="notice"><p>{t('noWebgl')}</p><IonButton onClick={vm.leave}>{t('toMenu')}</IonButton></div>
          : vm.online && !vm.view ? <Loader text={t('reconnectingGame')} /> : !hud && <div className="fight-loader"><Loader text={t('loadingFight')} /></div>}
        {hud && (
          <div className="hud">
            <header>
              <Side vm={vm} side={0} />
              <p className={`clock num${hud.seconds >= 0 && hud.seconds <= 10 ? ' is-short' : ''}`} data-testid="clock">{hud.seconds < 0 ? '∞' : hud.seconds}</p>
              <Side vm={vm} side={1} />
            </header>
            {SIDES.map((side) => (
              <div key={side} className={`calls calls-${side}`} aria-live="off">
                {combo?.side === side && <p className="combo" data-testid="combo" data-hits={combo.hits}><b>{combo.hits}</b> {t('hits')} <small>{combo.dmg} {t('damage')}</small></p>}
                {vm.callouts.filter((c) => c.side === side).map((c) => <p key={c.id} className={`call call-${c.say}`}>{t(`say_${c.say}`)}</p>)}
              </div>
            ))}
            {vm.mode === 'training' && <Lab vm={vm} />}
            {hud.grabbed && <p className="escape" role="alert">{t('escape')}</p>}
            {hud.out && <p className="escape is-out" role="status" data-testid="out">{t('youAreOut')}</p>}
            <Banner vm={vm} />
            {/* Before the other buttons: its zones must not cover them. */}
            <TouchControls vm={vm} />
            <div className="tools" onMouseDown={(e) => e.preventDefault()}>
              <IonButton fill="clear" color="light" aria-label={t(vm.online ? 'leave' : 'pause')} onClick={vm.askLeave} data-testid="exit"><IonIcon slot="icon-only" icon={vm.online ? exitOutline : pause} /></IonButton>
              {vm.online && <HomeButton compact data-testid="exit-home" fill="clear" color="light" onPress={vm.askHome} />}
              {vm.online && !vm.brawl && <VoiceControl mate={vm.mate} compact active={vm.visible} disabled={vm.connection !== 'CONNECTED'} />}
            </div>
            <FullscreenButton />
            <p className="rotate">{t('rotate')}</p>
            {hud.phase === 'intro' && hud.round === 1 && <p className="key-hint">{t(vm.brawl ? 'keysBrawl' : vm.online ? 'keysOnline' : 'keys')}{vm.online && !vm.brawl && !platformPass() && ` · ${t('keyVoice')}`}</p>}
            <Notice vm={vm} />
            <Pause vm={vm} />
            <Result vm={vm} />
          </div>
        )}
        {vm.visible && !vm.failed && vm.scene && <SceneView key={vm.sceneKey} {...vm.scene} onDone={vm.sceneDone} />}
      </IonContent>
    </IonPage>
  );
}
