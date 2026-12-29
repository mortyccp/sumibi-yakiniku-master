export type CutId =
  | 'gyutan'
  | 'kalbi'
  | 'harami'
  | 'wagyu'
  | 'butabara'
  | 'torimomo'
  | 'horumon'
  | 'negi'
  | 'shiitake';

export type Seasoning = 'shio' | 'tare';
export type CutShape = 'circle' | 'rect';
export type TargetDoneness = 'rare' | 'medium_rare' | 'medium' | 'well_done';

export interface CutSpec {
  id: CutId;
  nameJa: string;
  nameEn: string;
  shortLabel: string;
  category: 'beef' | 'pork' | 'chicken' | 'offal' | 'veggie';
  seasoning: Seasoning;
  shape: CutShape;
  /** Half-extents in normalized grill units (grill radius = 1.0). */
  halfW: number;
  halfH: number;
  thicknessMm: number;
  /** 0..1 marbling / surface fat content. Drives flare-ups & shrink. */
  fatContent: number;
  /** Thermal conductivity factor (higher = core heats faster). */
  conductivity: number;
  /** Maximum radial shrinkage fraction (e.g. 0.22 => shrinks down to 0.78×). */
  maxShrink: number;
  /** Ambient core temperature floor when safe to eat (°C), null for beef/veggie. */
  safeCoreTemp: number | null;
  /** Ideal rested core temperature window [min, max] in °C. */
  idealCoreMin: number;
  idealCoreMax: number;
  /** Carryover boost scale over 3s resting plate (approx °C gained from hot outer layer). */
  carryoverFactor: number;
  /** Preferred radial zone on grill [minR, maxR]. */
  idealZoneMin: number;
  idealZoneMax: number;
  /** Ideal single-side Maillard browning range [min, max] (0..1). */
  idealMaillardMin: number;
  idealMaillardMax: number;
  /** Base score value before multipliers. */
  basePoints: number;
  /** Approximate real-life grill time (seconds) for culinary education. */
  realLifeSeconds: number;
  /** Approximate game-time (~4× faster) for reference. */
  gameSeconds: number;
  /** Special authentic rule flags. */
  asymmetricSkinSide?: boolean; // Horumon: cook side A (skin) ~75% first
  noFlipBroth?: boolean; // Shiitake: keep gill-up (side A down), never flip
  sweatFlipRatio?: number; // Progress fraction where top sweat appears
  /** Visual colors (raw, seared, char, fat). */
  colors: {
    raw: string;
    rawDeep: string;
    fat: string;
    cooked: string;
    seared: string;
    char: string;
  };
  /** Authentic culinary tip shown in Academy & Report Card. */
  tip: string;
}

