import React from 'react';

/** Shown when the device/window is portrait — game is landscape-only. */
export const RotateLandscapeOverlay: React.FC = () => (
  <div
    className="ez-rotate-overlay"
    role="dialog"
    aria-modal="true"
    aria-label="Otočte zařízení na šířku"
  >
    <div className="ez-rotate-overlay__card">
      <div className="ez-rotate-overlay__phone" aria-hidden="true">
        <span className="ez-rotate-overlay__arrow" />
      </div>
      <p className="font-display font-bold text-sm tracking-[0.18em] uppercase text-slate-100">
        Otočte na šířku
      </p>
      <p className="text-[11px] text-slate-400 max-w-[220px] text-center leading-snug">
        Echo Zone Storm Ops běží pouze v landscape režimu.
      </p>
    </div>
  </div>
);
