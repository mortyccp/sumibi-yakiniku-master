import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_CUT_IDS, CUT_SPECS, type CutId, type TargetDoneness } from './engine/cuts';
import { ACADEMY_LESSONS, type AcademyLesson } from './engine/academy';
import { computeCoverage, resolvePlacement } from './engine/spatial';
import {
  applyIceCube,
  createMeatPiece,
  flipMeatPiece,
  movePieceToRest,
  REST_DURATION_SEC,
  stepRestingPieces,
  stepThermal,
  tryGrateSwap,
  type FlareUp,
  type MeatPiece,
  type SmokePuff,
} from './engine/thermal';
import { computeRunGrade, evaluateCookedCut, type CookedCutReport, type RunGrade } from './engine/scoring';
import {
  COURSE_DURATION_SEC,
  generateSeededWaves,
  getActiveWave,
  getTodayDailySeed,
  type CourseWave,
} from './engine/waves';
import { sizzleAudio } from './audio/sizzleAudio';
import { storage } from './services/storage';
import { HomeScreen } from './components/HomeScreen';
import { GrillCanvas } from './components/GrillCanvas';
import { CutThumb } from './components/CutThumb';
import { ReportCardModal } from './components/ReportCardModal';
import { LeaderboardModal } from './components/LeaderboardModal';

type Screen = 'home' | 'playing';
type PlayMode = 'daily' | 'score_attack' | 'academy' | 'sandbox';

interface Toast {
  text: string;
  tone: 'info' | 'danger' | 'good';
  id: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface EndSummary {
  title: string;
  mode: PlayMode;
  seed: string;
  score: number;
  grade: RunGrade;
  avgCoverage: number;
  maxStreak: number;
  hygieneMistakes: number;
  reports: CookedCutReport[];
  lessonPassed?: boolean;
  isRanked: boolean;
}

export const App: React.FC = () => {
  const playerIdRef = useRef<string>(storage.getOrCreatePlayerId());
  const [displayName, setDisplayName] = useState('Grill Chef');
  const [completedLessons, setCompletedLessons] = useState<string[]>([]);
  const [bestScore, setBestScore] = useState(0);
  const [totalCutsCooked, setTotalCutsCooked] = useState(0);

  const [screen, setScreen] = useState<Screen>('home');
  const [mode, setMode] = useState<PlayMode>('daily');
  const [seed, setSeed] = useState<string>(getTodayDailySeed());
  const [practiceMode, setPracticeMode] = useState(false);
  const [isRanked, setIsRanked] = useState(true);
  const [activeLesson, setActiveLesson] = useState<AcademyLesson | null>(null);
  const [waves, setWaves] = useState<CourseWave[]>([]);

  const [utensil, setUtensil] = useState<'raw_tongs' | 'serving_chopsticks'>('raw_tongs');
  const [iceMode, setIceMode] = useState(false);
  const [xrayOn, setXrayOn] = useState(false);
  const [selectedCut, setSelectedCut] = useState<CutId | null>(null);
  const [placementAngle, setPlacementAngle] = useState(0);
  const [muted, setMuted] = useState(false);

  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(COURSE_DURATION_SEC);
  const [coveragePct, setCoveragePct] = useState(0);
  const [coverageMult, setCoverageMult] = useState(1.0);
  const [grateCharUi, setGrateCharUi] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [waveStock, setWaveStock] = useState<Partial<Record<CutId, number>>>({});
  const [waveTargets, setWaveTargets] = useState<Partial<Record<CutId, TargetDoneness>>>({});
  const [restingUi, setRestingUi] = useState<Array<{ id: string; label: string; pct: number; temp: number; delta: number }>>([]);
  const [currentWaveLabel, setCurrentWaveLabel] = useState('');
  const [toast, setToast] = useState<Toast | null>(null);

  const [endSummary, setEndSummary] = useState<EndSummary | null>(null);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Live simulation refs (60fps without React re-render overhead)
  const piecesRef = useRef<MeatPiece[]>([]);
  const restingRef = useRef<MeatPiece[]>([]);
  const flareUpsRef = useRef<FlareUp[]>([]);
  const smokeRef = useRef<SmokePuff[]>([]);
  const floatsRef = useRef<FloatingText[]>([]);
  const grateCharRef = useRef(0);
  const pieceCounterRef = useRef(0);
  const elapsedRef = useRef(0);
  const waveIdxRef = useRef(-1);
  const scoreRef = useRef(0);
  const streakRef = useRef(0);
  const maxStreakRef = useRef(0);
  const coverageSamplesRef = useRef<number[]>([]);
  const peakCoverageRef = useRef(0);
  const reportsRef = useRef<CookedCutReport[]>([]);
  const hygieneMistakesRef = useRef(0);
  const flareDousedRef = useRef(false);
  const grateSwappedRef = useRef(false);
  const usedOuterZoneRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const endingRef = useRef(false);

  const showToast = useCallback((text: string, tone: Toast['tone'] = 'info', ms = 2400) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ text, tone, id: Date.now() });
    toastTimerRef.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  const addFloat = useCallback((x: number, y: number, text: string, color: string) => {
    floatsRef.current.push({ x, y, text, color, life: 0, maxLife: 1.4 });
  }, []);

