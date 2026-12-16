import { useRef, useState } from 'react';
import { exportData, useStore } from '../state/store';
import { today } from '../lib/date';
import { hashPin } from '../lib/hash';

/** Time limits, sound, children, backup and PIN. */
export function Settings() {
  const s = useStore();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [newPin, setNewPin] = useState('');

  const download = () => {
    const blob = new Blob([exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `math-monsters-backup-${today()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg('קובץ הגיבוי נשמר בתיקיית ההורדות.');
  };

  const upload = async (f: File) => {
    try {
      const ok = s.importData(JSON.parse(await f.text()));
      setMsg(ok ? 'הגיבוי שוחזר בהצלחה.' : 'הקובץ אינו גיבוי של מפלצות החשבון.');
    } catch {
      setMsg('לא ניתן לקרוא את הקובץ.');
    }
  };

  return (
    <div className="settings">
      <section>
        <h3>⏰ זמן משחק</h3>
        <label>מגבלה יומית (לכל ילד):
          <select value={s.settings.dailyLimitMin} onChange={(e) => s.setSettings({ dailyLimitMin: Number(e.target.value) })}>
            <option value={0}>ללא מגבלה</option>
            {[15, 20, 30, 45, 60, 75, 90, 120].map((m) => <option key={m} value={m}>{m} דקות</option>)}
          </select>
        </label>
        <label>הצעה להפסקה כל:
          <select value={s.settings.breakEveryMin} onChange={(e) => s.setSettings({ breakEveryMin: Number(e.target.value) })}>
            <option value={0}>אף פעם</option>
            {[10, 15, 20, 30, 45].map((m) => <option key={m} value={m}>{m} דקות</option>)}
          </select>
        </label>
        {s.settings.dailyLimitMin > 0 && (
          <div className="extra-time">
            <span>תוספת זמן להיום:</span>
            {s.profiles.map((p) => (
              <button key={p.id} className="btn small" onClick={() => { s.grantExtraTime(p.id, 15); setMsg(`נוספו 15 דקות ל${p.name}.`); }}>+15 דק׳ ל{p.name}</button>
            ))}
          </div>
        )}
      </section>

      <section>
        <h3>🔊 צלילים</h3>
        <label><input type="checkbox" checked={s.settings.sound} onChange={(e) => s.setSettings({ sound: e.target.checked })} /> צלילים פעילים</label>
      </section>

      <section>
        <h3>👥 ילדים</h3>
        {s.profiles.map((p) => (
          <div key={p.id} className="kid-row">
            <span>{p.name}</span>
            <button className="btn small" onClick={() => { const n = prompt('שם חדש', p.name); if (n?.trim()) s.renameProfile(p.id, n.trim()); }}>שינוי שם</button>
            <button className="btn small danger" onClick={() => confirm(`למחוק את ${p.name} וכל ההתקדמות שלו/שלה? אי אפשר לבטל.`) && s.removeProfile(p.id)}>מחיקה</button>
          </div>
        ))}
      </section>

      <section>
        <h3>💾 גיבוי</h3>
        <p className="note">ההתקדמות נשמרת רק בטאבלט הזה. אם מנקים את נתוני הדפדפן או מחליפים טאבלט, היא תימחק. מומלץ לשמור גיבוי פעם בחודש (הקובץ יורד לתיקיית ההורדות) ולשמור אותו גם במקום נוסף.</p>
        <div className="row">
          <button className="btn" onClick={download}>שמירת גיבוי</button>
          <button className="btn" onClick={() => file.current?.click()}>שחזור מגיבוי</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && confirm('השחזור יחליף את כל הנתונים הנוכחיים. להמשיך?') && upload(e.target.files[0])} />
        </div>
      </section>

      <section>
        <h3>🔐 קוד הורים</h3>
        <div className="row">
          <input className="pin-input" inputMode="numeric" maxLength={4} value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))} placeholder="קוד חדש" />
          <button className="btn" disabled={newPin.length !== 4} onClick={() => { s.setSettings({ pinHash: hashPin(newPin) }); setNewPin(''); setMsg('הקוד עודכן.'); }}>החלפת קוד</button>
        </div>
      </section>

      <section>
        <h3>🛡️ פרטיות</h3>
        <p className="note">כל המידע (שמות, התקדמות, זמני משחק) נשמר רק במכשיר הזה. האפליקציה לא שולחת שום מידע לשום מקום, ואין בה פרסומות, רכישות, צ׳אט או קישורים החוצה.</p>
      </section>

      {msg && <div className="toast" onClick={() => setMsg('')}>{msg}</div>}
    </div>
  );
}
