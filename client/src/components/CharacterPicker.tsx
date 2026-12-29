import { useId } from 'react';
import { CHARACTERS, type CharacterId } from '@fgmo/shared';
import { ROSTER } from '../game/roster';
import { settings } from '../utils/settings';
import { useStore } from '../utils/store';
import './CharacterPicker.css';

/** Pictures of the fighters; one is always chosen. `among`: only some of them. */
export function CharacterPicker<C extends CharacterId = CharacterId>({ label, value, among = CHARACTERS as readonly C[], disabled, onChange }: { label: string; value: C; among?: readonly C[]; disabled?: boolean; onChange: (c: C) => void }) {
  const name = useId();
  const { lang } = useStore(settings);
  return (
    <fieldset className="picker" disabled={disabled}>
      <legend>{label}</legend>
      <div className="picker-options">
        {among.map((id) => (
          <label key={id} className="picker-option" data-testid={`character-${id}`}>
            <input type="radio" name={name} value={id} checked={id === value} onChange={() => onChange(id)} />
            <img src={ROSTER[id].portrait} alt="" />
            <span>{ROSTER[id].name}<small>{ROSTER[id].style[lang]}</small></span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