  // Load saved progress & check URL ?seed= query param on startup
  useEffect(() => {
    void storage
      .fetchProgress(playerIdRef.current)
      .then((prog) => {
        setDisplayName(prog.displayName || 'Grill Chef');
        setCompletedLessons(prog.completedLessons || []);
        setBestScore(prog.bestScoreAttack || 0);
        setTotalCutsCooked(prog.totalCutsCooked || 0);
      })
      .catch(() => {
        // Offline / first boot fallback stays clean
      });

    const params = new URLSearchParams(window.location.search);
    const seedParam = params.get('seed');
    if (seedParam && /^[A-Za-z0-9_-]{3,40}$/.test(seedParam)) {
      const normalized = seedParam.toUpperCase();
      setSeed(normalized);
      setShowLeaderboard(true);
    }
  }, []);

  const handleSaveName = (name: string) => {
    const clean = name.slice(0, 24);
    setDisplayName(clean);
    void storage.saveProgress(playerIdRef.current, { displayName: clean || 'Grill Chef' }).catch(() => {});
  };

  const resetSimState = useCallback(() => {
    piecesRef.current = [];
    restingRef.current = [];
    flareUpsRef.current = [];
    smokeRef.current = [];
    floatsRef.current = [];
    grateCharRef.current = 0;
    elapsedRef.current = 0;
    waveIdxRef.current = -1;
    scoreRef.current = 0;
    streakRef.current = 0;
    maxStreakRef.current = 0;
    coverageSamplesRef.current = [];
    peakCoverageRef.current = 0;
    reportsRef.current = [];
    hygieneMistakesRef.current = 0;
    flareDousedRef.current = false;
    grateSwappedRef.current = false;
    usedOuterZoneRef.current = false;
    endingRef.current = false;

    setScore(0);
    setStreak(0);
    setCoveragePct(0);
    setCoverageMult(1.0);
    setGrateCharUi(0);
    setActiveCount(0);
    setRestingUi([]);
    setSelectedCut(null);
    setIceMode(false);
    setUtensil('raw_tongs');
    setPlacementAngle(0);
    setEndSummary(null);
    setSubmitted(false);
  }, []);

  const loadWaveStock = useCallback((w: CourseWave) => {
    const stock: Partial<Record<CutId, number>> = {};
    const targets: Partial<Record<CutId, TargetDoneness>> = {};
    for (const item of w.items) {
      stock[item.cutId] = (stock[item.cutId] ?? 0) + item.count;
      if (item.targetDoneness) targets[item.cutId] = item.targetDoneness;
    }
    setWaveStock(stock);
    setWaveTargets(targets);
    setCurrentWaveLabel(`${w.nameJa} ${w.nameEn}`);
    showToast(`${w.nameEn} — ${w.subtitle}`, 'info', 3000);
  }, [showToast]);

