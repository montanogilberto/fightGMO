import { CHARACTERS, HATS, PATTERNS, parseSkin } from '@fgmo/shared';
import { IonButton, IonContent, IonPage } from '@ionic/react';
import { add, arrowBack, checkmark, shuffle, trash } from 'ionicons/icons';
import type { CSSProperties } from 'react';
import { BusyButton } from '../../../components/BusyButton';
import { ChoicePicker } from '../../../components/ChoicePicker';
import { Loader } from '../../../components/Loader';
import { ROSTER } from '../../../game/roster';
import type { StringKey } from '../../../i18n/strings';
import { COLORS, useSkins, type SkinsVM } from './SkinsLogic';

function ColorPicker({ vm, label, value, id, onChange }: { vm: SkinsVM; label: StringKey; value: string; id: string; onChange: (c: string) => void }) {
  const { t } = vm;
  return (
    <fieldset className="picker" data-testid={`color-${id}`}>
      <legend>{t(label)}</legend>
      <div className="swatches">
        {COLORS.map((c) => <button key={c} type="button" className="swatch" style={{ background: `#${c}` }} aria-label={`#${c}`} aria-pressed={c === value} onClick={() => onChange(c)} />)}
        <label className={`swatch swatch-any${(COLORS as readonly string[]).includes(value) ? '' : ' is-on'}`} title={t('skinAnyColor')}>
          <input type="color" id={`skin-${id}`} aria-label={`${t(label)}: ${t('skinAnyColor')}`} value={`#${value}`} onChange={(e) => onChange(e.target.value.slice(1).toLowerCase())} />
        </label>
      </div>
    </fieldset>
  );
}

function Wardrobe({ vm }: { vm: SkinsVM }) {
  const { t } = vm;
  const item = (code: string) => {
    const s = parseSkin(code);
    return (
      <button key={code} type="button" className="skin-chip" data-testid="skin-chip" data-code={code} aria-pressed={code === vm.code} aria-label={s ? `${t(`pattern_${s.pattern}`)}, ${t(`hat_${s.hat}`)}` : t('skinOriginal')} onClick={() => vm.wear(code)}
        style={s ? { '--a': `#${s.main}`, '--b': `#${s.accent}`, '--c': `#${s.hatColor}` } as CSSProperties : undefined}>
        {!s && <span>{t('skinOriginal')}</span>}{code === vm.skin && <small>{t('skinWorn')}</small>}
      </button>
    );
  };
  return (
    <section className="wardrobe" aria-label={t('mySkins')}>
      <h2>{t('mySkins')}</h2>
      <div className="skin-chips">{item('')}{vm.skins.map(item)}</div>
    </section>
  );
}

export function SkinsView() {
  const vm = useSkins();
  const { t, draft } = vm;
  return (
    <IonPage>
      <IonContent className="arena">
        <div className="screen skins">
          <header><IonButton fill="clear" color="light" onClick={vm.back} data-testid="skins-back">{t('back')}</IonButton><h1>{t('skins')}</h1></header>
          <div className="skins-stage">
            <div className="skins-preview" ref={vm.host} role="img" aria-label={ROSTER[vm.character].name} data-testid="skins-preview" data-status={vm.status} />
            {vm.status === 'loading' && <Loader text={t('loading')} />}
            {vm.status === 'failed' && <p className="muted center-loader">{t('skinNoPreview')}</p>}
            <div className="skins-who" role="group" aria-label={t('chooseCharacter')}>
              {CHARACTERS.map((c) => <button key={c} type="button" aria-pressed={c === vm.character} aria-label={ROSTER[c].name} onClick={() => vm.setCharacter(c)} data-testid={`skins-${c}`}><img src={ROSTER[c].portrait} alt="" /></button>)}
            </div>
          </div>
          <div className="skins-tools">
            <Wardrobe vm={vm} />
            {!draft ? <BusyButton size="large" icon={add} onClick={vm.create} testId="skin-create">{t('skinCreate')}</BusyButton> : <>
              <ColorPicker vm={vm} id="main" label="skinMain" value={draft.main} onChange={(main) => vm.change({ main })} />
              <ChoicePicker label={t('skinPattern')} testId="pattern" value={draft.pattern} onChange={(pattern) => vm.change({ pattern })} options={PATTERNS.map((value) => ({ value, name: t(`pattern_${value}`) }))} />
              {draft.pattern !== 'plain' && <ColorPicker vm={vm} id="accent" label="skinAccent" value={draft.accent} onChange={(accent) => vm.change({ accent })} />}
              <ChoicePicker label={t('skinHat')} testId="hat" value={draft.hat} onChange={(hat) => vm.change({ hat })} options={HATS.map((value) => ({ value, name: t(`hat_${value}`) }))} />
              {draft.hat !== 'none' && <ColorPicker vm={vm} id="hat" label="skinHatColor" value={draft.hatColor} onChange={(hatColor) => vm.change({ hatColor })} />}
              <p className="muted">{t('skinVest')}</p>
              {vm.full && <p className="muted" role="status">{t('skinsFull')}</p>}
              <div className="skins-actions">
                <BusyButton fill="outline" icon={shuffle} onClick={vm.surprise} testId="skin-surprise">{t('skinSurprise')}</BusyButton>
                {vm.saved && <BusyButton fill="outline" color="danger" icon={trash} onClick={vm.remove} testId="skin-delete">{t('skinDelete')}</BusyButton>}
                <BusyButton icon={vm.saved && vm.skin === vm.code ? checkmark : add} disabled={vm.full || (vm.saved && vm.skin === vm.code)} onClick={vm.save} testId="skin-save">{t(vm.saved && vm.skin === vm.code ? 'skinWorn' : 'skinSave')}</BusyButton>
              </div>
            </>}
            <BusyButton fill="clear" color="light" icon={arrowBack} onClick={vm.back}>{t('toMenu')}</BusyButton>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
}