export const CUT_SPECS: Record<CutId, CutSpec> = {
  gyutan: {
    id: 'gyutan',
    nameJa: '牛タン',
    nameEn: 'Gyutan',
    shortLabel: 'Gyutan',
    category: 'beef',
    seasoning: 'shio',
    shape: 'circle',
    halfW: 0.145,
    halfH: 0.145,
    thicknessMm: 3,
    fatContent: 0.28,
    conductivity: 1.55,
    maxShrink: 0.16,
    safeCoreTemp: null,
    idealCoreMin: 58,
    idealCoreMax: 68,
    carryoverFactor: 0.4,
    idealZoneMin: 0.0,
    idealZoneMax: 0.55,
    idealMaillardMin: 0.35,
    idealMaillardMax: 0.78,
    basePoints: 260,
    realLifeSeconds: 55,
    gameSeconds: 14,
    sweatFlipRatio: 0.55,
    colors: {
      raw: '#cf6d72',
      rawDeep: '#a6474d',
      fat: '#f5ded8',
      cooked: '#9e6b58',
      seared: '#6c3c26',
      char: '#201815',
    },
    tip: 'Sear hot at the center. Flip once when red juice beads pool on top — over-flipping dries thin tongue.',
  },
  kalbi: {
    id: 'kalbi',
    nameJa: 'カルビ',
    nameEn: 'Kalbi',
    shortLabel: 'Kalbi',
    category: 'beef',
    seasoning: 'tare',
    shape: 'rect',
    halfW: 0.185,
    halfH: 0.095,
    thicknessMm: 6,
    fatContent: 0.85,
    conductivity: 1.05,
    maxShrink: 0.22,
    safeCoreTemp: null,
    idealCoreMin: 60,
    idealCoreMax: 72,
    carryoverFactor: 0.85,
    idealZoneMin: 0.22,
    idealZoneMax: 0.72,
    idealMaillardMin: 0.42,
    idealMaillardMax: 0.84,
    basePoints: 320,
    realLifeSeconds: 80,
    gameSeconds: 20,
    sweatFlipRatio: 0.5,
    colors: {
      raw: '#c9433d',
      rawDeep: '#8f2523',
      fat: '#f7ece1',
      cooked: '#8b4328',
      seared: '#532613',
      char: '#191210',
    },
    tip: 'Sweet tare & heavy marbling spark flare-ups fast. Slide to the middle ring and douse flames with an Ice Cube.',
  },
  harami: {
    id: 'harami',
    nameJa: 'ハラミ',
    nameEn: 'Harami',
    shortLabel: 'Harami',
    category: 'beef',
    seasoning: 'tare',
    shape: 'rect',
    halfW: 0.175,
    halfH: 0.115,
    thicknessMm: 14,
    fatContent: 0.42,
    conductivity: 0.52,
    maxShrink: 0.15,
    safeCoreTemp: null,
    idealCoreMin: 56,
    idealCoreMax: 65,
    carryoverFactor: 1.45,
    idealZoneMin: 0.25,
    idealZoneMax: 0.76,
    idealMaillardMin: 0.45,
    idealMaillardMax: 0.86,
    basePoints: 380,
    realLifeSeconds: 115,
    gameSeconds: 28,
    sweatFlipRatio: 0.5,
    colors: {
      raw: '#9c2d31',
      rawDeep: '#6c1b1f',
      fat: '#ebd2c6',
      cooked: '#793a27',
      seared: '#4a2114',
      char: '#1c1310',
    },
    tip: 'Thick skirt steak keeps cooking +3°C after leaving the grill. Pull slightly early so it rests to rosy perfection.',
  },
  wagyu: {
    id: 'wagyu',
    nameJa: '和牛サーロイン',
    nameEn: 'Wagyu Sirloin',
    shortLabel: 'Wagyu',
    category: 'beef',
    seasoning: 'shio',
    shape: 'rect',
    halfW: 0.195,
    halfH: 0.12,
    thicknessMm: 10,
    fatContent: 0.92,
    conductivity: 0.78,
    maxShrink: 0.19,
    safeCoreTemp: null,
    idealCoreMin: 52,
    idealCoreMax: 59,
    carryoverFactor: 1.25,
    idealZoneMin: 0.1,
    idealZoneMax: 0.62,
    idealMaillardMin: 0.38,
    idealMaillardMax: 0.76,
    basePoints: 520,
    realLifeSeconds: 70,
    gameSeconds: 18,
    sweatFlipRatio: 0.48,
    colors: {
      raw: '#db6e74',
      rawDeep: '#ad3f47',
      fat: '#fff6ee',
      cooked: '#a26a57',
      seared: '#6d3e24',
      char: '#241814',
    },
    tip: 'Fine A5 marbling melts past 58°C. Pull right around 50–54°C and let carryover finish it at medium-rare.',
  },
  butabara: {
    id: 'butabara',
    nameJa: '豚バラ',
    nameEn: 'Butabara',
    shortLabel: 'Butabara',
    category: 'pork',
    seasoning: 'shio',
    shape: 'rect',
    halfW: 0.19,
    halfH: 0.09,
    thicknessMm: 5,
    fatContent: 0.88,
    conductivity: 0.95,
    maxShrink: 0.24,
    safeCoreTemp: 71,
    idealCoreMin: 73,
    idealCoreMax: 84,
    carryoverFactor: 0.75,
    idealZoneMin: 0.28,
    idealZoneMax: 0.78,
    idealMaillardMin: 0.45,
    idealMaillardMax: 0.88,
    basePoints: 340,
    realLifeSeconds: 90,
    gameSeconds: 22,
    sweatFlipRatio: 0.52,
    colors: {
      raw: '#e08d89',
      rawDeep: '#bd5a58',
      fat: '#fff4ec',
      cooked: '#c2906c',
      seared: '#7f4824',
      char: '#241712',
    },
    tip: 'Pork MUST reach 71°C internally for safety. Expect heavy fat dripping — keep flames tame while rendering crispy edges.',
  },
  torimomo: {
    id: 'torimomo',
    nameJa: '鶏もも',
    nameEn: 'Tori Momo',
    shortLabel: 'Chicken',
    category: 'chicken',
    seasoning: 'tare',
    shape: 'rect',
    halfW: 0.175,
    halfH: 0.135,
    thicknessMm: 18,
    fatContent: 0.46,
    conductivity: 0.36,
    maxShrink: 0.18,
    safeCoreTemp: 74,
    idealCoreMin: 75,
    idealCoreMax: 86,
    carryoverFactor: 1.3,
    idealZoneMin: 0.48,
    idealZoneMax: 0.88,
    idealMaillardMin: 0.45,
    idealMaillardMax: 0.86,
    basePoints: 420,
    realLifeSeconds: 150,
    gameSeconds: 37,
    sweatFlipRatio: 0.5,
    colors: {
      raw: '#eab1a8',
      rawDeep: '#cf827a',
      fat: '#f9e3c6',
      cooked: '#c79563',
      seared: '#7c441c',
      char: '#221510',
    },
    tip: 'Thick chicken MUST reach 74°C. Cook slowly on the medium/outer ring so the sweet tare glaze never burns before the center cooks.',
  },
  horumon: {
    id: 'horumon',
    nameJa: 'ホルモン',
    nameEn: 'Horumon',
    shortLabel: 'Horumon',
    category: 'offal',
    seasoning: 'tare',
    shape: 'circle',
    halfW: 0.14,
    halfH: 0.125,
    thicknessMm: 10,
    fatContent: 0.9,
    conductivity: 0.58,
    maxShrink: 0.25,
    safeCoreTemp: 74,
    idealCoreMin: 74,
    idealCoreMax: 88,
    carryoverFactor: 0.9,
    idealZoneMin: 0.42,
    idealZoneMax: 0.85,
    idealMaillardMin: 0.35,
    idealMaillardMax: 0.82,
    basePoints: 450,
    realLifeSeconds: 120,
    gameSeconds: 30,
    asymmetricSkinSide: true,
    sweatFlipRatio: 0.72,
    colors: {
      raw: '#eed7cf',
      rawDeep: '#c89b92',
      fat: '#fff5e4',
      cooked: '#d3a26f',
      seared: '#8d5324',
      char: '#241812',
    },
    tip: 'Keep skin-side down for ~75% of the cook until edges curl translucent. Only kiss the puffy fat side briefly at the end.',
  },
  negi: {
    id: 'negi',
    nameJa: 'ネギ',
    nameEn: 'Negi',
    shortLabel: 'Negi',
    category: 'veggie',
    seasoning: 'shio',
    shape: 'rect',
    halfW: 0.16,
    halfH: 0.068,
    thicknessMm: 8,
    fatContent: 0.02,
    conductivity: 1.25,
    maxShrink: 0.14,
    safeCoreTemp: null,
    idealCoreMin: 66,
    idealCoreMax: 88,
    carryoverFactor: 0.25,
    idealZoneMin: 0.58,
    idealZoneMax: 0.92,
    idealMaillardMin: 0.28,
    idealMaillardMax: 0.82,
    basePoints: 180,
    realLifeSeconds: 65,
    gameSeconds: 16,
    sweatFlipRatio: 0.5,
    colors: {
      raw: '#a6c96c',
      rawDeep: '#6a9641',
      fat: '#f2f5df',
      cooked: '#bcc965',
      seared: '#6f5c2d',
      char: '#201a13',
    },
    tip: 'Pack scallions along the gentler outer rim to use leftover space while turning them sweet and tender.',
  },
  shiitake: {
    id: 'shiitake',
    nameJa: 'しいたけ',
    nameEn: 'Shiitake',
    shortLabel: 'Shiitake',
    category: 'veggie',
    seasoning: 'shio',
    shape: 'circle',
    halfW: 0.128,
    halfH: 0.128,
    thicknessMm: 14,
    fatContent: 0.01,
    conductivity: 0.65,
    maxShrink: 0.16,
    safeCoreTemp: null,
    idealCoreMin: 68,
    idealCoreMax: 90,
    carryoverFactor: 0.35,
    idealZoneMin: 0.56,
    idealZoneMax: 0.92,
    idealMaillardMin: 0.25,
    idealMaillardMax: 0.78,
    basePoints: 220,
    realLifeSeconds: 90,
    gameSeconds: 22,
    noFlipBroth: true,
    sweatFlipRatio: 1.1,
    colors: {
      raw: '#7a5841',
      rawDeep: '#4c3222',
      fat: '#efe3d1',
      cooked: '#936a48',
      seared: '#5c3b22',
      char: '#211812',
    },
    tip: 'NEVER flip shiitake! Place cap-down (gills up) on the outer rim and wait until glistening umami broth pools inside the cap.',
  },
};

export const ALL_CUT_IDS: CutId[] = [
  'gyutan',
  'kalbi',
  'harami',
  'wagyu',
  'butabara',
  'torimomo',
  'horumon',
  'negi',
  'shiitake',
];

export const DONENESS_WINDOWS: Record<TargetDoneness, { label: string; min: number; max: number }> = {
  rare: { label: 'Rare', min: 48, max: 54 },
  medium_rare: { label: 'Med-Rare', min: 53, max: 59 },
  medium: { label: 'Medium', min: 60, max: 67 },
  well_done: { label: 'Well-Done', min: 70, max: 82 },
};

export function getTargetWindow(spec: CutSpec, target?: TargetDoneness): [number, number] {
  if (!target || spec.safeCoreTemp !== null || spec.category === 'veggie') {
    return [spec.idealCoreMin, spec.idealCoreMax];
  }
  const w = DONENESS_WINDOWS[target];
  return [w.min, w.max];
}