  const startGame = useCallback(
    (nextMode: PlayMode, nextSeed: string, lesson: AcademyLesson | null, ranked: boolean) => {
      sizzleAudio.unlock();
      resetSimState();
      setMode(nextMode);
      setSeed(nextSeed);
      setActiveLesson(lesson);
      setIsRanked(ranked);
      setShowLeaderboard(false);

      if (nextMode === 'academy' && lesson) {
        setWaves([]);
        setTimeLeft(999);
        setXrayOn(lesson.defaultXRay);
        const stock: Partial<Record<CutId, number>> = {};
        for (const c of lesson.availableCuts) stock[c] = 99;
        setWaveStock(stock);
        setWaveTargets({});
        setCurrentWaveLabel(`Lesson ${lesson.number}: ${lesson.titleEn}`);
        if (lesson.initialGrateChar) {
          grateCharRef.current = lesson.initialGrateChar;
          setGrateCharUi(lesson.initialGrateChar);
        }
        if (lesson.spawnStarterFlare) {
          flareUpsRef.current.push({
            id: 'lesson-flare',
            x: 0.08,
            y: 0.05,
            radius: 0.28,
            intensity: 1.05,
            ttl: 25,
          });
        }
        showToast(lesson.goalText, 'info', 4000);
      } else if (nextMode === 'sandbox') {
        setWaves([]);
        setTimeLeft(999);
        setXrayOn(true);
        const stock: Partial<Record<CutId, number>> = {};
        for (const c of ALL_CUT_IDS) stock[c] = 99;
        setWaveStock(stock);
        setWaveTargets({});
        setCurrentWaveLabel('Free Grill Sandbox • No Timer');
      } else {
        const w = generateSeededWaves(nextSeed);
        setWaves(w);
        setTimeLeft(COURSE_DURATION_SEC);
        // Ranked & Daily strictly disable X-Ray HUD (Purist Mode)
        setXrayOn(ranked ? false : true);
        waveIdxRef.current = 0;
        loadWaveStock(w[0]);
      }

      setScreen('playing');
    },
    [loadWaveStock, resetSimState, showToast]
  );

  const finishRound = useCallback(
    (forceLessonPass?: boolean) => {
      if (endingRef.current) return;
      endingRef.current = true;
      sizzleAudio.updateAmbient(0, 0, 0);

      const reports = reportsRef.current.slice();
      const perfectCount = reports.filter((r) => r.quality === 'perfect').length;
      const unsafeCount = reports.filter((r) => r.quality === 'unsafe_raw').length;
      const avgCov =
        coverageSamplesRef.current.length > 0
          ? Math.round(coverageSamplesRef.current.reduce((a, b) => a + b, 0) / coverageSamplesRef.current.length)
          : Math.round(peakCoverageRef.current);
      const perfectRatio = reports.length > 0 ? perfectCount / reports.length : 0;
      const finalScore = Math.max(0, Math.round(scoreRef.current));
      const grade = computeRunGrade(finalScore, perfectRatio, unsafeCount);

      let lessonPassed: boolean | undefined;
      if (mode === 'academy' && activeLesson) {
        lessonPassed =
          forceLessonPass ??
          activeLesson.checkComplete({
            reports,
            grateSwapped: grateSwappedRef.current,
            flareDoused: flareDousedRef.current,
            hygieneMistakes: hygieneMistakesRef.current,
            peakCoveragePct: peakCoverageRef.current,
            usedOuterZone: usedOuterZoneRef.current,
          });
        if (lessonPassed) {
          const updated = Array.from(new Set([...completedLessons, activeLesson.id]));
          setCompletedLessons(updated);
          void storage
            .saveProgress(playerIdRef.current, {
              completedLessons: updated,
              totalCutsCooked: totalCutsCooked + reports.length,
            })
            .catch(() => {});
        }
      } else if ((mode === 'daily' || mode === 'score_attack') && isRanked) {
        const nextBest = Math.max(bestScore, finalScore);
        setBestScore(nextBest);
        void storage
          .saveProgress(playerIdRef.current, {
            bestScoreAttack: nextBest,
            totalCutsCooked: totalCutsCooked + reports.length,
          })
          .catch(() => {});
      }

      setTotalCutsCooked((prev) => prev + reports.length);

      setEndSummary({
        title:
          mode === 'academy' && activeLesson
            ? `${activeLesson.titleJa} ${activeLesson.titleEn}`
            : mode === 'daily'
              ? 'Daily Challenge Complete'
              : mode === 'sandbox'
                ? 'Sandbox Session Summary'
                : 'Score Attack Complete',
        mode,
        seed,
        score: finalScore,
        grade,
        avgCoverage: avgCov,
        maxStreak: maxStreakRef.current,
        hygieneMistakes: hygieneMistakesRef.current,
        reports,
        lessonPassed,
        isRanked,
      });
    },
    [activeLesson, bestScore, completedLessons, isRanked, mode, seed, totalCutsCooked]
  );

