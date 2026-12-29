import React from 'react';
import { ACADEMY_LESSONS, type AcademyLesson } from '../engine/academy';
import { getTodayDailySeed } from '../engine/waves';

interface Props {
  displayName: string;
  completedLessons: string[];
  bestScore: number;
  practiceMode: boolean;
  onChangeName: (name: string) => void;
  onTogglePractice: () => void;
  onStartDaily: () => void;
  onStartScoreAttack: () => void;
  onStartSandbox: () => void;
  onStartLesson: (lesson: AcademyLesson) => void;
  onOpenLeaderboard: () => void;
}

export const HomeScreen: React.FC<Props> = ({
  displayName,
  completedLessons,
  bestScore,
  practiceMode,
  onChangeName,
  onTogglePractice,
  onStartDaily,
  onStartScoreAttack,
  onStartSandbox,
  onStartLesson,
  onOpenLeaderboard,
}) => {
  const dailySeed = getTodayDailySeed();

  return (
    <main className="home-screen">
      <header className="home-header">
        <div className="brand-lockup">
          <h1>炭火焼肉道</h1>
          <p className="brand-subtitle">Sumibi Yakiniku Master</p>
        </div>
        <label className="profile-chip" aria-label="Chef display name">
          <span>👨‍🍳</span>
          <input
            id="input-display-name"
            type="text"
            maxLength={24}
            value={displayName}
            onChange={(e) => onChangeName(e.target.value)}
            placeholder="Chef Name"
          />
        </label>
      </header>

      <section className="hero-card">
        <div className="hero-kicker">Daily Purist Challenge • {dailySeed}</div>
        <h2 className="hero-title">Today's 3-Wave Charcoal Course</h2>
        <p className="hero-meta">
          Identical cuts & orders for every chef. Pack every inch, read the sweat droplets, swap charred grates between courses, and nail carryover resting — <strong>X-Ray HUD locked OFF</strong>.
        </p>
        <div className="hero-actions">
          <button id="btn-start-daily" className="btn-primary" onClick={onStartDaily}>
            Play Daily Course
          </button>
          <button id="btn-open-leaderboard" className="btn-secondary" onClick={onOpenLeaderboard}>
            Rankings
          </button>
        </div>
      </section>

      <section className="mode-grid">
        <div className="mode-card">
          <span className={`mode-card-tag ${practiceMode ? '' : 'purist'}`}>
            {practiceMode ? 'Unranked Practice' : 'Ranked Purist'}
          </span>
          <h3>Score Attack</h3>
          <p>2.5 min Shio → Tare → Master waves. Best: {bestScore.toLocaleString()}</p>
          <div className="practice-toggle-row">
            <span>X-Ray Practice</span>
            <button
              id="btn-toggle-practice"
              className={`toggle-pill ${practiceMode ? 'active' : ''}`}
              onClick={onTogglePractice}
            >
              {practiceMode ? 'ON' : 'OFF'}
            </button>
          </div>
          <button id="btn-start-score-attack" className="btn-primary" style={{ marginTop: 6, padding: '8px 10px', fontSize: '0.78rem' }} onClick={onStartScoreAttack}>
            Start Rush
          </button>
        </div>

        <button id="btn-start-sandbox" className="mode-card" onClick={onStartSandbox}>
          <span className="mode-card-tag">X-Ray Enabled</span>
          <h3>Free Grill Sandbox</h3>
          <p>No timer. Experiment freely with all 9 cuts, radial heat zones, flare-ups, and resting temps.</p>
          <span style={{ marginTop: 'auto', fontSize: '0.74rem', fontWeight: 700, color: 'var(--gold)' }}>
            Open Grill →
          </span>
        </button>

        <div className="mode-card mode-card-wide" style={{ opacity: 0.9 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mode-card-tag soon">Coming in v2</span>
            <span style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>Architecture Ready</span>
          </div>
          <h3>Friends Table (Chaos Mode)</h3>
          <p>
            Survive the <em>Premature Flipper</em>, <em>Plate Dumper</em>, and <em>Picky Connoisseur</em> — tap incoming hands to block and feed cooked bites to keep friends happy.
          </p>
        </div>
      </section>

      <section>
        <div className="section-header">
          <h2>Yakiniku Academy</h2>
          <span>
            {completedLessons.length}/{ACADEMY_LESSONS.length} Mastered
          </span>
        </div>
        <div className="lesson-list">
          {ACADEMY_LESSONS.map((lesson) => {
            const done = completedLessons.includes(lesson.id);
            return (
              <button
                key={lesson.id}
                id={`btn-${lesson.id}`}
                className="lesson-row"
                onClick={() => onStartLesson(lesson)}
              >
                <span className={`lesson-num ${done ? 'done' : ''}`}>
                  {done ? '✓' : lesson.number}
                </span>
                <span className="lesson-info">
                  <strong>
                    {lesson.titleJa} {lesson.titleEn}
                  </strong>
                  <small>{lesson.goalText}</small>
                </span>
                <span style={{ color: 'var(--gold)', fontSize: '0.78rem', fontWeight: 700 }}>
                  {lesson.allowXRay ? 'X-Ray' : 'Purist'}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
};
