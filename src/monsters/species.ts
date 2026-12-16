export type Shape = 'round' | 'drop' | 'square' | 'spiky' | 'tall' | 'ghost';
export type Feature = 'horns' | 'antenna' | 'ears' | 'leaf' | 'fin' | 'none';

export interface Species {
  id: string;
  name: string; // Hebrew
  color: string;
  belly: string;
  shape: Shape;
  eyes: 1 | 2 | 3;
  feature: Feature;
}

/** Original monster designs, assembled from simple parts. */
export const SPECIES: Species[] = [
  { id: 'blob', name: 'בלובי', color: '#7be0a4', belly: '#c9f7da', shape: 'round', eyes: 2, feature: 'antenna' },
  { id: 'zig', name: 'זיגי', color: '#ffd23f', belly: '#fff3b8', shape: 'spiky', eyes: 2, feature: 'none' },
  { id: 'ploop', name: 'פלופ', color: '#5cc8ff', belly: '#c6edff', shape: 'drop', eyes: 1, feature: 'none' },
  { id: 'cubo', name: 'קובו', color: '#ff8fc7', belly: '#ffd6eb', shape: 'square', eyes: 2, feature: 'ears' },
  { id: 'octo', name: 'תמנונוש', color: '#a77bff', belly: '#dccbff', shape: 'ghost', eyes: 3, feature: 'antenna' },
  { id: 'fuzz', name: 'פוצי', color: '#ff9f43', belly: '#ffe0bf', shape: 'round', eyes: 2, feature: 'ears' },
  { id: 'rocky', name: 'סלעי', color: '#9aa5b1', belly: '#d9dee3', shape: 'square', eyes: 1, feature: 'horns' },
  { id: 'leafy', name: 'עלעלי', color: '#a3d65c', belly: '#e1f5c4', shape: 'tall', eyes: 2, feature: 'leaf' },
  { id: 'bolt', name: 'ברקי', color: '#f9e04b', belly: '#fffbe0', shape: 'tall', eyes: 2, feature: 'horns' },
  { id: 'frost', name: 'קרחי', color: '#9be7f0', belly: '#e3fbff', shape: 'spiky', eyes: 3, feature: 'none' },
  { id: 'ember', name: 'גחלי', color: '#ff6b5b', belly: '#ffd1cb', shape: 'drop', eyes: 2, feature: 'horns' },
  { id: 'finny', name: 'סנפירי', color: '#3fd0c9', belly: '#c3f5f2', shape: 'ghost', eyes: 2, feature: 'fin' },
];

export const SPECIES_BY_ID: Record<string, Species> = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
export const STARTERS = ['blob', 'zig', 'ploop'];

/** Evolution stage from monster level: 1–3 → 1, 4–7 → 2, 8+ → 3. */
export const stageFor = (level: number) => (level >= 8 ? 3 : level >= 4 ? 2 : 1);
