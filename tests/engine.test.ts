import { describe, expect, it } from 'bun:test';
import {
  createMeatPiece,
  flipMeatPiece,
  movePieceToRest,
  stepRestingPieces,
  stepThermal,
  tryGrateSwap,
  applyIceCube,
  REST_DURATION_SEC,
} from '../src/engine/thermal';
import {
  canPlaceWithoutOverlap,
  getPieceArea,
  resolvePlacement,
  computeCoverage,
} from '../src/engine/spatial';
import { evaluateCookedCut } from '../src/engine/scoring';
import { generateSeededWaves, mulberry32, hashSeed } from '../src/engine/waves';

const fixedRng = () => 0.99; // suppress random flare-ups when measuring base conduction

describe('Yakiniku Thermal Physics', () => {
  it('heats thin Gyutan core significantly faster than thick Tori Momo', () => {
    const gyutan = createMeatPiece('g1', 'gyutan', 0.0, 0.0, 0);
    const chicken = createMeatPiece('c1', 'torimomo', 0.0, 0.0, 0);
    const flareUps = [];

    for (let i = 0; i < 120; i++) {
      stepThermal([gyutan], flareUps, 0, 0.1, fixedRng);
      stepThermal([chicken], flareUps, 0, 0.1, fixedRng);
    }

    expect(gyutan.coreTemp).toBeGreaterThan(chicken.coreTemp + 15);
  });

  it('caramelizes and chars Tare cuts faster than Shio cuts and fouls grate faster', () => {
    const wagyu = createMeatPiece('w1', 'wagyu', 0.25, 0, 0); // Shio
    const kalbi = createMeatPiece('k1', 'kalbi', 0.25, 0, 0); // Tare
    const flaresA = [];
    const flaresB = [];
    let grateShio = 0;
    let grateTare = 0;

    for (let i = 0; i < 140; i++) {
      grateShio += stepThermal([wagyu], flaresA, grateShio, 0.1, fixedRng).grateCharDelta;
      grateTare += stepThermal([kalbi], flaresB, grateTare, 0.1, fixedRng).grateCharDelta;
    }

    expect(kalbi.charA).toBeGreaterThan(wagyu.charA);
    expect(grateTare).toBeGreaterThan(grateShio * 2.5);
  });

  it('raises thick Harami core temp by 2–4°C during 3s Resting Plate carryover', () => {
    const harami = createMeatPiece('h1', 'harami', 0.35, 0, 0);
    const flares = [];

    for (let i = 0; i < 120; i++) {
      stepThermal([harami], flares, 0, 0.1, fixedRng);
      if (i === 60) flipMeatPiece(harami);
    }

    const beforeRest = harami.coreTemp;
    movePieceToRest(harami);
    const resting = [harami];
    const finished = [];
    for (let i = 0; i < 35; i++) {
      finished.push(...stepRestingPieces(resting, REST_DURATION_SEC / 30));
    }

    expect(finished.length).toBe(1);
    const delta = finished[0].coreTemp - beforeRest;
    expect(delta).toBeGreaterThanOrEqual(1.8);
    expect(delta).toBeLessThanOrEqual(4.8);
  });

  it('enforces mandatory food safety temps for Pork (≥71°C), Chicken & Horumon (≥74°C)', () => {
    const rawPork = createMeatPiece('p1', 'butabara', 0, 0, 0);
    rawPork.coreTemp = 66;
    rawPork.initialRestCoreTemp = 64;
    expect(evaluateCookedCut(rawPork, 1.2, 5).report.quality).toBe('unsafe_raw');

    const safePork = createMeatPiece('p2', 'butabara', 0, 0, 0);
    safePork.coreTemp = 76;
    safePork.initialRestCoreTemp = 74;
    safePork.maillardA = 0.6;
    safePork.maillardB = 0.6;
    expect(evaluateCookedCut(safePork, 1.2, 0).report.quality).not.toBe('unsafe_raw');

    const rawChicken = createMeatPiece('t1', 'torimomo', 0, 0, 0);
    rawChicken.coreTemp = 70;
    rawChicken.initialRestCoreTemp = 67;
    expect(evaluateCookedCut(rawChicken, 1.2, 3).report.quality).toBe('unsafe_raw');

    const rawHorumon = createMeatPiece('ho1', 'horumon', 0, 0, 0);
    rawHorumon.coreTemp = 72;
    rawHorumon.initialRestCoreTemp = 70;
    expect(evaluateCookedCut(rawHorumon, 1.2, 3).report.quality).toBe('unsafe_raw');
  });

  it('douses flare-ups locally with Ice Cube', () => {
    const flares = [
      { id: 'f1', x: 0.1, y: 0.1, radius: 0.25, intensity: 1.0, ttl: 5 },
      { id: 'f2', x: -0.7, y: -0.6, radius: 0.25, intensity: 1.0, ttl: 5 },
    ];
    const result = applyIceCube(0.12, 0.08, flares);
    expect(result.doused).toBe(1);
    expect(flares.length).toBe(1);
    expect(flares[0].id).toBe('f2');
  });

  it('enforces Clear-First Grate Swap rule (refuses while occupied, succeeds when empty)', () => {
    expect(tryGrateSwap(2).ok).toBe(false);
    expect(tryGrateSwap(0).ok).toBe(true);
  });
});

describe('Spatial Packing & Seeded Waves', () => {
  it('prevents overlapping pieces and reduces occupied area as meat shrinks', () => {
    const a = createMeatPiece('a', 'kalbi', 0, 0, 0);
    const b = createMeatPiece('b', 'kalbi', 0.02, 0.01, 0);
    expect(canPlaceWithoutOverlap(b, [a])).toBe(false);

    const resolved = resolvePlacement(b, [a]);
    expect(canPlaceWithoutOverlap(resolved.body, [a])).toBe(true);

    const rawArea = getPieceArea(a);
    const rawCov = computeCoverage([a, resolved.body]).percent;
    a.scale = 0.8;
    expect(getPieceArea(a)).toBeLessThan(rawArea);
    expect(computeCoverage([a, resolved.body]).percent).toBeLessThan(rawCov);
  });

  it('produces identical deterministic waves for identical seeds', () => {
    const w1 = generateSeededWaves('DAILY-2026-12-29');
    const w2 = generateSeededWaves('DAILY-2026-12-29');
    const w3 = generateSeededWaves('DAILY-2026-12-30');
    expect(w1).toEqual(w2);
    expect(mulberry32(hashSeed('A'))()).not.toEqual(mulberry32(hashSeed('B'))());
    expect(w1.length).toBe(3);
    expect(w3.length).toBe(3);
  });
});
