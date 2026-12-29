import type { CutId } from './cuts';
import type { CookedCutReport } from './scoring';

export interface AcademyLesson {
  id: string;
  number: number;
  titleJa: string;
  titleEn: string;
  principle: string;
  goalText: string;
  availableCuts: CutId[];
  allowXRay: boolean;
  defaultXRay: boolean;
  initialGrateChar?: number;
  spawnStarterFlare?: boolean;
  targetServeCount: number;
  checkComplete: (stats: LessonRuntimeStats) => boolean;
}

export interface LessonRuntimeStats {
  reports: CookedCutReport[];
  grateSwapped: boolean;
  flareDoused: boolean;
  hygieneMistakes: number;
  peakCoveragePct: number;
  usedOuterZone: boolean;
}

export const ACADEMY_LESSONS: AcademyLesson[] = [
  {
    id: 'lesson-1-zones',
    number: 1,
    titleJa: '火力ゾーン',
    titleEn: 'Heat Zones & Packing',
    principle: 'The center is blistering (265–295°C) for fast searing; the outer rim (155–215°C) gently finishes scallions without burning.',
    goalText: 'Pack ≥35% grill space & serve 2 Gyutan + 1 Negi cooked cleanly.',
    availableCuts: ['gyutan', 'negi'],
    allowXRay: true,
    defaultXRay: true,
    targetServeCount: 3,
    checkComplete: (s) =>
      s.peakCoveragePct >= 35 &&
      s.reports.filter((r) => r.cutId === 'gyutan' && r.quality !== 'burnt' && r.quality !== 'undercooked').length >= 1 &&
      s.reports.filter((r) => r.cutId === 'negi' && r.quality !== 'burnt' && r.quality !== 'undercooked').length >= 1,
  },
  {
    id: 'lesson-2-sweat',
    number: 2,
    titleJa: '一度返し',
    titleEn: 'Read the Sweat & Flip Once',
    principle: 'Wait until glistening red juice droplets pool on top before flipping. Flip once — repeated flipping dries meat and weakens the crust.',
    goalText: 'Serve 2 beef cuts with exactly 1 flip each (no burns).',
    availableCuts: ['gyutan', 'wagyu'],
    allowXRay: true,
    defaultXRay: true,
    targetServeCount: 2,
    checkComplete: (s) =>
      s.reports.filter((r) => r.flipCount === 1 && r.quality !== 'burnt' && r.quality !== 'undercooked').length >= 2,
  },
  {
    id: 'lesson-3-tare',
    number: 3,
    titleJa: '氷と網交換',
    titleEn: 'Tare, Ice Cube & Grate Swap',
    principle: 'Sweet tare sauce chars & fouls the grate 3.5× faster. Douse fat flare-ups with Ice, clear the grill, then perform a Clean Grate Swap.',
    goalText: 'Douse a flare-up with Ice Cube, serve 2 Kalbi, and swap the empty grate.',
    availableCuts: ['kalbi'],
    allowXRay: true,
    defaultXRay: true,
    initialGrateChar: 0.45,
    spawnStarterFlare: true,
    targetServeCount: 2,
    checkComplete: (s) =>
      s.flareDoused &&
      s.grateSwapped &&
      s.reports.filter((r) => r.cutId === 'kalbi' && r.quality !== 'burnt').length >= 2,
  },
  {
    id: 'lesson-4-carryover',
    number: 4,
    titleJa: '余熱調理',
    titleEn: 'Harami Carryover Mastery',
    principle: 'Thick cuts keep rising +2.5–4°C internally during the 3-second rest after leaving the grill. Pull slightly early for rosy medium-rare!',
    goalText: 'Serve 2 Harami or Wagyu cuts graded GREAT or PERFECT.',
    availableCuts: ['harami', 'wagyu'],
    allowXRay: true,
    defaultXRay: true,
    targetServeCount: 2,
    checkComplete: (s) =>
      s.reports.filter((r) => r.quality === 'perfect' || r.quality === 'great').length >= 2,
  },
  {
    id: 'lesson-5-safety',
    number: 5,
    titleJa: '安全と衛生',
    titleEn: 'Hygiene & Safe Temps',
    principle: 'Use Raw Tongs for raw meat and Serving Chopsticks for cooked meat. Pork needs ≥71°C and Chicken needs ≥74°C core temp.',
    goalText: 'Serve 1 safe Butabara (≥71°C) + 1 safe Tori Momo (≥74°C) with 0 hygiene mistakes.',
    availableCuts: ['butabara', 'torimomo'],
    allowXRay: true,
    defaultXRay: true,
    targetServeCount: 2,
    checkComplete: (s) =>
      s.hygieneMistakes === 0 &&
      s.reports.some((r) => r.cutId === 'butabara' && r.quality !== 'unsafe_raw') &&
      s.reports.some((r) => r.cutId === 'torimomo' && r.quality !== 'unsafe_raw'),
  },
  {
    id: 'lesson-6-specials',
    number: 6,
    titleJa: '皮目と傘',
    titleEn: 'Horumon & Shiitake Broth',
    principle: 'Cook Horumon skin-side down ~75% first. NEVER flip Shiitake — keep gills up on the rim so savory broth pools in the cap.',
    goalText: 'Serve 1 safe Horumon + 1 unflipped Shiitake.',
    availableCuts: ['horumon', 'shiitake'],
    allowXRay: true,
    defaultXRay: true,
    targetServeCount: 2,
    checkComplete: (s) =>
      s.reports.some((r) => r.cutId === 'horumon' && r.quality !== 'unsafe_raw') &&
      s.reports.some((r) => r.cutId === 'shiitake' && r.flipCount === 0 && r.quality !== 'burnt'),
  },
  {
    id: 'lesson-7-purist',
    number: 7,
    titleJa: '免許皆伝',
    titleEn: 'Purist Graduation (No X-Ray)',
    principle: 'Time to take off the training wheels! Rely purely on sweating droplets, browning color, curling edges, and sizzle pitch.',
    goalText: 'With X-Ray OFF, serve 3 cuts graded GOOD or better.',
    availableCuts: ['gyutan', 'kalbi', 'harami', 'shiitake'],
    allowXRay: false,
    defaultXRay: false,
    targetServeCount: 3,
    checkComplete: (s) =>
      s.reports.filter((r) => r.quality === 'perfect' || r.quality === 'great' || r.quality === 'good').length >= 3,
  },
];
