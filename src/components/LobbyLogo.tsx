import React, { useEffect, useRef, useState } from 'react';
import {
  AVATAR_OPTIONS,
  computePlayerLevel,
  loadSelectedAvatar,
  saveSelectedAvatar,
  type AvatarId,
} from '../game/records';
import type { SavedRecords } from '../game/types';

const FALLBACK_RECORDS: SavedRecords = {
  games: 0,
  wins: 0,
  totalKills: 0,
  bestKills: 0,
  bestDamage: 0,
};

const AVATAR_EVENT = 'ova-bg-avatar-change';

/** Stylized tactical/Ostrava SVG avatar centered in a 100×100 coordinate box. */
const AvatarGraphic: React.FC<{ id: AvatarId }> = ({ id }) => {
  switch (id) {
    case 'hornik':
      return (
        <g>
          {/* Shoulders / work jacket */}
          <path d="M18 96 C22 72 34 66 50 66 C66 66 78 72 82 96 Z" fill="#1e293b" stroke="#475569" strokeWidth="2" />
          <path d="M40 67 L50 80 L60 67" fill="none" stroke="#f97316" strokeWidth="2.5" />
          {/* Face */}
          <ellipse cx="50" cy="50" rx="16" ry="18" fill="#cbd5e1" />
          <path d="M36 52 Q50 62 64 52 L62 62 Q50 69 38 62 Z" fill="#1e293b" opacity="0.88" />
          {/* Eyes */}
          <rect x="40" y="45" width="7" height="3.2" rx="1.5" fill="#0f172a" />
          <rect x="53" y="45" width="7" height="3.2" rx="1.5" fill="#0f172a" />
          {/* Miner helmet */}
          <path d="M26 42 C26 22 74 22 74 42 Z" fill="#ea580c" stroke="#fed7aa" strokeWidth="1.6" />
          <path d="M21 42 H79" stroke="#fb923c" strokeWidth="4" strokeLinecap="round" />
          {/* Headlamp */}
          <rect x="43" y="25" width="14" height="10" rx="3" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.5" />
          <circle cx="50" cy="30" r="3.6" fill="#fef08a" />
        </g>
      );
    case 'operator':
      return (
        <g>
          {/* Tactical vest */}
          <path d="M18 96 C22 72 34 66 50 66 C66 66 78 72 82 96 Z" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
          {/* Balaclava head */}
          <ellipse cx="50" cy="50" rx="17" ry="19" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
          {/* Helmet */}
          <path d="M28 42 C28 21 72 21 72 42 L68 46 H32 Z" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
          {/* NVG Goggles */}
          <rect x="31" y="41" width="38" height="12" rx="4" fill="#020617" stroke="#38bdf8" strokeWidth="1.6" />
          <circle cx="42" cy="47" r="4.2" fill="#38bdf8" />
          <circle cx="58" cy="47" r="4.2" fill="#38bdf8" />
          <circle cx="41" cy="46" r="1.4" fill="#e0f2fe" />
          <circle cx="57" cy="46" r="1.4" fill="#e0f2fe" />
          {/* Comms mic */}
          <path d="M67 52 L58 60" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="56" cy="61" r="2.2" fill="#38bdf8" />
        </g>
      );
    case 'maska':
      return (
        <g>
          {/* Hood / coat */}
          <path d="M16 96 C20 68 32 62 50 62 C68 62 80 68 84 96 Z" fill="#1a2e05" stroke="#84cc16" strokeWidth="1.8" />
          {/* Gas mask dome */}
          <ellipse cx="50" cy="47" rx="20" ry="22" fill="#1e293b" stroke="#64748b" strokeWidth="1.8" />
          {/* Lenses */}
          <circle cx="41" cy="44" r="7.5" fill="#052e16" stroke="#a3e635" strokeWidth="2" />
          <circle cx="59" cy="44" r="7.5" fill="#052e16" stroke="#a3e635" strokeWidth="2" />
          <path d="M38 41 L43 41" stroke="#d9f99d" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M56 41 L61 41" stroke="#d9f99d" strokeWidth="1.6" strokeLinecap="round" />
          {/* Respirator snout + dual canisters */}
          <circle cx="50" cy="59" r="7.5" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.8" />
          <circle cx="50" cy="59" r="3" fill="#84cc16" />
          <rect x="27" y="54" width="9" height="12" rx="3" fill="#334155" stroke="#84cc16" strokeWidth="1.3" />
          <rect x="64" y="54" width="9" height="12" rx="3" fill="#334155" stroke="#84cc16" strokeWidth="1.3" />
        </g>
      );
    case 'lebka':
      return (
        <g>
          {/* Collar */}
          <path d="M22 96 L34 72 H66 L78 96 Z" fill="#1f0a0a" stroke="#ef4444" strokeWidth="1.8" />
          {/* Skull cranium */}
          <path
            d="M31 48 C31 28 69 28 69 48 C69 58 63 62 61 68 H39 C37 62 31 58 31 48 Z"
            fill="#e2e8f0"
            stroke="#0f172a"
            strokeWidth="2"
          />
          {/* Crimson beret */}
          <path d="M26 36 C32 18 68 18 75 34 C62 32 40 32 26 36 Z" fill="#dc2626" stroke="#fca5a5" strokeWidth="1.4" />
          {/* Eye sockets */}
          <circle cx="42" cy="48" r="5.5" fill="#090f1a" />
          <circle cx="58" cy="48" r="5.5" fill="#090f1a" />
          <circle cx="42" cy="48" r="2" fill="#ef4444" />
          <circle cx="58" cy="48" r="2" fill="#ef4444" />
          {/* Nose & teeth */}
          <path d="M50 53 L47 59 H53 Z" fill="#090f1a" />
          <path d="M43 64 V69 M48 64 V69 M52 64 V69 M57 64 V69" stroke="#090f1a" strokeWidth="1.8" />
        </g>
      );
    case 'ocelar':
      return (
        <g>
          {/* Heavy forge shoulders */}
          <path d="M16 96 L26 68 H74 L84 96 Z" fill="#291509" stroke="#f59e0b" strokeWidth="2" />
          {/* Welder shield mask */}
          <path
            d="M29 28 H71 L67 66 L50 76 L33 66 Z"
            fill="#334155"
            stroke="#fbbf24"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Glowing forge visor */}
          <rect x="35" y="40" width="30" height="12" rx="2.5" fill="#0c0a09" stroke="#f59e0b" strokeWidth="1.6" />
          <rect x="38" y="43" width="24" height="6" rx="1.5" fill="#fb923c" />
          <path d="M41 45 H59" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round" />
          {/* Vent slits */}
          <path d="M42 60 H58 M45 65 H55" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case 'vlk':
    default:
      return (
        <g>
          {/* Fur neck */}
          <path d="M22 96 L32 66 H68 L78 96 Z" fill="#1e1b4b" stroke="#a855f7" strokeWidth="1.8" />
          {/* Wolf ears */}
          <polygon points="30,44 26,20 44,32" fill="#334155" stroke="#c084fc" strokeWidth="1.6" />
          <polygon points="70,44 74,20 56,32" fill="#334155" stroke="#c084fc" strokeWidth="1.6" />
          {/* Wolf head */}
          <polygon points="30,40 50,28 70,40 65,64 50,76 35,64" fill="#475569" stroke="#e2e8f0" strokeWidth="1.6" />
          {/* Snout */}
          <polygon points="41,56 59,56 50,73" fill="#cbd5e1" />
          <polygon points="46,64 54,64 50,69" fill="#0f172a" />
          {/* Fierce glowing eyes */}
          <polygon points="36,46 46,49 38,52" fill="#c084fc" />
          <polygon points="64,46 54,49 62,52" fill="#c084fc" />
        </g>
      );
  }
};

