import { CUT_SPECS, getTargetWindow, type CutId, type TargetDoneness } from './cuts';
import type { MeatPiece } from './thermal';

export type CutQuality = 'perfect' | 'great' | 'good' | 'undercooked' | 'overcooked' | 'burnt' | 'unsafe_raw';
export type RunGrade = 'S' | 'A' | 'B' | 'C' | 'D';

export interface CrossSectionData {
  crustTopPct: number;
  crustBottomPct: number;
  greyBandPct: number;
  coreColor: string;
  crustColorTop: string;
  crustColorBottom: string;
  juicinessPct: number;
}

export interface CookedCutReport {
  id: string;
  cutId: CutId;
  nameJa: string;
  nameEn: string;
  quality: CutQuality;
  label: string;
  points: number;
  basePoints: number;
  coverageMultiplier: number;
  streakMultiplier: number;
  restedCoreTemp: number;
  initialRestCoreTemp: number;
  carryoverDelta: number;
  maillardAvg: number;
  charMax: number;
  flipCount: number;
  juicinessPct: number;
  targetDoneness?: TargetDoneness;
  realLifeSeconds: number;
  totalGrillTime: number;
  tip: string;
  crossSection: CrossSectionData;
}

function lerpColorHex(a: string, b: string, t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * c);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * c);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * c);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

function computeCrossSection(piece: MeatPiece, quality: CutQuality): CrossSectionData {
  const spec = CUT_SPECS[piece.cutId];
  const crustTopPct = Math.round(Math.min(22, 5 + (piece.sideDown === 'A' ? piece.maillardB : piece.maillardA) * 14 + (piece.sideDown === 'A' ? piece.charB : piece.charA) * 6));
  const crustBottomPct = Math.round(Math.min(22, 5 + (piece.sideDown === 'A' ? piece.maillardA : piece.maillardB) * 14 + (piece.sideDown === 'A' ? piece.charA : piece.charB) * 6));

  // Grey band widens when overcooked or cooked at overly harsh heat
  const coreAboveIdeal = Math.max(0, piece.coreTemp - spec.idealCoreMax);
  const greyBandPct = Math.round(Math.min(34, 4 + (1 - piece.moisture) * 20 + coreAboveIdeal * 0.9));

  let coreColor: string;
  if (spec.category === 'veggie') {
    coreColor = piece.cutId === 'negi' ? '#c8de7a' : '#d8c3a6';
  } else if (spec.category === 'chicken' || spec.category === 'offal') {
    coreColor = piece.coreTemp < 71 ? '#e28d8d' : piece.coreTemp < 74 ? '#e8bdb3' : '#ecd9c2';
  } else if (spec.category === 'pork') {
    coreColor = piece.coreTemp < 65 ? '#e08286' : piece.coreTemp < 71 ? '#e5b0ad' : '#ead4c5';
  } else {
    // Beef gradient from deep ruby raw (42°C) -> rosy pink (56°C) -> warm tan (72°C+)
    if (piece.coreTemp < 50) coreColor = '#c93b47';
    else if (piece.coreTemp < 60) coreColor = lerpColorHex('#d9525e', '#d67c7e', (piece.coreTemp - 50) / 10);
    else if (piece.coreTemp < 70) coreColor = lerpColorHex('#d67c7e', '#a98574', (piece.coreTemp - 60) / 10);
    else coreColor = '#8f7162';
  }

  const charTop = piece.sideDown === 'A' ? piece.charB : piece.charA;
  const charBot = piece.sideDown === 'A' ? piece.charA : piece.charB;
  const crustColorTop = lerpColorHex(spec.colors.seared, spec.colors.char, Math.min(1, charTop * 1.4));
  const crustColorBottom = lerpColorHex(spec.colors.seared, spec.colors.char, Math.min(1, charBot * 1.4));
  const juicinessPct = Math.round(Math.max(12, Math.min(100, piece.moisture * 100 - (quality === 'burnt' ? 28 : 0))));

  return {
    crustTopPct,
    crustBottomPct,
    greyBandPct,
    coreColor,
    crustColorTop,
    crustColorBottom,
    juicinessPct,
  };
}

