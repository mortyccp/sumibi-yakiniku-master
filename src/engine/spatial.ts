import { CUT_SPECS, type CutId } from './cuts';

export const GRILL_RIM_LIMIT = 0.94;
export const USABLE_GRILL_AREA = Math.PI * GRILL_RIM_LIMIT * GRILL_RIM_LIMIT;

export interface SpatialBody {
  id: string;
  cutId: CutId;
  x: number;
  y: number;
  angle: number; // radians
  scale: number; // 1.0 raw -> ~0.75-0.88 shrunk
}

export function getPieceExtents(body: Pick<SpatialBody, 'cutId' | 'scale'>) {
  const spec = CUT_SPECS[body.cutId];
  return {
    shape: spec.shape,
    hw: spec.halfW * body.scale,
    hh: spec.halfH * body.scale,
    radius: Math.max(spec.halfW, spec.halfH) * body.scale,
  };
}

export function getPieceArea(body: Pick<SpatialBody, 'cutId' | 'scale'>): number {
  const spec = CUT_SPECS[body.cutId];
  if (spec.shape === 'circle') {
    return Math.PI * spec.halfW * spec.halfH * body.scale * body.scale;
  }
  return 4 * spec.halfW * spec.halfH * body.scale * body.scale;
}

export function computeCoverage(bodies: SpatialBody[]): {
  ratio: number;
  percent: number;
  multiplier: number;
} {
  let area = 0;
  for (const b of bodies) {
    area += getPieceArea(b);
  }
  // Max practical packing density on a round grill with non-overlapping shapes is ~0.68
  const rawRatio = Math.min(1, area / (USABLE_GRILL_AREA * 0.68));
  const percent = Math.round(rawRatio * 100);
  // Active coverage multiplier scales smoothly from 1.0x up to 2.2x
  const multiplier = Number((1.0 + Math.pow(rawRatio, 1.05) * 1.2).toFixed(2));
  return { ratio: rawRatio, percent, multiplier };
}

interface Vec2 {
  x: number;
  y: number;
}

function getObbCorners(b: SpatialBody): Vec2[] {
  const { hw, hh } = getPieceExtents(b);
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return [
    { x: b.x + c * hw - s * hh, y: b.y + s * hw + c * hh },
    { x: b.x - c * hw - s * hh, y: b.y - s * hw + c * hh },
    { x: b.x - c * hw + s * hh, y: b.y - s * hw - c * hh },
    { x: b.x + c * hw + s * hh, y: b.y + s * hw - c * hh },
  ];
}

function getObbAxes(b: SpatialBody): Vec2[] {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return [
    { x: c, y: s },
    { x: -s, y: c },
  ];
}

function projectCorners(corners: Vec2[], axis: Vec2): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const d = p.x * axis.x + p.y * axis.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return [min, max];
}

/**
 * Returns minimum translation vector (MTV) to push `a` out of `b`, or null if no overlap.
 */
export function getOverlapMtv(a: SpatialBody, b: SpatialBody, padding = 0.012): Vec2 | null {
  const ea = getPieceExtents(a);
  const eb = getPieceExtents(b);

  // Broad phase circle reject
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const maxR = Math.hypot(ea.hw, ea.hh) + Math.hypot(eb.hw, eb.hh) + padding;
  if (dx * dx + dy * dy > maxR * maxR) return null;

  // Circle vs Circle
  if (ea.shape === 'circle' && eb.shape === 'circle') {
    const ra = (ea.hw + ea.hh) * 0.5;
    const rb = (eb.hw + eb.hh) * 0.5;
    const dist = Math.hypot(dx, dy);
    const minDist = ra + rb + padding;
    if (dist >= minDist) return null;
    if (dist < 1e-6) return { x: minDist, y: 0 };
    const push = minDist - dist;
    return { x: (dx / dist) * push, y: (dy / dist) * push };
  }

  // Circle vs OBB
  if (ea.shape === 'circle' || eb.shape === 'circle') {
    const circleIsA = ea.shape === 'circle';
    const circle = circleIsA ? a : b;
    const rect = circleIsA ? b : a;
    const ec = circleIsA ? ea : eb;
    const er = circleIsA ? eb : ea;
    const rc = (ec.hw + ec.hh) * 0.5 + padding;

    const cos = Math.cos(-rect.angle);
    const sin = Math.sin(-rect.angle);
    const relX = circle.x - rect.x;
    const relY = circle.y - rect.y;
    const lx = relX * cos - relY * sin;
    const ly = relX * sin + relY * cos;

    const clampedX = Math.max(-er.hw, Math.min(er.hw, lx));
    const clampedY = Math.max(-er.hh, Math.min(er.hh, ly));
    const diffX = lx - clampedX;
    const diffY = ly - clampedY;
    const distSq = diffX * diffX + diffY * diffY;

    if (distSq >= rc * rc) return null;

    let pushLX = 0;
    let pushLY = 0;
    if (distSq > 1e-8) {
      const dist = Math.sqrt(distSq);
      const push = rc - dist;
      pushLX = (diffX / dist) * push;
      pushLY = (diffY / dist) * push;
    } else {
      const ox = er.hw - Math.abs(lx);
      const oy = er.hh - Math.abs(ly);
      if (ox < oy) {
        pushLX = (lx >= 0 ? 1 : -1) * (ox + rc);
      } else {
        pushLY = (ly >= 0 ? 1 : -1) * (oy + rc);
      }
    }

    const rcos = Math.cos(rect.angle);
    const rsin = Math.sin(rect.angle);
    const wx = pushLX * rcos - pushLY * rsin;
    const wy = pushLX * rsin + pushLY * rcos;
    return circleIsA ? { x: wx, y: wy } : { x: -wx, y: -wy };
  }

  // OBB vs OBB via SAT
  const ca = getObbCorners({ ...a });
  const cb = getObbCorners({ ...b });
  const axes = [...getObbAxes(a), ...getObbAxes(b)];
  const padHalf = padding * 0.5;

  let minOverlap = Infinity;
  let bestAxis: Vec2 = { x: 1, y: 0 };

  for (const axis of axes) {
    const [minA, maxA] = projectCorners(ca, axis);
    const [minB, maxB] = projectCorners(cb, axis);
    const overlap = Math.min(maxA + padHalf, maxB + padHalf) - Math.max(minA - padHalf, minB - padHalf);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = axis;
    }
  }

  const dir = (a.x - b.x) * bestAxis.x + (a.y - b.y) * bestAxis.y;
  const sign = dir >= 0 ? 1 : -1;
  return { x: bestAxis.x * minOverlap * sign, y: bestAxis.y * minOverlap * sign };
}

