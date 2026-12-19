import type { Gender, LeaderboardEntry } from '../types/game';

const LEADERBOARD_KEY = 'turbo_gyro_kart_top5_v1';
const PROFILE_PREF_KEY = 'turbo_gyro_kart_driver_pref_v1';

export function loadLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.playerName === 'string' &&
          typeof item.finishTimeMs === 'number' &&
          item.finishTimeMs > 0
      )
      .sort((a, b) => a.finishTimeMs - b.finishTimeMs)
      .slice(0, 5);
  } catch {
    return [];
  }
}

export function saveLeaderboardEntry(
  entry: Omit<LeaderboardEntry, 'id' | 'recordedAt'>
): { entries: LeaderboardEntry[]; newRankIndex: number } {
  const existing = loadLeaderboard();
  const newEntry: LeaderboardEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    recordedAt: new Date().toISOString(),
  };

  const merged = [...existing, newEntry]
    .sort((a, b) => a.finishTimeMs - b.finishTimeMs)
    .slice(0, 5);

  const newRankIndex = merged.findIndex((item) => item.id === newEntry.id);

  try {
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(merged));
  } catch {
    // Ignore quota errors cleanly
  }

  return { entries: merged, newRankIndex };
}

export function clearLeaderboard(): void {
  try {
    localStorage.removeItem(LEADERBOARD_KEY);
  } catch {
    // Ignore
  }
}

export interface SavedDriverPref {
  name: string;
  gender: Gender;
}

export function loadDriverPref(): SavedDriverPref {
  try {
    const raw = localStorage.getItem(PROFILE_PREF_KEY);
    if (!raw) return { name: '', gender: 'female' };
    const parsed = JSON.parse(raw);
    const gender: Gender =
      parsed.gender === 'male'
        ? 'male'
        : parsed.gender === 'cartoon'
        ? 'cartoon'
        : 'female';
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      gender,
    };
  } catch {
    return { name: '', gender: 'female' };
  }
}

export function saveDriverPref(pref: SavedDriverPref): void {
  try {
    localStorage.setItem(PROFILE_PREF_KEY, JSON.stringify(pref));
  } catch {
    // Ignore
  }
}

export function formatRaceTime(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const minutes = Math.floor(safe / 60000);
  const seconds = Math.floor((safe % 60000) / 1000);
  const centis = Math.floor((safe % 1000) / 10);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}
