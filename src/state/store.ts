import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getState, recordAnswer, type Progress } from '../engine/adaptive';
import { SKILLS, SKILL_BY_ID } from '../curriculum/skills';
import { BOARD_SIZE, addTile, chestFor, emptyBoard, starterBoard, type ChestKind } from '../meta/board';
import { SPECIES } from '../monsters/species';
import type { Problem } from '../curriculum/types';
import { today } from '../lib/date';

export interface OwnedMonster { species: string; level: number }

export interface Profile {
  id: string;
  name: string;
  avatar: string; // species id
  coins: number;
  monsters: OwnedMonster[];
  active: number; // index into monsters
  progress: Progress;
  bestBlitz: number;
  /** Seconds played per day, keyed YYYY-MM-DD. */
  playLog: Record<string, number>;
  /** A topic was just finished: the next battle is a boss. */
  bossPending: boolean;
  bossesBeaten: number;
  /** Topics whose lesson he has finished. A new topic's problems wait until its lesson is done. */
  lessonsSeen: string[];
  /** Has seen the "pull back and let go" hand in a battle. */
  battleTutorialSeen?: boolean;
  superTutorialSeen?: boolean;
  /** Power board: 9 cells of doubling numbers, 0 = empty. */
  board?: number[];
  boardTutorialSeen?: boolean;
  /** Best stars (1-3) per topic. */
  stars?: Record<string, number>;
  activeSkin?: string;
  /** Day the daily gift chest was last opened (YYYY-MM-DD). */
  lastGiftDay?: string;
  winStreak?: number;
  /** The last topic of this grade was finished: the next boss is the world boss. */
  worldBossPending?: number;
  worldsBeaten?: number;
}

export interface Settings {
  pinHash?: string;
  /** Daily play limit in minutes; 0 means no limit. */
  dailyLimitMin: number;
  /** Suggest a break after this many minutes of play; 0 means never. */
  breakEveryMin: number;
  sound: boolean;
  /** Background music in battles (missing in older saves = on). */
  music?: boolean;
}

interface State {
  profiles: Profile[];
  currentId?: string;
  settings: Settings;
  /** Extra minutes a parent granted today, per profile. */
  extraTime: Record<string, { date: string; minutes: number }>;

  addProfile: (name: string, avatar: string) => void;
  removeProfile: (id: string) => void;
  renameProfile: (id: string, name: string) => void;
  selectProfile: (id?: string) => void;
  updateProfile: (id: string, fn: (p: Profile) => Profile) => void;
  /** Record an answer; returns true when this answer finished the topic. */
  answer: (problem: Problem, correct: boolean, seconds: number) => boolean;
  markLessonSeen: (skillId: string) => void;
  /** Add a tile to the power board; false when the board is full. */
  addTile: (value: number) => boolean;
  setBoard: (board: number[]) => void;
  /** A battle was won: keep the best stars for the topic, count the streak, and say which chest it earns. */
  recordWin: (skillId: string, stars: number, boss: boolean) => ChestKind;
  recordLoss: () => void;
  /** Open today's free gift; false if it was already opened today. */
  claimGift: () => boolean;
  addCoins: (n: number) => void;
  addPlaySeconds: (sec: number) => void;
  setSettings: (s: Partial<Settings>) => void;
  grantExtraTime: (id: string, minutes: number) => void;
  importData: (data: unknown) => boolean;
}

export const SAVE_VERSION = 2;

/**
 * Fill in fields added in later versions. Topics already finished before lessons existed
 * count as seen, so only the current and future topics get lessons.
 */
export function withDefaults(p: Profile): Profile {
  if (Array.isArray(p.lessonsSeen) && Array.isArray(p.board) && p.stars) return p;
  const done = Object.entries(p.progress ?? {}).filter(([, s]) => s.mastered).map(([id]) => id);
  return {
    ...p,
    lessonsSeen: Array.isArray(p.lessonsSeen) ? p.lessonsSeen : done,
    board: Array.isArray(p.board) && p.board.length === BOARD_SIZE ? p.board : starterBoard(),
    stars: p.stars ?? {},
  };
}

/** True when finishing `skillId` finishes its whole grade (it is the last unmastered topic of that grade). */
export function finishesGrade(progress: Progress, skillId: string): number | null {
  const sk = SKILL_BY_ID[skillId];
  if (!sk) return null;
  const rest = SKILLS.filter((s) => s.grade === sk.grade && s.id !== skillId);
  return rest.every((s) => getState(progress, s.id).mastered) ? sk.grade : null;
}

