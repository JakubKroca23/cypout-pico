import React from 'react';
import type { ClassKey, WeaponKey } from '../game/types';

export const EchoZoneLogo: React.FC<{ className?: string }> = ({ className = 'w-full max-w-[360px] h-auto' }) => (
  <svg viewBox="0 0 380 86" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-label="Echo Zone: Storm Ops">
    <defs>
      <linearGradient id="ez-steel" x1="0" y1="0" x2="0" y2="86" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="52%" stopColor="#cbd5e1" />
        <stop offset="100%" stopColor="#64748b" />
      </linearGradient>
      <linearGradient id="ez-storm" x1="0" y1="0" x2="360" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ef4444" />
        <stop offset="55%" stopColor="#f97316" />
        <stop offset="100%" stopColor="#38bdf8" />
      </linearGradient>
    </defs>

    {/* Tactical emblem mark on left */}
    <g transform="translate(2, 8)">
      <polygon
        points="28,2 54,16 54,48 28,62 2,48 2,16"
        fill="rgba(12,20,30,0.9)"
        stroke="#38bdf8"
        strokeWidth="2.2"
      />
      <polygon
        points="28,9 47,20 47,44 28,55 9,44 9,20"
        fill="none"
        stroke="rgba(239,68,68,0.65)"
        strokeWidth="1.2"
      />
      <path d="M28 14 L28 50 M12 32 L44 32" stroke="rgba(148,186,224,0.45)" strokeWidth="1.2" />
      <path d="M31 16 L21 33 L29 33 L25 48 L36 30 L28 30 Z" fill="#f97316" />
      <circle cx="28" cy="32" r="2.2" fill="#f8fafc" />
    </g>

    {/* Main Title Typography */}
    <text
      x="68"
      y="49"
      fill="url(#ez-steel)"
      fontFamily="'Chakra Petch', sans-serif"
      fontWeight="700"
      fontSize="44"
      letterSpacing="3.5"
    >
      ECHO ZONE
    </text>

    {/* Sharp tactical rule */}
    <rect x="68" y="57" width="298" height="2.4" fill="url(#ez-storm)" />

    {/* Sub-designation */}
    <text
      x="70"
      y="76"
      fill="#94a3b8"
      fontFamily="'JetBrains Mono', monospace"
      fontWeight="600"
      fontSize="12"
      letterSpacing="4.2"
    >
      STORM OPS · TAKTICKÁ ARÉNA
    </text>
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
