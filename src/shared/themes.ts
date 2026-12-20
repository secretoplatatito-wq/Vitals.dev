export type ThemeId = 'obsidian' | 'midnight' | 'white' | 'cold-white' | 'warm-white';

export type ThemeMode = 'dark' | 'light';

export interface ThemePreset {
  id: ThemeId;
  name: string;
  shortName: string;
  description: string;
  mode: ThemeMode;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accentSoft: string;
  swatch: string;
  metaThemeColor: string;
}

export const THEME_STORAGE_KEY = 'vital_theme_mode_v1';
export const DEFAULT_THEME_ID: ThemeId = 'obsidian';

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'obsidian',
    name: 'Obsidian Dark',
    shortName: 'Dark',
    description: 'Deep black & violet atmosphere',
    mode: 'dark',
    bg: '#040308',
    surface: '#0b0816',
    text: '#f6f4ff',
    muted: '#9e96b8',
    accent: '#8b5cf6',
    accentSoft: '#c4b5fd',
    swatch: 'linear-gradient(135deg, #040308 35%, #5b21b6 100%)',
    metaThemeColor: '#05030a',
  },
  {
    id: 'midnight',
    name: 'Midnight Navy',
    shortName: 'Navy',
    description: 'Deep sapphire & glacier ink',
    mode: 'dark',
    bg: '#040814',
    surface: '#0a1226',
    text: '#eff6ff',
    muted: '#94a8c9',
    accent: '#3b82f6',
    accentSoft: '#93c5fd',
    swatch: 'linear-gradient(135deg, #040814 35%, #1d4ed8 100%)',
    metaThemeColor: '#040814',
  },
  {
    id: 'white',
    name: 'Pure White',
    shortName: 'White',
    description: 'Clean studio white & crisp ink',
    mode: 'light',
    bg: '#ffffff',
    surface: '#f6f5fa',
    text: '#111018',
    muted: '#524e66',
    accent: '#6d28d9',
    accentSoft: '#7c3aed',
    swatch: 'linear-gradient(135deg, #ffffff 45%, #ede9fe 100%)',
    metaThemeColor: '#ffffff',
  },
  {
    id: 'cold-white',
    name: 'Cold White',
    shortName: 'Cold',
    description: 'Arctic alabaster & cool slate',
    mode: 'light',
    bg: '#eef3f9',
    surface: '#e3ebf5',
    text: '#0f172a',
    muted: '#475569',
    accent: '#4338ca',
    accentSoft: '#4f46e5',
    swatch: 'linear-gradient(135deg, #f1f5fb 38%, #c7d2fe 100%)',
    metaThemeColor: '#eef3f9',
  },
  {
    id: 'warm-white',
    name: 'Warm White',
    shortName: 'Warm',
    description: 'Soft ivory paper & warm ink',
    mode: 'light',
    bg: '#faf5ec',
    surface: '#f1e9da',
    text: '#1f1915',
    muted: '#61564c',
    accent: '#7c3aed',
    accentSoft: '#9a3412',
    swatch: 'linear-gradient(135deg, #faf5ec 38%, #e9d8be 100%)',
    metaThemeColor: '#faf5ec',
  },
];

export function resolveThemePreset(raw?: string | null): ThemePreset {
  const found = THEME_PRESETS.find((t) => t.id === raw);
  return found ?? THEME_PRESETS[0];
}
