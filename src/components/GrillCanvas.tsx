import React, { useEffect, useRef } from 'react';
import { CUT_SPECS, type CutId } from '../engine/cuts';
import type { FlareUp, MeatPiece, SmokePuff } from '../engine/thermal';
import { getPieceExtents, hitTestPiece } from '../engine/spatial';

export interface ActiveToolState {
  utensil: 'raw_tongs' | 'serving_chopsticks';
  iceMode: boolean;
  xrayOn: boolean;
  selectedCut: CutId | null;
  placementAngle: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface GrillCanvasProps {
  piecesRef: React.MutableRefObject<MeatPiece[]>;
  flareUpsRef: React.MutableRefObject<FlareUp[]>;
  smokeRef: React.MutableRefObject<SmokePuff[]>;
  floatsRef: React.MutableRefObject<FloatingText[]>;
  grateCharRef: React.MutableRefObject<number>;
  toolState: ActiveToolState;
  onPlaceCut: (cutId: CutId, x: number, y: number, angle: number) => void;
  onFlipPiece: (pieceId: string) => void;
  onMovePiece: (pieceId: string, x: number, y: number) => void;
  onServePiece: (pieceId: string) => void;
  onApplyIce: (x: number, y: number) => void;
  onRotatePlacement: (deltaRad: number) => void;
}

function lerpHex(a: string, b: string, t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * c);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * c);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * c);
  return `rgb(${r},${g},${bl})`;
}

