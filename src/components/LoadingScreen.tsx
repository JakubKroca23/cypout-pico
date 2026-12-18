import React, { useEffect } from 'react';
import type { SavedRecords } from '../game/types';
import { IntroWordmark } from './LobbyLogo';

interface LoadingScreenProps {
  /** Optional status line under heading */
  detail?: string;
  /** Optional normalized progress (0..1) */
  progress?: number;
  /** When true, all assets are loaded and user can click/tap/press key to unlock audio & enter lobby */
  ready?: boolean;
  /** Triggered when user confirms entering the lobby after loading completes */
  onEnterLobby?: () => void;
  /** Persisted player stats for the top-left logo data bar & level hex */
  records?: SavedRecords;
}

/**
 * Intro gate: large logo, loading bar, then the enter button once assets are ready.
 */
export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  progress,
  ready = false,
  onEnterLobby,
}) => {
  useEffect(() => {
    if (!ready || !onEnterLobby) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onEnterLobby();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ready, onEnterLobby]);

  const pct = typeof progress === 'number' ? Math.max(0, Math.min(100, Math.round(progress * 100))) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center pointer-events-auto px-6"
      style={{
        background:
          'radial-gradient(ellipse at 50% 42%, rgba(14, 28, 44, 0.97) 0%, rgba(7, 11, 16, 0.98) 55%, #070b10 100%)',
      }}
      role="status"
      aria-live="polite"
      aria-busy={!ready}
      data-testid="loading-screen"
    >
      <div
        className="absolute inset-0 pointer-events-none opacity-40"
        style={{
          background:
            'radial-gradient(circle at 50% 38%, rgba(239, 68, 68, 0.18) 0%, transparent 42%), radial-gradient(circle at 62% 55%, rgba(56, 189, 248, 0.12) 0%, transparent 38%)',
        }}
      />

      <div className="relative flex flex-col items-center w-full">
        <IntroWordmark className="ez-logo-loading" />

        <div className="mt-6 w-[min(88vw,420px)] h-2 rounded-full bg-slate-800/90 overflow-hidden border border-slate-700/60">
          <div
            className="h-full rounded-full transition-all duration-150"
            style={{
              width: pct !== null ? `${pct}%` : '40%',
              background: ready
                ? 'linear-gradient(90deg, #38bdf8 0%, #22c55e 100%)'
                : 'linear-gradient(90deg, #0284c7 0%, #38bdf8 60%, #fb923c 100%)',
            }}
          />
        </div>

        <button
          type="button"
          data-testid="enter-lobby-btn"
          disabled={!ready}
          onClick={(e) => {
            e.stopPropagation();
            if (ready) onEnterLobby?.();
          }}
          className="mt-5 min-w-[14rem] px-8 py-3.5 rounded-md font-display font-bold text-base tracking-[0.2em] uppercase text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-40 disabled:cursor-default cursor-pointer"
          style={{
            background: 'linear-gradient(135deg, #38bdf8 0%, #0ea5e9 55%, #0284c7 100%)',
            boxShadow: ready
              ? '0 0 0 2px rgba(255,255,255,0.38), 0 10px 30px rgba(14, 165, 233, 0.48), inset 0 1px 0 rgba(255,255,255,0.5)'
              : 'none',
          }}
        >
          VSTOUPIT
        </button>
      </div>
    </div>
  );
};
