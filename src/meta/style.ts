/**
 * Style items: things his monsters can wear. Looks only: they never change power, hearts or supers.
 * Items are bought once with coins and shared by all his monsters.
 */
export type Slot = 'hat' | 'face' | 'aura';

export interface StyleItem {
  id: string;
  slot: Slot;
  /** Emoji drawn on the monster (hats, face), or a glow colour list (auras). */
  emoji?: string;
  glow?: string[];
  price: number;
  /** Not for sale: won as a record prize. */
  special?: boolean;
}

export const STYLE_ITEMS: StyleItem[] = [
  { id: 'cap', slot: 'hat', emoji: '🧢', price: 30 },
  { id: 'bow', slot: 'hat', emoji: '🎀', price: 30 },
  { id: 'flower', slot: 'hat', emoji: '🌸', price: 40 },
  { id: 'tophat', slot: 'hat', emoji: '🎩', price: 60 },
  { id: 'grad', slot: 'hat', emoji: '🎓', price: 60 },
  { id: 'helmet', slot: 'hat', emoji: '🪖', price: 80 },
  { id: 'crown', slot: 'hat', emoji: '👑', price: 150 },
  { id: 'numcrown', slot: 'hat', emoji: '👑', price: 0, special: true },
  { id: 'shades', slot: 'face', emoji: '🕶️', price: 50 },
  { id: 'disguise', slot: 'face', emoji: '🥸', price: 70 },
  { id: 'fire', slot: 'aura', glow: ['#ff4d6d', '#ff9f43'], price: 80 },
  { id: 'ice', slot: 'aura', glow: ['#5cc8ff', '#e3fbff'], price: 80 },
  { id: 'rainbow', slot: 'aura', glow: ['#ff4d6d', '#ffd23f', '#7be0a4', '#5cc8ff', '#a77bff'], price: 150 },
  { id: 'galaxy', slot: 'aura', glow: ['#a77bff', '#ff8fc7', '#20163f'], price: 200 },
];
export const STYLE_BY_ID: Record<string, StyleItem> = Object.fromEntries(STYLE_ITEMS.map((i) => [i.id, i]));

export type Wear = Partial<Record<Slot, string>>;

/** Put on an item (or take it off if he is already wearing it). */
export function toggleWear(wear: Wear | undefined, id: string): Wear {
  const item = STYLE_BY_ID[id];
  if (!item) return wear ?? {};
  const w = { ...(wear ?? {}) };
  if (w[item.slot] === id) delete w[item.slot];
  else w[item.slot] = id;
  return w;
}

/** Can he buy this item? Not twice, not special prizes, and only with enough coins. */
export const canBuy = (id: string, coins: number, wardrobe: string[]) => {
  const item = STYLE_BY_ID[id];
  return !!item && !item.special && !wardrobe.includes(id) && coins >= item.price;
};
