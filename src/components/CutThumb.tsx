import React from 'react';
import { CUT_SPECS, type CutId } from '../engine/cuts';

export const CutThumb: React.FC<{ cutId: CutId }> = ({ cutId }) => {
  const spec = CUT_SPECS[cutId];
  return (
    <svg viewBox="0 0 48 32" width="46" height="30" aria-hidden="true">
      {spec.shape === 'circle' ? (
        <>
          <ellipse cx="24" cy="16" rx="16" ry="13" fill={spec.colors.raw} stroke={spec.colors.rawDeep} strokeWidth="2" />
          {cutId === 'gyutan' && (
            <ellipse cx="24" cy="16" rx="8" ry="6" fill="none" stroke={spec.colors.fat} strokeWidth="2" opacity="0.7" />
          )}
          {cutId === 'shiitake' && (
            <>
              <line x1="17" y1="10" x2="31" y2="22" stroke={spec.colors.fat} strokeWidth="2.6" strokeLinecap="round" />
              <line x1="31" y1="10" x2="17" y2="22" stroke={spec.colors.fat} strokeWidth="2.6" strokeLinecap="round" />
            </>
          )}
          {cutId === 'horumon' && (
            <ellipse cx="24" cy="16" rx="11" ry="8" fill={spec.colors.fat} opacity="0.85" />
          )}
        </>
      ) : (
        <>
          <rect
            x="5"
            y="6"
            width="38"
            height="20"
            rx="5"
            fill={spec.colors.raw}
            stroke={spec.colors.rawDeep}
            strokeWidth="2"
          />
          {cutId === 'kalbi' || cutId === 'wagyu' ? (
            <>
              <path d="M10 24 L18 8 M21 24 L29 8 M32 24 L38 11" stroke={spec.colors.fat} strokeWidth="2.2" opacity="0.82" />
            </>
          ) : null}
          {cutId === 'butabara' && (
            <>
              <rect x="6" y="10" width="36" height="4" fill={spec.colors.fat} opacity="0.88" />
              <rect x="6" y="18" width="36" height="3.5" fill={spec.colors.fat} opacity="0.85" />
            </>
          )}
          {cutId === 'negi' && (
            <ellipse cx="24" cy="16" rx="14" ry="6" fill={spec.colors.fat} stroke={spec.colors.rawDeep} strokeWidth="2" />
          )}
        </>
      )}
    </svg>
  );
};
