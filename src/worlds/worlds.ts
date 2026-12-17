import { SKILLS } from '../curriculum/skills';

export type ThemeId = 'forest' | 'beach' | 'ice' | 'volcano' | 'sky' | 'space' | 'boss';

/** One world per grade: its look, music and the enemies that live there. */
export interface World {
  id: Exclude<ThemeId, 'boss'>;
  grade: number;
  name: string; // Hebrew
  emoji: string;
  /** Arena floor: inner and outer colour, rim colour and the sky behind. */
  floor: [string, string];
  rim: string;
  sky: [string, string];
  /** Small decorations scattered behind the arena. */
  deco: string[];
  enemies: string[];
}

export const WORLDS: World[] = [
  { id: 'forest', grade: 1, name: 'יער הקסם', emoji: '🌳', floor: ['#8fe3a0', '#3f9b5a'], rim: '#2f6e40', sky: ['#7fd4ff', '#c9f1d0'], deco: ['🌳', '🍄', '🌼', '🌲'], enemies: ['leafy', 'fuzz', 'rocky', 'zig'] },
  { id: 'beach', grade: 2, name: 'חוף השמש', emoji: '🏖️', floor: ['#ffe7a3', '#e8b85c'], rim: '#b5803a', sky: ['#5cc8ff', '#fff3c4'], deco: ['🌴', '🐚', '🦀', '☀️'], enemies: ['finny', 'ploop', 'cubo', 'zig'] },
  { id: 'ice', grade: 3, name: 'ממלכת הקרח', emoji: '❄️', floor: ['#e3fbff', '#8fd3e8'], rim: '#4f9ab5', sky: ['#a7c8ff', '#eef6ff'], deco: ['❄️', '⛄', '🏔️', '🧊'], enemies: ['frost', 'ploop', 'octo', 'rocky'] },
  { id: 'volcano', grade: 4, name: 'הר הגעש', emoji: '🌋', floor: ['#ffb36b', '#b8452e'], rim: '#6e2418', sky: ['#4a1c2e', '#ff7a45'], deco: ['🌋', '🔥', '🪨', '💎'], enemies: ['ember', 'bolt', 'rocky', 'zig'] },
  { id: 'sky', grade: 5, name: 'טירת העננים', emoji: '🏰', floor: ['#f4e9ff', '#b79cff'], rim: '#7457c9', sky: ['#9fb8ff', '#ffe3f4'], deco: ['☁️', '🏰', '🌈', '🎈'], enemies: ['octo', 'cubo', 'bolt', 'finny'] },
  { id: 'space', grade: 6, name: 'החלל', emoji: '🚀', floor: ['#5b4b9a', '#20163f'], rim: '#a77bff', sky: ['#0b0820', '#2a1f5c'], deco: ['🪐', '⭐', '🌙', '☄️'], enemies: ['octo', 'bolt', 'frost', 'ember'] },
];

export const worldForGrade = (grade: number): World => WORLDS[Math.min(WORLDS.length, Math.max(1, grade)) - 1];

/** The world of a skill (its grade). */
export const worldForSkill = (skillId: string): World => worldForGrade(SKILLS.find((s) => s.id === skillId)?.grade ?? 1);
