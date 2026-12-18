import { useEffect, useRef, useState } from 'react';
import { useCurrent, useStore } from '../state/store';
import { play } from '../lib/sound';
import { speak } from '../lib/speech';
import { burst, popText } from '../battle/fx';
import { TopBar } from '../ui/TopBar';
import { SpeakButton } from '../ui/SpeakButton';
import { Monster } from '../monsters/Monster';
import { stageFor } from '../monsters/species';
import { boardCols, boardMult, canMerge, emptyBoard, type RecordPrize } from './board';
import { Chest } from './Chest';
import { STYLE_BY_ID } from './style';

/**
 * The power board before a battle: 9 cells of numbers. Tap a number, then the same number
 * (or drag one onto the other) to merge them into the double: 2+2=4. Bigger numbers = more power ⚡.
 */
export function PowerBoard({ onFight, onExit }: { onFight: () => void; onExit: () => void }) {
  const p = useCurrent()!;
  const mergeTiles = useStore((s) => s.mergeTiles);
  const updateProfile = useStore((s) => s.updateProfile);
  const board = p.board ?? emptyBoard();
  const [sel, setSel] = useState<number | null>(null);
  const [shakeIdx, setShakeIdx] = useState<number | null>(null);
  const [popIdx, setPopIdx] = useState<number | null>(null);
  const [demo, setDemo] = useState(!p.boardTutorialSeen && hasPair(board));
  const drag = useRef<{ from: number; x: number; y: number; moved: boolean } | null>(null);
  const fxHost = useRef<HTMLDivElement>(null);
  const cellEls = useRef<(HTMLButtonElement | null)[]>([]);
  const mine = p.monsters[p.active] ?? p.monsters[0];
  const mult = boardMult(board);
  const cols = boardCols(board.length);
  /** A new record: first the trophy screen, then its prize chest. */
  const [record, setRecord] = useState<{ value: number; prize: RecordPrize | null; step: 'trophy' | 'chest' } | null>(null);

  useEffect(() => { if (demo) speak('הקישו על שני מספרים זהים כדי לחבר אותם!'); }, [demo]);

  const doMerge = (i: number, j: number) => {
    if (!canMerge(board, i, j)) {
      play('nope');
      setShakeIdx(j); window.setTimeout(() => setShakeIdx(null), 400);
      setSel(null);
      return;
    }
    const v = board[i];
    const rec = mergeTiles(i, j);
    setSel(null);
    setPopIdx(j); window.setTimeout(() => setPopIdx(null), 450);
    play('merge');
    const el = cellEls.current[j];
    const host = fxHost.current;
    if (el && host) {
      const r = el.getBoundingClientRect(), h = host.getBoundingClientRect();
      const x = r.left - h.left + r.width / 2, y = r.top - h.top + r.height / 2;
      burst(host, x, y, { count: 14, spread: 90, size: 10 });
      popText(host, x, y - r.height * 0.6, `${v}+${v}=${v * 2}`, 'dmg');
    }
    if (demo) { setDemo(false); updateProfile(p.id, (x) => ({ ...x, boardTutorialSeen: true })); }
    if (rec && rec.prize) {
      window.setTimeout(() => {
        setRecord({ value: rec.record, prize: rec.prize, step: 'trophy' });
        play('worldReveal');
        speak(`שיא חדש! ${rec.record}!`);
      }, 450);
    }
  };

  const tapCell = (i: number) => {
    if (!board[i]) { setSel(null); return; }
    if (sel === null || sel === i) { play('tap'); setSel(sel === i ? null : i); return; }
    doMerge(sel, i);
  };

  // Drag a tile onto another (pointer events, works with touch).
  const onDown = (i: number, e: React.PointerEvent) => {
    if (!board[i]) return;
    drag.current = { from: i, x: e.clientX, y: e.clientY, moved: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14) d.moved = true;
    const el = cellEls.current[d.from];
    if (el && d.moved) { el.style.transform = `translate(${e.clientX - d.x}px, ${e.clientY - d.y}px) scale(1.1)`; el.style.zIndex = '5'; }
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const el = cellEls.current[d.from];
    if (el) { el.style.transform = ''; el.style.zIndex = ''; }
    if (!d.moved) return; // a plain tap: handled by onClick
    const target = cellEls.current.findIndex((c) => {
      if (!c) return false;
      const r = c.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });
    if (target !== -1 && target !== d.from) doMerge(d.from, target);
    suppressClick.current = true;
  };
  const suppressClick = useRef(false);

  const pair = demo ? firstPair(board) : null;
  return (
    <div className="screen board-screen" onPointerMove={onMove} onPointerUp={onUp}>
      <TopBar onBack={onExit}><span className="board-title">⚙️ ⚡</span></TopBar>
      <div className="board-main">
        <div className="board-side">
          <Monster species={mine.species} stage={stageFor(mine.level) as 1 | 2 | 3} size={120} className="bob" wear={mine.wear} />
          <div className="power-meter" aria-label="כוח">
            <span>⚡</span>
            <div className="power-bar"><div style={{ width: `${((mult - 1) / 1.5) * 100}%` }} /></div>
            <b data-mult={mult.toFixed(2)}>×{mult.toFixed(1)}</b>
          </div>
          <div className="instruction"><SpeakButton text="חברו שני מספרים זהים. מספרים גדולים נותנים יותר כוח!" /><span dir="ltr">2 + 2 = 4</span></div>
        </div>
        <div className="board-grid-wrap">
          <div className="fx-host" ref={fxHost} />
          <div className="board-grid" data-cols={cols} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, aspectRatio: `${cols} / ${Math.ceil(board.length / cols)}` }}>
            {board.map((v, i) => (
              <button key={i} ref={(el) => { cellEls.current[i] = el; }}
                className={`board-cell ${v ? `tile ${tileClass(v)}` : 'empty'} ${digitClass(v)} ${sel === i ? 'sel' : ''} ${shakeIdx === i ? 'nope' : ''} ${popIdx === i ? 'popped' : ''} ${sel !== null && sel !== i && v === board[sel] ? 'match' : ''}`}
                data-v={v}
                onPointerDown={(e) => onDown(i, e)}
                onClick={() => { if (suppressClick.current) { suppressClick.current = false; return; } tapCell(i); }}>
                {v || ''}
              </button>
            ))}
          </div>
          {pair && <div className="tutorial-hand board-hand" style={handPos(pair, cols, Math.ceil(board.length / cols))}>☝️</div>}
        </div>
      </div>
      <div className="board-best">🏆 <span dir="ltr">{p.bestTile ?? 2}</span></div>
      <button className="btn huge go fight-btn" onClick={() => { play('tap'); onFight(); }} aria-label="לקרב">⚔️</button>
      {record?.step === 'trophy' && (
        <div className="record-overlay" onClick={() => setRecord({ ...record, step: 'chest' })}>
          <div className="record-title">🏆 !שיא חדש</div>
          <div className={`record-tile tile ${tileClass(record.value)} ${digitClass(record.value)}`}>{record.value}</div>
          <div className="record-prizes">
            {record.prize?.grow && <span className="prize-chip" dir="ltr">🔲 {record.prize.grow === 12 ? '3×4' : '4×4'}</span>}
            {record.prize?.item && <span className="prize-chip" dir="ltr">{STYLE_BY_ID[record.prize.item]?.emoji} 1024</span>}
            {record.prize?.coins && <span className="prize-chip" dir="ltr">+{record.prize.coins} 🪙</span>}
          </div>
          <button className="btn huge go" onClick={(e) => { e.stopPropagation(); play('tap'); setRecord({ ...record, step: 'chest' }); }} aria-label="פרס">🎁</button>
        </div>
      )}
      {record?.step === 'chest' && record.prize && (
        <Chest kind={record.prize.chest} title={`🏆 ${record.value} 🏆`} onDone={() => setRecord(null)} />
      )}
    </div>
  );
}

function hasPair(b: number[]) { return firstPair(b) !== null; }
function firstPair(b: number[]): [number, number] | null {
  for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (canMerge(b, i, j)) return [i, j];
  return null;
}
/** Colour class of a tile: its own colour up to 1024, then one shared "galaxy" look. */
export const tileClass = (v: number) => (v >= 2048 ? 'tbig' : `t${v}`);
/** Smaller font for long numbers so they always fit. */
export const digitClass = (v: number) => { const d = String(v).length; return d >= 5 ? 'd5' : d === 4 ? 'd4' : d === 3 ? 'd3' : ''; };

/** The demo hand hops between the two matching cells (the grid is always left-to-right). */
function handPos([a, b]: [number, number], cols: number, rows: number): React.CSSProperties {
  const pos = (i: number) => ({ x: ((i % cols) + 0.5) * (100 / cols), y: (Math.floor(i / cols) + 0.5) * (100 / rows) });
  const A = pos(a), B = pos(b);
  return { ['--ax' as string]: `${A.x}%`, ['--ay' as string]: `${A.y}%`, ['--bx' as string]: `${B.x}%`, ['--by' as string]: `${B.y}%` };
}
