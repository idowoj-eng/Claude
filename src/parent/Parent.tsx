import { useState } from 'react';
import { useStore } from '../state/store';
import { PinGate } from './PinGate';
import { Report } from './Report';
import { LevelControl } from './LevelControl';
import { Settings } from './Settings';

type Tab = 'report' | 'topics' | 'settings';

/** Parent area (behind the PIN): report, topics and settings. */
export function Parent({ onExit }: { onExit: () => void }) {
  const [ok, setOk] = useState(false);
  const profiles = useStore((s) => s.profiles);
  const currentId = useStore((s) => s.currentId);
  const [kid, setKid] = useState(currentId ?? profiles[0]?.id);
  const [tab, setTab] = useState<Tab>('report');
  if (!ok) return <PinGate onOk={() => setOk(true)} onCancel={onExit} />;
  const p = profiles.find((x) => x.id === kid) ?? profiles[0];

  return (
    <div className="screen parent">
      <div className="topbar">
        <button className="btn icon" onClick={onExit} aria-label="יציאה">✖</button>
        <div className="topbar-mid tabs">
          <button className={tab === 'report' ? 'on' : ''} onClick={() => setTab('report')}>📊 התקדמות</button>
          <button className={tab === 'topics' ? 'on' : ''} onClick={() => setTab('topics')}>📚 נושאים</button>
          <button className={tab === 'settings' ? 'on' : ''} onClick={() => setTab('settings')}>⚙️ הגדרות</button>
        </div>
        <span />
      </div>
      {tab !== 'settings' && profiles.length > 1 && (
        <div className="kid-tabs">
          {profiles.map((x) => <button key={x.id} className={x.id === p?.id ? 'on' : ''} onClick={() => setKid(x.id)}>{x.name}</button>)}
        </div>
      )}
      <div className="parent-body">
        {tab === 'settings' ? <Settings /> : !p ? <p>עדיין אין ילדים. הוסיפו ילד במסך הפתיחה.</p> : tab === 'report' ? <Report p={p} /> : <LevelControl p={p} />}
      </div>
    </div>
  );
}
