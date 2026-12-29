import { CUT_SPECS, type CutId, type TargetDoneness } from './cuts';
import type { SpatialBody } from './spatial';

export const AMBIENT_TEMP = 22;
export const REST_DURATION_SEC = 3.0;

export interface FlareUp {
  id: string;
  x: number;
  y: number;
  radius: number;
  intensity: number; // 0..1.5
  ttl: number; // seconds remaining
}

export interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  darkness: number; // 0 = white steam, 1 = dark char smoke
  life: number;
  maxLife: number;
}

export interface MeatPiece extends SpatialBody {
  orderId?: string;
  targetDoneness?: TargetDoneness;
  /** Which side is currently facing the coals: 'A' (initial/skin side) or 'B' (fat/reverse side). */
  sideDown: 'A' | 'B';
  /** Temps in °C. */
  bottomTemp: number;
  topTemp: number;
  coreTemp: number;
  /** Stored surface-to-core heat momentum driving 3s carryover cooking on Resting Plate. */
  thermalMomentum: number;
  /** Maillard browning progress per side (0..1). */
  maillardA: number;
  maillardB: number;
  /** Char/carbonization progress per side (0..1). */
  charA: number;
  charB: number;
  /** 1.0 = juicy raw, decreases as water cooks out. */
  moisture: number;
  /** 0..1 red/clear juice beads pooling on top surface (authentic flip cue!). */
  sweatDroplets: number;
  /** 0..1 fat rendered out onto coals. */
  renderedFat: number;
  /** 0..1 physical edge curl amount (strongest on thin gyutan & pork belly). */
  curlAmount: number;
  /** 0..1 savory umami broth pooled inside shiitake cap (when kept gill-up). */
  brothPool: number;
  /** Total time spent sizzling on each side (seconds). */
  sideATime: number;
  sideBTime: number;
  totalGrillTime: number;
  flipCount: number;
  /** Accumulated fat-drip trigger for spawning flare-ups. */
  dripAccum: number;
  /** Coverage % snapshot averaged while cooking for scoring. */
  placedAtCoverage: number;
  /** Resting state once moved to the live 3-second Resting Plate. */
  resting: boolean;
  restElapsed: number;
  initialRestCoreTemp: number;
  /** Brief flip animation state (0..1). */
  flipAnim: number;
  /** Whether this cut was hit by a premature friend flip in v2 mode. */
  friendInterfered?: boolean;
  /** Current sizzle intensity (0..1) for audio synthesizer. */
  sizzleLevel: number;
}

export function createMeatPiece(
  id: string,
  cutId: CutId,
  x: number,
  y: number,
  angle: number,
  placedAtCoverage = 0,
  targetDoneness?: TargetDoneness
): MeatPiece {
  return {
    id,
    cutId,
    x,
    y,
    angle,
    scale: 1.0,
    sideDown: 'A',
    bottomTemp: AMBIENT_TEMP,
    topTemp: AMBIENT_TEMP,
    coreTemp: AMBIENT_TEMP,
    thermalMomentum: 0,
    maillardA: 0,
    maillardB: 0,
    charA: 0,
    charB: 0,
    moisture: 1.0,
    sweatDroplets: 0,
    renderedFat: 0,
    curlAmount: 0,
    brothPool: 0,
    sideATime: 0,
    sideBTime: 0,
    totalGrillTime: 0,
    flipCount: 0,
    dripAccum: 0,
    placedAtCoverage,
    resting: false,
    restElapsed: 0,
    initialRestCoreTemp: AMBIENT_TEMP,
    flipAnim: 0,
    sizzleLevel: 0,
    targetDoneness,
  };
}

/**
 * Continuous radial charcoal heat distribution (°C).
 * Hot inner center: 265–295°C | Medium ring: 215–265°C | Outer rim: 155–215°C
 */
export function sampleGrillTemp(x: number, y: number, flareUps: FlareUp[]): number {
  const r = Math.min(1.0, Math.hypot(x, y));
  let baseTemp: number;
  if (r < 0.35) {
    baseTemp = 295 - (r / 0.35) * 30;
  } else if (r < 0.72) {
    baseTemp = 265 - ((r - 0.35) / 0.37) * 50;
  } else {
    baseTemp = 215 - ((r - 0.72) / 0.28) * 60;
  }

  for (const f of flareUps) {
    const dist = Math.hypot(x - f.x, y - f.y);
    if (dist < f.radius) {
      const falloff = 1 - dist / f.radius;
      baseTemp += 115 * f.intensity * falloff;
    }
  }
  return baseTemp;
}

