import { sideOf } from '@fgmo/shared';
import { IonButton, IonContent, IonIcon, IonImg, IonPage, IonSpinner } from '@ionic/react';
import { arrowBack, checkmarkCircle, copyOutline, ellipseOutline, logoWhatsapp, image, play, refresh } from 'ionicons/icons';
import { BusyButton } from '../../../components/BusyButton';
import { ConnectionBadge } from '../../../components/ConnectionBadge';
import { Loader } from '../../../components/Loader';
import { VoiceControl, VoiceMark } from '../../../components/VoiceControl';
import { ROSTER, STAGE_ART } from '../../../game/roster';
import { useLobby, type LobbyVM } from './LobbyLogic';

function Seat({ vm, slot }: { vm: LobbyVM; slot: number }) {
  const { t } = vm;
  const p = vm.players.find((x) => x.slot === slot);
  const character = p && ROSTER[p.character];
  return (
    <article className={`seat seat-${sideOf(slot)}${p ? '' : ' seat-empty'}`} data-testid={`seat-${slot}`}>
      <div className="avatar" aria-hidden="true">{character && <img src={character.portrait} alt="" />}</div>
      <div className="seat-info">
        <h2>{p ? p.name : vm.brawl ? t('cpu') : `${t('player')} ${slot + 1}`}{p?.me && <small> ({t('you')})</small>}{p && p.wins > 0 && <small> · {p.wins} {t('winsShort')}</small>}{p && <> <VoiceMark p={p} /></>}</h2>
        {character && <p className="seat-character">{character.name}{p.me && <IonButton fill="clear" size="small" disabled={!vm.online || p.ready} onClick={vm.changeCharacter} data-testid="character-change">{t('changeCharacter')}</IonButton>}</p>}
        {!p && vm.brawl ? <span className="seat-wait">{t('freeSeat')}</span> : p ? <ConnectionBadge value={p.connection} latency={p.latency} /> : <span className="seat-wait"><IonSpinner name="dots" /> {t('waiting')}</span>}
      </div>
      {!p && vm.brawl && <IonButton size="small" fill="outline" disabled={!vm.online || vm.me?.ready !== false} onClick={() => vm.sit(slot)} data-testid={`sit-${slot}`}>{t('sitHere')}</IonButton>}
      {p && <div className={`seat-ready${p.ready ? ' is-ready' : ''}`} data-ready={p.ready}><span>{p.host ? t('host') : t('guest')}</span>{!vm.alone && <strong><IonIcon icon={p.ready ? checkmarkCircle : ellipseOutline} aria-hidden="true" /> {p.ready ? t('ready') : t('notReady')}</strong>}</div>}
    </article>
  );
}

/** The computer keeps the seat warm until somebody joins. */
function CpuSeat({ vm }: { vm: LobbyVM }) {
  const { t } = vm;
  return (
    <article className="seat seat-1 seat-cpu" data-testid="seat-cpu">
      <div className="avatar" aria-hidden="true"><img src={ROSTER[vm.rival].portrait} alt="" /></div>
      <div className="seat-info">
        <h2>{t('computer')}</h2>
        <p className="seat-character">{ROSTER[vm.rival].name}<IonButton fill="clear" size="small" onClick={vm.changeRival} data-testid="cpu-character">{t('changeCharacter')}</IonButton></p>
        <span className="seat-wait"><IonSpinner name="dots" /> {t('waiting')}</span>
      </div>
      <IonButton className="seat-level" fill="outline" size="small" aria-label={`${t('chooseLevel')}: ${t(`level_${vm.level}`)}`} onClick={vm.changeLevel} data-testid="cpu-level" data-level={vm.level}>{t(`level_${vm.level}`)}</IonButton>
    </article>
  );
}

