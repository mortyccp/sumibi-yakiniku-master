import type { CutId, TargetDoneness } from './cuts';

export function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(a: number): () => number {
  let state = a >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTodayDailySeed(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `DAILY-${y}-${m}-${d}`;
}

export function generateCustomSeed(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'YAK-';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export interface WaveItem {
  cutId: CutId;
  count: number;
  targetDoneness?: TargetDoneness;
}

export interface CourseWave {
  index: number;
  nameJa: string;
  nameEn: string;
  startSec: number;
  endSec: number;
  subtitle: string;
  items: WaveItem[];
}

export const COURSE_DURATION_SEC = 150; // 2.5 minutes

/**
 * Generates deterministic 3-wave authentic yakiniku course progression:
 * Wave 1: Shio Starters (0:00–0:45)
 * Wave 2: Tare & Fatty Mains (0:45–1:40) — encourages clearing & swapping grate!
 * Wave 3: Master Finisher (1:40–2:30) — mixed heavy cuts, veggies, target doneness orders
 */
export function generateSeededWaves(seed: string): CourseWave[] {
  const rng = mulberry32(hashSeed(seed));
  const beefDonenessPool: TargetDoneness[] = ['medium_rare', 'medium', 'rare'];
  const pickBeef = () => beefDonenessPool[Math.floor(rng() * beefDonenessPool.length)];
  const bonusStarter = rng() < 0.5 ? 2 : 3;
  const bonusMain = rng() < 0.5 ? 2 : 3;

  return [
    {
      index: 0,
      nameJa: '先付・塩',
      nameEn: 'Wave 1: Shio Starters',
      startSec: 0,
      endSec: 45,
      subtitle: 'Light salt cuts first to keep the grate clean.',
      items: [
        { cutId: 'gyutan', count: 4 },
        { cutId: 'wagyu', count: bonusStarter, targetDoneness: 'medium_rare' },
        { cutId: 'negi', count: 3 },
      ],
    },
    {
      index: 1,
      nameJa: '主菜・タレ',
      nameEn: 'Wave 2: Tare & Fatty Mains',
      startSec: 45,
      endSec: 100,
      subtitle: 'Swap grates if empty! Watch tare char & pork safety (≥71°C).',
      items: [
        { cutId: 'kalbi', count: 4, targetDoneness: pickBeef() },
        { cutId: 'harami', count: bonusMain, targetDoneness: 'medium_rare' },
        { cutId: 'butabara', count: 3 },
      ],
    },
    {
      index: 2,
      nameJa: '〆・極み',
      nameEn: 'Wave 3: Master Finisher',
      startSec: 100,
      endSec: 150,
      subtitle: 'Slow chicken (≥74°C), skin-first horumon & no-flip shiitake.',
      items: [
        { cutId: 'torimomo', count: 3 },
        { cutId: 'horumon', count: 3 },
        { cutId: 'shiitake', count: 3 },
        { cutId: 'wagyu', count: 2, targetDoneness: pickBeef() },
      ],
    },
  ];
}

export function getActiveWave(waves: CourseWave[], elapsedSec: number): CourseWave {
  for (let i = waves.length - 1; i >= 0; i--) {
    if (elapsedSec >= waves[i].startSec) return waves[i];
  }
  return waves[0];
}
