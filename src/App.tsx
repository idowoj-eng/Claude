import { useEffect, useRef, useState } from 'react';
import { allowedSeconds, useCurrent, useStore } from './state/store';
import { setSoundEnabled } from './lib/sound';
import { setMusicEnabled } from './lib/music';
import { today } from './lib/date';
import { ProfilePicker } from './screens/ProfilePicker';
import { Home, type Screen } from './screens/Home';
import { BreakOverlay } from './screens/BreakOverlay';
import { LimitScreen } from './screens/LimitScreen';
import { Battle } from './modes/Battle';
import { Merge } from './modes/Merge';
import { Blitz } from './modes/Blitz';
import { Shop } from './meta/Shop';
import { Collection } from './meta/Collection';
import { Parent } from './parent/Parent';
import { Library } from './lessons/Library';
import { WorldMap, type MapTarget } from './meta/WorldMap';
import { PowerBoard } from './meta/PowerBoard';
import { RestoredToast } from './ui/SaveNotices';
import { saveCopyNow } from './lib/backup';

const TICK = 5; // seconds between play-time saves

export default function App() {
  const profile = useCurrent();
  const settings = useStore((s) => s.settings);
  const addPlaySeconds = useStore((s) => s.addPlaySeconds);
  const selectProfile = useStore((s) => s.selectProfile);
  const extraTime = useStore((s) => s.extraTime);
  const [screen, setScreen] = useState<Screen | 'home'>('home');
  const [parent, setParent] = useState(false);
  const [round, setRound] = useState(0); // bump to restart a mode
  const [target, setTarget] = useState<MapTarget>({});
  const [onBreak, setOnBreak] = useState(false);
  const sinceBreak = useRef(0);

  useEffect(() => setSoundEnabled(settings.sound), [settings.sound]);
  useEffect(() => setMusicEnabled(settings.music !== false && settings.sound), [settings.music, settings.sound]);
  useEffect(() => { setScreen('home'); sinceBreak.current = 0; }, [profile?.id]);

  // Count play time while a child is playing and the app is on screen.
  useEffect(() => {
    if (!profile || parent || onBreak) return;
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      addPlaySeconds(TICK);
      sinceBreak.current += TICK;
      const every = useStore.getState().settings.breakEveryMin;
      if (every && sinceBreak.current >= every * 60) setOnBreak(true);
    }, TICK * 1000);
    return () => clearInterval(t);
  }, [profile?.id, parent, onBreak, addPlaySeconds]);

  // Parent changes (levels lowered, a child deleted) are deliberate: update the safety copy on leaving.
  if (parent) return <Parent onExit={() => { void saveCopyNow(); setParent(false); }} />;
  if (!profile) return <><ProfilePicker onParent={() => setParent(true)} /><RestoredToast /></>;

  void extraTime; // re-render when a parent grants extra time
  const usedToday = profile.playLog[today()] ?? 0;
  if (usedToday >= allowedSeconds(profile.id)) {
    return <LimitScreen avatar={profile.avatar} onParent={() => setParent(true)} onSwitch={() => selectProfile(undefined)} />;
  }

  const exit = () => setScreen('home');
  const replay = () => setRound((r) => r + 1);
  let body: JSX.Element;
  switch (screen) {
    case 'map': body = <WorldMap key={round} onExit={exit} onFight={(t) => { setTarget(t); setRound((r) => r + 1); setScreen('board'); }} />; break;
    case 'board': body = <PowerBoard onExit={() => setScreen('map')} onFight={() => { setRound((r) => r + 1); setScreen('battle'); }} />; break;
    case 'battle': body = <Battle key={round} reviewSkill={target.review} onExit={() => setScreen('map')} onReplay={() => setScreen('board')} />; break;
    case 'merge': body = <Merge key={round} onExit={exit} onReplay={replay} />; break;
    case 'blitz': body = <Blitz key={round} onExit={exit} onReplay={replay} />; break;
    case 'shop': body = <Shop onExit={exit} />; break;
    case 'collection': body = <Collection onExit={exit} />; break;
    case 'lessons': body = <Library key={round} onExit={exit} />; break;
    default: body = <Home go={(s) => { setRound((r) => r + 1); setScreen(s); }} onParent={() => setParent(true)} />;
  }

  return (
    <>
      {body}
      <RestoredToast />
      {onBreak && <BreakOverlay avatar={profile.avatar} onDone={() => { sinceBreak.current = 0; setOnBreak(false); }} />}
    </>
  );
}
