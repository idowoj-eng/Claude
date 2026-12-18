import { describe, expect, it } from 'vitest';
import { finishesGrade, useStore, withDefaults, type Profile } from './store';
import { SKILLS } from '../curriculum/skills';
import { newSkillState, type Progress } from '../engine/adaptive';

describe('saved data from before lessons existed', () => {
  it('keeps progress and counts already-finished topics as taught', () => {
    const old = {
      id: 'a', name: 'x', avatar: 'blob', coins: 5, monsters: [], active: 0, bestBlitz: 0, playLog: {}, bossPending: false, bossesBeaten: 0,
      progress: { count: { mastered: true }, compare: { mastered: false } },
    } as unknown as Profile;
    const p = withDefaults(old);
    expect(p.lessonsSeen).toEqual(['count']);
    expect(p.coins).toBe(5);
    expect(withDefaults(p)).toBe(p);
  });
});

describe('Part B fields', () => {
  it('fills the board and stars on old saves, and leaves complete profiles alone', () => {
    const old = { id: 'a', name: 'x', avatar: 'blob', coins: 0, monsters: [], active: 0, bestBlitz: 0, playLog: {}, bossPending: false, bossesBeaten: 0, progress: {}, lessonsSeen: ['count'] } as unknown as Profile;
    const p = withDefaults(old);
    expect(p.board).toHaveLength(9);
    expect(p.stars).toEqual({});
    expect(p.lessonsSeen).toEqual(['count']);
    expect(withDefaults(p)).toBe(p);
  });
  it('flags the world boss only for the last topic of a grade', () => {
    const g1 = SKILLS.filter((s) => s.grade === 1);
    const progress: Progress = {};
    g1.slice(0, -1).forEach((s) => { progress[s.id] = { ...newSkillState(), mastered: true }; });
    expect(finishesGrade(progress, g1[g1.length - 1].id)).toBe(1);
    expect(finishesGrade({}, g1[0].id)).toBeNull();
  });
});

describe('store actions', () => {
  it('daily gift once a day, best stars kept, tiles until the board is full', () => {
    const st = useStore.getState();
    st.addProfile('t', 'blob');
    expect(useStore.getState().claimGift()).toBe(true);
    expect(useStore.getState().claimGift()).toBe(false);
    expect(useStore.getState().recordWin('count', 3, false)).toBe('silver');
    expect(useStore.getState().recordWin('count', 1, false)).toBe('wood');
    expect(useStore.getState().recordWin('count', 1, true)).toBe('gold');
    const cur = () => useStore.getState().profiles.find((p) => p.id === useStore.getState().currentId)!;
    expect(cur().stars!.count).toBe(3);
    expect(cur().winStreak).toBe(3);
    useStore.getState().recordLoss();
    expect(cur().winStreak).toBe(0);
    for (let i = 0; i < 7; i++) expect(useStore.getState().addTile(2)).toBe(true); // starts with two 2s
    expect(useStore.getState().addTile(2)).toBe(false);
  });
});

describe('records and style', () => {
  it('reports a record only on a new best, grows the board, and wear never changes power', () => {
    useStore.getState().addProfile('r', 'blob');
    const cur = () => useStore.getState().profiles.find((p) => p.id === useStore.getState().currentId)!;
    useStore.getState().setBoard([64, 64, 32, 32, 0, 0, 0, 0, 0]);
    useStore.getState().updateProfile(cur().id, (p) => ({ ...p, bestTile: 64 }));
    expect(useStore.getState().mergeTiles(2, 3)).toBeNull(); // 64 is not a new record
    const r = useStore.getState().mergeTiles(0, 1)!;
    expect(r.record).toBe(128);
    expect(r.prize?.grow).toBe(12);
    expect(cur().board).toHaveLength(12);
    expect(cur().bestTile).toBe(128);
    useStore.getState().updateProfile(cur().id, (p) => ({ ...p, coins: 45 }));
    expect(useStore.getState().buyStyle('cap')).toBe(true);
    expect(cur().coins).toBe(15);
    expect(cur().monsters[0].wear).toEqual({ hat: 'cap' });
    expect(useStore.getState().buyStyle('cap')).toBe(false);
    expect(useStore.getState().buyStyle('shades')).toBe(false); // not enough coins
    useStore.getState().toggleStyle('cap');
    expect(cur().monsters[0].wear).toEqual({});
  });
});