export interface EchoZoneLogoProps {
  className?: string;
  records?: SavedRecords;
}

/**
 * Brand: OSTRAVA!!! Battlegrounds Píčo
 * - Left hexagon: selectable player avatar (click to pick)
 * - Prominent circle between hexagon & title: character LVL + XP progress ring
 * - Upper plate (shifted right): deep blue→white OSTRAVA!!! + saturated rust BATTLEGROUNDS
 * - Right upper-flank: molten crimson Píčo rotated +34° clockwise
 * - Lower plate: recessed tactical data bar (VÝHRY / KILLY / HRY / MAX DMG)
 */
export const EchoZoneLogo: React.FC<EchoZoneLogoProps> = ({
  className = 'w-full max-w-[540px] h-auto',
  records = FALLBACK_RECORDS,
}) => {
  const [avatarId, setAvatarId] = useState<AvatarId>(() => loadSelectedAvatar());
  const [pickerOpen, setPickerOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onSync = (ev: Event) => {
      const next = (ev as CustomEvent<AvatarId>).detail;
      if (next) setAvatarId(next);
    };
    window.addEventListener(AVATAR_EVENT, onSync);
    return () => window.removeEventListener(AVATAR_EVENT, onSync);
  }, []);

  useEffect(() => {
    if (!pickerOpen) return;
    const onOutside = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutside);
    return () => window.removeEventListener('pointerdown', onOutside);
  }, [pickerOpen]);

  const handleSelectAvatar = (id: AvatarId, e: React.MouseEvent) => {
    e.stopPropagation();
    saveSelectedAvatar(id);
    setAvatarId(id);
    setPickerOpen(false);
    window.dispatchEvent(new CustomEvent<AvatarId>(AVATAR_EVENT, { detail: id }));
  };

  const { level, xpPct } = computePlayerLevel(records);
  const lvlRingRadius = 29;
  const lvlRingCircumference = 2 * Math.PI * lvlRingRadius;
  const lvlRingOffset = lvlRingCircumference * (1 - Math.max(0, Math.min(100, xpPct)) / 100);

  const stats = [
    { label: 'VÝHRY', value: String(records.wins), color: '#fbbf24', x: 184 },
    { label: 'KILLY', value: String(records.totalKills), color: '#38bdf8', x: 273 },
    { label: 'HRY', value: String(records.games), color: '#f1f5f9', x: 362 },
    { label: 'MAX DMG', value: String(records.bestDamage), color: '#fb923c', x: 451 },
  ];

  return (
    <div ref={rootRef} className="relative inline-block">
      <svg
        viewBox="0 0 568 186"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        role="img"
        aria-label={`OSTRAVA!!! Battlegrounds Píčo — LVL ${level}`}
      >
        <defs>
          {/* Clip path for avatar inside inner hexagon */}
          <clipPath id="logo-hex-clip">
            <polygon points="68,35 115,63 115,121 68,149 21,121 21,63" />
          </clipPath>

          {/* Atmospheric glows */}
          <radialGradient id="logo-forge-glow" cx="46%" cy="62%" r="48%">
            <stop offset="0%" stopColor="#c2410c" stopOpacity="0.34" />
            <stop offset="48%" stopColor="#9a3412" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#7c2d12" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="logo-blue-glow" cx="40%" cy="24%" r="42%">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.38" />
            <stop offset="55%" stopColor="#1d4ed8" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="logo-crimson-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ef4444" stopOpacity="0.4" />
            <stop offset="55%" stopColor="#b91c1c" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0" />
          </radialGradient>

          {/* Armor plate fills & bevels */}
          <linearGradient id="logo-plate-bg" x1="100" y1="48" x2="522" y2="160" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1e293b" stopOpacity="0.97" />
            <stop offset="38%" stopColor="#0f172a" stopOpacity="0.98" />
            <stop offset="72%" stopColor="#0b1322" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#172033" stopOpacity="0.96" />
          </linearGradient>

          <linearGradient id="logo-plate-rim" x1="100" y1="48" x2="522" y2="160" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e2e8f0" stopOpacity="0.9" />
            <stop offset="30%" stopColor="#64748b" stopOpacity="0.7" />
            <stop offset="65%" stopColor="#334155" stopOpacity="0.65" />
            <stop offset="86%" stopColor="#c2410c" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#ea580c" stopOpacity="0.95" />
          </linearGradient>

          <linearGradient id="logo-plate-sheen" x1="130" y1="48" x2="470" y2="158" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.1" />
            <stop offset="35%" stopColor="#3b82f6" stopOpacity="0.05" />
            <stop offset="70%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="100%" stopColor="#ea580c" stopOpacity="0.07" />
          </linearGradient>

          <linearGradient id="logo-divider" x1="138" y1="101" x2="496" y2="101" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.9" />
            <stop offset="52%" stopColor="#94a3b8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#c2410c" stopOpacity="0.9" />
          </linearGradient>

          <linearGradient id="logo-bottom-ember" x1="100" y1="166" x2="520" y2="166" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#c2410c" stopOpacity="0" />
            <stop offset="25%" stopColor="#ea580c" stopOpacity="0.85" />
            <stop offset="65%" stopColor="#fb923c" stopOpacity="0.6" />
            <stop offset="88%" stopColor="#2563eb" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
          </linearGradient>

          {/* Carbon tactical mesh inside plate */}
          <pattern id="logo-carbon" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill="transparent" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(148,163,184,0.06)" strokeWidth="1.5" />
          </pattern>

          {/* Hazard caution bar */}
          <pattern id="logo-hazard" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <rect width="6" height="12" fill="#d97706" fillOpacity="0.9" />
            <rect x="6" width="6" height="12" fill="#090f1a" fillOpacity="0.98" />
          </pattern>

          {/* Hexagon metallic gradients */}
          <linearGradient id="logo-crest-metal" x1="12" y1="24" x2="124" y2="158" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="28%" stopColor="#94a3b8" />
            <stop offset="56%" stopColor="#334155" />
            <stop offset="82%" stopColor="#64748b" />
            <stop offset="100%" stopColor="#1e293b" />
          </linearGradient>

          <linearGradient id="logo-crest-inner" x1="20" y1="34" x2="116" y2="150" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="55%" stopColor="#09101d" />
            <stop offset="100%" stopColor="#111827" />
          </linearGradient>

          {/* LVL Circle badge gradients */}
          <linearGradient id="logo-lvl-rim" x1="112" y1="22" x2="184" y2="92" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="35%" stopColor="#f97316" />
            <stop offset="72%" stopColor="#c2410c" />
            <stop offset="100%" stopColor="#fb923c" />
          </linearGradient>

          <radialGradient id="logo-lvl-core" cx="50%" cy="42%" r="58%">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="68%" stopColor="#090f1a" />
            <stop offset="100%" stopColor="#020617" />
          </radialGradient>

          {/* OSTRAVA!!! — Deeper, richer blue on the left fading smoothly to pure white on the right */}
          <linearGradient id="logo-ova-fill" x1="204" y1="0" x2="432" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1d4ed8" />
            <stop offset="26%" stopColor="#2563eb" />
            <stop offset="56%" stopColor="#3b82f6" />
            <stop offset="82%" stopColor="#bfdbfe" />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>

          {/* BATTLEGROUNDS — Saturated deep rust / oxidized iron */}
          <linearGradient id="logo-rust-text" x1="0" y1="62" x2="0" y2="94" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fdba74" />
            <stop offset="22%" stopColor="#ea580c" />
            <stop offset="52%" stopColor="#c2410c" />
            <stop offset="78%" stopColor="#9a3412" />
            <stop offset="100%" stopColor="#7c2d12" />
          </linearGradient>

          {/* Píčo — Molten Crimson */}
          <linearGradient id="logo-pico-fill" x1="438" y1="18" x2="544" y2="74" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fecaca" />
            <stop offset="18%" stopColor="#ff4d4d" />
            <stop offset="54%" stopColor="#dc2626" />
            <stop offset="84%" stopColor="#991b1b" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </linearGradient>

          {/* Filters */}
          <filter id="logo-shadow" x="-10%" y="-14%" width="122%" height="136%">
            <feDropShadow dx="0" dy="7" stdDeviation="6" floodColor="#020617" floodOpacity="0.9" />
          </filter>

          <filter id="logo-blue-bloom" x="-18%" y="-30%" width="136%" height="165%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="logo-lvl-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#ea580c" floodOpacity="0.55" />
          </filter>

          <filter id="logo-red-bloom" x="-22%" y="-28%" width="146%" height="162%">
            <feGaussianBlur stdDeviation="1.8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="logo-drip-soft" x="-15%" y="-15%" width="130%" height="140%">
            <feGaussianBlur stdDeviation="0.4" />
          </filter>
        </defs>

        {/* Ambient Industrial Backlight */}
        <ellipse cx="310" cy="112" rx="245" ry="56" fill="url(#logo-forge-glow)" />
        <ellipse cx="320" cy="40" rx="170" ry="34" fill="url(#logo-blue-glow)" />
        <ellipse cx="486" cy="52" rx="76" ry="38" fill="url(#logo-crimson-glow)" />

        {/* Bottom Forge Horizon Glow */}
        <ellipse cx="310" cy="164" rx="210" ry="10" fill="url(#logo-bottom-ember)" opacity="0.88" />

        {/* Main Chamfered Tactical Armor Plate — trimmed tightly to BATTLEGROUNDS on the right */}
        <g filter="url(#logo-shadow)">
          <path
            d="M96 48 H502 L522 68 V140 L500 160 H96 Z"
            fill="url(#logo-plate-bg)"
            stroke="url(#logo-plate-rim)"
            strokeWidth="2.1"
          />
          <path
            d="M102 54 H496 L513 71 V137 L495 154 H102 Z"
            fill="url(#logo-carbon)"
          />
          <path
            d="M102 54 H496 L513 71 V137 L495 154 H102 Z"
            stroke="rgba(148,163,184,0.2)"
            strokeWidth="1"
            fill="none"
          />
          <path d="M118 50 H496" stroke="rgba(248,250,252,0.4)" strokeWidth="1.2" />

          {/* Diagonal brushed sheen stripes */}
          <path d="M196 50 H242 L192 158 H146 Z" fill="url(#logo-plate-sheen)" />
          <path d="M350 50 H380 L332 158 H302 Z" fill="rgba(59,130,246,0.05)" />
          <path d="M446 50 H468 L420 158 H398 Z" fill="rgba(234,88,12,0.06)" />

          {/* Tactical corner brackets */}
          <path d="M480 56 H496 L510 70 V84" stroke="#3b82f6" strokeWidth="1.6" strokeOpacity="0.65" fill="none" />
          <path d="M480 152 H496 L510 138 V124" stroke="#ea580c" strokeWidth="1.6" strokeOpacity="0.75" fill="none" />

          {/* Integrated lower hazard strip */}
          <path d="M138 150 H488 L482 156 H145 Z" fill="url(#logo-hazard)" opacity="0.88" />

          {/* Divider between upper title zone and lower data bar */}
          <path d="M140 101 H494" stroke="url(#logo-divider)" strokeWidth="1.3" />
        </g>

        {/* UPPER PART (shifted right): BATTLEGROUNDS — Saturated deep rust */}
        <g>
          <text
            x="204"
            y="90"
            fill="#1c0a04"
            fontFamily="'Chakra Petch', sans-serif"
            fontWeight="700"
            fontSize="30"
            letterSpacing="2.4"
            transform="translate(2.4 2.8)"
            opacity="0.96"
          >
            BATTLEGROUNDS
          </text>
          <text
            x="204"
            y="90"
            fill="#431407"
            fontFamily="'Chakra Petch', sans-serif"
            fontWeight="700"
            fontSize="30"
            letterSpacing="2.4"
            transform="translate(1.1 1.3)"
          >
            BATTLEGROUNDS
          </text>
          <text
            x="204"
            y="90"
            fill="url(#logo-rust-text)"
            fontFamily="'Chakra Petch', sans-serif"
            fontWeight="700"
            fontSize="30"
            letterSpacing="2.4"
            stroke="#1c0a04"
            strokeWidth="2.1"
            paintOrder="stroke fill"
          >
            BATTLEGROUNDS
          </text>
          {/* Subtle oxidized highlight edge */}
          <text
            x="204"
            y="89.4"
            fill="none"
            fontFamily="'Chakra Petch', sans-serif"
            fontWeight="700"
            fontSize="30"
            letterSpacing="2.4"
            stroke="rgba(253,186,116,0.36)"
            strokeWidth="0.55"
          >
            BATTLEGROUNDS
          </text>
        </g>

        {/* LOWER PART: Recessed Tactical Data Bay (VÝHRY · KILLY · HRY · MAX DMG) */}
        <g>
          <rect
            x="140"
            y="107"
            width="354"
            height="38"
            rx="4"
            fill="rgba(5, 10, 19, 0.78)"
            stroke="rgba(59, 130, 246, 0.28)"
            strokeWidth="1.1"
          />
          {[228, 317, 406].map((sx) => (
            <line
              key={sx}
              x1={sx}
              y1="114"
              x2={sx}
              y2="138"
              stroke="rgba(148, 163, 184, 0.22)"
              strokeWidth="1"
            />
          ))}
          {stats.map((st) => (
            <g key={st.label}>
              <text
                x={st.x}
                y="120"
                textAnchor="middle"
                fill="#94a3b8"
                fontFamily="'JetBrains Mono', monospace"
                fontWeight="700"
                fontSize="8.5"
                letterSpacing="1.2"
              >
                {st.label}
              </text>
              <text
                x={st.x}
                y="139"
                textAnchor="middle"
                fill={st.color}
                fontFamily="'JetBrains Mono', monospace"
                fontWeight="700"
                fontSize="16"
                letterSpacing="0.5"
              >
                {st.value}
              </text>
            </g>
          ))}
        </g>

        {/* PROMINENT CIRCLE BETWEEN HEXAGON & OSTRAVA: Character LVL (higher, slightly left, larger) */}
        <g filter="url(#logo-lvl-glow)">
          {/* Outer heavy bevel ring */}
          <circle cx="148" cy="56" r="35" fill="#070d18" stroke="url(#logo-lvl-rim)" strokeWidth="3.6" />
          {/* Inner dark core */}
          <circle cx="148" cy="56" r="29.5" fill="url(#logo-lvl-core)" />
          {/* Subtle XP track */}
          <circle
            cx="148"
            cy="56"
            r={lvlRingRadius}
            stroke="rgba(148,163,184,0.24)"
            strokeWidth="2.8"
            fill="none"
          />
          {/* Active XP progress arc */}
          <circle
            cx="148"
            cy="56"
            r={lvlRingRadius}
            stroke="#fbbf24"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={lvlRingCircumference}
            strokeDashoffset={lvlRingOffset}
            transform="rotate(-90 148 56)"
            fill="none"
          />
          <text
            x="148"
            y="44"
            textAnchor="middle"
            fill="#fb923c"
            fontFamily="'JetBrains Mono', monospace"
            fontWeight="700"
            fontSize="10"
            letterSpacing="2"
          >
            LVL
          </text>
          <text
            x="148"
            y="72"
            textAnchor="middle"
            fill="#ffffff"
            fontFamily="'Chakra Petch', sans-serif"
            fontWeight="700"
            fontSize={level >= 100 ? '24' : '32'}
            stroke="#020617"
            strokeWidth="1.8"
            paintOrder="stroke fill"
          >
            {level}
          </text>
        </g>

        {/* LEFT HEXAGON (6-úhelník): Interactive Player Avatar */}
        <g
          filter="url(#logo-shadow)"
          className="cursor-pointer"
          role="button"
          tabIndex={0}
          aria-label="Vybrat avatara hráče"
          onClick={(e) => {
            e.stopPropagation();
            setPickerOpen((o) => !o);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              setPickerOpen((o) => !o);
            }
          }}
        >
          <title>Klikni pro výběr avatara</title>
          <polygon
            points="68,26 124,59 124,125 68,158 12,125 12,59"
            fill="#070d18"
            stroke={pickerOpen ? '#38bdf8' : 'url(#logo-crest-metal)'}
            strokeWidth="3.2"
            strokeLinejoin="miter"
          />
          <polygon
            points="68,34 116,63 116,121 68,150 20,121 20,63"
            fill="url(#logo-crest-inner)"
            stroke={pickerOpen ? '#7dd3fc' : 'rgba(234,88,12,0.65)'}
            strokeWidth="1.4"
          />
          {/* Clipped avatar artwork inside the hexagon */}
          <g clipPath="url(#logo-hex-clip)" transform="translate(18 42)">
            <AvatarGraphic id={avatarId} />
          </g>
          {/* Crisp inner hex border highlight over avatar */}
          <polygon
            points="68,35 115,63 115,121 68,149 21,121 21,63"
            fill="none"
            stroke="rgba(248,250,252,0.22)"
            strokeWidth="1"
          />
          {/* Subtle avatar-edit badge at bottom vertex of hex */}
          <circle cx="68" cy="148" r="9" fill="#090f1a" stroke="#38bdf8" strokeWidth="1.4" />
          <path d="M64.5 147 L68 150.5 L71.5 147" stroke="#7dd3fc" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* OSTRAVA!!! (shifted right) — Richer deep blue → white left-to-right */}
        <g filter="url(#logo-blue-bloom)" transform="rotate(-2.2 320 38)">
          <text
            x="206"
            y="47"
            fill="#0f172a"
            fontFamily="'Permanent Marker', 'Chakra Petch', cursive"
            fontSize="36"
            letterSpacing="1.6"
            transform="translate(2.2 2.8)"
            opacity="0.9"
          >
            OSTRAVA!!!
          </text>
          <text
            x="204"
            y="45"
            fill="url(#logo-ova-fill)"
            fontFamily="'Permanent Marker', 'Chakra Petch', cursive"
            fontSize="36"
            letterSpacing="1.6"
            stroke="#020617"
            strokeWidth="2.1"
            paintOrder="stroke fill"
          >
            OSTRAVA!!!
          </text>
          <text
            x="204"
            y="44.2"
            fill="none"
            fontFamily="'Permanent Marker', 'Chakra Petch', cursive"
            fontSize="36"
            letterSpacing="1.6"
            stroke="rgba(255,255,255,0.38)"
            strokeWidth="0.6"
          >
            OSTRAVA!!!
          </text>
        </g>

        {/* RIGHT UPPER PART: Píčo — Same -2.2° angle as OSTRAVA!!!, tucked tightly to its right */}
        <g filter="url(#logo-red-bloom)" transform="rotate(-2.2 444 42)">
          <text
            x="409"
            y="49.5"
            fill="#450a0a"
            fontFamily="'Caveat', 'Plus Jakarta Sans', cursive"
            fontWeight="600"
            fontSize="44"
            letterSpacing="0.8"
            transform="translate(1.4 1.8)"
            opacity="0.82"
          >
            Píčo
          </text>
          <text
            x="408"
            y="48"
            fill="url(#logo-pico-fill)"
            fontFamily="'Caveat', 'Plus Jakarta Sans', cursive"
            fontWeight="600"
            fontSize="44"
            letterSpacing="0.8"
            stroke="#2a0505"
            strokeWidth="0.95"
            paintOrder="stroke fill"
          >
            Píčo
          </text>
        </g>

        {/* Controlled Crimson Paint Drips & Splatter matching new Píčo position */}
        <g fill="#dc2626" filter="url(#logo-drip-soft)" opacity="0.9">
          <path d="M432 51 c0 0 .5 10 .8 17 .1 1.7-1 2.1-1.5 0.6-.5-1.5-.3-10.5-.3-10.5l1-7.1z" />
          <path d="M472 50 c.1 6 .5 13 .7 18 .1 1.7-1 2.2-1.5 0.6-.5-1.5-.3-11.5-.3-11.5l1.1-7.1z" />
          <circle cx="433" cy="72" r="1.5" fill="#b91c1c" />
          <circle cx="473" cy="72" r="1.6" fill="#991b1b" />
          <circle cx="416" cy="20" r="1.6" fill="#ef4444" opacity="0.72" />
          <circle cx="496" cy="36" r="1.8" fill="#ef4444" opacity="0.74" />
        </g>

        {/* Floating Industrial Embers / Sparks */}
        <g>
          <circle cx="148" cy="170" r="1.5" fill="#ea580c" opacity="0.88" />
          <circle cx="228" cy="175" r="1.2" fill="#c2410c" opacity="0.78" />
          <circle cx="316" cy="169" r="1.4" fill="#fde047" opacity="0.82" />
          <circle cx="406" cy="174" r="1.2" fill="#3b82f6" opacity="0.78" />
          <circle cx="484" cy="170" r="1.3" fill="#ea580c" opacity="0.82" />
        </g>
      </svg>

      {/* Avatar picker popover */}
      {pickerOpen && (
        <div
          className="absolute left-0 top-full mt-1.5 z-50 p-2.5 rounded-md border border-sky-400/40 bg-slate-950/95 backdrop-blur-md shadow-2xl pointer-events-auto w-[256px]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono-num text-[10px] font-bold tracking-[0.16em] text-sky-300 uppercase">
              Vyber avatara
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPickerOpen(false);
              }}
              className="text-slate-400 hover:text-slate-100 text-xs font-mono-num px-1 cursor-pointer"
              aria-label="Zavřít výběr avatara"
            >
              ✕
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {AVATAR_OPTIONS.map((opt) => {
              const selected = opt.id === avatarId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={(e) => handleSelectAvatar(opt.id, e)}
                  className="flex flex-col items-center gap-1 p-1.5 rounded transition-all cursor-pointer"
                  style={{
                    background: selected ? 'rgba(30, 58, 138, 0.45)' : 'rgba(15, 23, 42, 0.78)',
                    border: selected ? `1.5px solid ${opt.accent}` : '1px solid rgba(148,163,184,0.22)',
                    boxShadow: selected ? `0 0 12px ${opt.accent}44` : undefined,
                  }}
                >
                  <svg viewBox="0 0 100 100" className="w-11 h-11">
                    <defs>
                      <clipPath id={`picker-hex-${opt.id}`}>
                        <polygon points="50,4 92,27 92,73 50,96 8,73 8,27" />
                      </clipPath>
                    </defs>
                    <polygon
                      points="50,4 92,27 92,73 50,96 8,73 8,27"
                      fill="#09101d"
                      stroke={opt.accent}
                      strokeWidth="3"
                    />
                    <g clipPath={`url(#picker-hex-${opt.id})`}>
                      <AvatarGraphic id={opt.id} />
                    </g>
                  </svg>
                  <span className="font-mono-num text-[9px] font-bold tracking-wider uppercase text-slate-200">
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

/** Intro gate: the three-word mark sitting on a shortened armor plate. */
export const IntroWordmark: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="158 -14 386 156"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="OSTRAVA!!! Battlegrounds Píčo"
  >
    <defs>
      <linearGradient id="intro-plate-bg" x1="182" y1="52" x2="516" y2="118" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#1e293b" stopOpacity="0.97" />
        <stop offset="38%" stopColor="#0f172a" stopOpacity="0.98" />
        <stop offset="72%" stopColor="#0b1322" stopOpacity="0.98" />
        <stop offset="100%" stopColor="#172033" stopOpacity="0.96" />
      </linearGradient>
      <linearGradient id="intro-plate-rim" x1="182" y1="52" x2="516" y2="118" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#e2e8f0" stopOpacity="0.9" />
        <stop offset="30%" stopColor="#64748b" stopOpacity="0.7" />
        <stop offset="65%" stopColor="#334155" stopOpacity="0.65" />
        <stop offset="86%" stopColor="#c2410c" stopOpacity="0.88" />
        <stop offset="100%" stopColor="#ea580c" stopOpacity="0.95" />
      </linearGradient>
      <linearGradient id="intro-plate-sheen" x1="196" y1="52" x2="480" y2="118" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.1" />
        <stop offset="35%" stopColor="#3b82f6" stopOpacity="0.05" />
        <stop offset="70%" stopColor="#ffffff" stopOpacity="0" />
        <stop offset="100%" stopColor="#ea580c" stopOpacity="0.07" />
      </linearGradient>
      <linearGradient id="intro-bottom-ember" x1="176" y1="132" x2="522" y2="132" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#c2410c" stopOpacity="0" />
        <stop offset="25%" stopColor="#ea580c" stopOpacity="0.85" />
        <stop offset="65%" stopColor="#fb923c" stopOpacity="0.6" />
        <stop offset="88%" stopColor="#2563eb" stopOpacity="0.38" />
        <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="intro-forge-glow" cx="50%" cy="60%" r="50%">
        <stop offset="0%" stopColor="#c2410c" stopOpacity="0.34" />
        <stop offset="48%" stopColor="#9a3412" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#7c2d12" stopOpacity="0" />
      </radialGradient>
      <pattern id="intro-carbon" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="8" height="8" fill="transparent" />
        <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(148,163,184,0.06)" strokeWidth="1.5" />
      </pattern>
      <pattern id="intro-hazard" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
        <rect width="6" height="12" fill="#d97706" fillOpacity="0.9" />
        <rect x="6" width="6" height="12" fill="#090f1a" fillOpacity="0.98" />
      </pattern>
      <filter id="intro-plate-shadow" x="-12%" y="-16%" width="124%" height="140%">
        <feDropShadow dx="0" dy="7" stdDeviation="6" floodColor="#020617" floodOpacity="0.9" />
      </filter>
      <linearGradient id="intro-ova-fill" x1="204" y1="0" x2="432" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#1d4ed8" />
        <stop offset="26%" stopColor="#2563eb" />
        <stop offset="56%" stopColor="#3b82f6" />
        <stop offset="82%" stopColor="#bfdbfe" />
        <stop offset="100%" stopColor="#ffffff" />
      </linearGradient>
      <linearGradient id="intro-rust-text" x1="0" y1="62" x2="0" y2="94" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fdba74" />
        <stop offset="22%" stopColor="#ea580c" />
        <stop offset="52%" stopColor="#c2410c" />
        <stop offset="78%" stopColor="#9a3412" />
        <stop offset="100%" stopColor="#7c2d12" />
      </linearGradient>
      <linearGradient id="intro-pico-fill" x1="438" y1="18" x2="544" y2="74" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fecaca" />
        <stop offset="18%" stopColor="#ff4d4d" />
        <stop offset="54%" stopColor="#dc2626" />
        <stop offset="84%" stopColor="#991b1b" />
        <stop offset="100%" stopColor="#7f1d1d" />
      </linearGradient>
      <filter id="intro-blue-bloom" x="-18%" y="-30%" width="136%" height="165%">
        <feGaussianBlur stdDeviation="2.6" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <filter id="intro-red-bloom" x="-22%" y="-28%" width="146%" height="162%">
        <feGaussianBlur stdDeviation="1.8" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>

    <ellipse cx="348" cy="90" rx="160" ry="28" fill="url(#intro-forge-glow)" />
    <ellipse cx="348" cy="124" rx="140" ry="7" fill="url(#intro-bottom-ember)" opacity="0.88" />

    <g filter="url(#intro-plate-shadow)">
      <path
        d="M182 52 H500 L516 66 V104 L500 118 H182 Z"
        fill="url(#intro-plate-bg)"
        stroke="url(#intro-plate-rim)"
        strokeWidth="2.1"
      />
      <path
        d="M188 58 H494 L508 70 V100 L494 112 H188 Z"
        fill="url(#intro-carbon)"
      />
      <path
        d="M188 58 H494 L508 70 V100 L494 112 H188 Z"
        stroke="rgba(148,163,184,0.2)"
        strokeWidth="1"
        fill="none"
      />
      <path d="M196 54 H496" stroke="rgba(248,250,252,0.4)" strokeWidth="1.2" />
      <path d="M236 54 H266 L246 116 H216 Z" fill="url(#intro-plate-sheen)" />
      <path d="M348 54 H370 L350 116 H328 Z" fill="rgba(59,130,246,0.05)" />
      <path d="M440 54 H458 L438 116 H420 Z" fill="rgba(234,88,12,0.06)" />
      <path d="M472 60 H494 L508 72 V82" stroke="#3b82f6" strokeWidth="1.6" strokeOpacity="0.65" fill="none" />
      <path d="M472 110 H494 L508 98 V88" stroke="#ea580c" strokeWidth="1.6" strokeOpacity="0.75" fill="none" />
      <path d="M204 108 H488 L482 114 H210 Z" fill="url(#intro-hazard)" opacity="0.88" />
    </g>

    <g>
      <text
        x="204"
        y="90"
        fill="#1c0a04"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontSize="30"
        letterSpacing="2.4"
        transform="translate(2.4 2.8)"
        opacity="0.96"
      >
        BATTLEGROUNDS
      </text>
      <text
        x="204"
        y="90"
        fill="#431407"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontSize="30"
        letterSpacing="2.4"
        transform="translate(1.1 1.3)"
      >
        BATTLEGROUNDS
      </text>
      <text
        x="204"
        y="90"
        fill="url(#intro-rust-text)"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontSize="30"
        letterSpacing="2.4"
        stroke="#1c0a04"
        strokeWidth="2.1"
        paintOrder="stroke fill"
      >
        BATTLEGROUNDS
      </text>
      <text
        x="204"
        y="89.4"
        fill="none"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontSize="30"
        letterSpacing="2.4"
        stroke="rgba(253,186,116,0.36)"
        strokeWidth="0.55"
      >
        BATTLEGROUNDS
      </text>
    </g>

    <g filter="url(#intro-blue-bloom)" transform="rotate(-2.2 320 38)">
      <text
        x="206"
        y="47"
        fill="#0f172a"
        fontFamily="'Permanent Marker', 'Chakra Petch', cursive"
        fontSize="36"
        letterSpacing="1.6"
        transform="translate(2.2 2.8)"
        opacity="0.9"
      >
        OSTRAVA!!!
      </text>
      <text
        x="204"
        y="45"
        fill="url(#intro-ova-fill)"
        fontFamily="'Permanent Marker', 'Chakra Petch', cursive"
        fontSize="36"
        letterSpacing="1.6"
        stroke="#020617"
        strokeWidth="2.1"
        paintOrder="stroke fill"
      >
        OSTRAVA!!!
      </text>
      <text
        x="204"
        y="44.2"
        fill="none"
        fontFamily="'Permanent Marker', 'Chakra Petch', cursive"
        fontSize="36"
        letterSpacing="1.6"
        stroke="rgba(255,255,255,0.38)"
        strokeWidth="0.6"
      >
        OSTRAVA!!!
      </text>
    </g>

    <g filter="url(#intro-red-bloom)" transform="rotate(-2.2 444 42)">
      <text
        x="409"
        y="49.5"
        fill="#450a0a"
        fontFamily="'Caveat', 'Plus Jakarta Sans', cursive"
        fontWeight="600"
        fontSize="44"
        letterSpacing="0.8"
        transform="translate(1.4 1.8)"
        opacity="0.82"
      >
        Píčo
      </text>
      <text
        x="408"
        y="48"
        fill="url(#intro-pico-fill)"
        fontFamily="'Caveat', 'Plus Jakarta Sans', cursive"
        fontWeight="600"
        fontSize="44"
        letterSpacing="0.8"
        stroke="#2a0505"
        strokeWidth="0.95"
        paintOrder="stroke fill"
      >
        Píčo
      </text>
    </g>
  </svg>
);
