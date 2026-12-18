/*
 * Never lose progress. The save lives in localStorage; this keeps a second copy in IndexedDB
 * (the latest save plus one snapshot per day for the last 7 days). If localStorage is ever
 * empty, broken, or holds less progress than the copy, the copy is used instead.
 * Everything here fails quietly: without IndexedDB (e.g. private mode) the app works as before.
 */
import type { StateStorage } from 'zustand/middleware';

const DB = 'math-monsters';
const STORE = 'saves';
const KEEP_DAYS = 7;
const THROTTLE_MS = 5000;

// ---------- pure helpers (tested) ----------

interface SaveLike { state?: { profiles?: { progress?: Record<string, { mastered?: boolean; attempts?: number }> }[] } }

/**
 * How much progress a save holds: finished topics first, then answers given. Both only grow
 * while playing (coins don't: they are spent), so a lower score means an older or broken save.
 * -1 for nothing usable.
 */
export function progressScore(json: string | null | undefined): number {
  if (!json) return -1;
  try {
    const s = JSON.parse(json) as SaveLike;
    const profiles = s?.state?.profiles;
    if (!Array.isArray(profiles) || profiles.length === 0) return -1;
    return profiles.reduce((a, p) => {
      const skills = Object.values(p?.progress ?? {});
      const done = skills.filter((x) => x?.mastered).length;
      const answers = skills.reduce((n, x) => n + (Number(x?.attempts) || 0), 0);
      return a + done * 1_000_000 + Math.min(999_999, answers);
    }, 0);
  } catch {
    return -1;
  }
}

/** Day keys to delete so only the newest `keep` remain. */
export function pruneDays(keys: string[], keep = KEEP_DAYS): string[] {
  const days = keys.filter((k) => k.startsWith('day-')).sort();
  return days.slice(0, Math.max(0, days.length - keep));
}

/** Links opened inside WhatsApp, Facebook, Instagram, Gmail etc. use a built-in browser with its own storage. */
export function isInAppBrowser(ua: string): boolean {
  return /FBAN|FBAV|Instagram|WhatsApp|\bLine\/|; wv\)|\bGSA\//i.test(ua);
}

// ---------- IndexedDB ----------

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDb();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const t = db.transaction(STORE, mode);
      const r = fn(t.objectStore(STORE));
      t.oncomplete = () => { resolve(r ? (r.result as T) : undefined); db.close(); };
      t.onerror = () => { resolve(undefined); db.close(); };
    } catch {
      resolve(undefined);
    }
  });
}

const idbGet = (key: string) => tx<string>('readonly', (s) => s.get(key));
const idbKeys = async () => ((await tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys())) ?? []).map(String);

async function writeCopy(json: string) {
  const day = `day-${new Date().toISOString().slice(0, 10)}`;
  await tx('readwrite', (s) => { s.put(json, 'latest'); s.put(json, day); });
  const old = pruneDays(await idbKeys());
  if (old.length) await tx('readwrite', (s) => { old.forEach((k) => s.delete(k)); });
}

// ---------- the storage zustand uses ----------

let pending: string | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let lastWrite = 0;
/** Set when the save was brought back from the safety copy (shown once as a toast). */
export let restoredFromBackup = false;

function scheduleCopy(json: string) {
  pending = json;
  if (timer) return;
  const wait = Math.max(0, THROTTLE_MS - (Date.now() - lastWrite));
  timer = setTimeout(() => {
    timer = null;
    lastWrite = Date.now();
    const j = pending;
    pending = null;
    if (j) void writeCopy(j);
  }, wait);
}
// Don't lose the last few seconds when the tab is hidden or closed.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && pending) {
      if (timer) { clearTimeout(timer); timer = null; }
      const j = pending; pending = null; lastWrite = Date.now();
      void writeCopy(j);
    }
  });
}

/**
 * Run once before the app loads: if the safety copy holds more progress than localStorage
 * (empty, broken, cleared or older), put the copy back. Never waits more than 1.5 s.
 */
export async function reconcileSave(name: string): Promise<void> {
  let local: string | null = null;
  try { local = localStorage.getItem(name); } catch { /* storage blocked */ }
  const copy = await Promise.race([
    idbGet('latest').catch(() => undefined),
    new Promise<undefined>((r) => setTimeout(() => r(undefined), 1500)),
  ]);
  if (copy && progressScore(copy) > progressScore(local)) {
    try {
      localStorage.setItem(name, copy);
      restoredFromBackup = true;
      console.info('[math-monsters] progress restored from the safety copy');
    } catch { /* ignore */ }
  } else if (local && progressScore(local) >= 0 && !copy) {
    // First run with this version: make the safety copy right away.
    void writeCopy(local);
  }
}

/** After a deliberate step back (a child deleted, an older backup restored): update the copy right away. */
export function saveCopyNow(name = 'math-monsters'): Promise<void> {
  if (timer) { clearTimeout(timer); timer = null; }
  pending = null;
  lastWrite = Date.now();
  let json: string | null = null;
  try { json = localStorage.getItem(name); } catch { /* ignore */ }
  return json ? writeCopy(json) : Promise.resolve();
}

export const safeStorage: StateStorage = {
  getItem: (name) => {
    try { return localStorage.getItem(name); } catch { return null; }
  },
  setItem: (name, value) => {
    try { localStorage.setItem(name, value); } catch { /* full or blocked: the copy still works */ }
    scheduleCopy(value);
  },
  removeItem: (name) => {
    try { localStorage.removeItem(name); } catch { /* ignore */ }
  },
};

// ---------- for the parent area ----------

export interface Snapshot { key: string; date: string; json: string; names: string[]; topics: number; coins: number }

export async function listSnapshots(): Promise<Snapshot[]> {
  const keys = (await idbKeys()).filter((k) => k.startsWith('day-')).sort().reverse();
  const out: Snapshot[] = [];
  for (const key of keys) {
    const json = await idbGet(key);
    if (!json) continue;
    try {
      const s = JSON.parse(json) as { state?: { profiles?: { name: string; coins: number; progress: Record<string, { mastered?: boolean }> }[] } };
      const ps = s.state?.profiles ?? [];
      out.push({
        key, date: key.slice(4), json,
        names: ps.map((p) => p.name),
        topics: ps.reduce((a, p) => a + Object.values(p.progress ?? {}).filter((x) => x?.mastered).length, 0),
        coins: ps.reduce((a, p) => a + (p.coins ?? 0), 0),
      });
    } catch { /* skip broken */ }
  }
  return out;
}

/** Ask the browser not to clear this site's data when space runs low. */
export async function askPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted?.()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

// ---------- installing as an app ----------

interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let installEvent: InstallEvent | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e as InstallEvent; });
  window.addEventListener('appinstalled', () => { installEvent = null; });
}
export const canInstall = () => installEvent !== null;
export const isInstalled = () => {
  try { return window.matchMedia('(display-mode: standalone)').matches; } catch { return false; }
};
export async function install(): Promise<boolean> {
  if (!installEvent) return false;
  const e = installEvent;
  await e.prompt();
  const { outcome } = await e.userChoice;
  if (outcome === 'accepted') installEvent = null;
  return outcome === 'accepted';
}
export const isPersisted = () => (window as unknown as { __persisted?: boolean }).__persisted === true;