export function getZoneLabel(x: number, y: number): 'HIGH' | 'MED' | 'LOW' {
  const r = Math.hypot(x, y);
  if (r < 0.38) return 'HIGH';
  if (r < 0.72) return 'MED';
  return 'LOW';
}

export function flipMeatPiece(piece: MeatPiece): void {
  if (piece.resting) return;
  const oldBottom = piece.bottomTemp;
  piece.bottomTemp = piece.topTemp;
  piece.topTemp = oldBottom;
  piece.sideDown = piece.sideDown === 'A' ? 'B' : 'A';
  piece.flipCount += 1;
  piece.sweatDroplets *= 0.25; // flipping clears pooled sweat droplets
  piece.flipAnim = 1.0;
  if (CUT_SPECS[piece.cutId].noFlipBroth) {
    piece.brothPool = 0; // tipping a shiitake spills the umami broth!
  }
}

export function movePieceToRest(piece: MeatPiece): void {
  piece.resting = true;
  piece.restElapsed = 0;
  piece.initialRestCoreTemp = piece.coreTemp;
  piece.sizzleLevel = 0;
  const spec = CUT_SPECS[piece.cutId];
  // Compute surface-to-core thermal gradient driving carryover climb on the Resting Plate
  const surfAvg = (piece.bottomTemp + piece.topTemp) * 0.5;
  const gradient = Math.max(0, surfAvg - piece.coreTemp);
  // Calibrated so thick cuts (Harami, Wagyu, Tori Momo) gain ~2.2–4.2°C during 3s resting
  piece.thermalMomentum = Math.min(4.6, (gradient / 42) * spec.carryoverFactor * 1.15);
}

export interface ThermalStepResult {
  newFlareUps: FlareUp[];
  grateCharDelta: number;
  smokeToSpawn: SmokePuff[];
  totalSizzle: number;
  fatSizzle: number;
}

let flareCounter = 0;

/**
 * Advances thermal physics for active grill pieces, flare-ups, and grate char buildup.
 * Uses ~4× proportional thermal time scale preserving authentic ratios between cuts.
 */
