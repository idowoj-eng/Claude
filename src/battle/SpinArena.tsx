import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Monster } from '../monsters/Monster';
import type { Wear } from '../meta/style';
import { play } from '../lib/sound';
import type { World } from '../worlds/worlds';
import { burst, flash, popText, shake } from './fx';
import {
  BOSS_R, DASH_SPEED, ENEMY_DASH_SPEED, ENEMY_R, FLOOR_CENTER, FLOOR_R, PERFECT_MULT, PLAYER_R, SUPER_ICON, TILT, TIMING, VIEW,
  collide, damage, dashVelocity, project, ringScale, speedOf, steer, step, timingGrade,
  type Body, type Grade, type SuperKind, type Vec,
} from './physics';

export interface SpinArenaProps {
  /** skin: colours of his top's spinning base (unlocked by stars). */
  player: { species: string; stage: 1 | 2 | 3; skin?: string[]; wear?: Wear };
  enemy: { species: string; stage: 1 | 2 | 3; boss?: boolean; sleepy?: boolean; name?: string };
  world: World;
  /** A right answer is waiting for the tap: its power (0 = nothing to do). */
  armed: number;
  /** The tap (or the automatic dash) started his dash. */
  onDash: (grade: Grade) => void;
  /** Most damage one crash can do, so every battle takes a few answers however strong he is. */
  maxHit?: number;
  /** fromSuper: the hit came from a super, which never lands the final blow (a right answer must). */
  onHit: (dmg: number, grade: Grade, fromSuper: boolean) => void;
  enemyAttacks: boolean;
  chargeSeconds: number;
  hp: number;
  maxHp: number;
  hearts?: number;
  maxHearts?: number;
  onPlayerHit?: () => void;
  /** Damage multiplier from his monster's level and the combo. */
  dmgMult?: number;
  fever?: boolean;
  furious?: boolean;
  superKind?: SuperKind;
  /** Super bar 0..1. At 1 the super button lights up. */
  superFill?: number;
  onSuperUsed?: () => void;
  /** First battles: show the tap hand. */
  tutorial?: boolean;
  superTutorial?: boolean;
  /** The enemy's HP reached 0: play the knockout, then call onKnockoutDone. */
  knockout?: boolean;
  onKnockoutDone?: () => void;
  bossIntro?: boolean;
  paused?: boolean;
}

export interface SpinArenaHandle { tap: () => void }

type PMode = 'idle' | 'dash' | 'recover';
interface Dasher { body: Body; mode: PMode; hit: boolean; t: number }

const HIT_STOP = 0.12;
const PERFECT_STOP = 0.32;
const TRAIL = 4;
const INTRO_SECS = 2.4;

/**
 * The battle arena: a round, tilted floor where his monster and the enemy spin like tops.
 * No aiming: after a right answer a ring shrinks around the enemy, and a tap anywhere sends
 * his top crashing into it (a tap while the ring is green is a Perfect). Positions live in refs
 * and are written straight to the DOM every frame; React renders only for rare changes.
 */
