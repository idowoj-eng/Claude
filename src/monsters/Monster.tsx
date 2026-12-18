import { SPECIES_BY_ID, type Shape } from './species';
import { STYLE_BY_ID, type Wear } from '../meta/style';

interface Props {
  species: string;
  stage?: 1 | 2 | 3;
  size?: number;
  boss?: boolean;
  flip?: boolean;
  mood?: 'happy' | 'hurt' | 'sleep';
  className?: string;
  /** Style items he bought: a hat, a face item and an aura glow (looks only). */
  wear?: Wear;
}

function bodyPath(shape: Shape): string {
  switch (shape) {
    case 'drop': return 'M50 18 C70 40 82 55 82 70 A32 28 0 0 1 18 70 C18 55 30 40 50 18 Z';
    case 'square': return 'M24 32 H76 Q86 32 86 42 V82 Q86 92 76 92 H24 Q14 92 14 82 V42 Q14 32 24 32 Z';
    case 'spiky': return 'M50 22 L58 34 L72 28 L72 43 L86 48 L78 60 L86 74 Q80 92 50 92 Q20 92 14 74 L22 60 L14 48 L28 43 L28 28 L42 34 Z';
    case 'tall': return 'M50 16 C72 16 78 36 78 56 C78 80 70 92 50 92 C30 92 22 80 22 56 C22 36 28 16 50 16 Z';
    case 'ghost': return 'M18 60 C18 30 34 22 50 22 C66 22 82 30 82 60 V92 L72 84 L61 92 L50 84 L39 92 L28 84 L18 92 Z';
    default: return 'M50 26 C74 26 86 44 86 62 C86 82 70 92 50 92 C30 92 14 82 14 62 C14 44 26 26 50 26 Z';
  }
}

