import React from 'react';
import type { ClassKey, WeaponKey } from '../game/types';

/** Wordmark: rusted industrial CYPOUT + spray-paint Píčo! (inspired by Ostrava splash, native SVG). */
export const EchoZoneLogo: React.FC<{ className?: string }> = ({
  className = 'w-full max-w-[480px] h-auto',
}) => (
  <svg
    viewBox="0 0 520 118"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="CYPOUT: Píčo!"
  >
    <defs>
      <linearGradient id="cyp-steel" x1="0" y1="8" x2="0" y2="72" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#f1f5f9" />
        <stop offset="38%" stopColor="#94a3b8" />
        <stop offset="62%" stopColor="#64748b" />
        <stop offset="100%" stopColor="#334155" />
      </linearGradient>
      <linearGradient id="cyp-steel-edge" x1="0" y1="8" x2="0" y2="72" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#e2e8f0" />
        <stop offset="100%" stopColor="#1e293b" />
      </linearGradient>
      <linearGradient id="cyp-ember" x1="40" y1="78" x2="280" y2="78" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ea580c" stopOpacity="0" />
        <stop offset="35%" stopColor="#f97316" stopOpacity="0.85" />
        <stop offset="70%" stopColor="#fb923c" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.25" />
      </linearGradient>
      <linearGradient id="cyp-paint" x1="268" y1="20" x2="500" y2="90" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fecaca" />
        <stop offset="22%" stopColor="#ef4444" />
        <stop offset="55%" stopColor="#dc2626" />
        <stop offset="100%" stopColor="#991b1b" />
      </linearGradient>
      <filter id="cyp-metal-bevel" x="-8%" y="-20%" width="116%" height="150%">
        <feGaussianBlur in="SourceAlpha" stdDeviation="0.6" result="blur" />
        <feOffset dy="1.2" result="off" />
        <feComposite in="SourceGraphic" in2="off" operator="over" />
      </filter>
      <filter id="cyp-glow" x="-20%" y="-40%" width="140%" height="200%">
        <feGaussianBlur stdDeviation="3.2" result="g" />
        <feMerge>
          <feMergeNode in="g" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <filter id="cyp-drip-soft" x="-10%" y="-10%" width="120%" height="140%">
        <feGaussianBlur stdDeviation="0.35" />
      </filter>
    </defs>

    {/* Ember underglow under metal word */}
    <ellipse cx="155" cy="78" rx="148" ry="10" fill="url(#cyp-ember)" opacity="0.9" />

    {/* Industrial CYPOUT: */}
    <g filter="url(#cyp-metal-bevel)">
      <text
        x="4"
        y="62"
        fill="url(#cyp-steel-edge)"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontSize="54"
        letterSpacing="3.5"
        opacity="0.55"
        transform="translate(1.5 2)"
      >
        CYPOUT:
      </text>
      <text
        x="4"
        y="62"
        fill="url(#cyp-steel)"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontSize="54"
        letterSpacing="3.5"
        stroke="#0f172a"
        strokeWidth="1.1"
        paintOrder="stroke fill"
      >
        CYPOUT:
      </text>
      {/* Scratches / wear */}
      <path
        d="M18 38h22M48 48h16M92 36h28M140 50h18M178 40h24"
        stroke="rgba(15,23,42,0.35)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M28 52h14M110 44h20M160 54h12"
        stroke="rgba(248,250,252,0.22)"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
      {/* Rivets */}
      {[
        [14, 28],
        [52, 28],
        [92, 28],
        [132, 28],
        [172, 28],
        [214, 28],
        [14, 64],
        [52, 64],
        [92, 64],
        [132, 64],
        [172, 64],
        [214, 64],
      ].map(([cx, cy], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r="2.15" fill="#475569" stroke="#94a3b8" strokeWidth="0.6" />
          <circle cx={cx - 0.4} cy={cy - 0.45} r="0.55" fill="rgba(248,250,252,0.55)" />
        </g>
      ))}
    </g>

    {/* Graffiti Píčo! */}
    <g filter="url(#cyp-glow)">
      <text
        x="268"
        y="68"
        fill="#7f1d1d"
        fontFamily="'Permanent Marker', 'Chakra Petch', cursive"
        fontSize="58"
        letterSpacing="1"
        transform="rotate(-3 340 55)"
        opacity="0.55"
      >
        Píčo!
      </text>
      <text
        x="266"
        y="66"
        fill="url(#cyp-paint)"
        fontFamily="'Permanent Marker', 'Chakra Petch', cursive"
        fontSize="58"
        letterSpacing="1"
        transform="rotate(-3 340 55)"
        stroke="#450a0a"
        strokeWidth="0.8"
        paintOrder="stroke fill"
      >
        Píčo!
      </text>
    </g>

    {/* Paint drips under Píčo */}
    <g fill="#b91c1c" filter="url(#cyp-drip-soft)" opacity="0.92">
      <path d="M292 78c0 0 .6 14 1.2 22 .2 2.4-1.4 3.2-2.2 1.2-.9-2.2-.4-14.5-.4-14.5l1.4-8.7z" />
      <path d="M318 82c.2 8 .8 18 1.1 24 .2 2.8-1.6 3.4-2.4 1-.9-2.4-.5-16-.5-16l1.8-9z" />
      <path d="M355 80c.1 6 .5 14 .9 19 .3 2.2-1.2 2.8-2 0.8-.7-1.8-.4-12-.4-12l1.5-7.8z" />
      <path d="M392 84c.15 10 .7 20 1 26 .2 2.6-1.5 3.2-2.3 0.9-.8-2.2-.5-17-.5-17l1.8-9.9z" />
      <path d="M428 78c.1 5 .4 12 .7 16 .2 1.8-1 2.4-1.7 0.6-.6-1.5-.3-10-.3-10l1.3-6.6z" />
      <circle cx="293" cy="102" r="1.6" fill="#991b1b" />
      <circle cx="319" cy="108" r="1.8" fill="#991b1b" />
      <circle cx="393" cy="112" r="2" fill="#7f1d1d" />
    </g>

    {/* Tiny rising sparks */}
    <g fill="#fb923c" opacity="0.75">
      <circle cx="42" cy="92" r="1.2" />
      <circle cx="78" cy="98" r="0.9" />
      <circle cx="118" cy="88" r="1.1" />
      <circle cx="168" cy="96" r="0.85" />
      <circle cx="210" cy="90" r="1" />
      <circle cx="248" cy="100" r="0.7" fill="#f97316" />
    </g>
  </svg>
);

