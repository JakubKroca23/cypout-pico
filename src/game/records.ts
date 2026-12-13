import type { SavedRecords } from './types';

const STORAGE_KEY = 'echo_zone_storm_ops_records_v1';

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
