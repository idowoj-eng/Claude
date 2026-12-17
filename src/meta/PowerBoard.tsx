import { useEffect, useRef, useState } from 'react';
import { useCurrent, useStore } from '../state/store';
import { play } from '../lib/sound';
import { speak } from '../lib/speech';
import { burst, popText } from '../battle/fx';
import { TopBar } from '../ui/TopBar';
import { SpeakButton } from '../ui/SpeakButton';
import { Monster } from '../monsters/Monster';
import { stageFor } from '../monsters/species';
import { boardMult, canMerge, emptyBoard, merge } from './board';

/**
 * The power board before a battle: 9 cells of numbers. Tap a number, then the same number
 * (or drag one onto the other) to merge them into the double: 2+2=4. Bigger numbers = more power ⚡.
 */
export function PowerBoard({ onFight, onExit }: { onFight: () => void; onExit: () => void }) {
  const p = useCurrent()!;
  const setBoard = useStore((s) => s.setBoard);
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

  useEffect(() => { if (demo) speak('הקישו על שני מספרים זהים כדי לחבר אותם!'); }, [demo]);

  const doMerge = (i: number, j: number) => {
    if (!canMerge(board, i, j)) {
      play('nope');
      setShakeIdx(j); window.setTimeout(() => setShakeIdx(null), 400);
      setSel(null);
      return;
    }
    const v = board[i];
    setBoard(merge(board, i, j));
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
          <Monster species={mine.species} stage={stageFor(mine.level) as 1 | 2 | 3} size={120} className="bob" />
          <div className="power-meter" aria-label="כוח">
            <span>⚡</span>
            <div className="power-bar"><div style={{ width: `${((mult - 1) / 1.5) * 100}%` }} /></div>
            <b data-mult={mult.toFixed(2)}>×{mult.toFixed(1)}</b>
          </div>
          <div className="instruction"><SpeakButton text="חברו שני מספרים זהים. מספרים גדולים נותנים יותר כוח!" /><span dir="ltr">2 + 2 = 4</span></div>
        </div>
        <div className="board-grid-wrap">
          <div className="fx-host" ref={fxHost} />
          <div className="board-grid">
            {board.map((v, i) => (
              <button key={i} ref={(el) => { cellEls.current[i] = el; }}
                className={`board-cell ${v ? `tile t${v}` : 'empty'} ${sel === i ? 'sel' : ''} ${shakeIdx === i ? 'nope' : ''} ${popIdx === i ? 'popped' : ''} ${sel !== null && sel !== i && v === board[sel] ? 'match' : ''}`}
                data-v={v}
                onPointerDown={(e) => onDown(i, e)}
                onClick={() => { if (suppressClick.current) { suppressClick.current = false; return; } tapCell(i); }}>
                {v || ''}
              </button>
            ))}
          </div>
          {pair && <div className="tutorial-hand board-hand" style={handPos(pair)}>☝️</div>}
        </div>
      </div>
      <button className="btn huge go fight-btn" onClick={() => { play('tap'); onFight(); }} aria-label="לקרב">⚔️</button>
    </div>
  );
}

function hasPair(b: number[]) { return firstPair(b) !== null; }
function firstPair(b: number[]): [number, number] | null {
  for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (canMerge(b, i, j)) return [i, j];
  return null;
}
/** The demo hand hops between the two matching cells (grid is 3×3; RTL doesn't flip CSS grid order here). */
function handPos([a, b]: [number, number]): React.CSSProperties {
  const pos = (i: number) => ({ x: (i % 3) * 33.3 + 16, y: Math.floor(i / 3) * 33.3 + 16 });
  const A = pos(a), B = pos(b);
  return { ['--ax' as string]: `${A.x}%`, ['--ay' as string]: `${A.y}%`, ['--bx' as string]: `${B.x}%`, ['--by' as string]: `${B.y}%` };
}
