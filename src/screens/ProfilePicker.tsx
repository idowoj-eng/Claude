import { useState } from 'react';
import { useStore } from '../state/store';
import { Monster } from '../monsters/Monster';
import { STARTERS } from '../monsters/species';
import { play } from '../lib/sound';
import { SpeakButton } from '../ui/SpeakButton';
import { InAppBanner } from '../ui/SaveNotices';

/** Who is playing? Big monster avatars; "+" to add a child. */
export function ProfilePicker({ onParent }: { onParent: () => void }) {
  const profiles = useStore((s) => s.profiles);
  const select = useStore((s) => s.selectProfile);
  const add = useStore((s) => s.addProfile);
  const [creating, setCreating] = useState(profiles.length === 0);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(STARTERS[0]);

  if (creating) {
    return (
      <div className="screen picker">
        <InAppBanner />
        <h1 className="title">מפלצות החשבון</h1>
        <div className="instruction"><SpeakButton text="בחרו מפלצת וכתבו שם" /><span>בחרו מפלצת וכתבו שם</span></div>
        <div className="starters">
          {STARTERS.map((s) => (
            <button key={s} className={`starter ${avatar === s ? 'selected' : ''}`} onClick={() => { play('tap'); setAvatar(s); }}>
              <Monster species={s} size={110} />
            </button>
          ))}
        </div>
        <input className="name-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="שם" maxLength={16} />
        <div className="row">
          {profiles.length > 0 && <button className="btn big" onClick={() => setCreating(false)} aria-label="ביטול">✖</button>}
          <button className="btn big go" disabled={!name.trim()} onClick={() => { play('win'); add(name.trim(), avatar); }} aria-label="יצירה">✔</button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen picker">
      <InAppBanner />
      <h1 className="title">מפלצות החשבון</h1>
      <div className="profiles">
        {profiles.map((p) => (
          <button key={p.id} className="profile-card" onClick={() => { play('tap'); select(p.id); }}>
            <Monster species={p.avatar} size={120} />
            <span className="pname">{p.name}</span>
          </button>
        ))}
        <button className="profile-card add" onClick={() => setCreating(true)} aria-label="ילד חדש">＋</button>
      </div>
      <button className="btn icon parent-btn" onClick={onParent} aria-label="אזור הורים">⚙️</button>
    </div>
  );
}
