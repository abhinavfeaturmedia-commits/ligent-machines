import React, { useId } from 'react';
import '../../styles/loader.css';

export interface LigentLoaderProps {
  /** Short message explaining what is currently loading */
  label?: string;
  /** 'fullscreen' for app startup / sign-in gate; 'panel' for in-workspace module switching */
  variant?: 'fullscreen' | 'panel';
  /** Show the "Ligent Machines" brand wordmark below the flame emblem */
  showBrandTitle?: boolean;
}

const FLAME_BLADE_PATH =
  'M21 8 C31 14 34 25 27 43 C21 41 15 41 10 45 C18 32 23 21 21 8 Z';
const FLAME_WAVE_PATH =
  'M6 54 C17 44 27 45 36 48 C45 51 52 46 57 38 C51 54 39 58 28 54 C19 51 12 52 6 54 Z';

/**
 * Branded "Igniting Flame L" loading view tailored to Ligent Machines'
 * Warm Porcelain, Flame Orange, and Mahogany identity.
 */
export const LigentLoader: React.FC<LigentLoaderProps> = ({
  label = 'Loading workspace...',
  variant = 'fullscreen',
  showBrandTitle = variant === 'fullscreen',
}) => {
  const uid = useId();
  const flameUpId = `lm-flame-up-${uid}`;
  const flameWaveId = `lm-flame-wave-${uid}`;
  const isFullscreen = variant === 'fullscreen';

  return (
    <div className={`lm-loader ${isFullscreen ? 'lm-loader-fullscreen' : 'lm-loader-panel'}`}>
      <div className="lm-loader-emblem" aria-hidden="true">
        <div className="lm-loader-halo" />
        <div className="lm-loader-badge">
          <svg
            viewBox="0 0 64 64"
            className="lm-loader-svg"
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              <linearGradient id={flameUpId} x1="0%" y1="100%" x2="80%" y2="0%">
                <stop offset="0%" stopColor="#ee1b04" />
                <stop offset="55%" stopColor="#fd6702" />
                <stop offset="100%" stopColor="#fda204" />
              </linearGradient>
              <linearGradient id={flameWaveId} x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" stopColor="#fda204" />
                <stop offset="55%" stopColor="#fd6702" />
                <stop offset="100%" stopColor="#ee1b04" />
              </linearGradient>
            </defs>

            {/* Torch-drawn outline layer (active when motion is allowed) */}
            <g
              className="lm-flame-outline"
              fill="none"
              stroke="#ee1b04"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path pathLength={100} d={FLAME_BLADE_PATH} />
              <path pathLength={100} d={FLAME_WAVE_PATH} />
            </g>

            {/* Full-color molten flame emblem layer */}
            <g className="lm-flame-fill" stroke="#c81604" strokeLinejoin="round">
              <path d={FLAME_BLADE_PATH} fill={`url(#${flameUpId})`} strokeWidth="1.2" />
              <path d={FLAME_WAVE_PATH} fill={`url(#${flameWaveId})`} strokeWidth="1.1" />
            </g>
          </svg>
        </div>
      </div>

      <div className="lm-loader-copy">
        {showBrandTitle && (
          <div className="lm-loader-title">
            Ligent <span>Machines</span>
          </div>
        )}
        <progress aria-label={label} className="lm-loader-progress" />
        <p className="lm-loader-label">{label}</p>
      </div>
    </div>
  );
};
