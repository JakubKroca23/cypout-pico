import React from 'react';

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
