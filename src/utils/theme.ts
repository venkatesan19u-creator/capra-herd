export type ThemePresetId =
  | 'oled-black'
  | 'midnight-sapphire'
  | 'emerald-dark'
  | 'royal-purple'
  | 'daylight-glass'
  | 'custom';

export interface ThemePreset {
  id: Exclude<ThemePresetId, 'custom'>;
  label: string;
  bgColor: string;
  glowGradient: string;
  swatchColor: string;
  isLight: boolean;
  isScenic?: boolean;
  useDarkLens?: boolean;
}

export interface StoredThemePreference {
  presetId: ThemePresetId;
  customColor: string;
}

const THEME_STORAGE_KEY = 'smart_goat_care_theme_v1';

export const DEFAULT_THEME_PREFERENCE: StoredThemePreference = {
  presetId: 'oled-black',
  customColor: '#25313d',
};

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'oled-black',
    label: 'Mountain Mist (iOS 26)',
    bgColor: '#25313d',
    glowGradient:
      'linear-gradient(168deg, #4b6175 0%, #364758 34%, #25313d 68%, #18212b 100%)',
    swatchColor: '#3d5164',
    isLight: false,
    isScenic: true,
    useDarkLens: true,
  },
  {
    id: 'midnight-sapphire',
    label: 'Midnight Sapphire',
    bgColor: '#091529',
    glowGradient:
      'radial-gradient(circle at 25% 12%, rgba(56, 130, 246, 0.36), rgba(9, 21, 41, 0.96) 65%)',
    swatchColor: '#10254a',
    isLight: false,
    isScenic: false,
    useDarkLens: false,
  },
  {
    id: 'emerald-dark',
    label: 'Emerald Forest',
    bgColor: '#082019',
    glowGradient:
      'radial-gradient(circle at 25% 15%, rgba(16, 185, 129, 0.30), rgba(8, 32, 25, 0.96) 68%)',
    swatchColor: '#0d3428',
    isLight: false,
    isScenic: false,
    useDarkLens: false,
  },
  {
    id: 'royal-purple',
    label: 'Obsidian Twilight',
    bgColor: '#160d2a',
    glowGradient:
      'radial-gradient(circle at 25% 15%, rgba(139, 92, 246, 0.32), rgba(22, 13, 42, 0.96) 68%)',
    swatchColor: '#251548',
    isLight: false,
    isScenic: false,
    useDarkLens: false,
  },
  {
    id: 'daylight-glass',
    label: 'Daylight Frosted Glass',
    bgColor: '#E5ECF4',
    glowGradient:
      'linear-gradient(170deg, #F4F7FB 0%, #E4ECF5 55%, #D5E0EC 100%)',
    swatchColor: '#E5ECF4',
    isLight: true,
    isScenic: false,
    useDarkLens: true,
  },
];

export function isLightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return false;

  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;

  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance > 0.56;
}

export function resolveActiveTheme(pref: StoredThemePreference): {
  label: string;
  bgColor: string;
  glowGradient: string;
  isLight: boolean;
  isScenic: boolean;
  useDarkLens: boolean;
} {
  if (pref.presetId === 'custom') {
    const hex = /^#[0-9a-fA-F]{6}$/.test(pref.customColor)
      ? pref.customColor
      : '#25313d';
    const light = isLightHexColor(hex);
    return {
      label: `Custom (${hex.toUpperCase()})`,
      bgColor: hex,
      glowGradient: light
        ? 'radial-gradient(circle at 50% 0%, rgba(10, 132, 255, 0.12), transparent 65%)'
        : 'radial-gradient(circle at 25% 15%, rgba(255, 255, 255, 0.14), transparent 65%)',
      isLight: light,
      isScenic: false,
      useDarkLens: light,
    };
  }

  const preset =
    THEME_PRESETS.find((p) => p.id === pref.presetId) ?? THEME_PRESETS[0];
  return {
    label: preset.label,
    bgColor: preset.bgColor,
    glowGradient: preset.glowGradient,
    isLight: preset.isLight,
    isScenic: Boolean(preset.isScenic),
    useDarkLens: Boolean(preset.useDarkLens),
  };
}

export function loadThemePreference(): StoredThemePreference {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_THEME_PREFERENCE;
    const parsed = JSON.parse(raw) as Partial<StoredThemePreference>;
    if (!parsed || !parsed.presetId) return DEFAULT_THEME_PREFERENCE;
    return {
      presetId: parsed.presetId,
      customColor: parsed.customColor || '#000000',
    };
  } catch {
    return DEFAULT_THEME_PREFERENCE;
  }
}

export function saveThemePreference(pref: StoredThemePreference): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(pref));
  } catch {
    // Ignore storage quota errors for theme preference
  }
}
