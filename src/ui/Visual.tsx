import type { Visual as V } from '../curriculum/types';

const Dot = ({ crossed, color = '#7be0a4' }: { crossed?: boolean; color?: string }) => (
  <svg viewBox="0 0 20 20" className="dot">
    <circle cx="10" cy="11" r="8" fill={color} stroke="#2a1f3d" strokeWidth="1.5" opacity={crossed ? 0.4 : 1} />
    <circle cx="7" cy="9" r="2" fill="#fff" /><circle cx="13" cy="9" r="2" fill="#fff" />
    <circle cx="7.4" cy="9.4" r="1" fill="#2a1f3d" /><circle cx="13.4" cy="9.4" r="1" fill="#2a1f3d" />
    {crossed && <path d="M3 3 L17 17" stroke="#ff4d6d" strokeWidth="2.5" strokeLinecap="round" />}
  </svg>
);

const COLORS = ['#7be0a4', '#ffb347', '#5cc8ff', '#ff8fc7'];

/** Pictures for problems and hints: dots to count, tens rods, pies, rectangles. */
export function Visual({ v }: { v: V }) {
  switch (v.kind) {
    case 'count':
      return <div className="visual count">{Array.from({ length: v.n }, (_, i) => <Dot key={i} color={COLORS[Math.floor(i / 5) % 4]} />)}</div>;
    case 'dots':
      if (v.op === '-') {
        // Subtraction: all the monsters, with the ones taken away crossed out.
        const [total, take] = v.groups;
        return <div className="visual dots" dir="ltr"><div className="group">{Array.from({ length: total }, (_, i) => <Dot key={i} crossed={i >= total - take} />)}</div></div>;
      }
      return (
        <div className="visual dots" dir="ltr">
          <div className="group">{Array.from({ length: v.groups[0] }, (_, i) => <Dot key={i} />)}</div>
          <span className="op">{v.op ?? ' '}</span>
          <div className="group">{Array.from({ length: v.groups[1] ?? 0 }, (_, i) => <Dot key={i} color="#ffb347" />)}</div>
        </div>
      );
    case 'tens':
      return (
        <div className="visual tens" dir="ltr">
          {Array.from({ length: v.tens }, (_, i) => <div key={i} className="rod">{Array.from({ length: 10 }, (_, j) => <span key={j} />)}</div>)}
          <div className="ones">{Array.from({ length: v.ones }, (_, i) => <span key={i} />)}</div>
        </div>
      );
    case 'groups':
      return (
        <div className="visual groups" dir="ltr">
          {Array.from({ length: v.groups }, (_, g) => (
            <div key={g} className="bag">{Array.from({ length: v.each }, (_, i) => <Dot key={i} color={COLORS[g % 4]} />)}</div>
          ))}
        </div>
      );
    case 'fraction': {
      const slices = Array.from({ length: v.den }, (_, i) => {
        const a0 = (i / v.den) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / v.den) * 2 * Math.PI - Math.PI / 2;
        const p = (a: number) => `${50 + 44 * Math.cos(a)} ${50 + 44 * Math.sin(a)}`;
        return <path key={i} d={`M50 50 L${p(a0)} A44 44 0 ${v.den === 1 ? 1 : 0} 1 ${p(a1)} Z`} fill={i < v.num ? '#ff9f43' : '#fff'} stroke="#2a1f3d" strokeWidth="2" />;
      });
      return <svg viewBox="0 0 100 100" className="visual pie">{slices}</svg>;
    }
    case 'rect': {
      const W = 80, H = v.h ? Math.max(24, Math.min(60, (v.h / Math.max(v.w, v.h)) * 80)) : 40;
      const cells = v.grid && v.h ? Array.from({ length: v.w * v.h }, (_, i) => {
        const cw = W / v.w, ch = H / v.h;
        return <rect key={i} x={10 + (i % v.w) * cw} y={10 + Math.floor(i / v.w) * ch} width={cw} height={ch} fill="none" stroke="#5a4b80" strokeWidth="0.5" />;
      }) : null;
      return (
        <svg viewBox={`0 0 100 ${H + 30}`} className="visual rect">
          <rect x="10" y="10" width={W} height={H} fill="#c9f7da" stroke="#2a1f3d" strokeWidth="2" rx="2" />
          {cells}
          <text x="50" y={H + 24} textAnchor="middle" fontSize="10" fontWeight="bold">{v.w}</text>
          <text x="96" y={10 + H / 2 + 4} textAnchor="middle" fontSize="10" fontWeight="bold">{v.h || '?'}</text>
        </svg>
      );
    }
    case 'triangle':
      return (
        <svg viewBox="0 0 100 80" className="visual rect">
          <path d="M10 65 L90 65 L35 10 Z" fill="#ffe0bf" stroke="#2a1f3d" strokeWidth="2" />
          <line x1="35" y1="10" x2="35" y2="65" stroke="#5a4b80" strokeDasharray="3 2" />
          <text x="55" y="77" textAnchor="middle" fontSize="10" fontWeight="bold">{v.base}</text>
          <text x="29" y="42" textAnchor="middle" fontSize="10" fontWeight="bold">{v.height}</text>
        </svg>
      );
    case 'line': {
      const span = v.max - v.min;
      const x = (n: number) => 6 + ((n - v.min) / span) * 188;
      const every = span <= 20 ? 1 : span <= 50 ? 5 : 10;
      const ticks = [];
      for (let n = v.min; n <= v.max; n++) {
        if (n % every !== 0 && n !== v.min && n !== v.max) continue;
        ticks.push(
          <g key={n}>
            <line x1={x(n)} y1="44" x2={x(n)} y2="52" stroke="#2a1f3d" strokeWidth="1" />
            <text x={x(n)} y="62" textAnchor="middle" fontSize="7" fontWeight={n === 0 ? 'bold' : 'normal'}>{n < 0 ? `−${-n}` : n}</text>
          </g>,
        );
      }
      return (
        <svg viewBox="0 0 200 66" className="visual line">
          <line x1="4" y1="48" x2="196" y2="48" stroke="#2a1f3d" strokeWidth="1.5" />
          {ticks}
          {(v.hops ?? []).map(([a, b], i) => {
            const mid = (x(a) + x(b)) / 2, h = Math.min(40, 10 + Math.abs(x(b) - x(a)) * 0.35);
            return (
              <g key={i}>
                <path d={`M${x(a)} 46 Q${mid} ${46 - h} ${x(b)} 46`} fill="none" stroke={i % 2 ? '#ff9f43' : '#6c3ce0'} strokeWidth="2" markerEnd="url(#arrow)" />
                <circle cx={x(a)} cy="48" r="2.5" fill="#6c3ce0" />
                <circle cx={x(b)} cy="48" r="3" fill="#2ec27e" />
              </g>
            );
          })}
          <defs><marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6 Z" fill="#2a1f3d" /></marker></defs>
        </svg>
      );
    }
    case 'column': {
      const width = Math.max(...v.rows.map((r) => r.length), (v.result ?? '').length) + 1;
      const pad = (t: string) => t.padStart(width, '\u00a0');
      return (
        <div className="visual column" dir="ltr">
          {v.carry && <div className="carry">{pad(v.carry + '\u00a0')}</div>}
          {v.rows.map((r, i) => <div key={i}>{i === v.rows.length - 1 ? v.op : '\u00a0'}{pad(r).slice(1)}</div>)}
          <div className="col-line" />
          <div className="col-result">{v.result ? pad(v.result) : '\u00a0'}</div>
        </div>
      );
    }
  }
}
