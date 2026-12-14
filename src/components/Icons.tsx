import React from 'react';
import type { ClassKey, WeaponKey } from '../game/types';

/**
 * Brand: OSTRAVA!!! Battlegrounds Píčo
 * OSTRAVA!!! = city spray shout; BATTLEGROUNDS = steel mode plate; Píčo!!! = tag.
 */
export const EchoZoneLogo: React.FC<{ className?: string }> = ({
  className = 'w-full max-w-[640px] h-auto',
}) => (
  <svg
    viewBox="0 0 760 150"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="OSTRAVA!!! Battlegrounds Píčo"
  >
    <defs>
      <linearGradient id="cyp-steel" x1="0" y1="50" x2="0" y2="120" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="18%" stopColor="#e2e8f0" />
        <stop offset="42%" stopColor="#94a3b8" />
        <stop offset="55%" stopColor="#f8fafc" />
        <stop offset="78%" stopColor="#475569" />
        <stop offset="100%" stopColor="#0f172a" />
      </linearGradient>

      <linearGradient id="cyp-ova-paint" x1="80" y1="10" x2="420" y2="70" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#e0f2fe" />
        <stop offset="25%" stopColor="#38bdf8" />
        <stop offset="55%" stopColor="#0ea5e9" />
        <stop offset="80%" stopColor="#0284c7" />
        <stop offset="100%" stopColor="#0c4a6e" />
      </linearGradient>

      <linearGradient id="cyp-plate" x1="60" y1="40" x2="520" y2="130" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#1e293b" stopOpacity="0.94" />
        <stop offset="48%" stopColor="#0f172a" stopOpacity="0.96" />
        <stop offset="100%" stopColor="#1a2230" stopOpacity="0.92" />
      </linearGradient>

      <linearGradient id="cyp-plate-edge" x1="72" y1="40" x2="510" y2="130" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.85" />
        <stop offset="50%" stopColor="#334155" stopOpacity="0.65" />
        <stop offset="100%" stopColor="#f97316" stopOpacity="0.6" />
      </linearGradient>

      <linearGradient id="cyp-crest-ring" x1="12" y1="14" x2="82" y2="92" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#e2e8f0" />
        <stop offset="45%" stopColor="#64748b" />
        <stop offset="100%" stopColor="#1e293b" />
      </linearGradient>

      <radialGradient id="cyp-forge-core" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#fb923c" stopOpacity="0.9" />
        <stop offset="55%" stopColor="#ea580c" stopOpacity="0.32" />
        <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
      </radialGradient>

      <linearGradient id="cyp-ember" x1="65" y1="132" x2="500" y2="132" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ea580c" stopOpacity="0" />
        <stop offset="30%" stopColor="#f97316" stopOpacity="0.88" />
        <stop offset="68%" stopColor="#fb923c" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.3" />
      </linearGradient>

      <linearGradient id="cyp-paint" x1="520" y1="20" x2="740" y2="110" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fee2e2" />
        <stop offset="18%" stopColor="#ff4545" />
        <stop offset="55%" stopColor="#dc2626" />
        <stop offset="100%" stopColor="#7f1d1d" />
      </linearGradient>

      <radialGradient id="cyp-spray-mist" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#ef4444" stopOpacity="0.34" />
        <stop offset="60%" stopColor="#b91c1c" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0" />
      </radialGradient>

      <radialGradient id="cyp-blue-mist" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.3" />
        <stop offset="55%" stopColor="#0284c7" stopOpacity="0.1" />
        <stop offset="100%" stopColor="#0c4a6e" stopOpacity="0" />
      </radialGradient>

      <pattern id="cyp-hazard" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
        <rect width="6" height="12" fill="#f59e0b" fillOpacity="0.85" />
        <rect x="6" width="6" height="12" fill="#0f172a" fillOpacity="0.95" />
      </pattern>

      <filter id="cyp-drop" x="-10%" y="-15%" width="120%" height="140%">
        <feDropShadow dx="0" dy="4" stdDeviation="4.5" floodColor="#020617" floodOpacity="0.82" />
      </filter>
      <filter id="cyp-paint-glow" x="-18%" y="-25%" width="136%" height="160%">
        <feGaussianBlur stdDeviation="3.4" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <filter id="cyp-blue-glow" x="-20%" y="-35%" width="145%" height="175%">
        <feGaussianBlur stdDeviation="2.4" result="b" />
        <feMerge>
          <feMergeNode in="b" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <filter id="cyp-soft" x="-15%" y="-15%" width="130%" height="145%">
        <feGaussianBlur stdDeviation="0.45" />
      </filter>
    </defs>

    <ellipse cx="280" cy="132" rx="230" ry="12" fill="url(#cyp-ember)" opacity="0.85" />

    {/* Armor plate under BATTLEGROUNDS */}
    <g filter="url(#cyp-drop)">
      <path
        d="M52 48 H500 L516 60 V118 L498 132 H64 L48 118 V60 Z"
        fill="url(#cyp-plate)"
        stroke="url(#cyp-plate-edge)"
        strokeWidth="1.6"
      />
      <path
        d="M58 54 H494 L507 64 V112 L492 126 H68 L54 114 V64 Z"
        stroke="rgba(148,163,184,0.2)"
        strokeWidth="1"
        fill="none"
      />
      <path d="M130 49 H170 L130 131 H90 Z" fill="rgba(248,250,252,0.035)" />
      <path d="M300 49 H325 L285 131 H260 Z" fill="rgba(56,189,248,0.045)" />
      <path d="M84 125 H492 L486 131 H90 Z" fill="url(#cyp-hazard)" opacity="0.9" />
      {[
        [493, 57],
        [503, 68],
        [493, 114],
        [84, 58],
      ].map(([bx, by], idx) => (
        <g key={idx}>
          <circle cx={bx} cy={by} r="3.2" fill="#0f172a" stroke="#64748b" strokeWidth="0.9" />
          <circle cx={bx} cy={by} r="1.4" fill="#475569" />
          <circle cx={bx - 0.6} cy={by - 0.6} r="0.55" fill="#e2e8f0" />
        </g>
      ))}
    </g>

    {/* Hex crest */}
    <g filter="url(#cyp-drop)">
      <polygon
        points="46,8 82,28 82,74 46,96 10,74 10,28"
        fill="#0b1220"
        stroke="url(#cyp-crest-ring)"
        strokeWidth="2.4"
      />
      <polygon
        points="46,14 76,31 76,71 46,90 16,71 16,31"
        fill="#111c2d"
        stroke="rgba(249,115,22,0.45)"
        strokeWidth="1"
      />
      <circle cx="46" cy="52" r="24" fill="url(#cyp-forge-core)" />
      <circle cx="46" cy="52" r="19" stroke="rgba(56,189,248,0.45)" strokeWidth="1.1" strokeDasharray="7 4" />
      <g stroke="#e2e8f0" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M31 67 L61 37" />
        <path d="M61 67 L31 37" />
        <path d="M51 32 C58 33 63 38 64 45" stroke="#fb923c" strokeWidth="2.5" />
        <path d="M41 32 C34 33 29 38 28 45" stroke="#fb923c" strokeWidth="2.5" />
      </g>
      <circle cx="46" cy="52" r="4.5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
      <circle cx="46" cy="52" r="1.6" fill="#fb923c" />
      <path d="M46 18 V24 M46 80 V86 M22 52 H28 M64 52 H70" stroke="#38bdf8" strokeWidth="1.2" opacity="0.8" />
    </g>

    {/* OSTRAVA!!! — city spray shout */}
    <ellipse cx="250" cy="36" rx="170" ry="26" fill="url(#cyp-blue-mist)" />
    <g filter="url(#cyp-blue-glow)" transform="rotate(-6 250 40)">
      <text
        x="92"
        y="44"
        fill="#0c4a6e"
        fontFamily="'Permanent Marker', 'Chakra Petch', cursive"
        fontSize="42"
        letterSpacing="1"
        transform="translate(1.6 1.6)"
        opacity="0.72"
      >
        OSTRAVA!!!
      </text>
      <text
        x="90"
        y="42"
        fill="url(#cyp-ova-paint)"
        fontFamily="'Permanent Marker', 'Chakra Petch', cursive"
        fontSize="42"
        letterSpacing="1"
        stroke="#082f49"
        strokeWidth="1"
        paintOrder="stroke fill"
      >
        OSTRAVA!!!
      </text>
    </g>

    {/* BATTLEGROUNDS — thick steel mode plate */}
    <g>
      <text
        x="90"
        y="108"
        fill="#020617"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontSize="40"
        letterSpacing="1.2"
        transform="translate(2.8 3)"
        opacity="0.95"
      >
        BATTLEGROUNDS
      </text>
      <text
        x="90"
        y="108"
        fill="#1e293b"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontSize="40"
        letterSpacing="1.2"
        transform="translate(1.3 1.5)"
      >
        BATTLEGROUNDS
      </text>
      <text
        x="90"
        y="108"
        fill="url(#cyp-steel)"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontSize="40"
        letterSpacing="1.2"
        stroke="#020617"
        strokeWidth="2.2"
        paintOrder="stroke fill"
      >
        BATTLEGROUNDS
      </text>
      <path
        d="M96 112 H480"
        stroke="#f97316"
        strokeWidth="1.2"
        strokeDasharray="14 6 24 5"
        opacity="0.55"
      />
      <path
        d="M120 78 L160 74 M200 92 L250 86 M300 76 L360 80 M400 94 L460 88"
        stroke="rgba(15,23,42,0.45)"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <path
        d="M140 98 L190 94 M280 84 L340 80"
        stroke="rgba(248,250,252,0.3)"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </g>

    {/* Píčo!!! */}
    <ellipse cx="620" cy="70" rx="110" ry="40" fill="url(#cyp-spray-mist)" />
    <g filter="url(#cyp-paint-glow)">
      <text
        x="538"
        y="86"
        fill="#450a0a"
        fontFamily="'Permanent Marker', 'Chakra Petch', cursive"
        fontSize="52"
        letterSpacing="0.5"
        transform="rotate(-5.5 600 70)"
        opacity="0.78"
      >
        Píčo
      </text>
      <text
        x="535"
        y="83"
        fill="url(#cyp-paint)"
        fontFamily="'Permanent Marker', 'Chakra Petch', cursive"
        fontSize="52"
        letterSpacing="0.5"
        transform="rotate(-5.5 600 70)"
        stroke="#450a0a"
        strokeWidth="1.4"
        paintOrder="stroke fill"
      >
        Píčo
      </text>
    </g>

    <g fill="#dc2626" filter="url(#cyp-soft)" opacity="0.92">
      <path d="M552 90 c0 0 .7 14 1.1 24 .2 2.4-1.3 3-2 1-.7-2-.4-15-.4-15l1.3-10z" />
      <path d="M590 92 c.2 8 .6 18 1 25 .2 2.5-1.4 3.1-2.2 0.9-.7-2.1-.4-16-.4-16l1.6-10z" />
      <path d="M640 86 c.1 6 .4 13 .7 18 .2 2-1.1 2.5-1.7 0.7-.5-1.6-.3-11-.3-11l1.3-7.7z" />
      <circle cx="553" cy="118" r="2" fill="#b91c1c" />
      <circle cx="591" cy="122" r="2.1" fill="#991b1b" />
      <circle cx="548" cy="38" r="2" fill="#ef4444" opacity="0.7" />
      <circle cx="710" cy="36" r="2.2" fill="#ef4444" opacity="0.75" />
      <circle cx="700" cy="84" r="1.6" fill="#b91c1c" opacity="0.7" />
    </g>

    <g>
      <circle cx="100" cy="140" r="1.3" fill="#fb923c" opacity="0.85" />
      <circle cx="180" cy="144" r="1.1" fill="#f97316" opacity="0.7" />
      <circle cx="280" cy="138" r="1.2" fill="#fde047" opacity="0.75" />
      <circle cx="380" cy="142" r="1.0" fill="#38bdf8" opacity="0.7" />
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
    case 'fists':
      return (
        <svg viewBox="0 0 80 28" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
          <path d="M28 19v-7a2.5 2.5 0 015 0v3m0-4.5a2.5 2.5 0 015 0v4.5m0-4a2.5 2.5 0 015 0v4m0-2.5a2.5 2.5 0 015 0v5.5c0 4.5-3 7.5-8 7.5h-4c-4.5 0-8-3-8-7.5v-1z" strokeLinecap="round" strokeLinejoin="round" />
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
          <circle cx="12" cy="8" r="3.2" />
          <path d="M7.5 20c1.2-3.2 2.8-4.8 4.5-4.8S15.3 16.8 16.5 20" strokeLinecap="round" />
          <path d="M9.2 11.2c-2.4.6-3.8 2.2-4.2 4.2M14.8 11.2c2.4.6 3.8 2.2 4.2 4.2" strokeLinecap="round" />
          <circle cx="8.2" cy="14.2" r="1.1" />
          <circle cx="15.8" cy="14.2" r="1.1" />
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

/** ADS / optic zoom glyph. */
export const AdsIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="4.5" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round" />
  </svg>
);

export const MeleeIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
    <path d="M14.5 3.5l6 6-9.2 9.2c-.4.4-1 .6-1.6.5l-3.4-.5.5-3.4c.1-.6.3-1.2.7-1.6L14.5 3.5z" strokeLinejoin="round" />
    <path d="M13.2 5.8l5 5" strokeLinecap="round" />
    <path d="M4.2 19.8l2.4-2.4" strokeLinecap="round" />
  </svg>
);

export const ShieldIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
    <path d="M12 3l7 3v5.5c0 4.2-2.7 7.4-7 9.5-4.3-2.1-7-5.3-7-9.5V6l7-3z" />
    <path d="M9.5 12.2l1.8 1.8 3.4-3.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Distinct ability / ultimate glyph (not a shield — that read as heal). */
export const AbilityIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
    <path d="M13 2L6 13h5l-1 9 8-12h-5l0-8z" strokeLinejoin="round" strokeLinecap="round" />
  </svg>
);
