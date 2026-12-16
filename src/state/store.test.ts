import { describe, expect, it } from 'vitest';
import { withDefaults, type Profile } from './store';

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
