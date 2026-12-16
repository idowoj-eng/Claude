import { play } from '../lib/sound';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  allowFraction?: boolean;
  allowDecimal?: boolean;
  allowMinus?: boolean;
  disabled?: boolean;
}

/** Large on-screen number pad, laid out like a phone (left to right, even in the Hebrew page). */
export function Keypad({ value, onChange, onSubmit, allowFraction, allowDecimal, allowMinus, disabled }: Props) {
  const press = (k: string) => {
    if (disabled) return;
    play('tap');
    if (k === '⌫') return onChange(value.slice(0, -1));
    if (k === '−') return onChange(value.startsWith('−') ? value.slice(1) : '−' + value);
    if (k === '/' && (value.includes('/') || !value || value === '−')) return;
    if (k === '.' && (value.split('/').pop()!.includes('.'))) return;
    if (value.replace(/[^\d]/g, '').length >= 7) return;
    onChange(value + k);
  };
  const extras = [allowMinus && '−', allowDecimal && '.', allowFraction && '/'].filter(Boolean) as string[];
  return (
    <div className="keypad" dir="ltr">
      {['7', '8', '9', '4', '5', '6', '1', '2', '3'].map((k) => (
        <button key={k} className="key" onClick={() => press(k)}>{k}</button>
      ))}
      <button className="key back" onClick={() => press('⌫')} aria-label="מחק">⌫</button>
      <button className="key" onClick={() => press('0')}>0</button>
      <button className="key ok" onClick={() => !disabled && value && onSubmit()} aria-label="בדוק" disabled={!value || disabled}>✔</button>
      {extras.length > 0 && (
        <div className="extras">
          {extras.map((k) => <button key={k} className="key extra" onClick={() => press(k)}>{k === '/' ? '▁/▁' : k}</button>)}
        </div>
      )}
    </div>
  );
}
