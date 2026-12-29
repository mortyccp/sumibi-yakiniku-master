import type { RunGrade } from '../engine/scoring';

export interface ScoreEntry {
  id: string;
  playerId: string;
  displayName: string;
  mode: 'daily' | 'score_attack';
  seed: string;
  score: number;
  perfectCount: number;
  piecesServed: number;
  avgCoverage: number;
  maxStreak: number;
  grade: RunGrade;
  createdAt: string;
}

export interface PlayerProgress {
  playerId: string;
  displayName: string;
  completedLessons: string[];
  bestScoreAttack: number;
  totalCutsCooked: number;
  updatedAt: string;
}

export interface ChallengeSeed {
  seed: string;
  title: string;
  mode: 'daily' | 'score_attack';
  creatorId: string;
  creatorName: string;
  topScore: number;
  createdAt: string;
}

/**
 * Clean persistence adapter backed by local Express /api/* JSON store.
 * Swap this implementation for Firestore / Firebase Auth when deploying online.
 */
export interface StorageAdapter {
  getOrCreatePlayerId(): string;
  fetchScores(params: { mode?: 'daily' | 'score_attack'; seed?: string }): Promise<ScoreEntry[]>;
  submitScore(payload: Omit<ScoreEntry, 'id' | 'createdAt'>): Promise<ScoreEntry>;
  fetchProgress(playerId: string): Promise<PlayerProgress>;
  saveProgress(playerId: string, patch: Partial<Omit<PlayerProgress, 'playerId' | 'updatedAt'>>): Promise<PlayerProgress>;
  fetchChallenge(seed: string): Promise<ChallengeSeed | null>;
  createChallenge(payload: Omit<ChallengeSeed, 'createdAt'>): Promise<ChallengeSeed>;
}

const PLAYER_ID_KEY = 'sumibi_player_id_v1';

class LocalApiStorageAdapter implements StorageAdapter {
  getOrCreatePlayerId(): string {
    try {
      const existing = window.localStorage.getItem(PLAYER_ID_KEY);
      if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) return existing;
      const generated = `chef_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
      window.localStorage.setItem(PLAYER_ID_KEY, generated);
      return generated;
    } catch {
      return `chef_session_${Math.random().toString(36).slice(2, 10)}`;
    }
  }

  async fetchScores(params: { mode?: 'daily' | 'score_attack'; seed?: string }): Promise<ScoreEntry[]> {
    const qs = new URLSearchParams();
    if (params.mode) qs.set('mode', params.mode);
    if (params.seed) qs.set('seed', params.seed);
    const res = await fetch(`/api/scores?${qs.toString()}`);
    if (!res.ok) throw new Error('Failed to load scores');
    const data = (await res.json()) as { scores: ScoreEntry[] };
    return data.scores;
  }

  async submitScore(payload: Omit<ScoreEntry, 'id' | 'createdAt'>): Promise<ScoreEntry> {
    const res = await fetch('/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || 'Failed to submit score');
    }
    const data = (await res.json()) as { entry: ScoreEntry };
    return data.entry;
  }

  async fetchProgress(playerId: string): Promise<PlayerProgress> {
    const res = await fetch(`/api/progress/${encodeURIComponent(playerId)}`);
    if (!res.ok) throw new Error('Failed to load progress');
    const data = (await res.json()) as { progress: PlayerProgress };
    return data.progress;
  }

  async saveProgress(
    playerId: string,
    patch: Partial<Omit<PlayerProgress, 'playerId' | 'updatedAt'>>
  ): Promise<PlayerProgress> {
    const res = await fetch(`/api/progress/${encodeURIComponent(playerId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!res.ok) throw new Error('Failed to save progress');
    const data = (await res.json()) as { progress: PlayerProgress };
    return data.progress;
  }

  async fetchChallenge(seed: string): Promise<ChallengeSeed | null> {
    const res = await fetch(`/api/challenges/${encodeURIComponent(seed)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('Failed to load challenge');
    const data = (await res.json()) as { challenge: ChallengeSeed };
    return data.challenge;
  }

  async createChallenge(payload: Omit<ChallengeSeed, 'createdAt'>): Promise<ChallengeSeed> {
    const res = await fetch('/api/challenges', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || 'Failed to create challenge');
    }
    const data = (await res.json()) as { challenge: ChallengeSeed };
    return data.challenge;
  }
}

export const storage: StorageAdapter = new LocalApiStorageAdapter();