export const WeaponSilhouette: React.FC<{ weapon: WeaponKey; className?: string }> = ({
  weapon,
  className = 'w-14 h-5',
}) => {
  switch (weapon) {
    case 'm4a1':
      return (
        <svg viewBox="0 0 80 28" fill="currentColor" className={className} aria-hidden="true">
          <path d="M4 11h11l3-3h26v2h8v-1h4v2h18v3H56v1h-4v-1h-9v2l3 9h-5l-4-9h-6l-2 7h-4l2-7h-7l-4 5H4v-9zm19-5h14v2H23V6z" />
        </svg>
      );
    case 'ak74':
      return (
        <svg viewBox="0 0 80 28" fill="currentColor" className={className} aria-hidden="true">
          <path d="M4 12l12-2 4-2h22v2h13v1h20v3H54v2H43l4 10h-5l-5-10h-7l-3 7h-4l2-7h-7l-5 6H4v-8z" />
        </svg>
      );
    case 'shotgun':
      return (
        <svg viewBox="0 0 80 28" fill="currentColor" className={className} aria-hidden="true">
          <path d="M4 14l14-4h20v-1h38v3H58v2H44v-1H32l-4 5h-5l3-5h-7l-6 7H4v-6z" />
        </svg>
      );
    case 'smg':
      return (
        <svg viewBox="0 0 80 28" fill="currentColor" className={className} aria-hidden="true">
          <path d="M10 10h12l2-2h22v2h22v4H46v2h-6l-2 10h-5l2-10h-7l-3 7h-4l2-7h-6l-3 4h-4v-10z" />
        </svg>
      );
    case 'dmr':
      return (
        <svg viewBox="0 0 80 28" fill="currentColor" className={className} aria-hidden="true">
          <path d="M3 12h15l3-2h24v1h32v3H46v2h-7l-1 7h-5l1-7h-8l-3 7h-4l2-7h-7l-4 5H3v-9zm22-7h16v3H25V5z" />
        </svg>
      );
    case 'm249':
      return (
        <svg viewBox="0 0 80 28" fill="currentColor" className={className} aria-hidden="true">
          <path d="M4 11h12l2-3h29v2h29v3H57v2H46v9H33v-9h-6l-3 7h-4l2-7h-6l-4 5H4v-9z" />
        </svg>
      );
    case 'rpg':
      return (
        <svg viewBox="0 0 80 28" fill="currentColor" className={className} aria-hidden="true">
          <path d="M4 10l8 2h44l9-5 11 6-11 6-9-5H41v8h-4v-8h-9v6h-4v-6H12l-8 2v-6z" />
        </svg>
      );
    case 'g18':
    default:
      return (
        <svg viewBox="0 0 80 28" fill="currentColor" className={className} aria-hidden="true">
          <path d="M22 8h34v6H42l-4 11h-7l4-11H22V8z" />
        </svg>
      );
  }
};