export function stepThermal(
  pieces: MeatPiece[],
  flareUps: FlareUp[],
  grateChar: number,
  dt: number,
  rng: () => number = Math.random
): ThermalStepResult {
  const newFlareUps: FlareUp[] = [];
  const smokeToSpawn: SmokePuff[] = [];
  let grateCharDelta = 0;
  let totalSizzle = 0;
  let fatSizzle = 0;

  // Decay existing flare-ups
  for (let i = flareUps.length - 1; i >= 0; i--) {
    const f = flareUps[i];
    f.ttl -= dt;
    f.intensity = Math.max(0, Math.min(1.5, f.intensity - dt * 0.14));
    if (f.ttl <= 0 || f.intensity <= 0.05) {
      flareUps.splice(i, 1);
    }
  }

  for (const p of pieces) {
    if (p.resting) continue;
    const spec = CUT_SPECS[p.cutId];
    const localTemp = sampleGrillTemp(p.x, p.y, flareUps);

    if (p.flipAnim > 0) {
      p.flipAnim = Math.max(0, p.flipAnim - dt * 4.5);
    }

    p.totalGrillTime += dt;
    if (p.sideDown === 'A') p.sideATime += dt;
    else p.sideBTime += dt;

    // Surface heating toward local binchotan radiant temp
    const heatFactor = localTemp / 245;
    const tarePenalty = spec.seasoning === 'tare' ? 1.55 : 1.0;
    const fouledGrateFactor = 1.0 + grateChar * 0.9; // dirty grate chars meat faster!

    const bottomTarget = Math.min(255, localTemp * 0.88);
    p.bottomTemp += (bottomTarget - p.bottomTemp) * (1 - Math.exp(-dt * (0.28 + 0.12 * heatFactor)));
    // Top cools gently toward ambient while receiving slight radiant wrap from core
    const topTarget = AMBIENT_TEMP + (p.coreTemp - AMBIENT_TEMP) * 0.72 + (localTemp - 180) * 0.12;
    p.topTemp += (topTarget - p.topTemp) * (1 - Math.exp(-dt * 0.22));

    // Core conduction from bottom & top surface temps scaled by cut thickness conductivity
    const drivingTemp = p.bottomTemp * 0.72 + p.topTemp * 0.28;
    const coreRate = (0.044 * spec.conductivity) * (0.75 + 0.35 * heatFactor);
    p.coreTemp += (Math.min(108, drivingTemp * 0.62) - p.coreTemp) * (1 - Math.exp(-dt * coreRate));
    // Allow high-heat long cooking to push core temp past 100°C slowly
    if (p.coreTemp > 68 && localTemp > 210) {
      p.coreTemp += dt * 0.45 * spec.conductivity * heatFactor;
    }

    // Track sizzle level (peaks with high moisture + hot bottom surface)
    const surfHot = Math.max(0, (p.bottomTemp - 92) / 110);
    p.sizzleLevel = Math.min(1, surfHot * (0.35 + p.moisture * 0.65));
    totalSizzle += p.sizzleLevel;
    fatSizzle += p.sizzleLevel * spec.fatContent;

    // Maillard browning & char per side
    if (p.bottomTemp > 112) {
      const mRate = ((p.bottomTemp - 112) / 95) * 0.095 * (spec.seasoning === 'tare' ? 1.38 : 1.0);
      if (p.sideDown === 'A') {
        p.maillardA = Math.min(1, p.maillardA + mRate * dt);
        if (p.maillardA > 0.56 || p.bottomTemp > 195) {
          const cRate =
            Math.max(0.015, (p.bottomTemp - 155) / 120) *
            0.052 *
            tarePenalty *
            fouledGrateFactor;
          p.charA = Math.min(1, p.charA + cRate * dt);
        }
      } else {
        p.maillardB = Math.min(1, p.maillardB + mRate * dt);
        if (p.maillardB > 0.56 || p.bottomTemp > 195) {
          const cRate =
            Math.max(0.015, (p.bottomTemp - 155) / 120) *
            0.052 *
            tarePenalty *
            fouledGrateFactor;
          p.charB = Math.min(1, p.charB + cRate * dt);
        }
      }
    }

    // Flare-ups directly singe the bottom surface rapidly
    let underFlare = false;
    for (const f of flareUps) {
      if (Math.hypot(p.x - f.x, p.y - f.y) < f.radius) {
        underFlare = true;
        const flareChar = 0.14 * f.intensity * dt;
        if (p.sideDown === 'A') p.charA = Math.min(1, p.charA + flareChar);
        else p.charB = Math.min(1, p.charB + flareChar);
        grateCharDelta += 0.032 * f.intensity * dt;
      }
    }

    // Moisture evaporation & physical shrinkage (opens fresh grill space!)
    const evapRate = Math.max(0, (p.bottomTemp - 75) / 160) * 0.022 * (1 + (1 - spec.conductivity) * 0.15);
    p.moisture = Math.max(0.18, p.moisture - evapRate * dt);
    const moistureLost = 1 - p.moisture;
    p.scale = 1.0 - Math.min(spec.maxShrink, moistureLost * spec.maxShrink * 1.35);

    // Top-surface juice sweating (authentic visual flip cue!)
    if (!spec.noFlipBroth) {
      const targetProgress = (p.sideDown === 'A' ? p.sideATime : p.sideBTime) / (spec.gameSeconds * (spec.sweatFlipRatio ?? 0.5));
      if (p.flipCount === 0 && targetProgress > 0.45 && p.moisture > 0.35) {
        p.sweatDroplets = Math.min(1, (targetProgress - 0.45) * 1.8);
      } else if (p.flipCount >= 1 && p.coreTemp >= spec.idealCoreMin - 4) {
        p.sweatDroplets = Math.min(1, p.sweatDroplets + dt * 0.14);
      }
    } else if (p.sideDown === 'A') {
      // Shiitake gill-up pools savory umami broth as it heats!
      if (p.coreTemp > 42) {
        p.brothPool = Math.min(1, p.brothPool + dt * 0.075 * heatFactor);
      }
    }

    // Edge curl (strongest on thin gyutan & fatty butabara)
    const curlSpeed = spec.id === 'gyutan' ? 0.11 : spec.id === 'butabara' ? 0.09 : 0.04;
    if (p.bottomTemp > 118) {
      p.curlAmount = Math.min(1, p.curlAmount + dt * curlSpeed * heatFactor);
    }

    // Fat rendering & grease-drip flare-up spawning
    if (spec.fatContent > 0.35 && p.bottomTemp > 115) {
      const renderRate = spec.fatContent * heatFactor * 0.075;
      p.renderedFat = Math.min(1, p.renderedFat + renderRate * dt);
      p.dripAccum += renderRate * dt;
      if (p.dripAccum > 0.32 && flareUps.length < 4 && !underFlare) {
        p.dripAccum = 0;
        if (rng() < 0.72) {
          flareCounter += 1;
          newFlareUps.push({
            id: `flare-${flareCounter}`,
            x: p.x + (rng() - 0.5) * 0.08,
            y: p.y + (rng() - 0.5) * 0.08,
            radius: 0.22 + spec.fatContent * 0.09,
            intensity: 0.78 + spec.fatContent * 0.42,
            ttl: 4.5 + rng() * 2.5,
          });
        }
      }
    }

    // Grate char buildup: Tare builds char 3.5x faster than Shio
    const charRateBase = spec.seasoning === 'tare' ? 0.0085 : 0.0024;
    grateCharDelta += charRateBase * heatFactor * dt;

    // Emit ambient smoke puffs
    const currentChar = p.sideDown === 'A' ? p.charA : p.charB;
    const smokeProb = (p.sizzleLevel * 1.4 + currentChar * 4.5 + (underFlare ? 5.0 : 0)) * dt;
    if (rng() < smokeProb) {
      smokeToSpawn.push({
        x: p.x + (rng() - 0.5) * 0.1,
        y: p.y + (rng() - 0.5) * 0.1,
        vx: (rng() - 0.5) * 0.06,
        vy: -0.14 - rng() * 0.1,
        radius: 0.045 + rng() * 0.04,
        alpha: 0.25 + currentChar * 0.32,
        darkness: Math.min(1, currentChar * 1.2 + (underFlare ? 0.4 : 0)),
        life: 0,
        maxLife: 1.2 + rng() * 0.9,
      });
    }
  }

  return {
    newFlareUps,
    grateCharDelta,
    smokeToSpawn,
    totalSizzle: Math.min(1, totalSizzle * 0.25),
    fatSizzle: Math.min(1, fatSizzle * 0.3),
  };
}