/**
 * Clamps a piece cleanly inside the circular grill rim.
 */
export function clampToGrillRim(body: SpatialBody): SpatialBody {
  const { shape, hw, hh } = getPieceExtents(body);
  const maxExt = shape === 'circle' ? (hw + hh) * 0.5 : Math.hypot(hw, hh);
  const allowedR = Math.max(0.05, GRILL_RIM_LIMIT - maxExt);
  const d = Math.hypot(body.x, body.y);
  if (d <= allowedR) return body;
  return {
    ...body,
    x: (body.x / d) * allowedR,
    y: (body.y / d) * allowedR,
  };
}

export function canPlaceWithoutOverlap(
  candidate: SpatialBody,
  others: SpatialBody[],
  padding = 0.012
): boolean {
  const { shape, hw, hh } = getPieceExtents(candidate);
  const maxExt = shape === 'circle' ? (hw + hh) * 0.5 : Math.hypot(hw, hh);
  if (Math.hypot(candidate.x, candidate.y) + maxExt > GRILL_RIM_LIMIT + 0.015) {
    return false;
  }
  for (const o of others) {
    if (o.id === candidate.id) continue;
    if (getOverlapMtv(candidate, o, padding)) return false;
  }
  return true;
}

/**
 * Iteratively pushes a candidate piece out of neighboring pieces while staying inside the rim.
 */
export function resolvePlacement(
  candidate: SpatialBody,
  others: SpatialBody[],
  padding = 0.012
): { body: SpatialBody; valid: boolean } {
  let cur = clampToGrillRim({ ...candidate });
  for (let iter = 0; iter < 12; iter++) {
    let moved = false;
    for (const o of others) {
      if (o.id === cur.id) continue;
      const mtv = getOverlapMtv(cur, o, padding);
      if (mtv) {
        cur.x += mtv.x;
        cur.y += mtv.y;
        moved = true;
      }
    }
    cur = clampToGrillRim(cur);
    if (!moved) break;
  }
  return { body: cur, valid: canPlaceWithoutOverlap(cur, others, padding * 0.8) };
}

export function hitTestPiece(
  px: number,
  py: number,
  bodies: SpatialBody[]
): SpatialBody | null {
  // Search top-most first
  for (let i = bodies.length - 1; i >= 0; i--) {
    const b = bodies[i];
    const { shape, hw, hh } = getPieceExtents(b);
    const cos = Math.cos(-b.angle);
    const sin = Math.sin(-b.angle);
    const rx = px - b.x;
    const ry = py - b.y;
    const lx = rx * cos - ry * sin;
    const ly = rx * sin + ry * cos;
    const hitPad = 0.03; // forgiving mobile touch target
    if (shape === 'circle') {
      const r = (hw + hh) * 0.5 + hitPad;
      if (lx * lx + ly * ly <= r * r) return b;
    } else {
      if (Math.abs(lx) <= hw + hitPad && Math.abs(ly) <= hh + hitPad) return b;
    }
  }
  return null;
}
