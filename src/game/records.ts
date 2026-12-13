import type { SavedRecords } from './types';

const STORAGE_KEY = 'echo_zone_storm_ops_records_v1';

const DEFAULT_RECORDS: SavedRecords = {
  games: 0,
  wins: 0,
  totalKills: 0,
  bestKills: 0,
  bestDamage: 0,
};

export function loadRecords(): SavedRecords {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RECORDS };
    const parsed = JSON.parse(raw) as Partial<SavedRecords>;
    return {
      games: Number(parsed.games) || 0,
      wins: Number(parsed.wins) || 0,
      totalKills: Number(parsed.totalKills) || 0,
      bestKills: Number(parsed.bestKills) || 0,
      bestDamage: Number(parsed.bestDamage) || 0,
    };
  } catch {
    return { ...DEFAULT_RECORDS };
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
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}
