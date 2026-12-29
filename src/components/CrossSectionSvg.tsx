import React from 'react';
import type { CrossSectionData } from '../engine/scoring';

interface Props {
  data: CrossSectionData;
}

export const CrossSectionSvg: React.FC<Props> = ({ data }) => {
  const h = 34;
  const topCrust = Math.max(2, (data.crustTopPct / 100) * h);
  const botCrust = Math.max(2, (data.crustBottomPct / 100) * h);
  const grey = Math.max(1.5, (data.greyBandPct / 100) * h * 0.45);

  const innerStart = topCrust;
  const innerEnd = h - botCrust;
  const coreStart = Math.min(h / 2 - 2, innerStart + grey);
  const coreEnd = Math.max(h / 2 + 2, innerEnd - grey);

  return (
    <svg viewBox="0 0 180 34" width="100%" height="34" style={{ borderRadius: 8, display: 'block' }} aria-label="Cooked meat cross-section">
      {/* Top seared crust */}
      <rect x="0" y="0" width="180" height={topCrust} fill={data.crustColorTop} />
      {/* Upper grey band */}
      <rect x="0" y={innerStart} width="180" height={Math.max(1, coreStart - innerStart)} fill="#9c8071" />
      {/* Core center */}
      <rect x="0" y={coreStart} width="180" height={Math.max(4, coreEnd - coreStart)} fill={data.coreColor} />
      {/* Lower grey band */}
      <rect x="0" y={coreEnd} width="180" height={Math.max(1, innerEnd - coreEnd)} fill="#9c8071" />
      {/* Bottom seared crust */}
      <rect x="0" y={innerEnd} width="180" height={botCrust} fill={data.crustColorBottom} />
      {/* Subtle fiber texture lines */}
      <line x1="28" y1={coreStart + 2} x2="36" y2={coreEnd - 2} stroke="rgba(255,255,255,0.18)" strokeWidth="1.2" />
      <line x1="74" y1={coreStart + 2} x2="82" y2={coreEnd - 2} stroke="rgba(255,255,255,0.18)" strokeWidth="1.2" />
      <line x1="126" y1={coreStart + 2} x2="134" y2={coreEnd - 2} stroke="rgba(255,255,255,0.18)" strokeWidth="1.2" />
      {/* Juiciness label overlay */}
      <text
        x="173"
        y="21"
        textAnchor="end"
        fontSize="10"
        fontWeight="700"
        fontFamily="JetBrains Mono, monospace"
        fill="#fff8ee"
        style={{ paintOrder: 'stroke', stroke: 'rgba(20,10,6,0.75)', strokeWidth: 3 }}
      >
        {data.juicinessPct}% juicy
      </text>
    </svg>
  );
};
