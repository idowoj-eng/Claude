import { useEffect, useState } from 'react';
import { Monster } from '../monsters/Monster';
import { SpeakButton } from '../ui/SpeakButton';
import { speak } from '../lib/speech';

const WAIT = 60;

/** Friendly break: a monster stretches for a minute, then he can keep playing. */
export function BreakOverlay({ avatar, onDone }: { avatar: string; onDone: () => void }) {
  const [left, setLeft] = useState(WAIT);
  useEffect(() => { speak('זמן להפסקה! בואו נקום, נשתה מים ונתמתח'); }, []);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return (
    <div className="overlay break">
      <div className="stretch"><Monster species={avatar} size={180} /></div>
      <div className="break-icons">🧍‍♂️ 💧 🤸</div>
      <div className="instruction"><SpeakButton text="זמן להפסקה! בואו נקום, נשתה מים ונתמתח" big /><span>זמן להפסקה!</span></div>
      {left > 0 ? <div className="countdown">{left}</div> : <button className="btn huge go" onClick={onDone} aria-label="המשך">▶</button>}
    </div>
  );
}