export const GrillCanvas: React.FC<GrillCanvasProps> = ({
  piecesRef,
  flareUpsRef,
  smokeRef,
  floatsRef,
  grateCharRef,
  toolState,
  onPlaceCut,
  onFlipPiece,
  onMovePiece,
  onServePiece,
  onApplyIce,
  onRotatePlacement,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const toolRef = useRef(toolState);
  toolRef.current = toolState;

  const dragRef = useRef<{
    pieceId: string | null;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    offsetY: number;
    moved: boolean;
    pointerId: number;
    isPlacing: boolean;
  } | null>(null);

  const hoverNormRef = useRef<{ x: number; y: number } | null>(null);
  const touchAnglesRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const lastTwistAngleRef = useRef<number | null>(null);

  const getGeometry = (canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const cx = rect.width * 0.5;
    const cy = rect.height * 0.52;
    const radius = Math.min(rect.width * 0.455, rect.height * 0.445);
    return { w: rect.width, h: rect.height, cx, cy, radius };
  };

  const clientToNorm = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0, rawY: 0, rectH: 1 };
    const rect = canvas.getBoundingClientRect();
    const { cx, cy, radius } = getGeometry(canvas);
    return {
      x: (clientX - rect.left - cx) / radius,
      y: (clientY - rect.top - cy) / radius,
      rawY: clientY - rect.top,
      rectH: rect.height,
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const draw = (timeMs: number) => {
      const t = timeMs * 0.001;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const { w, h, cx, cy, radius } = getGeometry(canvas);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      // 1. Sunken outer metal bezel ring
      const rimGrad = ctx.createRadialGradient(cx, cy, radius * 0.94, cx, cy, radius * 1.13);
      rimGrad.addColorStop(0, '#5a5049');
      rimGrad.addColorStop(0.35, '#a89f96');
      rimGrad.addColorStop(0.7, '#6b6159');
      rimGrad.addColorStop(1, '#261d17');
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.12, 0, Math.PI * 2);
      ctx.fillStyle = rimGrad;
      ctx.fill();

      // Exhaust vent notches along rim
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = 'rgba(20, 12, 8, 0.72)';
        ctx.fillRect(radius * 1.015, -2.5, radius * 0.055, 5);
        ctx.restore();
      }
      ctx.restore();

      // 2. Glowing binchotan charcoal bed inside grill
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();

      const pulse = 0.04 * Math.sin(t * 3.1) + 0.025 * Math.cos(t * 5.7);
      const coalGrad = ctx.createRadialGradient(cx, cy, radius * 0.04, cx, cy, radius);
      coalGrad.addColorStop(0, `rgba(255, ${Math.round(145 + pulse * 180)}, 48, 1)`);
      coalGrad.addColorStop(0.35, '#d94514');
      coalGrad.addColorStop(0.68, '#7d200c');
      coalGrad.addColorStop(1, '#25130c');
      ctx.fillStyle = coalGrad;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

      // Charcoal chunks texture
      for (let i = 0; i < 24; i++) {
        const ang = i * 2.39996 + 0.4;
        const rr = Math.sqrt((i + 0.5) / 24) * radius * 0.88;
        const ex = cx + Math.cos(ang) * rr;
        const ey = cy + Math.sin(ang) * rr;
        const sz = radius * (0.09 + (i % 3) * 0.028);
        const heat = 1 - rr / radius;
        const emberGlow = Math.max(0, Math.min(1, heat * 0.85 + 0.15 * Math.sin(t * 2.4 + i)));
        ctx.fillStyle = `rgba(38, 22, 16, ${0.65 - emberGlow * 0.25})`;
        ctx.beginPath();
        ctx.ellipse(ex, ey, sz, sz * 0.72, ang, 0, Math.PI * 2);
        ctx.fill();
        if (emberGlow > 0.35) {
          ctx.fillStyle = `rgba(255, 132, 42, ${emberGlow * 0.38})`;
          ctx.beginPath();
          ctx.ellipse(ex, ey, sz * 0.6, sz * 0.4, ang, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Stainless wire mesh grate (darkens with grateChar buildup!)
      const charAmt = Math.min(1, grateCharRef.current);
      const wireColor = lerpHex('#b8b0a8', '#221a15', charAmt * 0.88);
      ctx.strokeStyle = wireColor;
      ctx.lineWidth = Math.max(1.2, radius * 0.011);
      const step = radius * 0.135;
      for (let x = -radius; x <= radius; x += step) {
        ctx.beginPath();
        ctx.moveTo(cx + x, cy - radius);
        ctx.lineTo(cx + x, cy + radius);
        ctx.stroke();
      }
      for (let y = -radius; y <= radius; y += step) {
        ctx.beginPath();
        ctx.moveTo(cx - radius, cy + y);
        ctx.lineTo(cx + radius, cy + y);
        ctx.stroke();
      }

      // Subtle grate gloss rim inside
      ctx.strokeStyle = 'rgba(255, 240, 220, 0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.985, 0, Math.PI * 2);
      ctx.stroke();

      // 4. Optional X-Ray Heat Zone Rings
      if (toolRef.current.xrayOn) {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = 'rgba(255, 210, 120, 0.65)';
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.35, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(130, 220, 190, 0.55)';
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.font = '700 10px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 232, 180, 0.9)';
        ctx.fillText('280°C', cx, cy - radius * 0.2);
        ctx.fillText('240°C', cx, cy - radius * 0.53);
        ctx.fillText('180°C', cx, cy - radius * 0.84);
        ctx.restore();
      }

      // 5. Render flare-up glow below meat
      for (const f of flareUpsRef.current) {
        const fx = cx + f.x * radius;
        const fy = cy + f.y * radius;
        const fr = f.radius * radius * (0.95 + 0.14 * Math.sin(t * 18 + f.x * 10));
        const fg = ctx.createRadialGradient(fx, fy, 2, fx, fy, fr);
        fg.addColorStop(0, `rgba(255, 245, 160, ${Math.min(0.95, f.intensity * 0.7)})`);
        fg.addColorStop(0.45, `rgba(255, 125, 20, ${Math.min(0.85, f.intensity * 0.6)})`);
        fg.addColorStop(1, 'rgba(255, 60, 0, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 6. Render meat & veggie cuts
      for (const p of piecesRef.current) {
        const spec = CUT_SPECS[p.cutId];
        const { hw, hh } = getPieceExtents(p);
        const px = cx + p.x * radius;
        const py = cy + p.y * radius;
        const pw = hw * radius;
        const ph = hh * radius;

        // Visible top surface is the side opposite to `sideDown`
        const topMaillard = p.sideDown === 'A' ? p.maillardB : p.maillardA;
        const topChar = p.sideDown === 'A' ? p.charB : p.charA;
        const flipScaleX = p.flipAnim > 0 ? Math.abs(Math.cos(p.flipAnim * Math.PI)) * 0.9 + 0.1 : 1;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.angle);
        ctx.scale(flipScaleX, 1);

        // Elevated drop shadow (deeper when edges curl)
        const shadowOff = 3 + p.curlAmount * 4 + p.flipAnim * 8;
        ctx.fillStyle = 'rgba(12, 5, 2, 0.45)';
        drawCutShape(ctx, spec.shape, pw, ph, shadowOff * 0.4, shadowOff);

        // Base surface color interpolating raw -> cooked -> seared -> char
        let baseCol = lerpHex(spec.colors.raw, spec.colors.cooked, Math.min(1, topMaillard * 1.45 + (p.coreTemp - 30) / 55));
        if (topMaillard > 0.35) {
          baseCol = lerpHex(baseCol, spec.colors.seared, (topMaillard - 0.35) / 0.65);
        }
        if (topChar > 0.12) {
          baseCol = lerpHex(baseCol, spec.colors.char, Math.min(1, (topChar - 0.12) / 0.72));
        }

        ctx.save();
        drawCutShapePath(ctx, spec.shape, pw, ph);
        ctx.clip();

        ctx.fillStyle = baseCol;
        ctx.fillRect(-pw - 2, -ph - 2, pw * 2 + 4, ph * 2 + 4);

        // Cut-specific painterly details
        if (p.cutId === 'kalbi' || p.cutId === 'wagyu') {
          ctx.strokeStyle = lerpHex(spec.colors.fat, '#caa17d', topMaillard * 0.65);
          ctx.globalAlpha = 0.78 - topChar * 0.5;
          ctx.lineWidth = p.cutId === 'wagyu' ? 2.2 : 3.4;
          for (let k = -2; k <= 2; k++) {
            ctx.beginPath();
            ctx.moveTo(k * pw * 0.36 - pw * 0.25, ph);
            ctx.lineTo(k * pw * 0.36 + pw * 0.25, -ph);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else if (p.cutId === 'butabara') {
          ctx.fillStyle = lerpHex(spec.colors.fat, '#b57b4a', topMaillard * 0.7);
          ctx.globalAlpha = 0.85 - topChar * 0.5;
          ctx.fillRect(-pw, -ph * 0.62, pw * 2, ph * 0.34);
          ctx.fillRect(-pw, ph * 0.18, pw * 2, ph * 0.32);
          ctx.globalAlpha = 1;
        } else if (p.cutId === 'gyutan') {
          ctx.strokeStyle = lerpHex(spec.colors.fat, '#b88a74', topMaillard * 0.55);
          ctx.lineWidth = 2.5;
          ctx.globalAlpha = 0.55 - topChar * 0.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, pw * 0.52, ph * 0.48, 0.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (p.cutId === 'horumon') {
          if (p.sideDown === 'A') {
            // Puffy fat cushion on top when skin-side down
            ctx.fillStyle = lerpHex(spec.colors.fat, '#cc9554', topMaillard * 0.6);
            ctx.beginPath();
            ctx.ellipse(0, 0, pw * 0.72, ph * 0.68, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (p.cutId === 'negi') {
          ctx.fillStyle = lerpHex(spec.colors.fat, '#a48d4f', topMaillard * 0.4);
          ctx.beginPath();
          ctx.ellipse(0, 0, pw * 0.78, ph * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = spec.colors.rawDeep;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 0, pw * 0.46, ph * 0.28, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.cutId === 'shiitake') {
          if (p.sideDown === 'A') {
            // Gill-up view with savory broth pooling inside cap!
            ctx.strokeStyle = 'rgba(235, 212, 180, 0.42)';
            ctx.lineWidth = 1.4;
            for (let g = 0; g < 16; g++) {
              const ga = (g / 16) * Math.PI * 2;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.lineTo(Math.cos(ga) * pw, Math.sin(ga) * ph);
              ctx.stroke();
            }
            if (p.brothPool > 0.08) {
              ctx.fillStyle = `rgba(255, 224, 150, ${0.22 + p.brothPool * 0.58})`;
              ctx.beginPath();
              ctx.arc(0, 0, pw * (0.28 + p.brothPool * 0.42), 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            // Cap-up X decorative cut
            ctx.strokeStyle = spec.colors.fat;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-pw * 0.42, -ph * 0.42);
            ctx.lineTo(pw * 0.42, ph * 0.42);
            ctx.moveTo(pw * 0.42, -ph * 0.42);
            ctx.lineTo(-pw * 0.42, ph * 0.42);
            ctx.stroke();
          }
        }

        // Crosshatch Maillard grill marks
        if (topMaillard > 0.24) {
          ctx.strokeStyle = `rgba(38, 18, 9, ${Math.min(0.85, (topMaillard - 0.2) * 0.9)})`;
          ctx.lineWidth = 2.6;
          for (let m = -2; m <= 2; m++) {
            ctx.beginPath();
            ctx.moveTo(m * pw * 0.45 - 8, -ph);
            ctx.lineTo(m * pw * 0.45 + 8, ph);
            ctx.stroke();
          }
        }

        // Carbonized char blotches
        if (topChar > 0.35) {
          ctx.fillStyle = `rgba(18, 12, 10, ${Math.min(0.8, (topChar - 0.3) * 0.95)})`;
          ctx.beginPath();
          ctx.ellipse(pw * 0.22, -ph * 0.12, pw * 0.45, ph * 0.45, 0.4, 0, Math.PI * 2);
          ctx.fill();
        }

        // Authentic red/clear meat juice SWEAT DROPLETS (visual flip cue!)
        if (p.sweatDroplets > 0.12 && !spec.noFlipBroth) {
          const dropCount = Math.min(8, Math.ceil(p.sweatDroplets * 8));
          const isPaleJuice = spec.category === 'pork' || spec.category === 'chicken';
          for (let d = 0; d < dropCount; d++) {
            const da = d * 2.1 + p.id.charCodeAt(p.id.length - 1);
            const dr = 0.2 + (d % 3) * 0.22;
            const dx = Math.cos(da) * pw * dr;
            const dy = Math.sin(da) * ph * dr;
            const size = 2.4 + p.sweatDroplets * 2.8 + 0.4 * Math.sin(t * 5 + d);
            ctx.fillStyle = isPaleJuice
              ? `rgba(255, 240, 215, ${0.45 + p.sweatDroplets * 0.4})`
              : `rgba(195, 32, 32, ${0.52 + p.sweatDroplets * 0.42})`;
            ctx.beginPath();
            ctx.arc(dx, dy, size, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
            ctx.beginPath();
            ctx.arc(dx - size * 0.3, dy - size * 0.3, size * 0.32, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Glossy tare glaze sheen
        if (spec.seasoning === 'tare') {
          ctx.fillStyle = 'rgba(255, 210, 145, 0.16)';
          ctx.beginPath();
          ctx.ellipse(-pw * 0.2, -ph * 0.25, pw * 0.55, ph * 0.24, -0.25, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();

        // Crisp border highlighting curl & edge browning
        drawCutShapePath(ctx, spec.shape, pw, ph);
        ctx.strokeStyle = lerpHex(spec.colors.rawDeep, '#26140c', Math.min(1, topMaillard * 0.7 + topChar * 0.6));
        ctx.lineWidth = 1.8 + p.curlAmount * 1.4;
        ctx.stroke();

        ctx.restore();

        // Target doneness tag if required by wave
        if (p.targetDoneness) {
          ctx.save();
          ctx.font = '700 8px Plus Jakarta Sans, sans-serif';
          ctx.textAlign = 'center';
          const tagText = p.targetDoneness === 'medium_rare' ? 'MED-RARE' : p.targetDoneness.toUpperCase();
          ctx.fillStyle = 'rgba(20, 12, 8, 0.8)';
          ctx.fillRect(px - 26, py + ph + 2, 52, 12);
          ctx.fillStyle = '#f6d17a';
          ctx.fillText(tagText, px, py + ph + 11);
          ctx.restore();
        }

        // X-Ray Thermal Readout Chip (Academy / Practice / Sandbox only)
        if (toolRef.current.xrayOn) {
          const safe = spec.safeCoreTemp === null || p.coreTemp >= spec.safeCoreTemp;
          ctx.save();
          const chipY = py - Math.max(ph, 16) - 18;
          ctx.fillStyle = safe ? 'rgba(20, 12, 8, 0.88)' : 'rgba(115, 22, 18, 0.92)';
          ctx.strokeStyle = safe ? 'rgba(231, 181, 82, 0.65)' : '#ff9482';
          ctx.lineWidth = 1;
          roundRect(ctx, px - 36, chipY, 72, 16, 6);
          ctx.fill();
          ctx.stroke();

          ctx.font = '700 9px JetBrains Mono, monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fff8ee';
          ctx.fillText(`${Math.round(p.bottomTemp)}° / ${Math.round(p.coreTemp)}°`, px, chipY + 11);
          ctx.restore();
        }
      }

      // 7. Rising licking flames on top of flare-ups
      for (const f of flareUpsRef.current) {
        const fx = cx + f.x * radius;
        const fy = cy + f.y * radius;
        const fr = f.radius * radius * 0.52;
        ctx.save();
        for (let k = 0; k < 3; k++) {
          const ox = Math.sin(t * 14 + k * 2.1 + f.x * 5) * 6;
          const oy = Math.cos(t * 12 + k * 1.7) * 5 - 4;
          ctx.fillStyle = k === 0 ? 'rgba(255, 232, 108, 0.72)' : 'rgba(255, 118, 22, 0.62)';
          ctx.beginPath();
          ctx.arc(fx + ox, fy + oy, fr * (0.45 + k * 0.14), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 8. Smoke & Steam Puffs
      for (const s of smokeRef.current) {
        const sx = cx + s.x * radius;
        const sy = cy + s.y * radius;
        const ratio = s.life / s.maxLife;
        const shade = Math.round(240 - s.darkness * 175);
        ctx.fillStyle = `rgba(${shade}, ${shade - 4}, ${shade - 8}, ${(1 - ratio) * s.alpha})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.radius * radius * (1 + ratio * 1.2), 0, Math.PI * 2);
        ctx.fill();
      }

      // 9. Ghost Placement Preview (lifted finger offset)
      if (toolRef.current.selectedCut && hoverNormRef.current) {
        const spec = CUT_SPECS[toolRef.current.selectedCut];
        const gx = cx + hoverNormRef.current.x * radius;
        const gy = cy + hoverNormRef.current.y * radius;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(toolRef.current.placementAngle);
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = spec.colors.raw;
        ctx.strokeStyle = '#fff3d4';
        ctx.lineWidth = 2;
        drawCutShapePath(ctx, spec.shape, spec.halfW * radius, spec.halfH * radius);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Ice cursor reticle when Ice Cube tool is active
      if (toolRef.current.iceMode && hoverNormRef.current) {
        const ix = cx + hoverNormRef.current.x * radius;
        const iy = cy + hoverNormRef.current.y * radius;
        ctx.save();
        ctx.strokeStyle = 'rgba(110, 200, 236, 0.9)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(ix, iy, radius * 0.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore(); // unclip circular grill

      // 10. Floating feedback popups (outside clip so they stay legible)
      for (const fl of floatsRef.current) {
        const fx = cx + fl.x * radius;
        const fy = cy + fl.y * radius - (fl.life / fl.maxLife) * 34;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - fl.life / fl.maxLife);
        ctx.font = '800 13px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(18, 10, 6, 0.9)';
        ctx.strokeText(fl.text, fx, fy);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fx, fy);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    touchAnglesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Two-finger twist rotates placement angle smoothly
    if (touchAnglesRef.current.size === 2) {
      const pts = Array.from(touchAnglesRef.current.values());
      lastTwistAngleRef.current = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      return;
    }

    const pt = clientToNorm(e.clientX, e.clientY);
    const offsetY = e.pointerType === 'touch' ? -0.18 : 0; // lifted finger-offset for mobile touch
    const adjY = pt.y + (toolRef.current.selectedCut ? offsetY : 0);
    hoverNormRef.current = { x: pt.x, y: adjY };

    if (toolRef.current.iceMode) {
      onApplyIce(pt.x, pt.y);
      return;
    }

    if (toolRef.current.selectedCut) {
      dragRef.current = {
        pieceId: null,
        startX: pt.x,
        startY: adjY,
        curX: pt.x,
        curY: adjY,
        offsetY,
        moved: false,
        pointerId: e.pointerId,
        isPlacing: true,
      };
      return;
    }

    const hit = hitTestPiece(pt.x, pt.y, piecesRef.current);
    if (hit) {
      dragRef.current = {
        pieceId: hit.id,
        startX: pt.x,
        startY: pt.y,
        curX: pt.x,
        curY: pt.y,
        offsetY: 0,
        moved: false,
        pointerId: e.pointerId,
        isPlacing: false,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (touchAnglesRef.current.has(e.pointerId)) {
      touchAnglesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (touchAnglesRef.current.size === 2 && lastTwistAngleRef.current !== null) {
      const pts = Array.from(touchAnglesRef.current.values());
      const curAngle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      const delta = curAngle - lastTwistAngleRef.current;
      lastTwistAngleRef.current = curAngle;
      onRotatePlacement(delta);
      return;
    }

    const pt = clientToNorm(e.clientX, e.clientY);
    const drag = dragRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      const adjY = pt.y + (drag.isPlacing ? drag.offsetY : 0);
      hoverNormRef.current = { x: pt.x, y: adjY };
      if (Math.hypot(pt.x - drag.startX, adjY - drag.startY) > 0.06) {
        drag.moved = true;
      }
      drag.curX = pt.x;
      drag.curY = adjY;
      if (drag.pieceId && drag.moved) {
        onMovePiece(drag.pieceId, pt.x, pt.y);
      }
    } else {
      const offsetY = e.pointerType === 'touch' && toolRef.current.selectedCut ? -0.18 : 0;
      hoverNormRef.current = { x: pt.x, y: pt.y + offsetY };
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    touchAnglesRef.current.delete(e.pointerId);
    if (touchAnglesRef.current.size < 2) {
      lastTwistAngleRef.current = null;
    }

    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;

    if (drag.isPlacing && toolRef.current.selectedCut) {
      if (Math.hypot(drag.curX, drag.curY) <= 1.05) {
        onPlaceCut(toolRef.current.selectedCut, drag.curX, drag.curY, toolRef.current.placementAngle);
      }
      return;
    }

    if (drag.pieceId) {
      if (!drag.moved) {
        // Quick tap flips the cut!
        onFlipPiece(drag.pieceId);
      } else if (drag.curY < -0.92) {
        // Dragging up past top edge serves onto the live 3-second Resting Plate!
        onServePiece(drag.pieceId);
      }
    }
  };

  return (
    <canvas
      ref={canvasRef}
      className="grill-canvas"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={() => {
        hoverNormRef.current = null;
      }}
    />
  );
};

function drawCutShapePath(ctx: CanvasRenderingContext2D, shape: 'circle' | 'rect', hw: number, hh: number) {
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
  } else {
    const r = Math.min(hw, hh) * 0.34;
    ctx.moveTo(-hw + r, -hh);
    ctx.lineTo(hw - r, -hh);
    ctx.quadraticCurveTo(hw, -hh, hw, -hh + r);
    ctx.lineTo(hw, hh - r);
    ctx.quadraticCurveTo(hw, hh, hw - r, hh);
    ctx.lineTo(-hw + r, hh);
    ctx.quadraticCurveTo(-hw, hh, -hw, hh - r);
    ctx.lineTo(-hw, -hh + r);
    ctx.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  }
  ctx.closePath();
}

function drawCutShape(
  ctx: CanvasRenderingContext2D,
  shape: 'circle' | 'rect',
  hw: number,
  hh: number,
  ox: number,
  oy: number
) {
  ctx.save();
  ctx.translate(ox, oy);
  drawCutShapePath(ctx, shape, hw, hh);
  ctx.fill();
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
