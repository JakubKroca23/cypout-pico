import React from 'react';
import type { ClassKey, WeaponKey } from '../game/types';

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
    case 'molotov':
      return (
        <svg viewBox="0 0 80 28" fill="currentColor" className={className} aria-hidden="true">
          <path d="M37 5h6v5l5 4v11H32V14l5-4zM43 3l7-2 2 4-9 2z" />
        </svg>
      );
    case 'flamethrower':
      return (
        <svg viewBox="0 0 80 28" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 9h53v4H47v4h-8v7h-5v-7H12zm3 10h15v6H15zM68 13l8-5-3 5 4 4z" />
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
    case 'havir':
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
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
    {/* Circular reload arrow */}
    <path d="M20.5 12a8.5 8.5 0 1 1-2.5-6" strokeLinecap="round" />
    <path d="M20.5 4.2v4.6h-4.6" strokeLinecap="round" strokeLinejoin="round" />
    {/* Two crisp cartridges inside the circular arrow */}
    <path
      d="M9.6 15.5v-4.2c0-1.1.4-2 .9-2.5.5.5.9 1.4.9 2.5v4.2H9.6z"
      fill="currentColor"
      stroke="none"
    />
    <path
      d="M12.8 15.5v-4.2c0-1.1.4-2 .9-2.5.5.5.9 1.4.9 2.5v4.2h-1.8z"
      fill="currentColor"
      stroke="none"
    />
    <path d="M9.3 16.4h2.4M12.5 16.4h2.4" strokeWidth="1.4" strokeLinecap="round" />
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
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden="true">
    {/* Tactical combat knife blade */}
    <path
      d="M20.2 3.8c-1.8.4-5.4 1.8-8.1 4.5l-3.4 3.4 3.6 3.6 3.4-3.4c2.7-2.7 4.1-6.3 4.5-8.1z"
      fill="currentColor"
      fillOpacity="0.22"
      strokeLinejoin="round"
    />
    {/* Blade spine / fuller */}
    <path d="M12.8 11.2l4.4-4.4" strokeLinecap="round" strokeWidth="1.3" />
    {/* Crossguard */}
    <path d="M7.6 10.6l5.8 5.8" strokeLinecap="round" strokeWidth="2.2" />
    {/* Wrapped grip & pommel */}
    <path d="M9.4 14.6l-4.2 4.2a1.4 1.4 0 0 1-2-2l4.2-4.2" strokeLinecap="round" strokeLinejoin="round" />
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
