import type { QualityLevel } from './types';

/**
 * Persisted user preferences (volume, look sensitivity, render quality).
 * Kept separate from match records so a reset of stats never wipes settings.
 */
export interface GameSettings {
  /** Master output volume, 0..1 */
  masterVolume: number;
  /** Camera look multiplier, 0.25..3 */
  lookSensitivity: number;
  /** Render quality preset */
  quality: QualityLevel;
}

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.8,
  lookSensitivity: 1,
  quality: 'medium',
};

const STORAGE_KEY = 'ova_bg_settings_v1';
const QUALITY_VALUES: readonly QualityLevel[] = ['low', 'medium', 'high'];

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitize(raw: Partial<GameSettings> | null | undefined): GameSettings {
  const quality = QUALITY_VALUES.includes(raw?.quality as QualityLevel)
    ? (raw?.quality as QualityLevel)
    : DEFAULT_SETTINGS.quality;
  return {
    masterVolume: clampNumber(raw?.masterVolume, 0, 1, DEFAULT_SETTINGS.masterVolume),
    lookSensitivity: clampNumber(raw?.lookSensitivity, 0.25, 3, DEFAULT_SETTINGS.lookSensitivity),
    quality,
  };
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw) as Partial<GameSettings>) : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(patch: Partial<GameSettings>): GameSettings {
  const next = sanitize({ ...loadSettings(), ...patch });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage may be unavailable (private mode, quota) — the caller still applies the value.
  }
  return { ...next };
}

export function resetSettings(): GameSettings {
  return saveSettings(DEFAULT_SETTINGS);
}
