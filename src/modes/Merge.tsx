import { useEffect, useRef, useState } from 'react';
import { frontierIndex } from '../engine/adaptive';
import { skillIndex } from '../curriculum/skills';
import { useCurrent, useStore } from '../state/store';
import { play } from '../lib/sound';
import { int, pick, shuffle, defaultRng as rng } from '../lib/rng';
import { TopBar } from '../ui/TopBar';
import { SpeakButton } from '../ui/SpeakButton';
import { Monster } from '../monsters/Monster';

const CELLS = 12;
const GOAL = 8;
const COLORS = ['#7be0a4', '#ffd23f', '#5cc8ff', '#ff8fc7', '#a77bff', '#ff9f43', '#3fd0c9', '#ff6b5b'];

type Op = '+' | '×';
interface Cell { id: number; value: number }

/** Choose the merge rule from his progress: make 10, then bigger sums, then products. */
function makeRule(fi: number): { op: Op; target: number } {
  if (fi > skillIndex('timesAll')) return { op: '×', target: pick(rng, [12, 16, 18, 20, 24, 30, 36, 40, 48, 60]) };
  if (fi > skillIndex('times2510')) return { op: pick(rng, ['+', '×'] as Op[]), target: 0 };
  if (fi > skillIndex('add2d')) return { op: '+', target: int(rng, 3, 10) * 10 };
  if (fi > skillIndex('add20')) return { op: '+', target: int(rng, 11, 20) };
  return { op: '+', target: 10 };
}

function partnerPair(op: Op, target: number): [number, number] {
  if (op === '+') { const a = int(rng, target > 20 ? 5 : 1, target - (target > 20 ? 5 : 1)); return [a, target - a]; }
  const factors = [];
  for (let a = 2; a * a <= target; a++) if (target % a === 0) factors.push(a);
  const a = factors.length ? pick(rng, factors) : 1;
  return rng() < 0.5 ? [a, target / a] : [target / a, a];
}

let nextId = 1;

export function Merge({ onExit, onReplay }: { onExit: () => void; onReplay: () => void }) {
  const profile = useCurrent()!;
  const addCoins = useStore((s) => s.addCoins);
  const [rule] = useState(() => {
    const r = makeRule(frontierIndex(profile.progress));
    if (r.target === 0) r.target = r.op === '×' ? pick(rng, [10, 12, 15, 20, 30]) : int(rng, 3, 10) * 10;
    return r;
  });
  const [cells, setCells] = useState<Cell[]>(() => {
    const vals: number[] = [];
    for (let i = 0; i < CELLS / 2; i++) vals.push(...partnerPair(rule.op, rule.target));
    return shuffle(rng, vals).map((value) => ({ id: nextId++, value }));
  });
  const [sel, setSel] = useState<number | null>(null);
  const [bad, setBad] = useState<number[]>([]);
  const [merging, setMerging] = useState<number[]>([]);
  const [merged, setMerged] = useState(0);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  const apply = (a: number, b: number) => (rule.op === '+' ? a + b : a * b);

  const tap = (i: number) => {
    if (merging.length || merged >= GOAL) return;
    play('tap');
    if (sel === null) return setSel(i);
    if (sel === i) return setSel(null);
    const a = cells[sel].value, b = cells[i].value;
    if (apply(a, b) === rule.target) {
      const pair = [sel, i];
      setMerging(pair);
      setSel(null);
      play('merge');
      later(() => {
        play('coin');
        addCoins(1);
        const count = merged + 1;
        setMerged(count);
        setCells((cs) => {
          const out = [...cs];
          const [x, y] = partnerPair(rule.op, rule.target);
          out[pair[0]] = { id: nextId++, value: x };
          out[pair[1]] = { id: nextId++, value: y };
          // Move one of the new numbers somewhere else, so partners aren't always side by side.
          const k = int(rng, 0, CELLS - 1);
          [out[pair[1]], out[k]] = [out[k], out[pair[1]]];
          return out;
        });
        setMerging([]);
        if (count >= GOAL) play('win');
      }, 650);
    } else {
      play('wrong');
      setBad([sel, i]);
      setSel(null);
      later(() => setBad([]), 500);
    }
  };

  const done = merged >= GOAL;
  return (
    <div className="screen merge">
      <TopBar onBack={onExit}>
        <div className="merge-progress">{Array.from({ length: GOAL }, (_, i) => <span key={i} className={i < merged ? 'on' : ''}>⭐</span>)}</div>
      </TopBar>
      <div className="merge-target" dir="ltr">
        <span className="ghost-blob">?</span> {rule.op} <span className="ghost-blob">?</span> = <span className="target-blob">{rule.target}</span>
        <SpeakButton text={`מצאו שתי מפלצות ש${rule.op === '+' ? 'ביחד' : 'בכפל'} נותנות ${rule.target}`} />
      </div>
      {done ? (
        <div className="celebrate">
          <Monster species={profile.avatar} stage={2} size={170} className="dance" />
          <div className="earned">+{GOAL} 🪙</div>
          <div className="row">
            <button className="btn big primary" onClick={onExit} aria-label="בית">🏠</button>
            <button className="btn big go" onClick={onReplay} aria-label="עוד">🔁</button>
          </div>
        </div>
      ) : (
        <div className="merge-grid" dir="ltr">
          {cells.map((c, i) => (
            <button key={c.id}
              className={`blob ${sel === i ? 'selected' : ''} ${bad.includes(i) ? 'shake' : ''} ${merging.includes(i) ? 'merging' : ''}`}
              style={{ background: COLORS[c.value % COLORS.length] }}
              onClick={() => tap(i)}>
              <span className="blob-eyes">• •</span>
              <span className="blob-num">{c.value}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