export function evaluateCookedCut(
  piece: MeatPiece,
  coverageMultiplier: number,
  currentStreak: number
): { report: CookedCutReport; nextStreak: number; streakBroken: boolean } {
  const spec = CUT_SPECS[piece.cutId];
  const [idealMin, idealMax] = getTargetWindow(spec, piece.targetDoneness);
  const maillardAvg = (piece.maillardA + piece.maillardB) * 0.5;
  const charMax = Math.max(piece.charA, piece.charB);
  const carryoverDelta = Number((piece.coreTemp - piece.initialRestCoreTemp).toFixed(1));
  const juicinessPct = Math.round(Math.max(10, Math.min(100, piece.moisture * 100)));

  // 1. Mandatory food safety check for pork (>=71°C), chicken & horumon (>=74°C)
  if (spec.safeCoreTemp !== null && piece.coreTemp < spec.safeCoreTemp) {
    const report: CookedCutReport = {
      id: piece.id,
      cutId: piece.cutId,
      nameJa: spec.nameJa,
      nameEn: spec.nameEn,
      quality: 'unsafe_raw',
      label: `UNSAFE RAW (${Math.round(piece.coreTemp)}°C < ${spec.safeCoreTemp}°C)`,
      points: -250,
      basePoints: spec.basePoints,
      coverageMultiplier,
      streakMultiplier: 1.0,
      restedCoreTemp: Number(piece.coreTemp.toFixed(1)),
      initialRestCoreTemp: Number(piece.initialRestCoreTemp.toFixed(1)),
      carryoverDelta,
      maillardAvg,
      charMax,
      flipCount: piece.flipCount,
      juicinessPct,
      targetDoneness: piece.targetDoneness,
      realLifeSeconds: spec.realLifeSeconds,
      totalGrillTime: Number(piece.totalGrillTime.toFixed(1)),
      tip: `Safety rule: ${spec.nameEn} MUST reach at least ${spec.safeCoreTemp}°C core temp before serving.`,
      crossSection: computeCrossSection(piece, 'unsafe_raw'),
    };
    return { report, nextStreak: 0, streakBroken: currentStreak > 0 };
  }

  // 2. Heavily burnt check
  if (charMax >= 0.78) {
    const report: CookedCutReport = {
      id: piece.id,
      cutId: piece.cutId,
      nameJa: spec.nameJa,
      nameEn: spec.nameEn,
      quality: 'burnt',
      label: 'BURNT',
      points: -100,
      basePoints: spec.basePoints,
      coverageMultiplier,
      streakMultiplier: 1.0,
      restedCoreTemp: Number(piece.coreTemp.toFixed(1)),
      initialRestCoreTemp: Number(piece.initialRestCoreTemp.toFixed(1)),
      carryoverDelta,
      maillardAvg,
      charMax,
      flipCount: piece.flipCount,
      juicinessPct,
      targetDoneness: piece.targetDoneness,
      realLifeSeconds: spec.realLifeSeconds,
      totalGrillTime: Number(piece.totalGrillTime.toFixed(1)),
      tip: spec.tip,
      crossSection: computeCrossSection(piece, 'burnt'),
    };
    return { report, nextStreak: 0, streakBroken: currentStreak > 0 };
  }

  // 3. Doneness accuracy
  let donenessScore = 1.0;
  let tempState: 'ok' | 'under' | 'over' = 'ok';
  if (piece.coreTemp < idealMin) {
    const diff = idealMin - piece.coreTemp;
    donenessScore = Math.max(0.1, 1 - diff / 14);
    tempState = 'under';
  } else if (piece.coreTemp > idealMax) {
    const diff = piece.coreTemp - idealMax;
    donenessScore = Math.max(0.2, 1 - diff / 18);
    tempState = 'over';
  }

  // 4. Maillard crust quality
  const effectiveMaillard = spec.noFlipBroth ? piece.maillardA : maillardAvg;
  let crustScore = 1.0;
  if (effectiveMaillard < spec.idealMaillardMin) {
    crustScore = Math.max(0.55, 0.55 + (effectiveMaillard / Math.max(0.1, spec.idealMaillardMin)) * 0.45);
  }
  // Char penalty above light appetizing sear marks
  if (charMax > 0.35) {
    crustScore *= Math.max(0.45, 1 - (charMax - 0.35) * 0.85);
  }

  // 5. Special authentic technique modifiers
  let techniqueBonus = 1.0;
  let customTip = spec.tip;
  if (spec.asymmetricSkinSide) {
    const total = Math.max(0.1, piece.sideATime + piece.sideBTime);
    const skinRatio = piece.sideATime / total;
    if (skinRatio >= 0.6 && skinRatio <= 0.88) {
      techniqueBonus = 1.18;
      customTip = 'Masterful Horumon! Crispy skin rendered first, puffy fat glazed briefly.';
    } else if (skinRatio < 0.45) {
      techniqueBonus = 0.78;
      customTip = 'Horumon tip: cook skin-side down ~75% first so fat renders cleanly instead of scorching.';
    }
  } else if (spec.noFlipBroth) {
    if (piece.flipCount === 0 && piece.brothPool >= 0.45) {
      techniqueBonus = 1.25;
      customTip = 'Perfect Shiitake! Keeping gills up trapped rich umami broth inside the cap.';
    } else if (piece.flipCount > 0) {
      techniqueBonus = 0.7;
      customTip = 'Never flip Shiitake! Flipping spills its delicious umami broth onto the coals.';
    }
  } else if (piece.flipCount === 1) {
    // Classic single-flip mastery bonus
    techniqueBonus = 1.08;
  } else if (piece.flipCount >= 4) {
    techniqueBonus = 0.85;
    customTip = 'Too many flips! Wait for top-surface sweat droplets so you flip once for a cleaner crust.';
  }

  const perfection = Math.max(0.15, Math.min(1.25, donenessScore * 0.62 + crustScore * 0.38)) * techniqueBonus;

  let quality: CutQuality;
  let label: string;
  let nextStreak = currentStreak;
  let streakBroken = false;

  if (tempState === 'under' && donenessScore < 0.52) {
    quality = 'undercooked';
    label = 'UNDERCOOKED';
    nextStreak = 0;
    streakBroken = currentStreak > 0;
  } else if (tempState === 'over' && donenessScore < 0.48) {
    quality = 'overcooked';
    label = 'OVERCOOKED';
    nextStreak = 0;
    streakBroken = currentStreak > 0;
  } else if (perfection >= 0.98 && tempState === 'ok' && charMax < 0.4) {
    quality = 'perfect';
    label = 'PERFECT!';
    nextStreak = currentStreak + 1;
  } else if (perfection >= 0.8) {
    quality = 'great';
    label = 'GREAT';
    nextStreak = currentStreak + 1;
  } else {
    quality = 'good';
    label = tempState === 'under' ? 'SLIGHTLY RARE' : tempState === 'over' ? 'SLIGHTLY OVER' : 'GOOD';
    nextStreak = currentStreak;
  }

  const streakMultiplier = Number((1.0 + Math.min(12, nextStreak) * 0.08).toFixed(2));
  const points = Math.round(spec.basePoints * perfection * coverageMultiplier * streakMultiplier);

  return {
    report: {
      id: piece.id,
      cutId: piece.cutId,
      nameJa: spec.nameJa,
      nameEn: spec.nameEn,
      quality,
      label,
      points,
      basePoints: spec.basePoints,
      coverageMultiplier,
      streakMultiplier,
      restedCoreTemp: Number(piece.coreTemp.toFixed(1)),
      initialRestCoreTemp: Number(piece.initialRestCoreTemp.toFixed(1)),
      carryoverDelta,
      maillardAvg,
      charMax,
      flipCount: piece.flipCount,
      juicinessPct,
      targetDoneness: piece.targetDoneness,
      realLifeSeconds: spec.realLifeSeconds,
      totalGrillTime: Number(piece.totalGrillTime.toFixed(1)),
      tip: customTip,
      crossSection: computeCrossSection(piece, quality),
    },
    nextStreak,
    streakBroken,
  };
}

export function computeRunGrade(score: number, perfectRatio: number, unsafeCount: number): RunGrade {
  if (unsafeCount >= 2) return 'D';
  if (score >= 12000 && perfectRatio >= 0.55 && unsafeCount === 0) return 'S';
  if (score >= 8500 && perfectRatio >= 0.4) return 'A';
  if (score >= 5000) return 'B';
  if (score >= 2500) return 'C';
  return 'D';
}

export function buildEmojiShareCard(
  seed: string,
  score: number,
  grade: RunGrade,
  reports: CookedCutReport[],
  avgCoverage: number
): string {
  const squares = reports
    .slice(0, 14)
    .map((r) => {
      if (r.quality === 'perfect') return '🟩';
      if (r.quality === 'great') return '🟨';
      if (r.quality === 'good') return '🟧';
      if (r.quality === 'unsafe_raw') return '🟥';
      return '⬛';
    })
    .join('');
  return `炭火焼肉道 ${seed}\nGrade ${grade} • ${score.toLocaleString()} pts • ${avgCoverage}% grill\n${squares || '⬜'}`;
}