function Invitation({ vm }: { vm: LobbyVM }) {
  const { t, invite } = vm;
  if (!invite) return <section className="panel invite"><Loader text={t('loading')} /></section>;
  if (invite.status !== 'open') {
    return (
      <section className="panel invite" data-testid="invite-closed">
        <p>{t(invite.status === 'expired' ? 'expired' : 'cancelled')}</p>
        <BusyButton icon={refresh} disabled={!vm.online} onClick={vm.newInvite} testId="invite-new">{t('newInvite')}</BusyButton>
      </section>
    );
  }
  return (
    <section className="panel invite">
      <div className="qr">{vm.qr ? <IonImg src={vm.qr} alt={t('scan')} data-testid="qr" /> : <IonSpinner name="crescent" />}</div>
      <div className="invite-info">
        <p className="muted">{t('code')}</p>
        <p className="code" data-testid="invite-code">{invite.code}</p>
        <p className="muted">{t('expiresIn')} <span className="num">{vm.expires}</span></p>
      </div>
      {vm.localOnly && <p className="local-note">{t('localhost')}</p>}
      <div className="btn-row">
        <BusyButton fill="outline" icon={copyOutline} onClick={vm.copy} testId="copy">{t('copy')}</BusyButton>
        <BusyButton color="success" icon={logoWhatsapp} onClick={vm.whatsapp}>{t('whatsapp')}</BusyButton>
      </div>
      <IonButton fill="clear" size="small" color="light" disabled={!vm.online} onClick={vm.cancelInvite} data-testid="invite-cancel">{t('cancelInvite')}</IonButton>
    </section>
  );
}

/** Where they will fight. Only the host can change it. */
function StageCard({ vm }: { vm: LobbyVM }) {
  const { t, stage, me } = vm;
  return (
    <section className="mission-card" data-testid="stage" data-stage={stage}>
      <img src={STAGE_ART[stage]} alt="" />
      <div><p className="muted">{t('stage')}</p><h2>{t(`stage_${stage}`)}</h2></div>
      {me?.host && <BusyButton size="small" fill="outline" icon={image} disabled={!vm.online} onClick={vm.changeStage} testId="change-stage">{t('changeCharacter')}</BusyButton>}
    </section>
  );
}

export function LobbyView() {
  const vm = useLobby();
  const { t, me } = vm;
  const slots = Array.from({ length: vm.size * 2 }, (_, i) => i);
  return (
    <IonPage>
      <IonContent className="arena">
        {!me ? <Loader text={t('reconnectingGame')} /> : (
          <div className={`screen lobby${me.host && !vm.full ? ' lobby-inviting' : ''}${vm.brawl ? ' lobby-brawl' : ''}`}>
            <header className="lobby-head">
              <BusyButton fill="clear" color="light" icon={arrowBack} busy={vm.leaving} onClick={vm.exit} testId="back">{t('back')}</BusyButton>
              <h1>{vm.brawl ? `${t('brawl')} · ${vm.size} ${t('against')} ${vm.size}` : t('lobby')}</h1>
            </header>
            <div className="seats">{vm.alone ? <><Seat vm={vm} slot={me.slot} /><CpuSeat vm={vm} /></> : slots.map((slot) => <Seat key={slot} vm={vm} slot={slot} />)}<StageCard vm={vm} />
              {/* Above the invitation, so a phone shows it without scrolling. */}
              {vm.alone && <div className="lobby-cpu">
                <BusyButton expand="block" size="large" icon={play} onClick={vm.fightCpu} testId="fight-cpu">{t('fightCpu')}</BusyButton>
                <p className="muted hint">{t('fightCpuHint')}</p>
              </div>}
            </div>
            {me.host && !vm.full && <Invitation vm={vm} />}
            <div className="lobby-actions">
              {!vm.brawl && <VoiceControl mate={vm.mate} disabled={!vm.online} />}
              {!vm.alone && <>
              <BusyButton expand="block" size="large" color={me.ready ? 'light' : 'success'} disabled={!vm.online} onClick={vm.toggleReady} testId="ready">{me.ready ? t('notYet') : t('imReady')}</BusyButton>
              {me.host && <BusyButton expand="block" size="large" icon={play} disabled={!vm.canStart || !vm.online} onClick={vm.start} testId="start">{t('start')}</BusyButton>}
              </>}
              {(vm.brawl || vm.players.length === 2) && <p className="muted hint">{!vm.canStart ? t(vm.brawl ? 'waitAllReady' : 'waitReady') : me.host ? '' : t('waitHost')}</p>}
              <BusyButton expand="block" fill="outline" busy={vm.leaving} onClick={vm.exit} testId="cancel">{me.host ? t('cancelSession') : t('leave')}</BusyButton>
            </div>
          </div>
        )}
      </IonContent>
    </IonPage>
  );
}
