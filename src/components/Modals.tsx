import React from 'react';
import type { HudSnapshot, SavedRecords } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onOpenSettings: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onReturnTitle,
  onOpenSettings,
}) => (
  <div
    className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-auto"
    style={{ background: 'rgba(5, 9, 15, 0.78)' }}
    role="dialog"
    aria-modal="true"
    aria-labelledby="pause-title"
  >
    <div className="w-full max-w-[340px] rounded-md p-6 tac-hud-surface flex flex-col gap-4">
      <div className="text-center">
        <div className="text-[11px] font-mono-num tracking-[0.22em] text-sky-400 uppercase">
          PAUZA TY VOLE
        </div>
        <h2 id="pause-title" className="mt-1 font-display font-bold text-2xl tracking-wider text-slate-50">
          STOJÍŠ V PIČI
        </h2>
      </div>

      <div className="rounded bg-slate-950/75 border border-slate-700/50 px-3 py-2.5 text-[11px] font-mono-num text-slate-300 flex flex-col gap-1">
        <div className="text-[10px] tracking-widest uppercase text-sky-400 font-bold mb-0.5">
          OVLÁDÁNÍ
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Pohyb · míření</span>
          <span className="text-slate-100">WASD · myš, pohled 1st person</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Střelba</span>
          <span className="text-slate-100">LMB</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Zbraň · sebrat · přebít</span>
          <span className="text-slate-100">Q · E · R</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Výskok · padák</span>
          <span className="text-slate-100">mezerník · klik</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Schopnost · granát</span>
          <span className="text-slate-100">F · G</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Autostřelba · lékárna · melee</span>
          <span className="text-slate-100">tlačítko · H · V</span>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 mt-1">
        <button
          type="button"
          onClick={onResume}
          className="w-full py-3 rounded-md font-display font-bold text-sm tracking-[0.14em] uppercase text-slate-950 cursor-pointer transition-transform active:scale-[0.98]"
          style={{
            background: 'linear-gradient(135deg, #38bdf8, #0284c7)',
          }}
        >
          JDEME DÁL
        </button>

        <button
          type="button"
          onClick={onRestart}
          className="w-full py-2.5 rounded-md font-display font-semibold text-sm tracking-[0.12em] uppercase text-slate-100 border border-slate-500/40 bg-slate-800/80 hover:bg-slate-700/80 cursor-pointer"
        >
          ZNOVA DO PIČI
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full py-2.5 rounded-md font-display font-semibold text-sm tracking-[0.12em] uppercase text-sky-200 border border-sky-500/40 bg-sky-950/70 hover:bg-sky-900/70 cursor-pointer"
        >
          NASTAVENÍ
        </button>

        <button
          type="button"
          onClick={onReturnTitle}
          className="w-full py-2.5 rounded-md font-display font-semibold text-sm tracking-[0.12em] uppercase text-slate-300 border border-slate-700/70 bg-slate-900/70 hover:text-slate-100 cursor-pointer"
        >
          ZPÁTKY NA CYPY
        </button>
      </div>
    </div>
  </div>
);

interface GameOverModalProps {
  result: NonNullable<HudSnapshot['endResult']>;
  records: SavedRecords;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  result,
  records,
  onPlayAgain,
  onReturnTitle,
}) => (
  <div
    className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-auto"
    style={{ background: 'rgba(5, 9, 15, 0.82)' }}
    role="dialog"
    aria-modal="true"
    aria-labelledby="gameover-title"
  >
    <div
      className="w-full max-w-[420px] rounded-md p-6 tac-hud-surface flex flex-col gap-5"
      style={{
        borderColor: result.victory ? 'rgba(52, 211, 153, 0.55)' : 'rgba(239, 68, 68, 0.5)',
      }}
    >
      <div className="text-center">
        <div
          className="text-xs font-mono-num font-bold tracking-[0.22em] uppercase"
          style={{ color: result.victory ? '#34d399' : '#f87171' }}
        >
          MÍSTO #{result.place} / 6 PART
        </div>
        <h2
          id="gameover-title"
          className="mt-1 font-display font-bold text-3xl tracking-wider uppercase text-slate-50"
        >
          {result.victory ? 'VYHRÁLI JSTE PIČO' : 'VYMŘELI JSTE JAKO CYPY'}
        </h2>
      </div>

      {/* Match stats grid */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="px-3 py-2.5 rounded bg-slate-950/75 border border-slate-700/50 text-center">
          <div className="text-[10px] font-mono-num text-slate-400">ZABITÝCH</div>
          <div className="mt-0.5 font-mono-num font-bold text-xl text-slate-50">{result.kills}</div>
        </div>
        <div className="px-3 py-2.5 rounded bg-slate-950/75 border border-slate-700/50 text-center">
          <div className="text-[10px] font-mono-num text-slate-400">NALÁMANO</div>
          <div className="mt-0.5 font-mono-num font-bold text-xl text-amber-300">{result.damage}</div>
        </div>
        <div className="px-3 py-2.5 rounded bg-slate-950/75 border border-slate-700/50 text-center">
          <div className="text-[10px] font-mono-num text-slate-400">ČAS</div>
          <div className="mt-0.5 font-mono-num font-bold text-xl text-sky-300">
            {formatDuration(result.elapsedSec)}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs font-mono-num text-slate-400 px-1">
        <span>SELF-REZ: <strong className="text-slate-200">{result.revives}</strong></span>
        <span>ROZBITEJCH KRYTŮ: <strong className="text-slate-200">{result.destroyed}</strong></span>
        <span>REKORD: <strong className="text-amber-300">{records.bestKills}</strong></span>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <button
          type="button"
          data-start="true"
          onClick={onPlayAgain}
          className="flex-1 py-3 rounded-md font-display font-bold text-sm tracking-[0.14em] uppercase text-slate-950 cursor-pointer transition-transform active:scale-[0.98]"
          style={{
            background: result.victory
              ? 'linear-gradient(135deg, #34d399, #059669)'
              : 'linear-gradient(135deg, #38bdf8, #0284c7)',
          }}
        >
          JEŠTĚ JEDNOU DO PIČI
        </button>

        <button
          type="button"
          onClick={onReturnTitle}
          className="sm:w-40 py-3 rounded-md font-display font-semibold text-sm tracking-[0.12em] uppercase text-slate-200 border border-slate-600/60 bg-slate-900/80 hover:bg-slate-800 cursor-pointer"
        >
          VYBER CYPY
        </button>
      </div>
    </div>
  </div>
);