  // Main 60Hz fixed-dt simulation loop
  useEffect(() => {
    if (screen !== 'playing' || endSummary) {
      sizzleAudio.updateAmbient(0, 0, 0);
      return;
    }

    let last = performance.now();
    let uiAcc = 0;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsedRef.current += dt;

      // 1. Course wave progression & timer
      if ((mode === 'daily' || mode === 'score_attack') && waves.length > 0) {
        const rem = Math.max(0, COURSE_DURATION_SEC - elapsedRef.current);
        const w = getActiveWave(waves, elapsedRef.current);
        if (w.index !== waveIdxRef.current) {
          waveIdxRef.current = w.index;
          loadWaveStock(w);
        }
        if (rem <= 0 && piecesRef.current.length === 0 && restingRef.current.length === 0) {
          finishRound();
          return;
        }
        if (rem <= 0 && elapsedRef.current >= COURSE_DURATION_SEC + 3.5) {
          // Auto-finish lingering pieces once time is up
          finishRound();
          return;
        }
      }

      // 2. Step thermal physics
      const res = stepThermal(piecesRef.current, flareUpsRef.current, grateCharRef.current, dt);
      if (res.newFlareUps.length > 0) {
        flareUpsRef.current.push(...res.newFlareUps);
      }
      grateCharRef.current = Math.min(1, grateCharRef.current + res.grateCharDelta);

      // Update smoke puffs
      if (res.smokeToSpawn.length > 0) smokeRef.current.push(...res.smokeToSpawn);
      for (let i = smokeRef.current.length - 1; i >= 0; i--) {
        const s = smokeRef.current[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life += dt;
        if (s.life >= s.maxLife) smokeRef.current.splice(i, 1);
      }

      // Update floating text
      for (let i = floatsRef.current.length - 1; i >= 0; i--) {
        const fl = floatsRef.current[i];
        fl.life += dt;
        if (fl.life >= fl.maxLife) floatsRef.current.splice(i, 1);
      }

      // 3. Step live 3-second Resting Plate carryover cooking!
      const finishedRest = stepRestingPieces(restingRef.current, dt);
      if (finishedRest.length > 0) {
        const covInfo = computeCoverage(piecesRef.current);
        for (const fp of finishedRest) {
          const placedCovMult = Number((1.0 + Math.pow(Math.min(1, fp.placedAtCoverage / 100), 1.05) * 1.2).toFixed(2));
          const usedMult = Math.max(covInfo.multiplier, placedCovMult);
          const { report, nextStreak } = evaluateCookedCut(fp, usedMult, streakRef.current);
          streakRef.current = nextStreak;
          if (nextStreak > maxStreakRef.current) maxStreakRef.current = nextStreak;
          scoreRef.current = Math.max(0, scoreRef.current + report.points);
          reportsRef.current.unshift(report);

          setScore(scoreRef.current);
          setStreak(nextStreak);

          if (report.quality === 'perfect' || report.quality === 'great') {
            sizzleAudio.playServeChime('perfect');
            showToast(`${report.label} ${report.nameEn} +${report.points}`, 'good', 2000);
          } else if (report.quality === 'unsafe_raw' || report.quality === 'burnt') {
            sizzleAudio.playServeChime('bad');
            showToast(`${report.label} ${report.nameEn} (${report.points})`, 'danger', 2800);
          } else {
            sizzleAudio.playServeChime('good');
            showToast(`${report.label} ${report.nameEn} +${report.points}`, 'info', 2000);
          }

          if (mode === 'academy' && activeLesson) {
            const passed = activeLesson.checkComplete({
              reports: reportsRef.current,
              grateSwapped: grateSwappedRef.current,
              flareDoused: flareDousedRef.current,
              hygieneMistakes: hygieneMistakesRef.current,
              peakCoveragePct: peakCoverageRef.current,
              usedOuterZone: usedOuterZoneRef.current,
            });
            if (passed) {
              setTimeout(() => finishRound(true), 600);
            }
          }
        }
      }

      // 4. Update procedural sizzle audio
      sizzleAudio.updateAmbient(res.totalSizzle, res.fatSizzle, flareUpsRef.current.length);

      // 5. Throttle React HUD updates (~8 Hz)
      uiAcc += dt;
      if (uiAcc >= 0.12) {
        uiAcc = 0;
        const cov = computeCoverage(piecesRef.current);
        setCoveragePct(cov.percent);
        setCoverageMult(cov.multiplier);
        setActiveCount(piecesRef.current.length);
        setGrateCharUi(grateCharRef.current);
        if (cov.percent > peakCoverageRef.current) peakCoverageRef.current = cov.percent;
        if (piecesRef.current.length > 0) {
          coverageSamplesRef.current.push(cov.percent);
        }
        if (mode === 'daily' || mode === 'score_attack') {
          setTimeLeft(Math.max(0, Math.ceil(COURSE_DURATION_SEC - elapsedRef.current)));
        }
        setRestingUi(
          restingRef.current.map((p) => ({
            id: p.id,
            label: CUT_SPECS[p.cutId].shortLabel,
            pct: Math.min(100, Math.round((p.restElapsed / REST_DURATION_SEC) * 100)),
            temp: Math.round(p.coreTemp),
            delta: Number((p.coreTemp - p.initialRestCoreTemp).toFixed(1)),
          }))
        );
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeLesson, endSummary, finishRound, loadWaveStock, mode, screen, showToast, waves]);

  // ========== Player Actions ==========
  const triggerHygienePenalty = useCallback(
    (msg: string) => {
      hygieneMistakesRef.current += 1;
      streakRef.current = 0;
      scoreRef.current = Math.max(0, scoreRef.current - 150);
      setScore(scoreRef.current);
      setStreak(0);
      sizzleAudio.playWarning();
      showToast(`Hygiene -150! ${msg}`, 'danger', 2800);
    },
    [showToast]
  );

  const handlePlaceCut = useCallback(
    (cutId: CutId, x: number, y: number, angle: number) => {
      sizzleAudio.unlock();
      if (utensil !== 'raw_tongs') {
        triggerHygienePenalty('Switch to Raw Tongs before handling raw meat!');
        return;
      }
      const stock = waveStock[cutId] ?? 0;
      if (mode !== 'sandbox' && mode !== 'academy' && stock <= 0) {
        showToast('No more of this cut in the current wave.', 'info', 1600);
        return;
      }

      const cov = computeCoverage(piecesRef.current);
      pieceCounterRef.current += 1;
      const candidate = createMeatPiece(
        `p-${pieceCounterRef.current}`,
        cutId,
        x,
        y,
        angle,
        cov.percent,
        waveTargets[cutId]
      );
      const resolved = resolvePlacement(candidate, piecesRef.current);
      if (!resolved.valid) {
        showToast('No room there! Rotate or pack tightly along the rim.', 'info', 1800);
        return;
      }

      const finalPiece: MeatPiece = {
        ...candidate,
        x: resolved.body.x,
        y: resolved.body.y,
      };
      if (Math.hypot(finalPiece.x, finalPiece.y) > 0.6) usedOuterZoneRef.current = true;
      piecesRef.current.push(finalPiece);
      sizzleAudio.playTongsClack();
      addFloat(finalPiece.x, finalPiece.y, `${CUT_SPECS[cutId].nameJa}!`, '#ffe3a3');

      if (mode !== 'sandbox' && mode !== 'academy') {
        setWaveStock((prev) => ({
          ...prev,
          [cutId]: Math.max(0, (prev[cutId] ?? 0) - 1),
        }));
        if ((waveStock[cutId] ?? 1) <= 1) setSelectedCut(null);
      }
    },
    [addFloat, mode, showToast, triggerHygienePenalty, utensil, waveStock, waveTargets]
  );

  const handleFlipPiece = useCallback(
    (pieceId: string) => {
      sizzleAudio.unlock();
      const piece = piecesRef.current.find((p) => p.id === pieceId);
      if (!piece) return;
      flipMeatPiece(piece);
      sizzleAudio.playFlip();
      if (CUT_SPECS[piece.cutId].noFlipBroth) {
        addFloat(piece.x, piece.y, 'Broth spilled!', '#ff9b87');
        showToast('Shiitake rule: keep gills up — never flip or broth spills!', 'danger', 2400);
      } else {
        addFloat(piece.x, piece.y, `Flip #${piece.flipCount}`, '#ffe8b8');
      }
    },
    [addFloat, showToast]
  );

  const handleMovePiece = useCallback((pieceId: string, x: number, y: number) => {
    const idx = piecesRef.current.findIndex((p) => p.id === pieceId);
    if (idx === -1) return;
    const cur = piecesRef.current[idx];
    if (y < -0.92) {
      // Allow dragging freely into the upper serve zone
      cur.x = x;
      cur.y = y;
      return;
    }
    const others = piecesRef.current.filter((p) => p.id !== pieceId);
    const resolved = resolvePlacement({ ...cur, x, y }, others);
    cur.x = resolved.body.x;
    cur.y = resolved.body.y;
    if (Math.hypot(cur.x, cur.y) > 0.6) usedOuterZoneRef.current = true;
  }, []);

  const handleServePiece = useCallback(
    (pieceId: string) => {
      sizzleAudio.unlock();
      const idx = piecesRef.current.findIndex((p) => p.id === pieceId);
      if (idx === -1) return;
      const piece = piecesRef.current[idx];

      if (utensil !== 'serving_chopsticks') {
        triggerHygienePenalty('Use Serving Chopsticks for cooked meat — not Raw Tongs!');
        // Bounce piece back onto grill edge so player can switch utensil properly
        const resolved = resolvePlacement({ ...piece, y: -0.45 }, piecesRef.current.filter((p) => p.id !== pieceId));
        piece.x = resolved.body.x;
        piece.y = resolved.body.y;
        return;
      }

      if (restingRef.current.length >= 3) {
        showToast('Resting Plate full (3/3)! Wait a moment for carryover rest.', 'info', 1800);
        piece.y = -0.5;
        return;
      }

      piecesRef.current.splice(idx, 1);
      movePieceToRest(piece);
      restingRef.current.push(piece);
      sizzleAudio.playTongsClack();
      addFloat(piece.x, -0.7, 'Resting 3s…', '#ffd985');
    },
    [addFloat, showToast, triggerHygienePenalty, utensil]
  );

  const handleApplyIce = useCallback(
    (x: number, y: number) => {
      sizzleAudio.unlock();
      const result = applyIceCube(x, y, flareUpsRef.current);
      smokeRef.current.push(...result.steam);
      sizzleAudio.playIceHiss();
      if (result.doused > 0) {
        flareDousedRef.current = true;
        addFloat(x, y, 'Flame Doused!', '#9ce8ff');
        showToast(`Ice Cube doused ${result.doused} flare-up${result.doused > 1 ? 's' : ''}!`, 'good', 1800);
      } else {
        addFloat(x, y, 'Ssshhh!', '#c9f3ff');
      }
      setIceMode(false);
    },
    [addFloat, showToast]
  );

  const handleGrateSwap = useCallback(() => {
    sizzleAudio.unlock();
    const res = tryGrateSwap(piecesRef.current.length);
    if (!res.ok) {
      sizzleAudio.playWarning();
      showToast(res.message, 'danger', 2800);
      return;
    }
    grateCharRef.current = 0;
    setGrateCharUi(0);
    grateSwappedRef.current = true;
    sizzleAudio.playGrateSwap();
    showToast(res.message, 'good', 2200);
  }, [showToast]);

  const handleSubmitScore = async () => {
    if (!endSummary || submitted || !endSummary.isRanked) return;
    if (endSummary.mode !== 'daily' && endSummary.mode !== 'score_attack') return;
    setSubmitting(true);
    try {
      await storage.submitScore({
        playerId: playerIdRef.current,
        displayName: displayName.trim() || 'Grill Chef',
        mode: endSummary.mode,
        seed: endSummary.seed,
        score: endSummary.score,
        perfectCount: endSummary.reports.filter((r) => r.quality === 'perfect').length,
        piecesServed: endSummary.reports.length,
        avgCoverage: endSummary.avgCoverage,
        maxStreak: endSummary.maxStreak,
        grade: endSummary.grade,
      });
      setSubmitted(true);
      showToast('Score posted to leaderboard!', 'good', 2000);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submit failed', 'danger', 2400);
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimer = (sec: number) => {
    if (mode === 'academy' || mode === 'sandbox') return '∞';
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const xrayLocked = (mode === 'daily' || mode === 'score_attack') && isRanked;
  const xrayAllowed = !xrayLocked && (mode !== 'academy' || activeLesson?.allowXRay !== false);

  const visibleCuts: CutId[] =
    mode === 'academy' && activeLesson
      ? activeLesson.availableCuts
      : mode === 'sandbox'
        ? ALL_CUT_IDS
        : (Object.keys(waveStock) as CutId[]);

  return (
    <div className="app-shell">
      {screen === 'home' ? (
        <HomeScreen
          displayName={displayName}
          completedLessons={completedLessons}
          bestScore={bestScore}
          practiceMode={practiceMode}
          onChangeName={handleSaveName}
          onTogglePractice={() => setPracticeMode((p) => !p)}
          onStartDaily={() => startGame('daily', getTodayDailySeed(), null, true)}
          onStartScoreAttack={() => startGame('score_attack', seed || 'YAK-CLASSIC', null, !practiceMode)}
          onStartSandbox={() => startGame('sandbox', 'SANDBOX', null, false)}
          onStartLesson={(lesson) => startGame('academy', lesson.id, lesson, false)}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
        />
      ) : (
        <>
          <header className="game-hud">
            <div className="hud-row">
              <div className="hud-stat">
                <span className="hud-stat-label">Score</span>
                <span className="hud-stat-val gold">{score.toLocaleString()}</span>
              </div>
              <div className="hud-stat">
                <span className="hud-stat-label">Streak</span>
                <span className="hud-stat-val">{streak}×</span>
              </div>
              <div className="hud-stat">
                <span className="hud-stat-label">Time</span>
                <span className="hud-stat-val">{formatTimer(timeLeft)}</span>
              </div>
              <button
                id="btn-mute"
                className="hud-icon-btn"
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  sizzleAudio.setMuted(next);
                }}
                aria-label="Toggle audio"
              >
                {muted ? '🔇' : '🔊'}
              </button>
              <button
                id="btn-end-round"
                className="hud-icon-btn"
                onClick={() => finishRound()}
                aria-label="Finish and view report"
              >
                📊
              </button>
            </div>

            <div className="hud-row">
              <div className="space-bar-wrap">
                <div className="space-bar-fill" style={{ width: `${coveragePct}%` }} />
                <div className="space-bar-text">
                  GRILL SPACE {coveragePct}% • {coverageMult.toFixed(2)}×
                </div>
              </div>
              <div className="hud-stat" style={{ padding: '2px 7px' }}>
                <span className="hud-stat-label">Grate Char</span>
                <span className="hud-stat-val" style={{ fontSize: '0.74rem', color: grateCharUi > 0.55 ? '#ff9c8f' : 'var(--parchment)' }}>
                  {Math.round(grateCharUi * 100)}%
                </span>
              </div>
            </div>

            <div className="resting-strip">
              <span className="resting-label">Resting</span>
              {[0, 1, 2].map((slotIdx) => {
                const item = restingUi[slotIdx];
                return (
                  <div key={slotIdx} className={`rest-slot ${item ? 'filled' : ''}`}>
                    {item ? (
                      <>
                        <span style={{ fontWeight: 700, color: 'var(--parchment)' }}>{item.label}</span>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6rem', color: 'var(--gold)' }}>
                          {item.temp}° +{item.delta}°
                        </span>
                        <div className="rest-progress-bg" style={{ width: `${item.pct}%` }} />
                      </>
                    ) : (
                      <span style={{ color: 'rgba(201,178,146,0.45)', fontSize: '0.6rem' }}>Plate {slotIdx + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </header>

          <div className="banner-strip">
            <strong>{currentWaveLabel}</strong>
            <span>{xrayLocked ? 'Purist Mode' : activeLesson ? 'Guided Lesson' : 'Practice'}</span>
          </div>

          <div className="grill-stage">
            <div className="serve-zone-hint">↑ Drag up to Rest & Serve (Use Chopsticks)</div>
            <GrillCanvas
              piecesRef={piecesRef}
              flareUpsRef={flareUpsRef}
              smokeRef={smokeRef}
              floatsRef={floatsRef}
              grateCharRef={grateCharRef}
              toolState={{
                utensil,
                iceMode,
                xrayOn: xrayAllowed && xrayOn,
                selectedCut,
                placementAngle,
              }}
              onPlaceCut={handlePlaceCut}
              onFlipPiece={handleFlipPiece}
              onMovePiece={handleMovePiece}
              onServePiece={handleServePiece}
              onApplyIce={handleApplyIce}
              onRotatePlacement={(delta) => setPlacementAngle((a) => a + delta)}
            />

            {selectedCut && (
              <button
                id="btn-rotate-cut"
                className="rotate-fab"
                onClick={() => setPlacementAngle((a) => a + Math.PI / 4)}
              >
                ↻ 45°
              </button>
            )}

            {toast && (
              <div key={toast.id} className={`toast-float ${toast.tone}`}>
                {toast.text}
              </div>
            )}
          </div>

          <footer className="bottom-tray">
            <div className="cut-tray-scroll">
              {visibleCuts.map((cutId) => {
                const spec = CUT_SPECS[cutId];
                const qty = waveStock[cutId] ?? 0;
                const isSelected = selectedCut === cutId;
                return (
                  <button
                    key={cutId}
                    id={`btn-cut-${cutId}`}
                    className={`cut-card ${isSelected ? 'selected' : ''}`}
                    style={{ opacity: mode === 'sandbox' || mode === 'academy' || qty > 0 ? 1 : 0.42 }}
                    onClick={() => {
                      setIceMode(false);
                      setSelectedCut(isSelected ? null : cutId);
                      setUtensil('raw_tongs');
                    }}
                  >
                    <span className="cut-card-count">
                      {mode === 'sandbox' || mode === 'academy' ? '∞' : `×${qty}`}
                    </span>
                    <span className={`cut-card-badge ${spec.seasoning}`}>
                      {spec.seasoning === 'tare' ? 'タレ' : '塩'}
                    </span>
                    <CutThumb cutId={cutId} />
                    <span className="cut-card-ja">{spec.nameJa}</span>
                    <span className="cut-card-en">{spec.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="controls-row">
              <div className="utensil-switch" role="group" aria-label="Utensil Hygiene Switch">
                <button
                  id="btn-utensil-raw"
                  className={`utensil-btn ${utensil === 'raw_tongs' ? 'active-raw' : ''}`}
                  onClick={() => {
                    setUtensil('raw_tongs');
                    setIceMode(false);
                    sizzleAudio.playTongsClack();
                  }}
                >
                  🥢 Raw Tongs
                </button>
                <button
                  id="btn-utensil-cooked"
                  className={`utensil-btn ${utensil === 'serving_chopsticks' ? 'active-cooked' : ''}`}
                  onClick={() => {
                    setUtensil('serving_chopsticks');
                    setSelectedCut(null);
                    setIceMode(false);
                    sizzleAudio.playTongsClack();
                  }}
                >
                  ✨ Chopsticks
                </button>
              </div>

              <button
                id="btn-tool-ice"
                className={`tool-btn ${iceMode ? 'active-ice' : ''}`}
                onClick={() => {
                  setSelectedCut(null);
                  setIceMode((v) => !v);
                }}
              >
                <span style={{ fontSize: '0.95rem' }}>🧊</span>
                <span>Ice</span>
              </button>

              <button
                id="btn-tool-swap"
                className={`tool-btn ${activeCount === 0 && grateCharUi > 0.25 ? 'ready-swap' : ''}`}
                onClick={handleGrateSwap}
              >
                <span style={{ fontSize: '0.95rem' }}>🔄</span>
                <span>Swap</span>
              </button>

              <button
                id="btn-tool-xray"
                className={`tool-btn ${xrayAllowed && xrayOn ? 'active-xray' : ''} ${!xrayAllowed ? 'locked' : ''}`}
                disabled={!xrayAllowed}
                onClick={() => setXrayOn((v) => !v)}
              >
                <span style={{ fontSize: '0.95rem' }}>{xrayAllowed ? '🌡️' : '🔒'}</span>
                <span>{xrayAllowed ? 'X-Ray' : 'Purist'}</span>
              </button>
            </div>
          </footer>
        </>
      )}

      {endSummary && (
        <ReportCardModal
          {...endSummary}
          displayName={displayName}
          submitting={submitting}
          submitted={submitted}
          onSubmitScore={handleSubmitScore}
          onPlayAgain={() => startGame(mode, seed, activeLesson, isRanked)}
          onGoHome={() => {
            setEndSummary(null);
            setScreen('home');
          }}
          onNextLesson={
            activeLesson
              ? () => {
                  const idx = ACADEMY_LESSONS.findIndex((l) => l.id === activeLesson.id);
                  const next = ACADEMY_LESSONS[idx + 1];
                  if (next) startGame('academy', next.id, next, false);
                  else {
                    setEndSummary(null);
                    setScreen('home');
                  }
                }
              : undefined
          }
        />
      )}

      {showLeaderboard && (
        <LeaderboardModal
          activeSeed={seed}
          playerId={playerIdRef.current}
          displayName={displayName}
          onStartCustomSeed={(newSeed) => startGame('score_attack', newSeed, null, true)}
          onClose={() => setShowLeaderboard(false)}
        />
      )}
    </div>
  );
};
export default App;
