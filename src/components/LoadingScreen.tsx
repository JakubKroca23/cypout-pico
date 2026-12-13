import React from 'react';

interface LoadingScreenProps {
  /** Optional status line under NAČÍTÁNÍ */
  detail?: string;
}

/**
 * Full-screen tactical loading overlay — storm/radar motif matching the dark UI.
 * Purely visual; parent controls when it mounts/unmounts so it never blocks gameplay.
 */
export const LoadingScreen: React.FC<LoadingScreenProps> = ({ detail = 'ŠICHTOVÁNÍ ARÉNY' }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center pointer-events-auto"
      style={{
        background:
          'radial-gradient(ellipse at 50% 42%, rgba(14, 28, 44, 0.97) 0%, rgba(7, 11, 16, 0.98) 55%, #070b10 100%)',
      }}
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-testid="loading-screen"
    >
      {/* Soft storm glow */}
      <div
        className="absolute inset-0 pointer-events-none opacity-40"
        style={{
          background:
            'radial-gradient(circle at 50% 38%, rgba(239, 68, 68, 0.18) 0%, transparent 42%), radial-gradient(circle at 62% 55%, rgba(56, 189, 248, 0.12) 0%, transparent 38%)',
        }}
      />

      <div className="relative flex flex-col items-center gap-5 px-6">
        {/* Radar / storm sweep dial */}
        <div className="ez-radar" aria-hidden="true">
          <div className="ez-radar-ring ez-radar-ring--outer" />
          <div className="ez-radar-ring ez-radar-ring--mid" />
          <div className="ez-radar-ring ez-radar-ring--inner" />
          <div className="ez-radar-crosshair" />
          <div className="ez-radar-sweep" />
          <div className="ez-radar-blip ez-radar-blip--a" />
          <div className="ez-radar-blip ez-radar-blip--b" />
          <div className="ez-radar-core" />
        </div>

        <div className="flex flex-col items-center gap-1.5 text-center">
          <p className="font-display font-bold text-lg sm:text-xl tracking-[0.28em] text-slate-100 uppercase">
            ČEKEJ PIČO
          </p>
          <p className="font-mono-num text-[11px] sm:text-xs tracking-[0.22em] text-sky-300/80 uppercase">
            {detail}
          </p>
          <div className="mt-2 flex items-center gap-1" aria-hidden="true">
            <span className="ez-load-dot" />
            <span className="ez-load-dot ez-load-dot--2" />
            <span className="ez-load-dot ez-load-dot--3" />
          </div>
        </div>
      </div>
    </div>
  );
};
