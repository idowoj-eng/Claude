import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Monster } from '../monsters/Monster';
import { play } from '../lib/sound';
import {
  ARENA, BOSS_R, ENEMY_R, PLAYER_HOME, PLAYER_R, STOP_SPEED,
  clampDrag, collide, damage, launchVelocity, predictPath, speedOf, step,
  type Body, type Vec,
} from './physics';

export interface ArenaProps {
  player: { species: string; stage: 1 | 2 | 3 };
  enemy: { species: string; stage: 1 | 2 | 3; boss?: boolean; sleepy?: boolean };
  /** Charge from the last answer; 0 = not ready to launch. */
  power: number;
  enemyAttacks: boolean;
  chargeSeconds: number;
  paused?: boolean;
  tutorial?: boolean;
  hp: number;
  maxHp: number;
  hearts?: number;
  maxHearts?: number;
  onLaunch: () => void;
  onHit: (dmg: number, bounced: boolean) => void;
  onPlayerHit?: () => void;
}

type Mode = 'home' | 'drag' | 'fly' | 'return';
interface Effect { id: number; x: number; y: number; text: string; cls: string }

const DOTS = 14;
const MAX_SHOTS = 3;
const ENEMY_ZONE = { x0: 0, y0: 0, x1: 640, y1: ARENA.h };
const PRONGS = [{ x: PLAYER_HOME.x + 8, y: PLAYER_HOME.y - 62 }, { x: PLAYER_HOME.x + 8, y: PLAYER_HOME.y + 62 }];

/**
 * The real-time battle arena. Positions live in refs and are drawn straight to the DOM each
 * frame, so React only re-renders for rare events (hits, effects). The child pulls his monster
 * back anywhere on the arena and lets go to launch it at the enemy.
 */
