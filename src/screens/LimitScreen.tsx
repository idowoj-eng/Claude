import { Monster } from '../monsters/Monster';
import { SpeakButton } from '../ui/SpeakButton';

/** Daily time is up. A parent can add time from here (with the PIN). */
export function LimitScreen({ avatar, onParent, onSwitch }: { avatar: string; onParent: () => void; onSwitch: () => void }) {
  return (
    <div className="screen limit">
      <Monster species={avatar} size={200} mood="sleep" className="bob" />
      <div className="big-emoji">🌙 💤</div>
      <div className="instruction"><SpeakButton text="נגמר הזמן להיום. נתראה מחר!" big /><span>נגמר הזמן להיום. נתראה מחר!</span></div>
      <div className="row">
        <button className="btn big" onClick={onSwitch} aria-label="החלפת שחקן">👥</button>
        <button className="btn big" onClick={onParent} aria-label="אזור הורים">⚙️</button>
      </div>
    </div>
  );
}
