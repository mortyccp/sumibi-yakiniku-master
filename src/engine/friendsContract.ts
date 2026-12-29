import type { CutId, TargetDoneness } from './cuts';
import type { CookedCutReport } from './scoring';
import type { MeatPiece } from './thermal';

/**
 * Architectural contract for v2 Friends Table / Chaos Mode.
 * v1 simulation engine accepts optional FriendInterventionHook callbacks so
 * AI diners can plug directly into the cooking loop without refactoring physics.
 */
export type DinerArchetype =
  | 'premature_flipper'
  | 'plate_dumper'
  | 'picky_connoisseur';

export interface DinerOrder {
  orderId: string;
  dinerId: string;
  cutId: CutId;
  targetDoneness?: TargetDoneness;
  patienceSec: number;
  maxPatienceSec: number;
}

export interface TableDiner {
  id: string;
  name: string;
  archetype: DinerArchetype;
  seatAngleRad: number; // position around circular grill rim
  mood: number; // 0..100 (appeased by feeding cooked bites)
  activeOrder: DinerOrder | null;
  cooldownSec: number;
}

export interface GrillIntervention {
  id: string;
  dinerId: string;
  archetype: DinerArchetype;
  targetX: number;
  targetY: number;
  targetPieceId?: string;
  dumpCutId?: CutId;
  telegraphRemainingSec: number;
  blocked: boolean;
  resolved: boolean;
}

export interface FriendsModeHooks {
  onTick?: (dt: number, activePieces: MeatPiece[]) => GrillIntervention[];
  onHandBlocked?: (interventionId: string) => void;
  onFeedDiner?: (dinerId: string, report: CookedCutReport) => void;
  onEarlyFlipTriggered?: (piece: MeatPiece) => void;
}