export const ClassIcon: React.FC<{ classKey: ClassKey; className?: string }> = ({
  classKey,
  className = 'w-5 h-5',
}) => {
  switch (classKey) {
    case 'assault':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <path d="M12 2.5L4.5 5.8v5.8c0 5 3.2 8.7 7.5 9.9 4.3-1.2 7.5-4.9 7.5-9.9V5.8L12 2.5z" />
          <path d="M12 7v9M8.5 11.5h7" strokeLinecap="round" />
        </svg>
      );
    case 'medic':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M12 8v8M8 12h8" strokeLinecap="round" />
        </svg>
      );
    case 'tank':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="3.5" />
          <circle cx="12" cy="12" r="7.5" strokeDasharray="4 3" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round" />
        </svg>
      );
    case 'sniper':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="6.5" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" />
          <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" strokeLinecap="round" />
        </svg>
      );
  }
};

export const GrenadeIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden="true">
    <path d="M9 4h5l2 2M11 4v2.5" strokeLinecap="round" strokeLinejoin="round" />
    <ellipse cx="11.5" cy="14" rx="5.5" ry="6.5" />
    <path d="M6.5 12h10M6.5 16h10M11.5 7.8v12.4" strokeWidth="1.3" />
  </svg>
);

export const MedkitIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
    <path d="M8.5 6.5V5a1.5 1.5 0 011.5-1.5h4A1.5 1.5 0 0115.5 5v1.5" />
    <rect x="3.5" y="6.5" width="17" height="13.5" rx="2" />
    <path d="M12 10v6.5M8.75 13.25h6.5" strokeLinecap="round" />
  </svg>
);

export const ReloadIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
    <path d="M20 12a8 8 0 10-2.3 5.6" strokeLinecap="round" />
    <path d="M20 5v6h-6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const FireBurstIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M17.5 4.5l-6.2 6.2 2.4 2.4 6.2-6.2c.6-.6.7-1.6.1-2.2l-.3-.3c-.6-.6-1.6-.5-2.2.1zM9.8 12.2l-5.3 5.3 2 2 5.3-5.3-2-2zM7 5l2.5 2.5L8 9 5.5 6.5 7 5zm10.5 10.5L20 18l-1.5 1.5-2.5-2.5 1.5-1.5z" />
  </svg>
);

export const SquadAvatar: React.FC<{ downed?: boolean; alive?: boolean; className?: string }> = ({
  downed,
  alive = true,
  className = 'w-6 h-6',
}) => (
  <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    <rect
      x="1"
      y="1"
      width="26"
      height="26"
      rx="3"
      fill={!alive ? 'rgba(30,41,59,0.75)' : downed ? 'rgba(127,29,29,0.75)' : 'rgba(15,28,42,0.9)'}
      stroke={!alive ? '#475569' : downed ? '#f87171' : '#38bdf8'}
      strokeWidth="1.2"
    />
    {/* Helmet silhouette */}
    <path
      d="M7.5 13.5c0-3.7 2.8-6.5 6.5-6.5s6.5 2.8 6.5 6.5v1.5H7.5v-1.5z"
      fill={!alive ? '#64748b' : downed ? '#fca5a5' : '#4d6146'}
    />
    {/* Visor */}
    <rect
      x="9.5"
      y="13"
      width="9"
      height="2.4"
      rx="1"
      fill={!alive ? '#334155' : downed ? '#ef4444' : '#38bdf8'}
    />
    {/* Shoulders */}
    <path
      d="M5.5 23.5c1.2-3.4 4.2-5 8.5-5s7.3 1.6 8.5 5"
      fill={!alive ? '#475569' : downed ? '#991b1b' : '#364531'}
    />
  </svg>
);

export const PauseIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </svg>
);

export const SoundOnIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
    <path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor" stroke="none" />
    <path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13" strokeLinecap="round" />
  </svg>
);

export const SoundOffIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
    <path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor" stroke="none" />
    <path d="M22 9l-6 6M16 9l6 6" strokeLinecap="round" />
  </svg>
);

export const AutoFireIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="7" />
    <circle cx="12" cy="12" r="2" fill="currentColor" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round" />
  </svg>
);

export const MeleeIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
    <path d="M5 19L14.5 9.5" strokeLinecap="round" />
    <path d="M13.2 8.2l2.6-2.6 2.6 2.6-2.6 2.6-2.6-2.6z" />
    <path d="M19 5L9.5 14.5" strokeLinecap="round" />
    <path d="M8.2 13.2l-2.6 2.6 2.6 2.6 2.6-2.6-2.6-2.6z" />
  </svg>
);

export const ShieldIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
    <path d="M12 3l7 3v5.5c0 4.2-2.7 7.4-7 9.5-4.3-2.1-7-5.3-7-9.5V6l7-3z" />
    <path d="M9.5 12.2l1.8 1.8 3.4-3.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
