/*
 * Juice: particle bursts, pop-up text and flashes, drawn as short-lived DOM elements
 * animated with CSS (see .fx-* in styles.css). No libraries. The number of live particles is capped
 * so FEVER bursts stay smooth on a tablet.
 */
const MAX_LIVE = 90;
let live = 0;

export interface BurstOpts {
  count?: number;
  colors?: string[];
  /** Use emoji instead of coloured sparks. */
  emoji?: string[];
  /** Spread distance in px. */
  spread?: number;
  size?: number;
}

/** A burst of sparks (or emoji) flying out from (x, y), in px inside `host`. */
export function burst(host: HTMLElement | null, x: number, y: number, o: BurstOpts = {}) {
  if (!host) return;
  const count = Math.min(o.count ?? 14, MAX_LIVE - live);
  const colors = o.colors ?? ['#ffd23f', '#ff8fc7', '#5cc8ff', '#fff'];
  const spread = o.spread ?? 120;
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.6;
    const d = spread * (0.5 + Math.random() * 0.7);
    el.className = o.emoji ? 'fx-emoji' : 'fx-spark';
    if (o.emoji) el.textContent = o.emoji[i % o.emoji.length];
    else el.style.background = colors[i % colors.length];
    const size = (o.size ?? 12) * (0.6 + Math.random() * 0.8);
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    el.style.setProperty('--dy', `${Math.sin(a) * d}px`);
    el.style.setProperty('--s', `${size}px`);
    el.style.animationDuration = `${0.5 + Math.random() * 0.35}s`;
    live++;
    el.addEventListener('animationend', () => { el.remove(); live--; }, { once: true });
    host.appendChild(el);
  }
}

/** Big text that pops and floats up, e.g. "−5" or "!מושלם". */
export function popText(host: HTMLElement | null, x: number, y: number, text: string, cls = '') {
  if (!host) return;
  const el = document.createElement('div');
  el.className = `fx-text ${cls}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.addEventListener('animationend', () => el.remove(), { once: true });
  host.appendChild(el);
}

/** A short full-arena flash of colour. */
export function flash(host: HTMLElement | null, color = '#fff') {
  if (!host) return;
  const el = document.createElement('div');
  el.className = 'fx-flash';
  el.style.background = color;
  el.addEventListener('animationend', () => el.remove(), { once: true });
  host.appendChild(el);
}

/** Shake an element (restarting the animation if it is already shaking). */
export function shake(el: HTMLElement | null, strong = false) {
  if (!el) return;
  const cls = strong ? 'fx-shake-strong' : 'fx-shake';
  el.classList.remove('fx-shake', 'fx-shake-strong');
  void el.offsetWidth; // restart the CSS animation
  el.classList.add(cls);
  window.setTimeout(() => el.classList.remove(cls), 450);
}