/**
 * Advances live 3-second Resting Plate carryover cooking.
 * Returns array of pieces that finished resting this frame.
 */
export function stepRestingPieces(resting: MeatPiece[], dt: number): MeatPiece[] {
  const finished: MeatPiece[] = [];
  for (let i = resting.length - 1; i >= 0; i--) {
    const p = resting[i];
    const prevRatio = Math.min(1, p.restElapsed / REST_DURATION_SEC);
    p.restElapsed += dt;
    const nextRatio = Math.min(1, p.restElapsed / REST_DURATION_SEC);
    // Ease-out carryover temperature climb
    const easePrev = 1 - Math.pow(1 - prevRatio, 2);
    const easeNext = 1 - Math.pow(1 - nextRatio, 2);
    p.coreTemp += (easeNext - easePrev) * p.thermalMomentum;
    if (p.restElapsed >= REST_DURATION_SEC) {
      resting.splice(i, 1);
      finished.push(p);
    }
  }
  return finished;
}

/**
 * Ice Cube tool: douses local flare-ups within radius and emits steam puffs.
 */
export function applyIceCube(
  x: number,
  y: number,
  flareUps: FlareUp[],
  radius = 0.42
): { doused: number; steam: SmokePuff[] } {
  let doused = 0;
  for (let i = flareUps.length - 1; i >= 0; i--) {
    if (Math.hypot(flareUps[i].x - x, flareUps[i].y - y) <= radius + flareUps[i].radius * 0.5) {
      flareUps.splice(i, 1);
      doused += 1;
    }
  }
  const steam: SmokePuff[] = [];
  for (let i = 0; i < (doused > 0 ? 10 : 4); i++) {
    const ang = (i / 10) * Math.PI * 2;
    steam.push({
      x: x + Math.cos(ang) * 0.06,
      y: y + Math.sin(ang) * 0.06,
      vx: Math.cos(ang) * 0.16,
      vy: Math.sin(ang) * 0.12 - 0.12,
      radius: 0.065 + (i % 3) * 0.025,
      alpha: 0.65,
      darkness: 0,
      life: 0,
      maxLife: 0.9 + (i % 4) * 0.15,
    });
  }
  return { doused, steam };
}

/**
 * Clear-First Authentic Grate Swap: only succeeds when the grill is empty.
 */
export function tryGrateSwap(activeCount: number): { ok: boolean; message: string } {
  if (activeCount > 0) {
    return {
      ok: false,
      message: 'Clear the grill first! Authentic yakiniku swaps grates between courses (e.g. Shio → Swap → Tare).',
    };
  }
  return {
    ok: true,
    message: 'Fresh stainless grate placed! Clean sear restored.',
  };
}
