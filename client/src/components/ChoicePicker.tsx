import { useId } from 'react';
import './CharacterPicker.css';

/** Cards with a name and maybe a picture; one is always chosen. */
export function ChoicePicker<V extends string>({ label, value, options, disabled, testId, onChange }: {
  label: string; value: V; options: readonly { value: V; name: string; image?: string }[]; disabled?: boolean; /** Each card gets `<testId>-<value>`. */ testId: string; onChange: (v: V) => void;
}) {
  const name = useId();
  return (
    <fieldset className="picker picker-choices" disabled={disabled}>
      <legend>{label}</legend>
      <div className="picker-options">
        {options.map((o) => (
          <label key={o.value} className="picker-option" data-testid={`${testId}-${o.value}`}>
            <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} />
            {o.image && <img src={o.image} alt="" />}
            <span>{o.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
