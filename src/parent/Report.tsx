import { SKILLS } from '../curriculum/skills';
import { accuracy, frontierIndex, getState } from '../engine/adaptive';
import type { Profile } from '../state/store';
import { fmtMinutes, lastDays, today } from '../lib/date';

const GRADE = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳'];

/** Progress report for one child: current topic, time played, each topic's status and weak spots. */
export function Report({ p }: { p: Profile }) {
  const fi = frontierIndex(p.progress);
  const days = lastDays(7);
  const maxSec = Math.max(60, ...days.map((d) => p.playLog[d] ?? 0));
  const weekSec = days.reduce((s, d) => s + (p.playLog[d] ?? 0), 0);
  const weak = SKILLS.filter((s) => { const st = getState(p.progress, s.id); return st.attempts >= 5 && accuracy(st) < 0.7; });
  const done = SKILLS.filter((s) => getState(p.progress, s.id).mastered).length;
  const totals = SKILLS.reduce((a, s) => { const st = getState(p.progress, s.id); return { att: a.att + st.attempts, ok: a.ok + st.correct }; }, { att: 0, ok: 0 });

  return (
    <div className="report">
      <div className="stats">
        <div><b>{fi < SKILLS.length ? SKILLS[fi].name : 'סיים הכל! 🎉'}</b><small>נושא נוכחי</small></div>
        <div><b>{done} / {SKILLS.length}</b><small>נושאים שהושלמו</small></div>
        <div><b>{totals.att ? Math.round((totals.ok / totals.att) * 100) : 0}%</b><small>דיוק כללי ({totals.att} תרגילים)</small></div>
        <div><b>{fmtMinutes(p.playLog[today()] ?? 0)}</b><small>היום · {fmtMinutes(weekSec)} השבוע</small></div>
      </div>

      <h3>זמן משחק ב-7 הימים האחרונים</h3>
      <div className="bars">
        {days.map((d) => (
          <div key={d} className="bar-col">
            <div className="bar" style={{ height: `${((p.playLog[d] ?? 0) / maxSec) * 100}%` }} />
            <small>{Math.round((p.playLog[d] ?? 0) / 60)}</small>
            <small className="dim">{d.slice(8)}/{d.slice(5, 7)}</small>
          </div>
        ))}
      </div>

      {weak.length > 0 && (
        <>
          <h3>כדאי לתרגל</h3>
          <ul className="weak">{weak.map((s) => <li key={s.id}>{s.icon} {s.name}: {Math.round(accuracy(getState(p.progress, s.id)) * 100)}% דיוק</li>)}</ul>
        </>
      )}

      <h3>כל הנושאים</h3>
      {GRADE.map((g, gi) => (
        <div key={g} className="grade-block">
          <h4>כיתה {g}</h4>
          <table>
            <tbody>
              {SKILLS.map((s, i) => ({ s, i })).filter(({ s }) => s.grade === gi + 1).map(({ s, i }) => {
                const st = getState(p.progress, s.id);
                const status = st.mastered ? (st.masteredBy === 'parent' ? '✓ (סומן ע״י הורה)' : '✓ הושלם') : i === fi ? `▶ לומד עכשיו · רמה ${Math.round(st.level)}/${s.maxLevel}` : i > fi ? '🔒' : '';
                return (
                  <tr key={s.id} className={i === fi ? 'now' : ''}>
                    <td>{s.icon}</td><td>{s.name}</td><td>{status}</td>
                    <td>{st.attempts ? `${Math.round(accuracy(st) * 100)}% · ${st.attempts}` : ''}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
