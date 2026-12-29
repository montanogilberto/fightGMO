import { BTN, moveOf } from '@fgmo/shared';
import { useEffect, useRef, type PointerEvent } from 'react';
import type { PlayVM } from './PlayLogic';
import { Stick } from './Stick';

const { b1, b2, b3, b4, up, down, swap } = BTN;

/** What each power costs: the same for everyone. */
const [BLAST, BEAM] = [moveOf('gael', 'blast').ki, moveOf('gael', 'beam').ki];

/** Virtual stick and buttons; each finger is tracked separately. Shown only on touch screens (CSS). */
export function TouchControls({ vm }: { vm: PlayVM }) {
  const { t } = vm;
  // The browser takes a sliding finger for scrolling and cancels it. React's own touch listeners can't prevent that.
  const pads = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = pads.current;
    const keep = (e: TouchEvent) => e.preventDefault();
    el?.addEventListener('touchstart', keep, { passive: false });
    return () => el?.removeEventListener('touchstart', keep);
  }, []);
  const pad = (name: string, label: string, btn: number, className = '') => (
    <button type="button" className={`pad ${className}`} aria-label={name} data-testid={`pad-${label}`}
      onPointerDown={(e: PointerEvent<HTMLButtonElement>) => { e.preventDefault(); vm.press(btn, true); e.currentTarget.classList.add('is-down'); }}
      onPointerUp={(e) => { vm.press(btn, false); e.currentTarget.classList.remove('is-down'); }}
      onPointerCancel={(e) => { vm.press(btn, false); e.currentTarget.classList.remove('is-down'); }}
      onPointerLeave={(e) => { vm.press(btn, false); e.currentTarget.classList.remove('is-down'); }}>{label}</button>
  );
  const me = vm.hud?.p[vm.slot];
  return (
    <div className="touch">
      <Stick className="stick" radius={52} onMove={vm.steer} />
      <div className="pads" ref={pads}>
        <div className="pads-extra">
          {pad(t('btn_ki'), t('btn_ki'), b3 | b4, 'pad-ki')}
          {pad(t('btn_blast'), t('btn_blast'), b3 | b4 | down, `pad-ki${(me?.ki ?? 0) < BLAST ? ' is-out' : ''}`)}
          {pad(t('btn_beam'), t('btn_beam'), b3 | b4 | up, `pad-ki${(me?.ki ?? 0) < BEAM ? ' is-out' : ''}`)}
          {vm.brawl && pad(t('btn_swap'), t('btn_swap'), swap)}
          {pad(t('btn_throw'), t('btn_throw'), b1 | b3)}
          {(!me?.heatUsed || me.heat > 0) && pad(t('btn_heat'), t('btn_heat'), b2 | b3, 'pad-heat')}
          {me?.rage && pad(t('btn_rage'), t('btn_rage'), b1 | b2 | down, 'pad-rage')}
        </div>
        <div className="pads-limbs">{pad('1', '1', b1, 'pad-1')}{pad('2', '2', b2, 'pad-2')}{pad('3', '3', b3, 'pad-3')}{pad('4', '4', b4, 'pad-4')}</div>
      </div>
    </div>
  );
}
