import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Monster } from '../monsters/Monster';
import { play } from '../lib/sound';
import {
  ARENA, BOSS_R, CRIT_MULT, ENEMY_R, MAX_SPEED, PLAYER_HOME, PLAYER_R, STOP_SPEED, SUPER_ICON,
  bumperCollide, clampDrag, collide, damage, isCritical, launchVelocity, layoutBumpers, predictPath,
  randomWeakAngle, speedOf, step, touching,
  type Body, type SuperKind, type Vec,
} from './physics';

export type BubbleState = 'live' | 'wrong' | 'glow' | 'popped';
export interface Bubbles { key: number; items: { value: string; state: BubbleState }[] }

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
  /** Battle extras: bumpers, the enemy's weak spot, and swipe-to-dodge. */
  extras?: boolean;
  /** "Shoot the answer": number bubbles floating in the arena. */
  bubbles?: Bubbles | null;
  /** His monster touched bubble i. Returns the new shot power if it was right, or null. */
  onBubble?: (i: number) => number | null;
  /** Monster level bonus to damage. */
  dmgMult?: number;
  superKind?: SuperKind;
  /** Super bar 0..1; at 1 a tap on his monster readies the super move. */
  superFill?: number;
  onSuperArmed?: () => void;
  superTutorial?: boolean;
}

type Mode = 'home' | 'drag' | 'fly' | 'return';
interface Effect { id: number; x: number; y: number; text: string; cls: string }

const DOTS = 14;
const MAX_SHOTS = 3;
const MAX_BUBBLES = 4;
const BUBBLE_R = 46;
const TRAIL = 36;
const ENEMY_ZONE = { x0: 0, y0: 0, x1: 640, y1: ARENA.h };
const BUBBLE_ZONE = { x0: 250, y0: 40, x1: 760, y1: ARENA.h - 10 };
const PRONGS = [{ x: PLAYER_HOME.x + 8, y: PLAYER_HOME.y - 62 }, { x: PLAYER_HOME.x + 8, y: PLAYER_HOME.y + 62 }];
const DODGE_SECS = 0.9;
const DODGE_DIST = 120;

/**
 * The real-time battle arena. Positions live in refs and are drawn straight to the DOM each
 * frame, so React only re-renders for rare events (hits, effects). Gestures on the arena:
 * pull back and let go = launch; a quick swipe up or down = dodge; a tap on his monster when
 * the super bar is full = ready the super move.
 */
