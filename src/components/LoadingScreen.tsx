import React, { useEffect } from 'react';
import type { SavedRecords } from '../game/types';
import { EchoZoneLogo } from './LobbyLogo';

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
 * Full-screen tactical loading overlay — storm/radar motif matching the dark UI.
 * Purely visual while loading; when `ready` is true, acts as a one-click audio-unlock gate into the lobby.
 */
export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  detail = 'ŠICHTOVÁNÍ ARÉNY',
  progress,
  ready = false,
  onEnterLobby,
  records,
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
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center pointer-events-auto ${ready ? 'cursor-pointer' : ''}`}
      style={{
        background:
          'radial-gradient(ellipse at 50% 42%, rgba(14, 28, 44, 0.97) 0%, rgba(7, 11, 16, 0.98) 55%, #070b10 100%)',
      }}
      role="status"
      aria-live="polite"
      aria-busy={!ready}
      data-testid="loading-screen"
      onClick={ready ? onEnterLobby : undefined}
    >
      {/* Full brand logo pinned top-left from the very first screen */}
      <div
        className="absolute pointer-events-auto z-20"
        style={{
          top: 'max(10px, env(safe-area-inset-top, 0px))',
          left: 'max(18px, calc(env(safe-area-inset-left, 0px) + 10px))',
        }}
      >
        <EchoZoneLogo
          records={records}
          className="w-[min(76vw,340px)] sm:w-[390px] h-auto shrink-0"
        />
      </div>

      {/* Soft storm glow */}
      <div
        className="absolute inset-0 pointer-events-none opacity-40"
        style={{
          background:
            'radial-gradient(circle at 50% 38%, rgba(239, 68, 68, 0.18) 0%, transparent 42%), radial-gradient(circle at 62% 55%, rgba(56, 189, 248, 0.12) 0%, transparent 38%)',
        }}
      />

      <div className="relative flex flex-col items-center gap-5 px-6 w-full max-w-[360px]">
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

        <div className="flex flex-col items-center gap-2 text-center w-full">
          <p className="font-display font-bold text-lg sm:text-xl tracking-[0.28em] text-slate-100 uppercase">
            {ready ? 'ARÉNA PŘIPRAVENA' : 'ČEKEJ PIČO'}
          </p>
          <p className="font-mono-num text-[11px] sm:text-xs tracking-[0.22em] text-sky-300/85 uppercase">
            {ready ? 'ZVUKY A MODELY NAČTENY' : detail}
          </p>

          {pct !== null && (
            <div className="mt-1 w-full max-w-[240px] flex flex-col items-center gap-1">
              <div className="w-full h-1.5 rounded-full bg-slate-800/90 overflow-hidden border border-slate-700/60">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${pct}%`,
                    background: ready
                      ? 'linear-gradient(90deg, #38bdf8 0%, #22c55e 100%)'
                      : 'linear-gradient(90deg, #0284c7 0%, #38bdf8 60%, #fb923c 100%)',
                  }}
                />
              </div>
              <span className="font-mono-num text-[10px] tracking-[0.18em] text-slate-400">
                {pct}%
              </span>
            </div>
          )}

          {ready ? (
            <div className="mt-3 flex flex-col items-center gap-2">
              <button
                type="button"
                data-testid="enter-lobby-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onEnterLobby?.();
                }}
                className="min-w-[230px] px-8 py-3.5 rounded-md font-display font-bold text-sm sm:text-base tracking-[0.18em] uppercase text-slate-950 transition-transform active:scale-[0.98] cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, #38bdf8 0%, #0ea5e9 55%, #0284c7 100%)',
                  boxShadow:
                    '0 0 0 2px rgba(255,255,255,0.38), 0 10px 30px rgba(14, 165, 233, 0.48), inset 0 1px 0 rgba(255,255,255,0.5)',
                }}
              >
                VSTOUPIT DO LOBBY
              </button>
              <span className="font-mono-num text-[10px] tracking-[0.16em] text-slate-400/85 uppercase">
                Klikni nebo stiskni Enter · Zapne hudbu a hlasy
              </span>
            </div>
          ) : (
            <div className="mt-2 flex items-center gap-1" aria-hidden="true">
              <span className="ez-load-dot" />
              <span className="ez-load-dot ez-load-dot--2" />
              <span className="ez-load-dot ez-load-dot--3" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