const newId = () => Math.random().toString(36).slice(2, 10);

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const updateCurrent = (fn: (p: Profile) => Profile) => {
        const id = get().currentId;
        if (id) get().updateProfile(id, fn);
      };
      return {
        profiles: [],
        settings: { dailyLimitMin: 0, breakEveryMin: 20, sound: true, music: true },
        extraTime: {},

        addProfile: (name, avatar) => {
          const p: Profile = {
            id: newId(), name, avatar, coins: 0, monsters: [{ species: avatar, level: 1 }], active: 0,
            progress: {}, bestBlitz: 0, playLog: {}, bossPending: false, bossesBeaten: 0, lessonsSeen: [],
            board: starterBoard(), stars: {},
          };
          set((s) => ({ profiles: [...s.profiles, p], currentId: p.id }));
        },
        removeProfile: (id) => set((s) => ({ profiles: s.profiles.filter((p) => p.id !== id), currentId: s.currentId === id ? undefined : s.currentId })),
        renameProfile: (id, name) => get().updateProfile(id, (p) => ({ ...p, name })),
        selectProfile: (id) => set({ currentId: id }),
        updateProfile: (id, fn) => set((s) => ({ profiles: s.profiles.map((p) => (p.id === id ? fn(p) : p)) })),

        answer: (problem, correct, seconds) => {
          let finished = false;
          updateCurrent((p) => {
            const before = getState(p.progress, problem.skillId);
            const after = recordAnswer(before, problem.skillId, problem.level, correct, seconds);
            finished = !before.mastered && after.mastered;
            const world = finished ? finishesGrade(p.progress, problem.skillId) : null;
            return {
              ...p, progress: { ...p.progress, [problem.skillId]: after }, bossPending: p.bossPending || finished,
              worldBossPending: world ?? p.worldBossPending,
            };
          });
          return finished;
        },
        markLessonSeen: (skillId) => updateCurrent((p) => (p.lessonsSeen.includes(skillId) ? p : { ...p, lessonsSeen: [...p.lessonsSeen, skillId] })),
        addTile: (value) => {
          let ok = false;
          updateCurrent((p) => {
            const b = addTile(p.board ?? emptyBoard(), value);
            ok = b !== null;
            return b ? { ...p, board: b } : p;
          });
          return ok;
        },
        setBoard: (board) => updateCurrent((p) => ({ ...p, board })),
        recordWin: (skillId, stars, boss) => {
          let kind: ChestKind = 'wood';
          updateCurrent((p) => {
            const winStreak = (p.winStreak ?? 0) + 1;
            kind = chestFor({ boss, stars, winStreak });
            const best = Math.max(p.stars?.[skillId] ?? 0, stars);
            return { ...p, winStreak, stars: { ...(p.stars ?? {}), [skillId]: best } };
          });
          return kind;
        },
        recordLoss: () => updateCurrent((p) => ({ ...p, winStreak: 0 })),
        claimGift: () => {
          let ok = false;
          updateCurrent((p) => {
            if (p.lastGiftDay === today()) return p;
            ok = true;
            return { ...p, lastGiftDay: today() };
          });
          return ok;
        },
        addCoins: (n) => updateCurrent((p) => ({ ...p, coins: p.coins + n })),
        addPlaySeconds: (sec) => updateCurrent((p) => {
          const d = today();
          return { ...p, playLog: { ...p.playLog, [d]: (p.playLog[d] ?? 0) + sec } };
        }),
        setSettings: (s) => set((st) => ({ settings: { ...st.settings, ...s } })),
        grantExtraTime: (id, minutes) => set((st) => {
          const d = today();
          const cur = st.extraTime[id]?.date === d ? st.extraTime[id].minutes : 0;
          return { extraTime: { ...st.extraTime, [id]: { date: d, minutes: cur + minutes } } };
        }),
        importData: (data) => {
          const d = data as { app?: string; state?: Partial<State> };
          if (d?.app !== 'math-monsters' || !Array.isArray(d.state?.profiles)) return false;
          set({ profiles: (d.state!.profiles as Profile[]).map(withDefaults), settings: { ...get().settings, ...(d.state!.settings ?? {}) }, currentId: undefined });
          return true;
        },
      };
    },
    {
      name: 'math-monsters',
      version: SAVE_VERSION,
      // Older saves: add fields that did not exist yet, keeping all progress.
      migrate: (persisted) => {
        const st = persisted as { profiles?: Profile[] };
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return { ...st, profiles: (st.profiles ?? []).map(withDefaults) } as any;
      },
      // Every load: fill fields added since the save was written (no version bump needed).
      merge: (persisted, current) => {
        const st = (persisted ?? {}) as Partial<State>;
        return { ...current, ...st, profiles: (st.profiles ?? []).map(withDefaults) };
      },
      partialize: (s) => ({ profiles: s.profiles, currentId: s.currentId, settings: s.settings, extraTime: s.extraTime }),
    },
  ),
);

export const useCurrent = () => useStore((s) => s.profiles.find((p) => p.id === s.currentId));

export function exportData(): string {
  const s = useStore.getState();
  return JSON.stringify({ app: 'math-monsters', version: SAVE_VERSION, exportedAt: new Date().toISOString(), state: { profiles: s.profiles, settings: s.settings } }, null, 2);
}

/** Seconds allowed today for a profile, or Infinity when there is no limit. */
export function allowedSeconds(id: string): number {
  const s = useStore.getState();
  if (!s.settings.dailyLimitMin) return Infinity;
  const extra = s.extraTime[id]?.date === today() ? s.extraTime[id].minutes : 0;
  return (s.settings.dailyLimitMin + extra) * 60;
}

export const EGG_PRICE = 40;
export const upgradePrice = (level: number) => 20 + level * 10;
export const MAX_MONSTER_LEVEL = 10;

/** Hatch an egg: a species he doesn't have yet, or a level-up for a random one if he has them all. */
export function hatchEgg(p: Profile): { profile: Profile; species: string; isNew: boolean } {
  const owned = new Set(p.monsters.map((m) => m.species));
  const fresh = SPECIES.filter((s) => !owned.has(s.id));
  if (fresh.length) {
    const sp = fresh[Math.floor(Math.random() * fresh.length)].id;
    return { profile: { ...p, monsters: [...p.monsters, { species: sp, level: 1 }] }, species: sp, isNew: true };
  }
  const i = Math.floor(Math.random() * p.monsters.length);
  const monsters = p.monsters.map((m, j) => (j === i ? { ...m, level: Math.min(MAX_MONSTER_LEVEL, m.level + 1) } : m));
  return { profile: { ...p, monsters }, species: p.monsters[i].species, isNew: false };
}
