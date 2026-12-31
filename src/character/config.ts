// Single source of truth for variants, colours, defaults and asset paths.
export const CHARACTER_MODEL_URL = '/models/characters/male-character-modular.glb';

export type CharacterColor = 'black' | 'white' | 'red' | 'blue' | 'yellow' | 'darkBrown';
export type CategoryId = 'upper' | 'lower' | 'shoes' | 'hairstyle';

export interface CharacterCustomization {
  upper: number; lower: number; shoes: number; hairstyle: number;
  upperColor: CharacterColor; lowerColor: CharacterColor; shoesColor: CharacterColor; hairColor: CharacterColor;
}

/** hex = swatch; albedo = value given to the material (slightly lifted/dimmed so detail survives) */
export const COLORS: Record<CharacterColor, { label: string; hex: string; albedo: string }> = {
  black: { label: 'Black', hex: '#000000', albedo: '#161616' },
  white: { label: 'White', hex: '#FFFFFF', albedo: '#F4F4F4' },
  red: { label: 'Red', hex: '#E53935', albedo: '#E53935' },
  blue: { label: 'Blue', hex: '#1565C0', albedo: '#1565C0' },
  yellow: { label: 'Yellow', hex: '#FDD835', albedo: '#FDD835' },
  darkBrown: { label: 'Dark brown', hex: '#4E342E', albedo: '#4E342E' },
};
export const COLOR_IDS = Object.keys(COLORS) as CharacterColor[];

export interface Variant { id: string; label: string; mesh: string }
export interface Category {
  id: CategoryId; label: string;
  colorKey: 'upperColor' | 'lowerColor' | 'shoesColor' | 'hairColor';
  materials: string[]; variants: Variant[];
}
const v = (prefix: string, list: [string, string][]): Variant[] =>
  list.map(([id, label]) => ({ id, label, mesh: `${prefix}_${id}` }));

export const CATEGORIES: Category[] = [
  { id: 'upper', label: 'Upper', colorKey: 'upperColor', materials: ['MAT_UPPER'],
    variants: v('Upper', [['TShirt', 'T-shirt'], ['Polo', 'Polo shirt'], ['Hoodie', 'Hoodie'], ['Bomber', 'Bomber jacket'], ['ButtonUp', 'Button-up shirt'], ['SportsJersey', 'Sports jersey']]) },
  { id: 'lower', label: 'Lower', colorKey: 'lowerColor', materials: ['MAT_LOWER'],
    variants: v('Lower', [['SlimJeans', 'Slim jeans'], ['StraightJeans', 'Straight jeans'], ['FormalTrousers', 'Formal trousers'], ['Cargo', 'Cargo pants'], ['Joggers', 'Joggers'], ['Shorts', 'Shorts']]) },
  { id: 'shoes', label: 'Shoes', colorKey: 'shoesColor', materials: ['MAT_SHOES', 'MAT_SHOES_GLOSS'],
    variants: v('Shoes', [['Lifestyle', 'Lifestyle sneakers'], ['Running', 'Running shoes'], ['Basketball', 'Basketball sneakers'], ['Formal', 'Formal leather'], ['Casual', 'Casual shoes'], ['Boots', 'Boots']]) },
  { id: 'hairstyle', label: 'Hair', colorKey: 'hairColor', materials: ['MAT_HAIR'],
    variants: v('Hair', [['Textured', 'Short textured'], ['SidePart', 'Side part'], ['SlickBack', 'Slick back'], ['Messy', 'Messy textured'], ['MediumLayered', 'Medium layered'], ['CrewCut', 'Crew cut']]) },
];

/** Original silhouette: textured hair, slim jeans, boots. */
export const DEFAULT_CUSTOMIZATION: CharacterCustomization = {
  upper: 0, lower: 0, shoes: 5, hairstyle: 0,
  upperColor: 'black', lowerColor: 'blue', shoesColor: 'darkBrown', hairColor: 'darkBrown',
};

/** Accepts untrusted data (storage, network) and always returns a valid configuration. */
export function parseCustomization(input: unknown): CharacterCustomization {
  let raw: Record<string, unknown> = {};
  try {
    const o = typeof input === 'string' ? JSON.parse(input) : input;
    if (o && typeof o === 'object') raw = o as Record<string, unknown>;
  } catch { /* fall back to defaults */ }
  const out: CharacterCustomization = { ...DEFAULT_CUSTOMIZATION };
  for (const c of CATEGORIES) {
    const i = raw[c.id];
    if (typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < c.variants.length) out[c.id] = i;
    const col = raw[c.colorKey];
    if (COLOR_IDS.includes(col as CharacterColor)) out[c.colorKey] = col as CharacterColor;
  }
  return out;
}

const KEY = 'hbtv.character.v1';
export const saveCustomization = (c: CharacterCustomization) => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* storage unavailable */ } };
export const loadCustomization = () => { try { return parseCustomization(localStorage.getItem(KEY)); } catch { return { ...DEFAULT_CUSTOMIZATION }; } };
