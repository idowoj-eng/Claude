import { useCurrent } from '../state/store';
import { Monster } from '../monsters/Monster';

/** Back button, the player's avatar and coins. */
export function TopBar({ onBack, children }: { onBack?: () => void; children?: React.ReactNode }) {
  const p = useCurrent();
  return (
    <div className="topbar">
      {onBack ? <button className="btn icon" onClick={onBack} aria-label="חזרה">🏠</button> : <span />}
      <div className="topbar-mid">{children}</div>
      {p && (
        <div className="who">
          <span className="coins">🪙 {p.coins}</span>
          <Monster species={p.avatar} size={44} />
        </div>
      )}
    </div>
  );
}
