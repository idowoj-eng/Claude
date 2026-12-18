import { useEffect, useRef, useState } from 'react';
import { SKILLS } from '../curriculum/skills';
import { frontierIndex, getState } from '../engine/adaptive';
import { useCurrent, useStore } from '../state/store';
import { WORLDS } from '../worlds/worlds';
import { Monster } from '../monsters/Monster';
import { stageFor } from '../monsters/species';
import { play } from '../lib/sound';
import { speak } from '../lib/speech';
import { today } from '../lib/date';
import { TopBar } from '../ui/TopBar';
import { Chest } from './Chest';

/** Where the map can send him: the next battle (current topic or boss), or a review battle on a finished topic. */
export type MapTarget = { review?: string };

/**
 * The world map: one band per grade (forest, beach, ice, volcano, sky castle, space), a winding
 * path of topic nodes with their stars, the glowing current topic with his monster on it, locked
 * topics ahead (no skipping), and a world-boss castle at the end of each world.
 */
export function WorldMap({ onFight, onExit }: { onFight: (t: MapTarget) => void; onExit: () => void }) {
  const p = useCurrent()!;
  const claimGift = useStore((s) => s.claimGift);
  const [gift, setGift] = useState(() => p.lastGiftDay !== today());
  const [nopeId, setNopeId] = useState<string | null>(null);
  const here = useRef<HTMLDivElement>(null);
  const fi = frontierIndex(p.progress);
  const current = SKILLS[Math.min(fi, SKILLS.length - 1)];
  const worldBoss = p.worldBossPending;
  // The next world opens only after its world boss is beaten.
  const openGrade = worldBoss ?? (fi >= SKILLS.length ? 6 : current.grade);
  const mine = p.monsters[p.active] ?? p.monsters[0];

  useEffect(() => {
    here.current?.scrollIntoView({ block: 'center', behavior: 'auto' });
  }, []);
  useEffect(() => { if (!gift && p.bossPending) speak(worldBoss ? 'בוס העולם מחכה!' : 'בוס מחכה לכם!'); }, [gift]); // eslint-disable-line react-hooks/exhaustive-deps

  const tapNode = (id: string, state: 'done' | 'now' | 'locked') => {
    if (state === 'locked') { play('nope'); setNopeId(id); window.setTimeout(() => setNopeId(null), 400); return; }
    play('tap');
    onFight(state === 'done' ? { review: id } : {});
  };

  return (
    <div className="screen map-screen">
      <TopBar onBack={onExit}><span className="map-stars">⭐ {Object.values(p.stars ?? {}).reduce((a, b) => a + b, 0)}</span></TopBar>
      <div className="map-scroll">
        {WORLDS.map((w) => {
          const skills = SKILLS.filter((s) => s.grade === w.grade);
          const locked = w.grade > openGrade;
          const bossHere = worldBoss === w.grade;
          const beaten = (p.worldsBeaten ?? 0) >= w.grade || (!bossHere && w.grade < openGrade);
          return (
            <section key={w.id} className={`world-band ${locked ? 'locked' : ''}`} data-world={w.id}
              style={{ background: `linear-gradient(180deg, ${w.sky[0]}, ${w.sky[1]})` }}>
              <div className="world-deco" aria-hidden>{w.deco.map((d, i) => <span key={i} style={{ left: `${8 + i * 24}%`, top: `${15 + (i % 2) * 50}%` }}>{d}</span>)}</div>
              <h2 className="world-name">{w.emoji} {w.name}</h2>
              <div className="map-path">
                {skills.map((s, i) => {
                  const st = getState(p.progress, s.id);
                  const isNow = !locked && !bossHere && s.id === current.id && fi < SKILLS.length;
                  const state = st.mastered ? 'done' : isNow ? 'now' : 'locked';
                  const stars = p.stars?.[s.id] ?? 0;
                  return (
                    <div key={s.id} className="map-step" style={{ ['--off' as string]: `${Math.sin(i * 1.1) * 32}%` }} ref={isNow ? here : undefined}>
                      <button className={`map-node ${state} ${nopeId === s.id ? 'nope' : ''}`} data-skill={s.id} data-state={state}
                        style={{ ['--floor' as string]: w.floor[0], ['--rim' as string]: w.rim }}
                        onClick={() => tapNode(s.id, state)} aria-label={s.name}>
                        <span className="node-icon">{state === 'locked' ? '🔒' : s.icon}</span>
                        {state === 'done' && <span className="node-stars">{[1, 2, 3].map((n) => <i key={n} className={n <= stars ? 'on' : ''}>★</i>)}</span>}
                      </button>
                      {isNow && (
                        <div className="map-me">
                          <Monster species={mine.species} stage={stageFor(mine.level) as 1 | 2 | 3} size={70} className="bob" wear={mine.wear} />
                          {p.bossPending && <span className="map-boss-badge">👑</span>}
                        </div>
                      )}
                    </div>
                  );
                })}
                <div className="map-step castle-step" ref={bossHere ? here : undefined}>
                  <button className={`map-node castle ${bossHere ? 'now boss' : beaten ? 'done' : 'locked'}`} data-castle={w.grade}
                    onClick={() => (bossHere ? (play('tap'), onFight({})) : play('nope'))} aria-label="בוס העולם">
                    <span className="node-icon">🏰</span>
                    {bossHere && <span className="map-boss-badge">👑</span>}
                  </button>
                  {bossHere && <div className="map-me"><Monster species={mine.species} stage={stageFor(mine.level) as 1 | 2 | 3} size={70} className="bob" wear={mine.wear} /></div>}
                </div>
              </div>
              {locked && <div className="world-lock">🔒</div>}
            </section>
          );
        })}
      </div>
      {gift && <Chest kind="silver" title="🎁 מתנה יומית! 🎁" onOpen={claimGift} onDone={() => setGift(false)} />}
    </div>
  );
}
