import React, { useEffect, useState } from 'react';
import { storage, type ScoreEntry } from '../services/storage';
import { generateCustomSeed, getTodayDailySeed } from '../engine/waves';

interface Props {
  activeSeed?: string;
  playerId: string;
  displayName: string;
  onStartCustomSeed: (seed: string) => void;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<Props> = ({
  activeSeed,
  playerId,
  displayName,
  onStartCustomSeed,
  onClose,
}) => {
  const dailySeed = getTodayDailySeed();
  const [tab, setTab] = useState<'daily' | 'score_attack' | 'custom'>(activeSeed && activeSeed !== dailySeed ? 'custom' : 'daily');
  const [scores, setScores] = useState<ScoreEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [customSeedInput, setCustomSeedInput] = useState(activeSeed && activeSeed !== dailySeed ? activeSeed : '');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        let rows: ScoreEntry[] = [];
        if (tab === 'daily') {
          rows = await storage.fetchScores({ mode: 'daily', seed: dailySeed });
        } else if (tab === 'score_attack') {
          rows = await storage.fetchScores({ mode: 'score_attack' });
        } else if (customSeedInput.trim().length >= 3) {
          rows = await storage.fetchScores({ seed: customSeedInput.trim().toUpperCase() });
        }
        if (!cancelled) setScores(rows);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load scores');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [tab, dailySeed, customSeedInput]);

  const handleCreateSeed = async () => {
    setCreating(true);
    setError(null);
    try {
      const seed = generateCustomSeed();
      await storage.createChallenge({
        seed,
        title: `${displayName}'s Challenge`,
        mode: 'score_attack',
        creatorId: playerId,
        creatorName: displayName,
        topScore: 0,
      });
      setCustomSeedInput(seed);
      setTab('custom');
      onStartCustomSeed(seed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create seed');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card" role="dialog" aria-modal="true" aria-label="Leaderboard">
        <div className="modal-header">
          <div>
            <div className="hero-kicker">Purist Rankings</div>
            <h2>Leaderboard</h2>
          </div>
          <button className="hud-icon-btn" onClick={onClose} aria-label="Close leaderboard">
            ✕
          </button>
        </div>

        <div className="lb-tabs">
          <button className={`lb-tab ${tab === 'daily' ? 'active' : ''}`} onClick={() => setTab('daily')}>
            Today's Daily
          </button>
          <button className={`lb-tab ${tab === 'score_attack' ? 'active' : ''}`} onClick={() => setTab('score_attack')}>
            All-Time
          </button>
          <button className={`lb-tab ${tab === 'custom' ? 'active' : ''}`} onClick={() => setTab('custom')}>
            Seed Code
          </button>
        </div>

        {tab === 'custom' && (
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              type="text"
              value={customSeedInput}
              onChange={(e) => setCustomSeedInput(e.target.value.toUpperCase())}
              placeholder="e.g. YAK-MASTER"
              style={{
                flex: 1,
                background: 'rgba(15,8,5,0.7)',
                border: '1px solid var(--wood-border)',
                borderRadius: 9,
                padding: '7px 10px',
                color: 'var(--parchment)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.78rem',
                userSelect: 'text',
              }}
            />
            <button
              className="btn-secondary"
              style={{ padding: '7px 12px' }}
              disabled={customSeedInput.trim().length < 3}
              onClick={() => onStartCustomSeed(customSeedInput.trim().toUpperCase())}
            >
              Play
            </button>
          </div>
        )}

        {error && <div style={{ fontSize: '0.72rem', color: '#ff9c8f' }}>{error}</div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minHeight: 160 }}>
          {loading ? (
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', textAlign: 'center', padding: 24 }}>
              Loading rankings…
            </div>
          ) : scores.length === 0 ? (
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', textAlign: 'center', padding: 24 }}>
              No scores yet for this seed — be the first chef on the board!
            </div>
          ) : (
            scores.map((s, idx) => (
              <div className="lb-row" key={s.id}>
                <span className="lb-rank">#{idx + 1}</span>
                <span className="lb-name">
                  {s.displayName}
                  <small style={{ display: 'block', fontSize: '0.62rem', color: 'var(--ink-muted)', fontWeight: 500 }}>
                    {s.grade} • {s.avgCoverage}% space • {s.perfectCount}/{s.piecesServed} perfect
                  </small>
                </span>
                <span className="lb-score">{s.score.toLocaleString()}</span>
              </div>
            ))
          )}
        </div>

        <div className="hero-actions">
          <button id="btn-new-seed" className="btn-primary" disabled={creating} onClick={handleCreateSeed}>
            {creating ? 'Creating…' : 'Create & Share Seed'}
          </button>
          <button className="btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
