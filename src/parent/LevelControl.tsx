import { SKILLS } from '../curriculum/skills';
import { frontierIndex, getState, resetSkill, setCurrentTopic } from '../engine/adaptive';
import { useStore, type Profile } from '../state/store';

/** Parent: choose the current topic (earlier topics count as done) or send a finished topic back for practice. */
export function LevelControl({ p }: { p: Profile }) {
  const updateProfile = useStore((s) => s.updateProfile);
  const fi = frontierIndex(p.progress);
  return (
    <div className="level-control">
      <p className="note">
        בדרך כלל אין צורך לשנות כאן דבר: האפליקציה עוברת על כל הנושאים לפי הסדר, ומעלה את הקושי מהר כשנושא קל לו.
        כאן אפשר לבחור נושא נוכחי (הנושאים שלפניו יסומנו כהושלמו) או להחזיר נושא לתרגול.
      </p>
      <table>
        <tbody>
          {SKILLS.map((s, i) => {
            const st = getState(p.progress, s.id);
            return (
              <tr key={s.id} className={i === fi ? 'now' : ''}>
                <td>כיתה {'אבגדהו'[s.grade - 1]}׳</td>
                <td>{s.icon} {s.name}</td>
                <td>{st.mastered ? '✓' : i === fi ? '▶' : ''}</td>
                <td>
                  {i !== fi && <button className="btn small" onClick={() => confirm(`להפוך את "${s.name}" לנושא הנוכחי?`) && updateProfile(p.id, (x) => ({ ...x, progress: setCurrentTopic(x.progress, s.id) }))}>הפוך לנוכחי</button>}
                  {st.mastered && <button className="btn small" onClick={() => updateProfile(p.id, (x) => ({ ...x, progress: resetSkill(x.progress, s.id) }))}>לתרגל שוב</button>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
