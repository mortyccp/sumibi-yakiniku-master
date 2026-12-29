import React, { useState } from 'react';
import { buildEmojiShareCard, type CookedCutReport, type RunGrade } from '../engine/scoring';
import { CrossSectionSvg } from './CrossSectionSvg';

interface Props {
  title: string;
  mode: 'daily' | 'score_attack' | 'academy' | 'sandbox';
  seed: string;
  score: number;
  grade: RunGrade;
  avgCoverage: number;
  maxStreak: number;
  hygieneMistakes: number;
  reports: CookedCutReport[];
  lessonPassed?: boolean;
  isRanked: boolean;
  displayName: string;
  submitting: boolean;
  submitted: boolean;
  onSubmitScore: () => void;
  onPlayAgain: () => void;
  onGoHome: () => void;
  onNextLesson?: () => void;
}

export const ReportCardModal: React.FC<Props> = ({
  title,
  mode,
  seed,
  score,
  grade,
  avgCoverage,
  maxStreak,
  hygieneMistakes,
  reports,
  lessonPassed,
  isRanked,
  displayName,
  submitting,
  submitted,
  onSubmitScore,
  onPlayAgain,
  onGoHome,
  onNextLesson,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopyShare = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?seed=${encodeURIComponent(seed)}`;
    const card = `${buildEmojiShareCard(seed, score, grade, reports, avgCoverage)}\n${shareUrl}`;
    try {
      await navigator.clipboard.writeText(card);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card" role="dialog" aria-modal="true" aria-label="Grill Report Card">
        <div className="modal-header">
          <div>
            <div className="hero-kicker">
              {mode === 'academy' ? 'Academy Report Card' : isRanked ? `Ranked Purist • ${seed}` : `Practice • ${seed}`}
            </div>
            <h2>{title}</h2>
            {mode === 'academy' && (
              <div style={{ fontSize: '0.76rem', color: lessonPassed ? '#9bf0b5' : '#ffb4ab', fontWeight: 700, marginTop: 2 }}>
                {lessonPassed ? '✓ Lesson Mastered!' : 'Keep practicing — try again for mastery'}
              </div>
            )}
          </div>
          <div className="grade-badge">{grade}</div>
        </div>

        <div className="stats-grid">
          <div className="stat-tile">
            <strong>{score.toLocaleString()}</strong>
            <span>Score</span>
          </div>
          <div className="stat-tile">
            <strong>{avgCoverage}%</strong>
            <span>Avg Space</span>
          </div>
          <div className="stat-tile">
            <strong>{maxStreak}×</strong>
            <span>Max Streak</span>
          </div>
        </div>

        {hygieneMistakes > 0 && (
          <div
            style={{
              background: 'rgba(217, 70, 56, 0.2)',
              border: '1px solid rgba(217, 70, 56, 0.5)',
              borderRadius: 10,
              padding: '7px 10px',
              fontSize: '0.72rem',
              color: '#ffccc5',
            }}
          >
            Hygiene warnings: {hygieneMistakes} (keep Raw Tongs separate from Serving Chopsticks!)
          </div>
        )}

        <div className="hero-actions" style={{ flexWrap: 'wrap' }}>
          {(mode === 'daily' || mode === 'score_attack') && isRanked && (
            <button
              id="btn-submit-score"
              className="btn-primary"
              disabled={submitting || submitted}
              onClick={onSubmitScore}
            >
              {submitted ? '✓ Saved to Leaderboard' : submitting ? 'Saving…' : `Submit as ${displayName}`}
            </button>
          )}
          {(mode === 'daily' || mode === 'score_attack') && (
            <button id="btn-copy-share" className="btn-secondary" onClick={handleCopyShare}>
              {copied ? '✓ Copied!' : 'Share Seed'}
            </button>
          )}
        </div>

        <div>
          <div className="section-header" style={{ marginBottom: 6 }}>
            <h2>Cross-Section Gallery</h2>
            <span>{reports.length} cut{reports.length === 1 ? '' : 's'}</span>
          </div>
          {reports.length === 0 ? (
            <p className="cs-tip">No cuts were plated this round.</p>
          ) : (
            <div className="cross-section-list">
              {reports.slice(0, 12).map((r) => (
                <div className="cs-item" key={r.id}>
                  <div className="cs-item-top">
                    <strong>
                      {r.nameJa} {r.nameEn}
                    </strong>
                    <span className={`cs-quality ${r.quality}`}>
                      {r.label} ({r.points >= 0 ? '+' : ''}
                      {r.points})
                    </span>
                  </div>
                  <CrossSectionSvg data={r.crossSection} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', fontFamily: 'var(--font-mono)', color: 'var(--gold)' }}>
                    <span>
                      Core {r.initialRestCoreTemp}° → {r.restedCoreTemp}°C ({r.carryoverDelta >= 0 ? '+' : ''}
                      {r.carryoverDelta}° rest)
                    </span>
                    <span>
                      Flips: {r.flipCount} • Real ~{r.realLifeSeconds}s
                    </span>
                  </div>
                  <p className="cs-tip">{r.tip}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="hero-actions">
          {mode === 'academy' && lessonPassed && onNextLesson ? (
            <button id="btn-next-lesson" className="btn-primary" onClick={onNextLesson}>
              Next Lesson →
            </button>
          ) : (
            <button id="btn-play-again" className="btn-primary" onClick={onPlayAgain}>
              Grill Again
            </button>
          )}
          <button id="btn-report-home" className="btn-secondary" onClick={onGoHome}>
            Menu
          </button>
        </div>
      </div>
    </div>
  );
};