export function Arena(props: ArenaProps) {
  const { player, enemy, hp, maxHp, hearts, maxHearts, tutorial } = props;
  const P = useRef(props);
  P.current = props;

  const wrap = useRef<HTMLDivElement>(null);
  const playerEl = useRef<HTMLDivElement>(null);
  const enemyEl = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const bands = useRef<(SVGLineElement | null)[]>([]);
  const dots = useRef<(SVGCircleElement | null)[]>([]);
  const shots = useRef<(SVGGElement | null)[]>([]);
  const [scale, setScale] = useState(1);
  const scaleRef = useRef(1);
  const [effects, setEffects] = useState<Effect[]>([]);
  const [enemyHurt, setEnemyHurt] = useState(false);
  const [playerHurt, setPlayerHurt] = useState(false);
  const [mode, setModeState] = useState<Mode>('home');

  const enemyR = enemy.boss ? BOSS_R : ENEMY_R;
  const sim = useRef({
    player: { ...PLAYER_HOME, vx: 0, vy: 0, r: PLAYER_R } as Body,
    enemy: { x: 260, y: 220, vx: 70, vy: 50, r: enemyR } as Body,
    mode: 'home' as Mode,
    dragStart: null as Vec | null,
    drag: { x: 0, y: 0 } as Vec,
    launchPower: 0,
    flyTime: 0,
    bounced: false,
    hitThisLaunch: false,
    spin: 0,
    charge: 0,
    stunUntil: 0,
    shots: [] as Body[],
    returnFrom: { x: 0, y: 0 } as Vec,
    returnT: 0,
    t: 0,
    lastStretch: 0,
  });
  const setMode = (m: Mode) => { sim.current.mode = m; setModeState(m); };

  const effectId = useRef(0);
  const addEffect = (x: number, y: number, text: string, cls = '') => {
    const id = ++effectId.current;
    setEffects((e) => [...e, { id, x, y, text, cls }]);
    window.setTimeout(() => setEffects((e) => e.filter((f) => f.id !== id)), 900);
  };

  // Keep the logical arena scaled to the element's width.
  useLayoutEffect(() => {
    const el = wrap.current!;
    const ro = new ResizeObserver(() => { const s = el.clientWidth / ARENA.w; scaleRef.current = s; setScale(s); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The game loop.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = sim.current;
      const p = P.current;
      if (!p.paused) update(s, p, dt);
      draw(s, p);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function update(s: typeof sim.current, p: ArenaProps, dt: number) {
    s.t += dt;
    // Enemy floats around its side, wobbles when stunned.
    const stunned = s.t < s.stunUntil;
    const er = step(s.enemy, dt, 0.8, ENEMY_ZONE);
    s.enemy = er.body;
    const cruise = p.enemy.boss ? 130 : p.enemy.sleepy ? 25 : 90;
    if (!stunned && speedOf(s.enemy) < cruise * 0.6) {
      const a = Math.random() * Math.PI * 2;
      s.enemy.vx += Math.cos(a) * cruise;
      s.enemy.vy += Math.sin(a) * cruise;
    }
    // Enemy charges and fires.
    if (p.enemyAttacks && !stunned) {
      s.charge += dt / p.chargeSeconds;
      if (s.charge >= 1) {
        s.charge = 0;
        if (s.shots.length < MAX_SHOTS) {
          const dx = s.player.x - s.enemy.x, dy = s.player.y - s.enemy.y, d = Math.hypot(dx, dy) || 1;
          const v = p.enemy.boss ? 420 : 340;
          s.shots.push({ x: s.enemy.x + (dx / d) * s.enemy.r, y: s.enemy.y + (dy / d) * s.enemy.r, vx: (dx / d) * v, vy: (dy / d) * v, r: 20 });
          play('enemyShot');
        }
      }
    }
    // Player.
    if (s.mode === 'home') {
      s.player = { ...s.player, x: PLAYER_HOME.x, y: PLAYER_HOME.y + Math.sin(s.t * 3) * 4, vx: 0, vy: 0 };
    } else if (s.mode === 'drag') {
      // Keep the monster fully inside the arena while pulled back; the pull vector still sets the power.
      const m = PLAYER_R + 4;
      s.player = { ...s.player,
        x: Math.min(ARENA.w - m, Math.max(m, PLAYER_HOME.x + s.drag.x)),
        y: Math.min(ARENA.h - m, Math.max(m, PLAYER_HOME.y + s.drag.y)) };
    } else if (s.mode === 'fly') {
      s.flyTime += dt;
      const r = step(s.player, dt);
      s.player = r.body;
      if (r.bounced) { s.bounced = true; play('bounce'); }
      s.spin += speedOf(s.player) * dt * 0.6;
      if (!s.hitThisLaunch) {
        const c = collide(s.player, s.enemy);
        if (c) {
          s.player = c.a;
          s.enemy = c.b;
          s.hitThisLaunch = true;
          const dmg = damage(s.launchPower, c.speed, s.bounced);
          if (dmg > 0) {
            s.stunUntil = s.t + 1.5;
            s.charge = 0;
            play('hit');
            window.setTimeout(() => play('stun'), 150);
            const mx = (s.player.x + s.enemy.x) / 2, my = (s.player.y + s.enemy.y) / 2;
            addEffect(mx, my, '💥', 'boom');
            addEffect(s.enemy.x, s.enemy.y - s.enemy.r - 10, `−${dmg}${s.bounced ? ' ✨' : ''}`, 'dmg');
            setEnemyHurt(true);
            window.setTimeout(() => setEnemyHurt(false), 600);
            p.onHit(dmg, s.bounced);
          }
        }
      }
      if (speedOf(s.player) < STOP_SPEED || s.flyTime > 3.5) {
        s.returnFrom = { x: s.player.x, y: s.player.y };
        s.returnT = 0;
        setMode('return');
      }
    } else if (s.mode === 'return') {
      s.returnT = Math.min(1, s.returnT + dt / 0.45);
      const k = 1 - (1 - s.returnT) ** 3;
      s.player = { ...s.player, x: s.returnFrom.x + (PLAYER_HOME.x - s.returnFrom.x) * k, y: s.returnFrom.y + (PLAYER_HOME.y - s.returnFrom.y) * k };
      s.spin *= 0.9;
      if (s.returnT >= 1) { s.spin = 0; setMode('home'); }
    }
    // Enemy shots: hit his monster, or get smashed if he's flying through them.
    s.shots = s.shots.filter((b) => {
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < -40 || b.x > ARENA.w + 40 || b.y < -40 || b.y > ARENA.h + 40) return false;
      if (Math.hypot(b.x - s.player.x, b.y - s.player.y) < b.r + s.player.r * 0.85) {
        if (s.mode === 'fly') {
          play('block');
          addEffect(b.x, b.y, '🛡️', 'boom');
        } else {
          play('ouch');
          addEffect(s.player.x, s.player.y - s.player.r - 10, '💔', 'dmg');
          setPlayerHurt(true);
          window.setTimeout(() => setPlayerHurt(false), 700);
          p.onPlayerHit?.();
        }
        return false;
      }
      return true;
    });
  }

  function draw(s: typeof sim.current, p: ArenaProps) {
    const k = scaleRef.current;
    const place = (el: HTMLDivElement | null, b: Body, rot = 0) => {
      if (el) el.style.transform = `translate(${(b.x - b.r) * k}px, ${(b.y - b.r) * k}px) rotate(${rot}deg)`;
    };
    place(playerEl.current, s.player, s.spin);
    const wob = s.t < s.stunUntil ? Math.sin(s.t * 30) * 8 : 0;
    place(enemyEl.current, s.enemy, wob);
    // charge ring
    if (ring.current) {
      const R = s.enemy.r + 14, C = 2 * Math.PI * R;
      ring.current.setAttribute('cx', String(s.enemy.x));
      ring.current.setAttribute('cy', String(s.enemy.y));
      ring.current.setAttribute('r', String(R));
      ring.current.style.strokeDasharray = `${C}`;
      ring.current.style.strokeDashoffset = `${C * (1 - s.charge)}`;
      ring.current.style.stroke = `hsl(${50 - 50 * s.charge}, 95%, 55%)`;
      ring.current.style.opacity = p.enemyAttacks ? '1' : '0';
    }
    // slingshot bands
    bands.current.forEach((l, i) => {
      if (!l) return;
      const show = s.mode === 'drag' || s.mode === 'home';
      l.setAttribute('x1', String(PRONGS[i].x)); l.setAttribute('y1', String(PRONGS[i].y));
      l.setAttribute('x2', String(show ? s.player.x : PRONGS[i].x)); l.setAttribute('y2', String(show ? s.player.y : PRONGS[i].y));
      l.style.opacity = show && p.power > 0 ? '1' : '0';
    });
    // aim dots
    const path = s.mode === 'drag' ? predictPath(s.player, launchVelocity(s.drag, p.power), DOTS) : [];
    dots.current.forEach((d, i) => {
      if (!d) return;
      const pt = path[i];
      d.style.opacity = pt ? String(1 - i / DOTS) : '0';
      if (pt) { d.setAttribute('cx', String(pt.x)); d.setAttribute('cy', String(pt.y)); }
    });
    // enemy shots
    shots.current.forEach((g, i) => {
      if (!g) return;
      const b = s.shots[i];
      g.style.opacity = b ? '1' : '0';
      if (b) g.setAttribute('transform', `translate(${b.x} ${b.y}) rotate(${s.t * 400})`);
    });
  }

  // Pulling: start anywhere on the arena once his monster is charged.
  const toLogical = (e: React.PointerEvent): Vec => {
    const r = wrap.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scaleRef.current, y: (e.clientY - r.top) / scaleRef.current };
  };
  const onDown = (e: React.PointerEvent) => {
    const s = sim.current;
    if (P.current.paused || P.current.power <= 0 || s.mode !== 'home') return;
    wrap.current!.setPointerCapture(e.pointerId);
    s.dragStart = toLogical(e);
    s.drag = { x: 0, y: 0 };
    setMode('drag');
  };
  const onMove = (e: React.PointerEvent) => {
    const s = sim.current;
    if (s.mode !== 'drag' || !s.dragStart) return;
    const pt = toLogical(e);
    s.drag = clampDrag({ x: pt.x - s.dragStart.x, y: pt.y - s.dragStart.y });
    if (s.t - s.lastStretch > 0.12 && Math.hypot(s.drag.x, s.drag.y) > 20) { s.lastStretch = s.t; play('stretch'); }
  };
  const onUp = () => {
    const s = sim.current;
    if (s.mode !== 'drag') return;
    s.dragStart = null;
    if (Math.hypot(s.drag.x, s.drag.y) < 30) { setMode('home'); return; }
    const v = launchVelocity(s.drag, P.current.power);
    s.player = { ...s.player, vx: v.x, vy: v.y };
    s.launchPower = P.current.power;
    s.flyTime = 0;
    s.bounced = false;
    s.hitThisLaunch = false;
    setMode('fly');
    play('launch');
    P.current.onLaunch();
  };

  const armed = props.power > 0;
  return (
    <div className={`arena2 ${enemy.boss ? 'boss' : ''} ${armed && mode === 'home' ? 'armed' : ''}`} ref={wrap}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <div className="arena-hud" dir="ltr">
        <div className="hpbar enemy-hp"><div style={{ width: `${Math.max(0, hp / maxHp) * 100}%` }} /></div>
        {maxHearts !== undefined && (
          <div className="hearts">{Array.from({ length: maxHearts }, (_, i) => <span key={i} className={i < (hearts ?? 0) ? '' : 'lost'}>❤️</span>)}</div>
        )}
      </div>
      <svg className="arena-svg" viewBox={`0 0 ${ARENA.w} ${ARENA.h}`} preserveAspectRatio="none">
        <circle ref={ring} fill="none" strokeWidth="7" strokeLinecap="round" />
        {/* slingshot post */}
        <path d={`M${PRONGS[0].x} ${PRONGS[0].y} Q${PLAYER_HOME.x + 40} ${PLAYER_HOME.y} ${PRONGS[1].x} ${PRONGS[1].y}`} stroke="#8b5a2b" strokeWidth="9" fill="none" strokeLinecap="round" opacity="0.55" />
        {[0, 1].map((i) => <line key={i} ref={(el) => { bands.current[i] = el; }} stroke="#ff7a59" strokeWidth="6" strokeLinecap="round" />)}
        {Array.from({ length: DOTS }, (_, i) => <circle key={i} ref={(el) => { dots.current[i] = el; }} r="7" fill="#fff" opacity="0" />)}
        {Array.from({ length: MAX_SHOTS }, (_, i) => (
          <g key={i} ref={(el) => { shots.current[i] = el; }} opacity="0">
            <circle r="20" fill="#ff4d6d" stroke="#2a1f3d" strokeWidth="3" />
            <path d="M-10 0 L10 0 M0 -10 L0 10" stroke="#ffd23f" strokeWidth="4" strokeLinecap="round" />
          </g>
        ))}
      </svg>
      <div className="body enemy-body" ref={enemyEl} style={{ width: enemyR * 2 * scale, height: enemyR * 2 * scale }}>
        <Monster species={enemy.species} stage={enemy.stage} boss={enemy.boss} size={enemyR * 2 * scale}
          mood={enemyHurt ? 'hurt' : enemy.sleepy ? 'sleep' : 'happy'} />
      </div>
      <div className={`body player-body ${armed ? 'charged' : ''} ${playerHurt ? 'ouch' : ''}`} ref={playerEl} style={{ width: PLAYER_R * 2 * scale, height: PLAYER_R * 2 * scale }}>
        <Monster species={player.species} stage={player.stage} size={PLAYER_R * 2 * scale} flip mood={playerHurt ? 'hurt' : 'happy'} />
        {armed && <div className="power-badge">⚡{props.power >= 1.3 ? '⚡' : ''}</div>}
      </div>
      {tutorial && armed && mode === 'home' && (
        <div className="tutorial-hand" style={{ left: PLAYER_HOME.x * scale, top: PLAYER_HOME.y * scale }}>☝️</div>
      )}
      {effects.map((f) => (
        <div key={f.id} className={`effect ${f.cls}`} style={{ left: f.x * scale, top: f.y * scale }}>{f.text}</div>
      ))}
    </div>
  );
}
