import { useState } from 'react';
import { useStore } from '../state/store';
import { hashPin } from '../lib/hash';
import { Keypad } from '../ui/Keypad';

/** Parent lock. First visit sets a 4-digit PIN (entered twice); later visits ask for it. */
export function PinGate({ onOk, onCancel }: { onOk: () => void; onCancel: () => void }) {
  const pinHash = useStore((s) => s.settings.pinHash);
  const setSettings = useStore((s) => s.setSettings);
  const [pin, setPin] = useState('');
  const [first, setFirst] = useState<string | null>(null);
  const [error, setError] = useState('');
  const setting = !pinHash;

  const submit = () => {
    if (pin.length !== 4) return setError('הקוד צריך להיות 4 ספרות');
    if (!setting) {
      if (hashPin(pin) === pinHash) return onOk();
      setPin('');
      return setError('קוד שגוי');
    }
    if (first === null) { setFirst(pin); setPin(''); setError(''); return; }
    if (first !== pin) { setFirst(null); setPin(''); return setError('הקודים לא תואמים, נסו שוב'); }
    setSettings({ pinHash: hashPin(pin) });
    onOk();
  };

  return (
    <div className="screen pin">
      <div className="topbar"><button className="btn icon" onClick={onCancel} aria-label="חזרה">✖</button><div className="topbar-mid">אזור הורים</div><span /></div>
      <p className="pin-title">{setting ? (first === null ? 'בחרו קוד הורים בן 4 ספרות' : 'הקלידו את הקוד שוב לאישור') : 'הקלידו את קוד ההורים'}</p>
      <div className="pin-dots" dir="ltr">{[0, 1, 2, 3].map((i) => <span key={i} className={i < pin.length ? 'on' : ''} />)}</div>
      {error && <p className="error">{error}</p>}
      <Keypad value={pin} onChange={(v) => setPin(v.slice(0, 4))} onSubmit={submit} />
      {setting && <p className="note">שמרו את הקוד במקום בטוח. אם שוכחים אותו, אפשר לאפס אותו רק דרך ניקוי נתוני האתר בדפדפן (זה מוחק גם את ההתקדמות, אלא אם נשמר גיבוי).</p>}
    </div>
  );
}
