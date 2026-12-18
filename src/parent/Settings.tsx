import { useEffect, useRef, useState } from 'react';
import { exportData, useStore } from '../state/store';
import { today } from '../lib/date';
import { hashPin } from '../lib/hash';
import { speak, useHebrewVoice } from '../lib/speech';
import { canInstall, install, isInstalled, isPersisted, listSnapshots, type Snapshot } from '../lib/backup';

/** Time limits, sound, children, backup and PIN. */
export function Settings() {
  const s = useStore();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [newPin, setNewPin] = useState('');
  const hasVoice = useHebrewVoice();
  const [snaps, setSnaps] = useState<Snapshot[]>([]);
  const [installable, setInstallable] = useState(canInstall());
  useEffect(() => { void listSnapshots().then(setSnaps); }, []);

  const restoreSnap = (sn: Snapshot) => {
    if (!confirm(`לשחזר את המצב מתאריך ${sn.date}? המצב הנוכחי יוחלף.`)) return;
    try {
      const d = JSON.parse(sn.json) as { state?: unknown };
      const ok = s.importData({ app: 'math-monsters', state: d.state });
      setMsg(ok ? 'ההתקדמות שוחזרה.' : 'לא ניתן לשחזר את העותק הזה.');
    } catch {
      setMsg('לא ניתן לשחזר את העותק הזה.');
    }
  };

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
        <h3>🗣️ הקראה בעברית</h3>
        {hasVoice ? (
          <>
            <p className="note">✅ בטאבלט יש קול בעברית. השיעורים וההוראות יוקראו בקול.</p>
            <button className="btn" onClick={() => speak('שלום! אני המפלצת שתלמד אותך חשבון.')}>בדיקת קול</button>
          </>
        ) : (
          <p className="note">
            ⚠️ לא נמצא קול בעברית בטאבלט, ולכן השיעורים לא יוקראו בקול (זה חשוב לילד שעדיין לא קורא). כדי להתקין:
            <br />1. פתחו את <b>הגדרות</b> של הטאבלט ← <b>ניהול כללי</b> (או <b>מערכת</b>) ← <b>שפה וקלט</b> ← <b>פלט המרת טקסט לדיבור</b>.
            <br />2. בחרו במנוע <b>שירותי הדיבור של Google</b>, ולחצו על גלגל השיניים שלידו.
            <br />3. <b>התקנת נתוני קול</b> ← <b>עברית</b> ← הורדה.
            <br />4. סגרו את האפליקציה לגמרי ופתחו אותה מחדש.
          </p>
        )}
      </section>

      <section>
        <h3>🔊 צלילים</h3>
        <label><input type="checkbox" checked={s.settings.sound} onChange={(e) => s.setSettings({ sound: e.target.checked })} /> צלילים פעילים</label>
        <label><input type="checkbox" checked={s.settings.music !== false} onChange={(e) => s.setSettings({ music: e.target.checked })} /> מוזיקת רקע בקרבות</label>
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
        <h3>💾 שמירת ההתקדמות</h3>
        <p className="note">
          {isPersisted() ? '✅ שמירה קבועה פעילה: הדפדפן לא ימחק את הנתונים מעצמו.' : 'ℹ️ הדפדפן לא אישר שמירה קבועה. התקנה כאפליקציה (למטה) עוזרת.'}
          <br />ההתקדמות נשמרת בטאבלט פעמיים (שמירה רגילה + עותק ביטחון), ועותק יומי נשמר לשבוע האחרון. אם השמירה הרגילה נמחקת, המשחק משחזר אותה לבד.
          <br />⚠️ קישור שנפתח מתוך וואטסאפ, ג׳ימייל או פייסבוק נפתח בדפדפן נפרד עם שמירה נפרדת. תמיד פתחו את המשחק מאותו מקום: הכי טוב כאפליקציה מותקנת.
        </p>
        {isInstalled() ? (
          <p className="note">✅ המשחק מותקן כאפליקציה.</p>
        ) : installable ? (
          <button className="btn go" onClick={async () => { const ok = await install(); setInstallable(canInstall()); if (ok) setMsg('המשחק הותקן. מעכשיו פתחו אותו מהאייקון.'); }}>📲 התקנה כאפליקציה</button>
        ) : (
          <p className="note">📲 התקנה כאפליקציה: בכרום לחצו על ⋮ (למעלה) ← <b>הוספה למסך הבית</b> או <b>התקנת אפליקציה</b>. מעכשיו פתחו את המשחק רק מהאייקון.</p>
        )}
        <h4>עותקים יומיים</h4>
        {snaps.length === 0 ? <p className="note">עדיין אין עותקים (הראשון נשמר אחרי כמה שניות משחק).</p> : (
          <div className="snapshots">
            {snaps.map((sn) => (
              <div key={sn.key} className="snap-row">
                <span dir="ltr">{sn.date.split('-').reverse().join('.')}</span>
                <span>{sn.names.join(', ')}</span>
                <span>📚 {sn.topics} נושאים</span>
                <span>🪙 {sn.coins}</span>
                <button className="btn small" onClick={() => restoreSnap(sn)}>שחזור</button>
              </div>
            ))}
          </div>
        )}
        <h4>גיבוי לקובץ</h4>
        <p className="note">העותקים שלמעלה נשמרים בטאבלט הזה בלבד. כדי לשמור על ההתקדמות גם בהחלפת טאבלט או ניקוי מלא של הדפדפן, שמרו גיבוי לקובץ פעם בחודש (הקובץ יורד לתיקיית ההורדות) ושמרו אותו גם במקום נוסף.</p>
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