export const SpinArena = forwardRef<SpinArenaHandle, SpinArenaProps>(function SpinArena(props, ref) {
  const { player, enemy, world, hp, maxHp, hearts, maxHearts, fever, furious, superKind, superFill = 0 } = props;
  const P = useRef(props);
  P.current = props;

  const wrap = useRef<HTMLDivElement>(null);
  const fxHost = useRef<HTMLDivElement>(null);
  const playerEl = useRef<HTMLDivElement>(null);
  const enemyEl = useRef<HTMLDivElement>(null);
  const cloneEls = useRef<(HTMLDivElement | null)[]>([]);
  const trailEls = useRef<(HTMLDivElement | null)[]>([]);
  const ringEl = useRef<SVGEllipseElement>(null);
  const targetEl = useRef<SVGEllipseElement>(null);
  const chargeEl = useRef<SVGCircleElement>(null);
  const [k, setK] = useState(1);
  const kRef = useRef(1);
  const [ringOn, setRingOn] = useState(false);
  const [enemyHurt, setEnemyHurt] = useState(false);
  const [playerHurt, setPlayerHurt] = useState(false);
  const [frozen, setFrozen] = useState(false);
  const [intro, setIntro] = useState(!!props.bossIntro);
  const [koBanner, setKoBanner] = useState(false);
  const [superBanner, setSuperBanner] = useState<string | null>(null);

  const enemyR = enemy.boss ? BOSS_R : ENEMY_R;
  const sim = useRef({
    t: 0,
    theta: Math.random() * Math.PI * 2,
    player: { mode: 'idle', body: { x: 150, y: 120, vx: 0, vy: 0, r: PLAYER_R }, hit: false, t: 0 } as Dasher,
    clones: [] as Dasher[],
    enemy: { x: -150, y: -60, vx: 0, vy: 0, r: enemyR } as Body,
    enemyMode: 'idle' as 'idle' | 'dash' | 'ko',
    enemyDashT: 0,
    enemyZ: props.bossIntro ? -520 : 0,
    enemySpin: 0,
    playerSpin: 0,
    stunUntil: 0,
    frozenUntil: 0,
    charge: 0,
    ringStart: -1,
    dashPower: 0,
    dashGrade: 'good' as Grade,
    superActive: null as SuperKind | null,
    lightningLeft: 0,
    nextLightning: 0,
    burnsLeft: 0,
    nextBurn: 0,
    slowUntil: 0,
    slowScale: 1,
    introUntil: props.bossIntro ? INTRO_SECS : 0,
    landed: !props.bossIntro,
    ko: false,
    koT: 0,
    trail: [] as Vec[],
    lastTrail: 0,
  });

  const toPx = (p: Vec) => { const q = project(p); return { x: q.x * kRef.current, y: q.y * kRef.current, depth: q.depth }; };

  useLayoutEffect(() => {
    const el = wrap.current!;
    const ro = new ResizeObserver(() => { const s = el.clientWidth / VIEW.w; kRef.current = s; setK(s); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Knockout: send the enemy flying out of the ring in slow motion.
  useEffect(() => {
    if (!props.knockout) return;
    const s = sim.current;
    if (s.ko) return;
    s.ko = true;
    s.koT = s.t;
    s.enemyMode = 'ko';
    const p = s.player.body, e = s.enemy;
    const v = dashVelocity(p, e, 1700);
    s.enemy = { ...e, vx: v.x, vy: v.y - 200 };
    s.slowUntil = s.t + 1.1;
    s.slowScale = 0.3;
    play('knockout');
    setKoBanner(true);
    flash(fxHost.current, '#fff');
    shake(wrap.current, true);
    const q = toPx(e);
    burst(fxHost.current, q.x, q.y - 40 * kRef.current, { count: 26, spread: 220 * kRef.current, size: 16 });
    burst(fxHost.current, q.x, q.y - 40 * kRef.current, { count: 8, emoji: ['⭐', '💫', '✨'], spread: 200 * kRef.current });
    const id = window.setTimeout(() => P.current.onKnockoutDone?.(), 2000);
    return () => clearTimeout(id);
  }, [props.knockout]);

  // Boss intro: darken, drop in, thud.
  useEffect(() => {
    if (!props.bossIntro) return;
    const id = window.setTimeout(() => setIntro(false), INTRO_SECS * 1000);
    return () => clearTimeout(id);
  }, [props.bossIntro]);

  /** The tap: during the ring, it starts his dash. */
  const tap = () => {
    const s = sim.current;
    if (s.ringStart < 0 || s.player.mode !== 'idle') return;
    const progress = (s.t - s.ringStart) / TIMING.secs;
    startDash(s, timingGrade(progress));
  };
  useImperativeHandle(ref, () => ({ tap }));

  function startDash(s: typeof sim.current, grade: Grade) {
    s.ringStart = -1;
    setRingOn(false);
    s.dashGrade = grade;
    s.dashPower = P.current.armed || 1;
    const v = dashVelocity(s.player.body, s.enemy, DASH_SPEED * (grade === 'perfect' ? 1.2 : 1));
    s.player = { ...s.player, mode: 'dash', hit: false, t: 0, body: { ...s.player.body, vx: v.x, vy: v.y } };
    play('dash');
    if (grade === 'perfect') {
      play('perfect');
      const q = toPx(s.enemy);
      popText(fxHost.current, q.x, q.y - 150 * kRef.current, '!מושלם', 'perfect');
    }
    P.current.onDash(grade);
  }

  function fireSuper() {
    const s = sim.current;
    const p = P.current;
    if (!p.superKind || (p.superFill ?? 0) < 1 || s.player.mode !== 'idle' || s.ko) return;
    const kind = p.superKind;
    s.superActive = kind;
    s.ringStart = -1;
    setRingOn(false);
    p.onSuperUsed?.();
    play('superBurst');
    flash(fxHost.current, kind === 'fire' ? '#ff8a3d' : kind === 'freeze' ? '#9be7f0' : kind === 'lightning' ? '#fff27a' : '#ff8fc7');
    setSuperBanner(SUPER_ICON[kind]);
    window.setTimeout(() => setSuperBanner(null), 900);
    s.dashGrade = 'good';
    s.dashPower = 1.3;
    const v = dashVelocity(s.player.body, s.enemy, DASH_SPEED * 1.25);
    s.player = { ...s.player, mode: 'dash', hit: false, t: 0, body: { ...s.player.body, vx: v.x, vy: v.y } };
    if (kind === 'split') {
      s.clones = [-0.9, 0.9].map((off) => {
        const a = Math.atan2(s.player.body.y - s.enemy.y, s.player.body.x - s.enemy.x) + off;
        const start = { x: s.enemy.x + Math.cos(a) * 260, y: s.enemy.y + Math.sin(a) * 260 };
        const cv = dashVelocity(start, s.enemy, DASH_SPEED * 1.25);
        return { mode: 'dash' as PMode, hit: false, t: 0, body: { ...start, vx: cv.x, vy: cv.y, r: PLAYER_R } };
      });
    }
    if (kind === 'lightning') { s.lightningLeft = 2; }
    play('dash');
  }

  /** A dasher (his top or a super copy) crashes into the enemy. */
  function crash(s: typeof sim.current, d: Dasher, speed: number) {
    const p = P.current;
    const isFrozen = s.t < s.frozenUntil;
    let mult = (p.dmgMult ?? 1) * (s.dashGrade === 'perfect' ? PERFECT_MULT : 1) * (isFrozen ? 2 : 1);
    if (s.superActive === 'fire') mult *= 1.4;
    const dmg = Math.min(damage(s.dashPower, mult), p.maxHit ?? Infinity);
    void speed;
    s.stunUntil = s.t + 1.6;
    s.charge = 0;
    const perfect = s.dashGrade === 'perfect';
    s.slowUntil = s.t + (perfect ? PERFECT_STOP : HIT_STOP);
    s.slowScale = perfect ? 0.06 : 0.12;
    play(perfect ? 'crit' : 'hit');
    window.setTimeout(() => play('stun'), 160);
    const mid = toPx({ x: (d.body.x + s.enemy.x) / 2, y: (d.body.y + s.enemy.y) / 2 });
    const kk = kRef.current;
    const big = perfect || p.fever;
    burst(fxHost.current, mid.x, mid.y - 50 * kk, {
      count: big ? 30 : 16, spread: (big ? 230 : 140) * kk, size: big ? 16 : 12,
      colors: p.fever ? ['#ff4d6d', '#ffd23f', '#7be0a4', '#5cc8ff', '#a77bff'] : undefined,
    });
    if (perfect) burst(fxHost.current, mid.x, mid.y - 50 * kk, { count: 8, emoji: ['⭐', '✨'], spread: 200 * kk });
    const eq = toPx(s.enemy);
    popText(fxHost.current, eq.x, eq.y - (enemyR * 2.3) * kk, `−${dmg}`, perfect ? 'dmg big' : 'dmg');
    shake(wrap.current, big);
    if (perfect) flash(fxHost.current, '#fff');
    setEnemyHurt(true);
    window.setTimeout(() => setEnemyHurt(false), 500);
    if (s.superActive === 'freeze' && !isFrozen) {
      s.frozenUntil = s.t + 5;
      s.enemy = { ...s.enemy, vx: 0, vy: 0 };
      play('freeze');
      setFrozen(true);
      window.setTimeout(() => setFrozen(false), 5000);
      burst(fxHost.current, eq.x, eq.y - 60 * kk, { count: 10, emoji: ['❄️'], spread: 160 * kk });
    }
    if (s.superActive === 'fire') { s.burnsLeft = 3; s.nextBurn = s.t + 0.5; }
    p.onHit(dmg, s.dashGrade, s.superActive !== null);
  }

  // The game loop.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const real = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = sim.current;
      const p = P.current;
      const dt = real * (s.t < s.slowUntil ? s.slowScale : 1);
      if (!p.paused) update(s, p, dt, real);
      draw(s, p);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateDasher(s: typeof sim.current, d: Dasher, dt: number, target: Vec, homing: boolean): Dasher {
    let { body, mode, hit } = d;
    const t = d.t + dt;
    if (mode === 'idle') {
      body = steer(body, target, dt, 3);
      body = step(body, dt, 2.6).body;
    } else if (mode === 'dash') {
      // Homing: dashes always reach the enemy.
      if (homing && !hit) {
        const v = dashVelocity(body, s.enemy, Math.max(speedOf(body), 900));
        body = { ...body, vx: v.x, vy: v.y };
      }
      const r = step(body, dt, 0.4);
      body = r.body;
      if (!hit && s.enemyMode !== 'ko') {
        const c = collide(body, s.enemy);
        if (c) {
          body = c.a;
          if (s.t >= s.frozenUntil) s.enemy = c.b;
          hit = true;
          crash(s, { body, mode, hit, t }, c.speed);
          mode = 'recover';
        }
      }
      if (t > 1.2 && !hit) mode = 'recover';
    } else {
      body = step(body, dt, 3.2).body;
      if (speedOf(body) < 220) mode = 'idle';
    }
    return { body, mode, hit, t: mode === d.mode ? t : 0 };
  }

  function update(s: typeof sim.current, p: SpinArenaProps, dt: number, real: number) {
    s.t += dt;
    s.theta += dt * (fever ? 0.75 : 0.5);
    const introOn = s.t < s.introUntil;
    // Boss drop-in.
    if (!s.landed) {
      s.enemyZ = Math.min(0, s.enemyZ + real * 1100);
      if (s.enemyZ >= 0 && s.t > 0.4) {
        s.landed = true;
        play('thud');
        shake(wrap.current, true);
        const q = toPx(s.enemy);
        burst(fxHost.current, q.x, q.y, { count: 20, colors: ['#c9b79c', '#8b7355', '#fff'], spread: 200 * kRef.current });
      }
    }
    // Idle circling: the two tops stay on opposite sides of the floor.
    const wob = Math.sin(s.t * 1.3) * 40;
    const playerTarget = { x: Math.cos(s.theta) * (210 + wob), y: Math.sin(s.theta) * (210 + wob) };
    const enemyTarget = { x: Math.cos(s.theta + Math.PI + Math.sin(s.t * 0.7) * 0.5) * 200, y: Math.sin(s.theta + Math.PI + Math.sin(s.t * 0.7) * 0.5) * 200 };

    // Super lightning: extra zigzag dashes.
    if (s.superActive === 'lightning' && s.lightningLeft > 0 && s.player.mode !== 'dash' && s.t >= s.nextLightning) {
      s.lightningLeft--;
      const a = Math.random() * Math.PI * 2;
      const from = { x: s.enemy.x + Math.cos(a) * 240, y: s.enemy.y + Math.sin(a) * 240 };
      const v = dashVelocity(from, s.enemy, DASH_SPEED * 1.3);
      s.player = { mode: 'dash', hit: false, t: 0, body: { ...s.player.body, ...from, vx: v.x, vy: v.y } };
      flash(fxHost.current, '#fff27a');
      play('dash');
    }

    const prevMode = s.player.mode;
    s.player = updateDasher(s, s.player, dt, playerTarget, true);
    if (prevMode === 'dash' && s.player.mode !== 'dash' && s.superActive === 'lightning') s.nextLightning = s.t + 0.25;
    s.clones = s.clones.map((c) => updateDasher(s, c, dt, playerTarget, true)).filter((c) => c.mode !== 'idle');
    s.playerSpin += dt * (s.player.mode === 'dash' ? 2400 : 700);
    if (s.superActive && s.player.mode === 'idle' && s.clones.length === 0 && s.lightningLeft === 0 && s.burnsLeft === 0) s.superActive = null;

    // Dash trail.
    if (s.player.mode === 'dash' && s.t - s.lastTrail > 0.03) {
      s.lastTrail = s.t;
      s.trail.unshift({ x: s.player.body.x, y: s.player.body.y });
      if (s.trail.length > TRAIL) s.trail.pop();
    } else if (s.player.mode !== 'dash' && s.trail.length) {
      s.trail.pop();
    }

    // Fire super: burn ticks after the crash.
    if (s.burnsLeft > 0 && s.t >= s.nextBurn) {
      s.burnsLeft--;
      s.nextBurn = s.t + 0.5;
      play('burn');
      const q = toPx(s.enemy);
      burst(fxHost.current, q.x, q.y - 60 * kRef.current, { count: 6, emoji: ['🔥'], spread: 90 * kRef.current });
      popText(fxHost.current, q.x, q.y - enemyR * 2.3 * kRef.current, '🔥 −1', 'dmg');
      P.current.onHit(1, 'good', true);
    }

    // Enemy.
    const isFrozen = s.t < s.frozenUntil;
    const stunned = s.t < s.stunUntil || isFrozen;
    if (s.enemyMode === 'ko') {
      s.enemy = step(s.enemy, dt, 0.2, true).body;
      s.enemySpin += dt * 3000;
    } else if (s.enemyMode === 'dash') {
      s.enemyDashT += dt;
      s.enemy = step(s.enemy, dt, 0.5).body;
      const c = s.player.mode === 'dash' ? null : collide(s.enemy, s.player.body);
      if (c) {
        s.enemy = c.a;
        s.player = { ...s.player, mode: 'recover', body: { ...c.b, vx: c.b.vx * 1.4, vy: c.b.vy * 1.4 } };
        s.enemyMode = 'idle';
        play('ouch');
        const q = toPx(s.player.body);
        popText(fxHost.current, q.x, q.y - PLAYER_R * 2.4 * kRef.current, '💔', 'dmg');
        shake(wrap.current);
        setPlayerHurt(true);
        window.setTimeout(() => setPlayerHurt(false), 700);
        p.onPlayerHit?.();
      } else if (s.enemyDashT > 1.1) {
        s.enemyMode = 'idle';
      }
      s.enemySpin += dt * 1800;
    } else if (!isFrozen) {
      s.enemy = steer(s.enemy, enemyTarget, dt, stunned ? 0.5 : p.enemy.sleepy ? 1 : 2.2);
      s.enemy = step(s.enemy, dt, 2.4).body;
      s.enemySpin += dt * (stunned ? 200 : p.enemy.sleepy ? 250 : furious ? 1100 : 700);
      if (p.enemyAttacks && !stunned && !introOn && s.landed && s.ringStart < 0 && s.player.mode !== 'dash') {
        s.charge += dt / p.chargeSeconds;
        if (s.charge >= 1) {
          s.charge = 0;
          s.enemyMode = 'dash';
          s.enemyDashT = 0;
          const v = dashVelocity(s.enemy, s.player.body, ENEMY_DASH_SPEED * (furious ? 1.25 : 1));
          s.enemy = { ...s.enemy, vx: v.x, vy: v.y };
          play('enemyShot');
        }
      }
    }

    // The timing ring: starts when a right answer is waiting and his top is ready.
    if (p.armed > 0 && s.ringStart < 0 && s.player.mode === 'idle' && !s.ko && !introOn && s.enemyMode !== 'dash') {
      s.ringStart = s.t;
      setRingOn(true);
      play('tapReady');
    }
    if (s.ringStart >= 0 && p.armed <= 0) { s.ringStart = -1; setRingOn(false); }
    if (s.ringStart >= 0 && (s.t - s.ringStart) / TIMING.secs >= 1) startDash(s, 'good'); // never stuck
  }

  function draw(s: typeof sim.current, p: SpinArenaProps) {
    const kk = kRef.current;
    const place = (el: HTMLDivElement | null, b: Body | null, spin: number, z = 0) => {
      if (!el) return;
      if (!b) { el.style.display = 'none'; return; }
      el.style.display = '';
      const q = project(b);
      el.style.transform = `translate(${q.x * kk}px, ${(q.y + z) * kk}px) scale(${q.depth})`;
      el.style.zIndex = String(10 + Math.round(q.y));
      el.style.setProperty('--spin', `${spin % 360}deg`);
    };
    place(playerEl.current, s.player.body, s.playerSpin);
    const koScale = s.ko ? Math.max(0.2, 1 - (s.t - s.koT) * 0.5) : 1;
    place(enemyEl.current, s.enemy, s.enemySpin, s.enemyZ - (s.ko ? (s.t - s.koT) * 260 : 0));
    if (enemyEl.current && s.ko) enemyEl.current.style.transform += ` scale(${koScale})`;
    cloneEls.current.forEach((el, i) => place(el, s.clones[i]?.body ?? null, s.playerSpin));
    trailEls.current.forEach((el, i) => {
      const pt = s.trail[i + 1];
      place(el, pt ? { ...s.player.body, ...pt } : null, s.playerSpin);
      if (el && pt) el.style.opacity = String(0.45 - i * 0.1);
    });
    // Timing ring around the enemy, on the floor.
    const eq = project(s.enemy);
    if (ringEl.current && targetEl.current) {
      const on = s.ringStart >= 0;
      const prog = on ? (s.t - s.ringStart) / TIMING.secs : 0;
      const rx = enemyR * ringScale(prog) * eq.depth;
      const green = on && timingGrade(prog) === 'perfect';
      ringEl.current.setAttribute('cx', String(eq.x)); ringEl.current.setAttribute('cy', String(eq.y));
      ringEl.current.setAttribute('rx', String(rx)); ringEl.current.setAttribute('ry', String(rx * TILT * 1.25));
      ringEl.current.style.opacity = on ? '1' : '0';
      ringEl.current.style.stroke = green ? '#3dff7a' : '#fff';
      ringEl.current.style.strokeWidth = green ? '12' : '7';
      targetEl.current.setAttribute('cx', String(eq.x)); targetEl.current.setAttribute('cy', String(eq.y));
      targetEl.current.setAttribute('rx', String(enemyR * 1.35 * eq.depth)); targetEl.current.setAttribute('ry', String(enemyR * 1.35 * eq.depth * TILT * 1.25));
      targetEl.current.style.opacity = on ? '0.8' : '0';
      if (wrap.current) wrap.current.dataset.ring = on ? (green ? 'green' : 'on') : 'off';
    }
    // Enemy charge meter: a ring above its head.
    if (chargeEl.current) {
      const R = 26, C = 2 * Math.PI * R;
      chargeEl.current.setAttribute('cx', String(eq.x));
      chargeEl.current.setAttribute('cy', String(eq.y + s.enemyZ - enemyR * 2.75 * eq.depth));
      chargeEl.current.style.strokeDasharray = `${C}`;
      chargeEl.current.style.strokeDashoffset = `${C * (1 - s.charge)}`;
      chargeEl.current.style.stroke = `hsl(${50 - 50 * s.charge}, 95%, 55%)`;
      chargeEl.current.style.opacity = p.enemyAttacks && !s.ko && s.enemyMode === 'idle' ? '1' : '0';
    }
  }

  const deco = useMemo(() => Array.from({ length: 9 }, (_, i) => ({
    e: world.deco[i % world.deco.length], x: (i * 113 + 37) % 100, y: 4 + ((i * 47) % 22), s: 0.8 + ((i * 31) % 10) / 10,
  })), [world]);

  const superReady = superFill >= 1 && !!superKind;
  const skinBg = player.skin && player.skin.length > 1 ? skinGradient(player.skin) : undefined;
  const top = (species: string, stage: 1 | 2 | 3, r: number, cls: string, flip: boolean, mood: 'happy' | 'hurt' | 'sleep', baseColor: string, bg?: string, wear?: Wear) => (
    <>
      <div className="top-shadow" style={{ width: r * 2.2 * k, height: r * 2.2 * TILT * k, marginLeft: -r * 1.1 * k, marginTop: -r * 1.1 * TILT * k }} />
      <div className="top-base" style={{ width: r * 1.8 * k, height: r * 1.8 * k, marginLeft: -r * 0.9 * k, marginTop: -r * 0.9 * k - r * 0.12 * k, ['--base' as string]: baseColor, ...(bg ? { background: bg } : {}) }} />
      <div className={`top-body ${cls}`} style={{ width: r * 2 * k, height: r * 2 * k, marginLeft: -r * k, marginTop: -r * 2.25 * k }}>
        <Monster species={species} stage={stage} size={r * 2 * k} flip={flip} mood={mood} boss={cls.includes('boss')} wear={wear} />
      </div>
    </>
  );

  return (
    <div
      ref={wrap}
      className={`spin-arena ${fever ? 'fever' : ''} ${furious ? 'furious' : ''}`}
      data-ring="off"
      onPointerDown={(e) => { if ((e.target as HTMLElement).closest('.super-btn')) return; tap(); }}
      style={{
        ['--sky1' as string]: world.sky[0], ['--sky2' as string]: world.sky[1],
        ['--floor1' as string]: world.floor[0], ['--floor2' as string]: world.floor[1], ['--rim' as string]: world.rim,
      }}
    >
      <div className="sky">
        {deco.map((d, i) => <span key={i} className="deco" style={{ left: `${d.x}%`, top: `${d.y}%`, fontSize: 34 * d.s * k * 1.4, animationDelay: `${i * 0.4}s` }}>{d.e}</span>)}
      </div>
      <svg className="floor" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} preserveAspectRatio="none">
        <defs>
          <radialGradient id="floorGrad" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor="var(--floor1)" />
            <stop offset="100%" stopColor="var(--floor2)" />
          </radialGradient>
        </defs>
        <ellipse cx={FLOOR_CENTER.x} cy={FLOOR_CENTER.y + 26} rx={FLOOR_R + 14} ry={(FLOOR_R + 14) * TILT} fill="var(--rim)" />
        <ellipse className="floor-top" cx={FLOOR_CENTER.x} cy={FLOOR_CENTER.y} rx={FLOOR_R + 14} ry={(FLOOR_R + 14) * TILT} fill="url(#floorGrad)" stroke="rgba(255,255,255,0.7)" strokeWidth="5" />
        {[0.33, 0.66].map((f) => <ellipse key={f} className="floor-ring" cx={FLOOR_CENTER.x} cy={FLOOR_CENTER.y} rx={FLOOR_R * f} ry={FLOOR_R * f * TILT} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="4" />)}
        <ellipse ref={targetEl} fill="none" stroke="#3dff7a" strokeWidth="5" strokeDasharray="10 8" opacity="0" />
        <ellipse ref={ringEl} fill="none" stroke="#fff" strokeWidth="7" opacity="0" />
        <circle ref={chargeEl} r="26" fill="rgba(0,0,0,0.25)" strokeWidth="8" strokeLinecap="round" opacity="0" />
      </svg>

      <div className={`top enemy-top ${enemyHurt ? 'hurt' : ''} ${frozen ? 'frozen' : ''} ${furious ? 'furious' : ''}`} ref={enemyEl}>
        {top(enemy.species, enemy.stage, enemyR, enemy.boss ? 'boss' : '', false, enemyHurt ? 'hurt' : enemy.sleepy ? 'sleep' : 'happy', furious ? '#ff4d6d' : '#8b7cf6')}
      </div>
      {Array.from({ length: TRAIL - 1 }, (_, i) => (
        <div key={`t${i}`} className="top trail-top" ref={(el) => { trailEls.current[i] = el; }} style={{ display: 'none' }}>
          {top(player.species, player.stage, PLAYER_R, '', true, 'happy', '#ffd23f', skinBg, player.wear)}
        </div>
      ))}
      {[0, 1].map((i) => (
        <div key={`c${i}`} className="top clone-top" ref={(el) => { cloneEls.current[i] = el; }} style={{ display: 'none' }}>
          {top(player.species, player.stage, PLAYER_R, '', true, 'happy', '#ff8fc7', undefined, player.wear)}
        </div>
      ))}
      <div className={`top player-top ${playerHurt ? 'hurt' : ''} ${props.armed > 0 ? 'charged' : ''} ${fever ? 'fever' : ''}`} ref={playerEl}>
        {top(player.species, player.stage, PLAYER_R, '', true, playerHurt ? 'hurt' : 'happy', fever ? '#ff4d6d' : '#ffd23f', fever ? undefined : skinBg, player.wear)}
      </div>

      <div className="fx-host" ref={fxHost} />

      <div className="arena-hud" dir="ltr">
        <div className="hpbar enemy-hp"><div style={{ width: `${Math.max(0, hp / maxHp) * 100}%` }} /></div>
        {superKind && (
          <button className={`super-btn ${superReady ? 'full' : ''}`} disabled={!superReady} onClick={fireSuper} aria-label="מהלך על">
            <span>{SUPER_ICON[superKind]}</span>
            <div className="super-fill"><div style={{ width: `${Math.min(1, superFill) * 100}%` }} /></div>
          </button>
        )}
        {maxHearts !== undefined && (
          <div className="hearts">{Array.from({ length: maxHearts }, (_, i) => <span key={i} className={i < (hearts ?? 0) ? '' : 'lost'}>❤️</span>)}</div>
        )}
      </div>

      {ringOn && <div className="tap-prompt">👆<span>!הקישו</span></div>}
      {props.tutorial && ringOn && <div className="tutorial-hand tap center">☝️</div>}
      {props.superTutorial && superReady && !ringOn && <div className="tutorial-hand tap super-hint">☝️</div>}
      {superBanner && <div className="super-banner">{superBanner}</div>}
      {koBanner && <div className="ko-banner">!נוקאאוט</div>}
      {intro && (
        <div className="boss-intro">
          <div className="boss-name">👑 {enemy.name ?? ''} 👑</div>
        </div>
      )}
    </div>
  );
});

/** A spinning-base pattern from a skin's colours, with white and dark stripes so the spin shows. */
function skinGradient(colors: string[]): string {
  const stops: string[] = [];
  const n = colors.length * 2;
  colors.concat(colors).forEach((c, i) => {
    const a = (i / n) * 100;
    stops.push(`${c} ${a}%`, `${i % 2 ? '#2a1f3d' : '#fff'} ${a + 100 / n * 0.35}%`, `${c} ${a + 100 / n * 0.7}%`);
  });
  return `conic-gradient(${stops.join(', ')}, ${colors[0]} 100%)`;
}
