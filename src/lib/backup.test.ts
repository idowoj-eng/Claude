import { describe, expect, it } from 'vitest';
import { isInAppBrowser, progressScore, pruneDays } from './backup';

const save = (profiles: unknown[]) => JSON.stringify({ state: { profiles }, version: 2 });
const prof = (mastered: number, attempts: number) => ({
  name: 'x', coins: 5,
  progress: Object.fromEntries(Array.from({ length: mastered + 1 }, (_, i) => [`s${i}`, { mastered: i < mastered, attempts: i === mastered ? attempts : 10 }])),
});

describe('progressScore', () => {
  it('is -1 for nothing usable', () => {
    expect(progressScore(null)).toBe(-1);
    expect(progressScore('')).toBe(-1);
    expect(progressScore('{not json')).toBe(-1);
    expect(progressScore(save([]))).toBe(-1);
    expect(progressScore('{"state":{}}')).toBe(-1);
  });
  it('a new child with nothing played still counts as a save', () => {
    expect(progressScore(save([{ name: 'x', progress: {} }]))).toBe(0);
  });
  it('more finished topics always wins, then more answers', () => {
    expect(progressScore(save([prof(3, 0)]))).toBeGreaterThan(progressScore(save([prof(2, 900)])));
    expect(progressScore(save([prof(2, 50)]))).toBeGreaterThan(progressScore(save([prof(2, 40)])));
  });
  it('sums all children', () => {
    expect(progressScore(save([prof(2, 0), prof(1, 0)]))).toBeGreaterThan(progressScore(save([prof(2, 0)])));
  });
  it('spending coins does not lower it', () => {
    const a = prof(2, 5); const b = { ...a, coins: 0 };
    expect(progressScore(save([b]))).toBe(progressScore(save([a])));
  });
});

describe('pruneDays', () => {
  it('keeps the newest 7 daily copies and never touches latest', () => {
    const keys = ['latest', ...Array.from({ length: 10 }, (_, i) => `day-2026-12-${String(i + 1).padStart(2, '0')}`)];
    expect(pruneDays(keys)).toEqual(['day-2026-12-01', 'day-2026-12-02', 'day-2026-12-03']);
    expect(pruneDays(['latest', 'day-2026-12-01'])).toEqual([]);
  });
});

describe('isInAppBrowser', () => {
  const chrome = 'Mozilla/5.0 (Linux; Android 14; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  it('normal Chrome and desktop are fine', () => {
    expect(isInAppBrowser(chrome)).toBe(false);
    expect(isInAppBrowser('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')).toBe(false);
  });
  it('detects WhatsApp, Facebook, Instagram, Gmail/WebView and the Google app', () => {
    expect(isInAppBrowser(`${chrome} WhatsApp/2.24.1`)).toBe(true);
    expect(isInAppBrowser(`${chrome} [FBAN/FB4A;FBAV/450.0.0;]`)).toBe(true);
    expect(isInAppBrowser(`${chrome} Instagram 300.0`)).toBe(true);
    expect(isInAppBrowser('Mozilla/5.0 (Linux; Android 14; SM-X200; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Safari/537.36')).toBe(true);
    expect(isInAppBrowser(`${chrome} GSA/15.0.1`)).toBe(true);
  });
});
