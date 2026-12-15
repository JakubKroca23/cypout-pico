import type { SavedRecords } from './types';

const STORAGE_KEY = 'echo_zone_storm_ops_records_v1';
const AVATAR_STORAGE_KEY = 'ova_bg_player_avatar_v1';

export type AvatarId = 'hornik' | 'operator' | 'maska' | 'lebka' | 'ocelar' | 'vlk';

export const AVATAR_OPTIONS: { id: AvatarId; label: string; accent: string }[] = [
  { id: 'hornik', label: 'Horník', accent: '#fb923c' },
  { id: 'operator', label: 'Operátor', accent: '#38bdf8' },
  { id: 'maska', label: 'Smog', accent: '#a3e635' },
  { id: 'lebka', label: 'Lebka', accent: '#f87171' },
  { id: 'ocelar', label: 'Ocelář', accent: '#fbbf24' },
  { id: 'vlk', label: 'Vlk', accent: '#c084fc' },
];

let avatarCache: AvatarId | null = null;

export function loadSelectedAvatar(): AvatarId {
  if (avatarCache) return avatarCache;
  try {
    const raw = localStorage.getItem(AVATAR_STORAGE_KEY) as AvatarId | null;
    if (raw && AVATAR_OPTIONS.some((a) => a.id === raw)) {
      avatarCache = raw;
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  avatarCache = 'hornik';
  return avatarCache;
}

export function saveSelectedAvatar(id: AvatarId): AvatarId {
  avatarCache = id;
  try {
    localStorage.setItem(AVATAR_STORAGE_KEY, id);
  } catch {
    // Ignore storage errors
  }
  return id;
}

const DEFAULT_RECORDS: SavedRecords = {
  games: 0,
  wins: 0,
  totalKills: 0,
  bestKills: 0,
  bestDamage: 0,
};

/** In-memory mirror so deferred localStorage writes still read back immediately. */
let memoryCache: SavedRecords | null = null;

export function loadRecords(): SavedRecords {
  if (memoryCache) return { ...memoryCache };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      memoryCache = { ...DEFAULT_RECORDS };
      return { ...memoryCache };
    }
    const parsed = JSON.parse(raw) as Partial<SavedRecords>;
    memoryCache = {
      games: Number(parsed.games) || 0,
      wins: Number(parsed.wins) || 0,
      totalKills: Number(parsed.totalKills) || 0,
      bestKills: Number(parsed.bestKills) || 0,
      bestDamage: Number(parsed.bestDamage) || 0,
    };
    return { ...memoryCache };
  } catch {
    memoryCache = { ...DEFAULT_RECORDS };
    return { ...memoryCache };
  }
}

export interface PlayerLevelInfo {
  level: number;
  xp: number;
  xpPct: number;
}

/** Deterministic operator level & progress (0..100%) derived from persisted records. */
export function computePlayerLevel(records: SavedRecords): PlayerLevelInfo {
  const xp = Math.max(
    0,
    records.wins * 120 + records.totalKills * 25 + records.games * 20,
  );
  const level = Math.floor(xp / 100) + 1;
  const xpPct = xp % 100;
  return { level, xp, xpPct };
}

export function saveMatchRecord(victory: boolean, kills: number, damage: number): SavedRecords {
  const current = loadRecords();
  const next: SavedRecords = {
    games: current.games + 1,
    wins: current.wins + (victory ? 1 : 0),
    totalKills: current.totalKills + kills,
    bestKills: Math.max(current.bestKills, kills),
    bestDamage: Math.max(current.bestDamage, damage),
  };
  memoryCache = next;
  // Defer sync disk write so gameover / elim transition frames stay smooth
  const payload = JSON.stringify(next);
  try {
    setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, payload);
      } catch {
        // Ignore storage quota errors
      }
    }, 0);
  } catch {
    // Ignore scheduling errors in restricted contexts
  }
  return next;
}