export function Arena(props: ArenaProps) {
  const { player, enemy, hp, maxHp, hearts, maxHearts, tutorial, extras, bubbles, superKind, superFill = 0 } = props;
  const P = useRef(props);
  P.current = props;

  const wrap = useRef<HTMLDivElement>(null);
  const playerEl = useRef<HTMLDivElement>(null);
  const enemyEl = useRef<HTMLDivElement>(null);
  const weakEl = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const bands = useRef<(SVGLineElement | null)[]>([]);
  const dots = useRef<(SVGCircleElement | null)[]>([]);
  const shots = useRef<(SVGGElement | null)[]>([]);
  const trailEls = useRef<(SVGCircleElement | null)[]>([]);
  const bumperEls = useRef<(SVGGElement | null)[]>([]);
  const bubbleEls = useRef<(HTMLDivElement | null)[]>([]);
  const cloneEls = useRef<(HTMLDivElement | null)[]>([]);
  const [scale, setScale] = useState(1);
  const scaleRef = useRef(1);
  const [effects, setEffects] = useState<Effect[]>([]);
  const [enemyHurt, setEnemyHurt] = useState(false);
  const [playerHurt, setPlayerHurt] = useState(false);
  const [frozen, setFrozen] = useState(false);
  const [shake, setShake] = useState(false);
  const [superArmed, setSuperArmedState] = useState(false);
  const [superActive, setSuperActiveState] = useState<SuperKind | null>(null);
  const [mode, setModeState] = useState<Mode>('home');

  const enemyR = enemy.boss ? BOSS_R : ENEMY_R;
  const sim = useRef({
    player: { ...PLAYER_HOME, vx: 0, vy: 0, r: PLAYER_R } as Body,
    enemy: { x: 220, y: 220, vx: 70, vy: 50, r: enemyR } as Body,
    mode: 'home' as Mode,
    press: null as { pt: Vec; at: number; onPlayer: boolean } | null,
    dragStart: null as Vec | null,
    drag: { x: 0, y: 0 } as Vec,
    launchPower: 0,
    flyTime: 0,
    bounced: false,
    bounces: 0,
    hitThisLaunch: false,
    lastHitAt: -9,
    bubbleHitThisLaunch: false,
    spin: 0,
    charge: 0,
    stunUntil: 0,
    frozenUntil: 0,
    shots: [] as Body[],
    returnFrom: { x: 0, y: 0 } as Vec,
    returnT: 0,
    t: 0,
    lastStretch: 0,
    dodgeAt: -9,
    dodgeDir: 0,
    weakAngle: randomWeakAngle(Math.random),
    bumpers: [] as Body[],
    bumpersReady: false,
    bumperBaseY: [] as number[],
    bubbleKey: -1,
    bubbles: [] as Body[],
    superArmed: false,
    superActive: null as SuperKind | null,
    clones: [] as { body: Body; hit: boolean }[],
    trail: [] as { x: number; y: number; t: number }[],
    lastTrail: 0,
    burns: 0,
    lastBurn: 0,
  });
  const setMode = (m: Mode) => { sim.current.mode = m; setModeState(m); };
  const setSuperArmed = (v: boolean) => { sim.current.superArmed = v; setSuperArmedState(v); };
  const setSuperActive = (v: SuperKind | null) => { sim.current.superActive = v; setSuperActiveState(v); };

  // Bumpers: a new layout each battle (only with extras). On boss battles the first one moves.
  if (!sim.current.bumpersReady) {
    sim.current.bumpersReady = true;
    if (extras) {
      const n = enemy.boss ? 3 : 2;
      sim.current.bumpers = layoutBumpers(n, Math.random);
      sim.current.bumperBaseY = sim.current.bumpers.map((b) => b.y);
    }
  }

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

  // New answer bubbles: spread them out in the middle of the arena, drifting slowly.
  const bubbleKey = bubbles?.key ?? -1;
  const bubbleCount = bubbles?.items.length ?? 0;
  useLayoutEffect(() => {
    const s = sim.current;
    s.bubbleKey = bubbleKey;
    s.bubbles = [];
    // Bubbles that appear while he is mid-flight only count from his next launch: no accidental answers.
    if (s.mode === 'fly' || s.mode === 'return') s.bubbleHitThisLaunch = true;
    for (let tries = 0; s.bubbles.length < bubbleCount && tries < 800; tries++) {
      const b: Body = {
        x: BUBBLE_ZONE.x0 + BUBBLE_R + Math.random() * (BUBBLE_ZONE.x1 - BUBBLE_ZONE.x0 - 2 * BUBBLE_R),
        y: BUBBLE_ZONE.y0 + BUBBLE_R + Math.random() * (BUBBLE_ZONE.y1 - BUBBLE_ZONE.y0 - 2 * BUBBLE_R),
        vx: (Math.random() - 0.5) * 70, vy: (Math.random() - 0.5) * 70, r: BUBBLE_R,
      };
      const relaxed = tries > 600;
      if (Math.hypot(b.x - PLAYER_HOME.x, b.y - PLAYER_HOME.y) < 190) continue;
      if (!relaxed && s.bubbles.some((o) => Math.hypot(o.x - b.x, o.y - b.y) < BUBBLE_R * 2.3)) continue;
      if (!relaxed && s.bumpers.some((o) => Math.hypot(o.x - b.x, o.y - b.y) < BUBBLE_R + o.r + 10)) continue;
      s.bubbles.push(b);
    }
  }, [bubbleKey, bubbleCount]);

  // Developer builds only: an aim helper for automated tests. Finds the pull (in arena units)
  // whose flight passes closest to a target, bumpers included. Not in the production build.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as { __aim?: (tx: number, ty: number) => Vec };
    w.__aim = (tx, ty) => {
      const s = sim.current;
      let best = { d: Infinity, drag: { x: 1, y: 0 } as Vec };
      for (let deg = 0; deg < 360; deg += 1) {
        const a = (deg * Math.PI) / 180;
        const drag = { x: Math.cos(a) * 180, y: Math.sin(a) * 180 };
        const v = launchVelocity(drag, P.current.power || 1);
        let b: Body = { ...PLAYER_HOME, vx: v.x, vy: v.y, r: PLAYER_R };
        let dmin = Infinity;
        for (let i = 0; i < 120; i++) {
          b = step(b, 1 / 60).body;
          for (const k of s.bumpers) { const c = bumperCollide(b, k); if (c) b = c; }
          dmin = Math.min(dmin, Math.hypot(b.x - tx, b.y - ty) + i * 0.5); // prefer quick paths
          if (speedOf(b) < STOP_SPEED) break;
        }
        if (dmin < best.d) best = { d: dmin, drag };
      }
      return best.drag;
    };
    return () => { delete w.__aim; };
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

  /** His monster (or a super clone) hits the enemy. */
  function hitEnemy(s: typeof sim.current, p: ArenaProps, body: Body, speed: number) {
    const mid = { x: (body.x + s.enemy.x) / 2, y: (body.y + s.enemy.y) / 2 };
    const crit = !!p.extras && isCritical(s.enemy, mid, s.weakAngle);
    const isFrozen = s.t < s.frozenUntil;
    let mult = (p.dmgMult ?? 1) * (crit ? CRIT_MULT : 1) * (isFrozen ? 2 : 1);
    if (s.superActive === 'fire') mult *= 1.5;
    if (s.superActive === 'lightning') mult *= Math.min(2.5, 1 + 0.25 * s.bounces);
    const dmg = damage(s.launchPower, speed, s.bounced, mult);
    if (dmg <= 0) return;
    s.stunUntil = s.t + 1.5;
    s.charge = 0;
    s.lastHitAt = s.t;
    play(crit ? 'crit' : 'hit');
    window.setTimeout(() => play('stun'), 150);
    addEffect(mid.x, mid.y, '💥', 'boom');
    addEffect(s.enemy.x, s.enemy.y - s.enemy.r - 10, `−${dmg}${s.bounced ? ' ✨' : ''}`, 'dmg');
    if (crit) {
      addEffect(s.enemy.x, s.enemy.y + s.enemy.r * 0.2, 'קריטי!', 'crit');
      setShake(true);
      window.setTimeout(() => setShake(false), 350);
    }
    if (s.superActive === 'freeze' && !isFrozen) {
      s.frozenUntil = s.t + 5;
      s.enemy = { ...s.enemy, vx: 0, vy: 0 };
      play('freeze');
      addEffect(s.enemy.x, s.enemy.y, '❄️', 'boom');
      setFrozen(true);
      window.setTimeout(() => setFrozen(false), 5000);
    }
    if (p.extras) s.weakAngle = randomWeakAngle(Math.random);
    setEnemyHurt(true);
    window.setTimeout(() => setEnemyHurt(false), 600);
    p.onHit(dmg, s.bounced);
  }

  /** A flying body (his monster or a clone) touches answer bubbles. Only the first bubble of a launch counts. */
  function touchBubbles(s: typeof sim.current, p: ArenaProps, body: Body) {
    if (s.bubbleHitThisLaunch || !p.bubbles || s.bubbleKey !== p.bubbles.key) return;
    for (let i = 0; i < s.bubbles.length; i++) {
      const st = p.bubbles.items[i]?.state;
      if (st !== 'live' && st !== 'glow') continue;
      if (!touching(body, s.bubbles[i])) continue;
      s.bubbleHitThisLaunch = true;
      const res = p.onBubble?.(i) ?? null;
      const b = s.bubbles[i];
      if (res !== null) {
        s.launchPower = Math.max(s.launchPower, res);
        play('pop');
        addEffect(b.x, b.y, '✅', 'boom');
      } else {
        play('wrong');
        addEffect(b.x, b.y, '❌', 'boom');
      }
      return;
    }
  }

  function update(s: typeof sim.current, p: ArenaProps, dt: number) {
    s.t += dt;
    // Moving bumper on boss battles.
    if (p.enemy.boss && s.bumpers[0]) {
      const ny = Math.min(ARENA.h - 50, Math.max(50, s.bumperBaseY[0] + Math.sin(s.t * 0.8) * 90));
      s.bumpers[0] = { ...s.bumpers[0], y: ny };
    }
    // Enemy floats around its side, wobbles when stunned, stands still when frozen.
    const isFrozen = s.t < s.frozenUntil;
    const stunned = s.t < s.stunUntil || isFrozen;
    if (!isFrozen) {
      const er = step(s.enemy, dt, 0.8, ENEMY_ZONE);
      s.enemy = er.body;
      for (const k of s.bumpers) { const c = bumperCollide(s.enemy, k, 1); if (c) s.enemy = c; }
      const cruise = p.enemy.boss ? 130 : p.enemy.sleepy ? 25 : 90;
      if (!stunned && speedOf(s.enemy) < cruise * 0.6) {
        const a = Math.random() * Math.PI * 2;
        s.enemy.vx += Math.cos(a) * cruise;
        s.enemy.vy += Math.sin(a) * cruise;
      }
    }
    // Enemy charges and fires.
    if (p.enemyAttacks && !stunned) {
      s.charge += dt / p.chargeSeconds;
      if (s.charge >= 1) {
        s.charge = 0;
        if (s.shots.length < MAX_SHOTS) {
          const dx = PLAYER_HOME.x - s.enemy.x, dy = PLAYER_HOME.y - s.enemy.y, d = Math.hypot(dx, dy) || 1;
          const v = p.enemy.boss ? 420 : 340;
          s.shots.push({ x: s.enemy.x + (dx / d) * s.enemy.r, y: s.enemy.y + (dy / d) * s.enemy.r, vx: (dx / d) * v, vy: (dy / d) * v, r: 20 });
          play('enemyShot');
        }
      }
    }
    // Answer bubbles drift and bounce.
    s.bubbles = s.bubbles.map((b) => {
      let nb = step(b, dt, 0, BUBBLE_ZONE).body;
      for (const k of s.bumpers) { const c = bumperCollide(nb, k, 1); if (c) nb = c; }
      return nb;
    });
    // Bubbles bounce off each other instead of overlapping.
    for (let i = 0; i < s.bubbles.length; i++) {
      for (let j = i + 1; j < s.bubbles.length; j++) {
        const a = s.bubbles[i], b = s.bubbles[j];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, gap = a.r + b.r - d;
        if (gap <= 0) continue;
        const nx = dx / d, ny = dy / d;
        s.bubbles[i] = { ...a, x: a.x - nx * gap / 2, y: a.y - ny * gap / 2, vx: -Math.abs(a.vx) * Math.sign(nx || 1), vy: -Math.abs(a.vy) * Math.sign(ny || 1) };
        s.bubbles[j] = { ...b, x: b.x + nx * gap / 2, y: b.y + ny * gap / 2, vx: Math.abs(b.vx) * Math.sign(nx || 1), vy: Math.abs(b.vy) * Math.sign(ny || 1) };
      }
    }
    // Player.
    const dodging = s.t - s.dodgeAt < DODGE_SECS;
    if (s.mode === 'home') {
      let y = PLAYER_HOME.y + Math.sin(s.t * 3) * 4;
      if (dodging) y += s.dodgeDir * DODGE_DIST * Math.sin(Math.PI * (s.t - s.dodgeAt) / DODGE_SECS);
      y = Math.min(ARENA.h - PLAYER_R, Math.max(PLAYER_R, y));
      s.player = { ...s.player, x: PLAYER_HOME.x, y, vx: 0, vy: 0 };
    } else if (s.mode === 'drag') {
      // Keep the monster fully inside the arena while pulled back; the pull vector still sets the power.
      const m = PLAYER_R + 4;
      s.player = { ...s.player,
        x: Math.min(ARENA.w - m, Math.max(m, PLAYER_HOME.x + s.drag.x)),
        y: Math.min(ARENA.h - m, Math.max(m, PLAYER_HOME.y + s.drag.y)) };
    } else if (s.mode === 'fly') {
      s.flyTime += dt;
      const lightning = s.superActive === 'lightning' && s.flyTime < 2;
      const r = step(s.player, dt, lightning ? 0 : undefined);
      s.player = r.body;
      let bounced = r.bounced;
      for (const k of s.bumpers) {
        const c = bumperCollide(s.player, k);
        if (c) { s.player = c; bounced = true; play('boing'); addEffect(k.x, k.y - k.r, '✨', 'spark'); }
      }
      if (bounced) { s.bounced = true; s.bounces++; if (r.bounced) play('bounce'); }
      s.spin += speedOf(s.player) * dt * 0.6;
      // Lightning can hit again after a short pause; other shots hit once.
      const canHit = !s.hitThisLaunch || (s.superActive === 'lightning' && s.t - s.lastHitAt > 0.4);
      if (canHit) {
        const c = collide(s.player, s.enemy);
        if (c) {
          s.player = c.a;
          s.enemy = s.t < s.frozenUntil ? s.enemy : c.b;
          s.hitThisLaunch = true;
          hitEnemy(s, p, s.player, c.speed);
        }
      }
      touchBubbles(s, p, s.player);
      // Super: clones.
      s.clones = s.clones.map((cl) => {
        let b = step(cl.body, dt).body;
        for (const k of s.bumpers) { const c = bumperCollide(b, k); if (c) b = c; }
        let hit = cl.hit;
        if (!hit) {
          const c = collide(b, s.enemy);
          if (c) { b = c.a; hit = true; hitEnemy(s, p, b, c.speed); }
        }
        return { body: b, hit }; // clones hit the enemy but leave the answer bubbles alone
      });
      // Super: fire trail.
      if (s.superActive === 'fire' && s.t - s.lastTrail > 0.035) {
        s.lastTrail = s.t;
        s.trail.push({ x: s.player.x, y: s.player.y, t: s.t });
        if (s.trail.length > TRAIL) s.trail.shift();
      }
      const maxFly = s.superActive === 'lightning' ? 2.6 : 3.5;
      if (speedOf(s.player) < STOP_SPEED || s.flyTime > maxFly) {
        s.returnFrom = { x: s.player.x, y: s.player.y };
        s.returnT = 0;
        s.clones = [];
        if (s.superActive && s.superActive !== 'fire') setSuperActive(null);
        setMode('return');
      }
    } else if (s.mode === 'return') {
      s.returnT = Math.min(1, s.returnT + dt / 0.45);
      const k = 1 - (1 - s.returnT) ** 3;
      s.player = { ...s.player, x: s.returnFrom.x + (PLAYER_HOME.x - s.returnFrom.x) * k, y: s.returnFrom.y + (PLAYER_HOME.y - s.returnFrom.y) * k };
      s.spin *= 0.9;
      if (s.returnT >= 1) { s.spin = 0; setMode('home'); }
    }
    // Fire trail burns the enemy if it floats through (up to 4 burns per super).
    s.trail = s.trail.filter((pt) => s.t - pt.t < 2.5);
    if (s.trail.length === 0 && s.superActive === 'fire' && s.mode !== 'fly') setSuperActive(null);
    if (s.trail.length && s.burns < 4 && s.t - s.lastBurn > 0.5
      && s.trail.some((pt) => Math.hypot(pt.x - s.enemy.x, pt.y - s.enemy.y) < s.enemy.r + 18)) {
      s.burns++;
      s.lastBurn = s.t;
      play('burn');
      addEffect(s.enemy.x, s.enemy.y - s.enemy.r - 10, '🔥 −1', 'dmg');
      p.onHit(1, false);
    }
    // Enemy shots: hit his monster, miss if he dodged, or get smashed if he's flying through them.
    s.shots = s.shots.filter((b) => {
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < -40 || b.x > ARENA.w + 40 || b.y < -40 || b.y > ARENA.h + 40) return false;
      if (Math.hypot(b.x - s.player.x, b.y - s.player.y) < b.r + s.player.r * 0.85) {
        if (s.mode === 'fly') {
          play('block');
          addEffect(b.x, b.y, '🛡️', 'boom');
        } else if (s.t - s.dodgeAt < DODGE_SECS) {
          return true; // dodged: it flies past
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
    const place = (el: HTMLDivElement | null, b: Body | undefined, rot = 0) => {
      if (!el) return;
      if (!b) { el.style.opacity = '0'; return; }
      el.style.opacity = '';
      el.style.transform = `translate(${(b.x - b.r) * k}px, ${(b.y - b.r) * k}px) rotate(${rot}deg)`;
    };
    place(playerEl.current, s.player, s.spin);
    const wob = s.t < s.stunUntil && s.t >= s.frozenUntil ? Math.sin(s.t * 30) * 8 : 0;
    place(enemyEl.current, s.enemy, wob);
    cloneEls.current.forEach((el, i) => place(el, s.clones[i]?.body, s.spin));
    if (weakEl.current) {
      const R = s.enemy.r * 0.92;
      weakEl.current.style.transform = `translate(${(s.enemy.x + Math.cos(s.weakAngle) * R) * k}px, ${(s.enemy.y + Math.sin(s.weakAngle) * R) * k}px) translate(-50%, -50%)`;
    }
    bubbleEls.current.forEach((el, i) => {
      if (!el) return;
      const b = s.bubbleKey === p.bubbles?.key ? s.bubbles[i] : undefined;
      if (!b) { el.style.visibility = 'hidden'; return; }
      el.style.visibility = '';
      el.style.transform = `translate(${(b.x - b.r) * k}px, ${(b.y - b.r) * k}px)`;
    });
    bumperEls.current.forEach((g, i) => {
      const b = s.bumpers[i];
      if (g && b) g.setAttribute('transform', `translate(${b.x} ${b.y})`);
    });
    trailEls.current.forEach((c, i) => {
      if (!c) return;
      const pt = s.trail[i];
      if (!pt) { c.style.opacity = '0'; return; }
      const age = (s.t - pt.t) / 2.5;
      c.setAttribute('cx', String(pt.x)); c.setAttribute('cy', String(pt.y));
      c.setAttribute('r', String(26 * (1 - age * 0.6)));
      c.style.opacity = String(0.85 * (1 - age));
    });
    // charge ring
    if (ring.current) {
      const R = s.enemy.r + 14, C = 2 * Math.PI * R;
      ring.current.setAttribute('cx', String(s.enemy.x));
      ring.current.setAttribute('cy', String(s.enemy.y));
      ring.current.setAttribute('r', String(R));
      ring.current.style.strokeDasharray = `${C}`;
      ring.current.style.strokeDashoffset = `${C * (1 - s.charge)}`;
      ring.current.style.stroke = s.t < s.frozenUntil ? '#9be7f0' : `hsl(${50 - 50 * s.charge}, 95%, 55%)`;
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
    const path = s.mode === 'drag'
      ? predictPath(s.player, superVelocity(launchVelocity(s.drag, p.power), s.superArmed ? p.superKind : undefined), DOTS, s.bumpers)
      : [];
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

  // Gestures.
  const toLogical = (e: React.PointerEvent): Vec => {
    const r = wrap.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scaleRef.current, y: (e.clientY - r.top) / scaleRef.current };
  };
  const onDown = (e: React.PointerEvent) => {
    const s = sim.current;
    if (P.current.paused || s.mode !== 'home') return;
    wrap.current!.setPointerCapture(e.pointerId);
    const pt = toLogical(e);
    s.press = { pt, at: performance.now(), onPlayer: Math.hypot(pt.x - s.player.x, pt.y - s.player.y) < PLAYER_R * 1.5 };
    if (P.current.power > 0) {
      s.dragStart = pt;
      s.drag = { x: 0, y: 0 };
      setMode('drag');
    }
  };
  const onMove = (e: React.PointerEvent) => {
    const s = sim.current;
    if (s.mode !== 'drag' || !s.dragStart) return;
    const pt = toLogical(e);
    s.drag = clampDrag({ x: pt.x - s.dragStart.x, y: pt.y - s.dragStart.y });
    if (s.t - s.lastStretch > 0.12 && Math.hypot(s.drag.x, s.drag.y) > 20) { s.lastStretch = s.t; play('stretch'); }
  };
  const onUp = (e: React.PointerEvent) => {
    const s = sim.current;
    const press = s.press;
    s.press = null;
    if (!press) return;
    const pt = toLogical(e);
    const dx = pt.x - press.pt.x, dy = pt.y - press.pt.y;
    const moved = Math.hypot(dx, dy);
    const dur = performance.now() - press.at;
    const p = P.current;
    // Tap on his monster with a full super bar: ready the super move.
    if (moved < 18 && dur < 450 && press.onPlayer && (p.superFill ?? 0) >= 1 && p.superKind && !s.superArmed) {
      setSuperArmed(true);
      play('superReady');
      addEffect(s.player.x, s.player.y - s.player.r - 16, SUPER_ICON[p.superKind], 'boom');
      p.onSuperArmed?.();
      if (s.mode === 'drag') setMode('home');
      return;
    }
    // Quick swipe up or down: dodge.
    if (p.extras && moved > 40 && dur < 260 && Math.abs(dy) > 1.5 * Math.abs(dx)) {
      s.dodgeAt = s.t;
      s.dodgeDir = dy > 0 ? 1 : -1;
      if (PLAYER_HOME.y + s.dodgeDir * DODGE_DIST > ARENA.h - PLAYER_R + 40) s.dodgeDir = -1; // not enough room below
      play('dodge');
      addEffect(PLAYER_HOME.x + 40, PLAYER_HOME.y, '💨', 'boom');
      if (s.mode === 'drag') setMode('home');
      return;
    }
    if (s.mode !== 'drag') return;
    s.dragStart = null;
    if (Math.hypot(s.drag.x, s.drag.y) < 30) { setMode('home'); return; }
    const kind = s.superArmed ? p.superKind ?? null : null;
    const v = superVelocity(launchVelocity(s.drag, p.power), kind ?? undefined);
    s.player = { ...s.player, vx: v.x, vy: v.y };
    s.launchPower = p.power;
    s.flyTime = 0;
    s.bounced = false;
    s.bounces = 0;
    s.hitThisLaunch = false;
    s.bubbleHitThisLaunch = false;
    s.clones = [];
    if (kind) {
      setSuperArmed(false);
      setSuperActive(kind);
      play('superBurst');
      if (kind === 'split') {
        s.clones = [-0.28, 0.28].map((a) => ({
          body: { ...s.player, vx: v.x * Math.cos(a) - v.y * Math.sin(a), vy: v.x * Math.sin(a) + v.y * Math.cos(a) },
          hit: false,
        }));
      }
      if (kind === 'fire') { s.trail = []; s.burns = 0; }
    }
    setMode('fly');
    play('launch');
    p.onLaunch();
  };

  const armed = props.power > 0;
  const superReady = superFill >= 1 && !!superKind && !superArmed;
  return (
    <div data-mode={mode} className={`arena2 ${enemy.boss ? 'boss' : ''} ${armed && mode === 'home' ? 'armed' : ''} ${shake ? 'shake-hard' : ''}`} ref={wrap}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <div className="arena-hud" dir="ltr">
        <div className="hpbar enemy-hp"><div style={{ width: `${Math.max(0, hp / maxHp) * 100}%` }} /></div>
        {superKind && (
          <div className={`super-bar ${superReady ? 'full' : ''}`}>
            <span>{SUPER_ICON[superKind]}</span>
            <div><div style={{ width: `${Math.min(1, superFill) * 100}%` }} /></div>
          </div>
        )}
        {maxHearts !== undefined && (
          <div className="hearts">{Array.from({ length: maxHearts }, (_, i) => <span key={i} className={i < (hearts ?? 0) ? '' : 'lost'}>❤️</span>)}</div>
        )}
      </div>
      <svg className="arena-svg" viewBox={`0 0 ${ARENA.w} ${ARENA.h}`} preserveAspectRatio="none">
        {Array.from({ length: TRAIL }, (_, i) => <circle key={`t${i}`} ref={(el) => { trailEls.current[i] = el; }} r="20" fill="#ff8a3d" opacity="0" />)}
        {sim.current.bumpers.map((b, i) => (
          <g key={`b${i}`} className="bumper" ref={(el) => { bumperEls.current[i] = el; }} transform={`translate(${b.x} ${b.y})`}>
            <circle r={b.r} fill="#ff8fc7" stroke="#fff" strokeWidth="6" />
            <circle r={b.r * 0.45} fill="#fff" opacity="0.7" />
          </g>
        ))}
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
      {bubbles && bubbles.items.slice(0, MAX_BUBBLES).map((b, i) => (
        <div key={`${bubbles.key}-${i}`} ref={(el) => { bubbleEls.current[i] = el; }} className={`answer-bubble ${b.state}`} dir="ltr"
          data-value={b.value} style={{ width: BUBBLE_R * 2 * scale, height: BUBBLE_R * 2 * scale, fontSize: Math.max(14, (b.value.length > 3 ? 26 : 36) * scale * 1.4), visibility: 'hidden' }}>
          {b.value.replace(/-/g, '−')}
        </div>
      ))}
      <div className={`body enemy-body ${frozen ? 'frozen' : ''}`} ref={enemyEl} style={{ width: enemyR * 2 * scale, height: enemyR * 2 * scale }}>
        <Monster species={enemy.species} stage={enemy.stage} boss={enemy.boss} size={enemyR * 2 * scale}
          mood={enemyHurt ? 'hurt' : enemy.sleepy ? 'sleep' : 'happy'} />
      </div>
      {extras && <div className="weak-spot" ref={weakEl} style={{ fontSize: 30 * scale * 1.3 }}>⭐</div>}
      {[0, 1].map((i) => (
        <div key={`c${i}`} className="body clone-body" ref={(el) => { cloneEls.current[i] = el; }} style={{ width: PLAYER_R * 2 * scale, height: PLAYER_R * 2 * scale, opacity: 0 }}>
          <Monster species={player.species} stage={player.stage} size={PLAYER_R * 2 * scale} flip />
        </div>
      ))}
      <div className={`body player-body ${armed ? 'charged' : ''} ${playerHurt ? 'ouch' : ''} ${superReady ? 'super-ready' : ''} ${superArmed ? 'super-armed' : ''} ${superActive ? `super-${superActive}` : ''}`}
        ref={playerEl} style={{ width: PLAYER_R * 2 * scale, height: PLAYER_R * 2 * scale }}>
        <Monster species={player.species} stage={player.stage} size={PLAYER_R * 2 * scale} flip mood={playerHurt ? 'hurt' : 'happy'} />
        {superArmed && superKind ? <div className="power-badge">{SUPER_ICON[superKind]}</div>
          : armed && <div className="power-badge">⚡{props.power >= 1.3 ? '⚡' : ''}</div>}
      </div>
      {tutorial && armed && mode === 'home' && !superReady && (
        <div className="tutorial-hand" style={{ left: PLAYER_HOME.x * scale, top: PLAYER_HOME.y * scale }}>☝️</div>
      )}
      {props.superTutorial && superReady && mode === 'home' && (
        <div className="tutorial-hand tap" style={{ left: PLAYER_HOME.x * scale, top: PLAYER_HOME.y * scale }}>☝️</div>
      )}
      {effects.map((f) => (
        <div key={f.id} className={`effect ${f.cls}`} style={{ left: f.x * scale, top: f.y * scale }}>{f.text}</div>
      ))}
    </div>
  );
}

/** The fire super flies 1.5× faster (it may go a little past the normal top speed). */
function superVelocity(v: Vec, kind?: SuperKind): Vec {
  if (kind !== 'fire') return v;
  const sp = Math.hypot(v.x, v.y);
  const want = Math.min(MAX_SPEED * 1.3, sp * 1.5);
  return sp > 0 ? { x: (v.x / sp) * want, y: (v.y / sp) * want } : v;
}
