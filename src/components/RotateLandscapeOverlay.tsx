import React from 'react';

/** Full-screen portrait blocker with a large animated rotate-to-landscape pictogram. */
export const RotateLandscapeOverlay: React.FC = () => (
  <div
    className="ez-rotate-overlay"
    role="dialog"
    aria-modal="true"
    aria-label="Otoč telefon na šířku"
  >
    <div className="ez-rotate-overlay__card">
      {/* Large animated rotate-to-landscape SVG pictogram */}
      <div className="relative flex items-center justify-center w-52 h-52" aria-hidden="true">
        {/* Soft cyan-orange radial halo */}
        <div
          className="absolute inset-0 rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(56, 189, 248, 0.22) 0%, rgba(249, 115, 22, 0.08) 48%, transparent 72%)',
          }}
        />

        {/* Curved rotation arrows around the phone */}
        <svg viewBox="0 0 220 220" className="w-52 h-52" fill="none">
          {/* Outer dashed guide ring */}
          <circle
            cx="110"
            cy="110"
            r="92"
            stroke="rgba(148, 186, 224, 0.2)"
            strokeWidth="2"
            strokeDasharray="8 8"
          />

          {/* Top-right clockwise rotation arc arrow */}
          <path
            d="M118 22 A88 88 0 0 1 196 96"
            stroke="#38bdf8"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M182 88 L197 100 L205 82"
            stroke="#38bdf8"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Bottom-left matching clockwise arc arrow */}
          <path
            d="M102 198 A88 88 0 0 1 24 124"
            stroke="#fb923c"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M38 132 L23 120 L15 138"
            stroke="#fb923c"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Animated phone rotating from portrait to landscape */}
          <g className="ez-rotate-overlay__phone-svg">
            {/* Phone body */}
            <rect
              x="76"
              y="46"
              width="68"
              height="128"
              rx="14"
              fill="#0b1322"
              stroke="#e2e8f0"
              strokeWidth="4.5"
            />
            {/* Screen inner frame */}
            <rect
              x="83"
              y="54"
              width="54"
              height="112"
              rx="8"
              fill="rgba(14, 165, 233, 0.14)"
              stroke="rgba(56, 189, 248, 0.45)"
              strokeWidth="1.5"
            />
            {/* Dynamic Island / speaker notch */}
            <rect x="99" y="59" width="22" height="5" rx="2.5" fill="#38bdf8" opacity="0.85" />
            {/* Center tactical crosshair inside phone screen */}
            <circle cx="110" cy="110" r="14" stroke="#38bdf8" strokeWidth="2.4" opacity="0.9" />
            <circle cx="110" cy="110" r="3" fill="#fb923c" />
            <path
              d="M110 90 V98 M110 122 V130 M90 110 H98 M122 110 H130"
              stroke="#38bdf8"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {/* Home bar */}
            <rect x="98" y="160" width="24" height="3.5" rx="1.75" fill="rgba(226, 232, 240, 0.65)" />
          </g>
        </svg>
      </div>

      <p className="font-display font-bold text-xl tracking-[0.18em] uppercase text-slate-50 text-center">
        OTOČ MOBIL NA ŠÍŘKU
      </p>
      <p className="text-xs font-mono-num tracking-wider text-slate-300/85 max-w-[260px] text-center leading-relaxed">
        OSTRAVA!!! Battlegrounds Píčo běží jen v režimu na šířku.
      </p>
    </div>
  </div>
);