/** An original SVG monster, built from parts. Higher stages get bigger features and a crown. */
export function Monster({ species, stage = 1, size = 120, boss, flip, mood = 'happy', className, wear }: Props) {
  const sp = SPECIES_BY_ID[species] ?? SPECIES_BY_ID.blob;
  const dark = '#2a1f3d';
  const top = sp.shape === 'round' ? 26 : sp.shape === 'square' ? 32 : 20;
  const eyeY = sp.shape === 'square' ? 52 : 50;
  const eyeXs = sp.eyes === 1 ? [50] : sp.eyes === 2 ? [38, 62] : [34, 50, 66];
  const eyeR = sp.eyes === 1 ? 11 : sp.eyes === 2 ? 8.5 : 6.5;
  const big = stage >= 2;
  const hat = wear?.hat ? STYLE_BY_ID[wear.hat] : undefined;
  const face = wear?.face ? STYLE_BY_ID[wear.face] : undefined;
  const aura = wear?.aura ? STYLE_BY_ID[wear.aura]?.glow : undefined;
  const auraFilter = aura ? aura.slice(0, 3).map((c, i) => `drop-shadow(0 0 ${4 + i * 4}px ${c})`).join(' ') : undefined;
  // The crown of evolved monsters and bosses sits on the head: a hat goes on top of it.
  const crowned = stage === 3 || boss;
  // Emoji must not be drawn mirrored when the monster faces the other way.
  const unflip = flip ? 'translate(100 0) scale(-1 1)' : undefined;
  const hatY = top - (crowned ? 18 : 4) - (sp.feature === 'antenna' ? (big ? 10 : 6) : 0);

  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className}
      style={{ transform: flip ? 'scaleX(-1)' : undefined, overflow: 'visible', filter: auraFilter }} aria-hidden>
      {/* shadow */}
      <ellipse cx="50" cy="95" rx="30" ry="4" fill="rgba(0,0,0,0.18)" />
      {/* features behind the body */}
      {sp.feature === 'horns' && (
        <g fill="#fff6d6" stroke={dark} strokeWidth="2">
          <path d={`M34 ${top + 12} L${big ? 22 : 28} ${top - (big ? 14 : 6)} L42 ${top + 6} Z`} />
          <path d={`M66 ${top + 12} L${big ? 78 : 72} ${top - (big ? 14 : 6)} L58 ${top + 6} Z`} />
        </g>
      )}
      {sp.feature === 'ears' && (
        <g fill={sp.color} stroke={dark} strokeWidth="2">
          <ellipse cx="26" cy={top + 6} rx={big ? 11 : 8} ry={big ? 14 : 10} />
          <ellipse cx="74" cy={top + 6} rx={big ? 11 : 8} ry={big ? 14 : 10} />
        </g>
      )}
      {sp.feature === 'fin' && <path d={`M50 ${top - (big ? 16 : 8)} Q64 ${top} 60 ${top + 8} H40 Q36 ${top} 50 ${top - (big ? 16 : 8)} Z`} fill={sp.belly} stroke={dark} strokeWidth="2" />}
      {stage === 3 && (
        <g fill={sp.belly} stroke={dark} strokeWidth="2" opacity="0.95">
          <path d="M16 56 Q-4 40 2 66 Q8 74 18 70 Z" />
          <path d="M84 56 Q104 40 98 66 Q92 74 82 70 Z" />
        </g>
      )}
      {/* body */}
      <path d={bodyPath(sp.shape)} fill={sp.color} stroke={dark} strokeWidth="2.5" strokeLinejoin="round" />
      <ellipse cx="50" cy="76" rx="20" ry="12" fill={sp.belly} opacity="0.9" />
      {big && <circle cx="30" cy="70" r="3" fill="#fff" opacity="0.5" />}
      {/* features on top */}
      {sp.feature === 'antenna' && (
        <g stroke={dark} strokeWidth="2">
          <line x1="50" y1={top} x2="50" y2={top - (big ? 18 : 12)} />
          <circle cx="50" cy={top - (big ? 20 : 14)} r={big ? 6 : 4.5} fill="#ffd23f" />
        </g>
      )}
      {sp.feature === 'leaf' && <path d={`M50 ${top + 2} Q${big ? 76 : 68} ${top - 18} 54 ${top - (big ? 24 : 16)} Q46 ${top - 8} 50 ${top + 2} Z`} fill="#4caf50" stroke={dark} strokeWidth="2" />}
      {/* eyes */}
      {eyeXs.map((x) => mood === 'sleep' ? (
        <path key={x} d={`M${x - eyeR} ${eyeY} Q${x} ${eyeY + eyeR * 0.8} ${x + eyeR} ${eyeY}`} stroke={dark} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      ) : mood === 'hurt' ? (
        <g key={x} stroke={dark} strokeWidth="2.5" strokeLinecap="round">
          <line x1={x - eyeR * 0.6} y1={eyeY - eyeR * 0.6} x2={x + eyeR * 0.6} y2={eyeY + eyeR * 0.6} />
          <line x1={x + eyeR * 0.6} y1={eyeY - eyeR * 0.6} x2={x - eyeR * 0.6} y2={eyeY + eyeR * 0.6} />
        </g>
      ) : (
        <g key={x}>
          <circle cx={x} cy={eyeY} r={eyeR} fill="#fff" stroke={dark} strokeWidth="2" />
          <circle cx={x + 1.5} cy={eyeY + 1} r={eyeR * 0.5} fill={dark} />
          <circle cx={x + 3} cy={eyeY - 1.5} r={eyeR * 0.18} fill="#fff" />
        </g>
      ))}
      {/* mouth */}
      {mood === 'hurt' ? (
        <path d="M42 72 Q50 66 58 72" stroke={dark} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      ) : mood === 'sleep' ? (
        <ellipse cx="50" cy="70" rx="4" ry="3" fill={dark} />
      ) : (
        <g>
          <path d={`M40 66 Q50 ${big ? 80 : 76} 60 66 Z`} fill={dark} />
          {(boss || stage >= 2) && <path d="M43 66 L45 70 L47 66 Z M53 66 L55 70 L57 66 Z" fill="#fff" />}
        </g>
      )}
      {/* cheeks */}
      <circle cx="28" cy="64" r="4" fill="#ff7aa8" opacity="0.45" />
      <circle cx="72" cy="64" r="4" fill="#ff7aa8" opacity="0.45" />
      {(stage === 3 || boss) && (
        <path d={`M36 ${top - 4} L40 ${top - 16} L45 ${top - 8} L50 ${top - 20} L55 ${top - 8} L60 ${top - 16} L64 ${top - 4} Z`}
          fill="#ffd23f" stroke={dark} strokeWidth="2" strokeLinejoin="round" />
      )}
      {/* style items (emoji): the face item over the eyes, the hat on top */}
      {face && mood !== 'hurt' && <text className="wear-face" x="50" y={eyeY + 5} fontSize={sp.eyes === 3 ? 30 : 26} textAnchor="middle" dominantBaseline="middle" transform={unflip}>{face.emoji}</text>}
      {hat && (
        <text className="wear-hat" x="50" y={hatY} fontSize={hat.id === 'numcrown' ? 22 : 30} textAnchor="middle" dominantBaseline="auto"
          transform={unflip}>
          {hat.id === 'numcrown' ? '👑' : hat.emoji}
        </text>
      )}
      {hat?.id === 'numcrown' && <text x="50" y={hatY - 22} fontSize="13" fontWeight="900" textAnchor="middle" fill="#fff" stroke={dark} strokeWidth="0.8" transform={unflip}>1024</text>}
    </svg>
  );
}
