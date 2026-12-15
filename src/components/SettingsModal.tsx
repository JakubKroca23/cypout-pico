import React, { useEffect } from 'react';
import type { GameSettings } from '../game/settings';
import type { QualityLevel } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onReset: () => void;
  onClose: () => void;
}

const QUALITY_OPTIONS: { value: QualityLevel; label: string; hint: string }[] = [
  { value: 'low', label: 'NÍZKÁ', hint: '1× rozlišení, bez stínů' },
  { value: 'medium', label: 'STŘEDNÍ', hint: 'do 1.5× rozlišení, stíny' },
  { value: 'high', label: 'VYSOKÁ', hint: 'plné rozlišení, stíny' },
];

const sliderClass =
  'w-full h-1.5 rounded-full appearance-none cursor-pointer bg-slate-700 accent-sky-400';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onReset,
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 pointer-events-auto"
      style={{ background: 'rgba(5, 9, 15, 0.8)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      data-testid="settings-modal"
    >
      <div className="w-full max-w-[380px] rounded-md p-6 tac-hud-surface flex flex-col gap-5">
        <div className="text-center">
          <div className="text-[11px] font-mono-num tracking-[0.22em] text-sky-400 uppercase">
            NASTAVENÍ
          </div>
          <h2
            id="settings-title"
            className="mt-1 font-display font-bold text-2xl tracking-wider text-slate-50"
          >
            ŠTELOVÁNÍ
          </h2>
        </div>

        <label className="flex flex-col gap-2">
          <span className="flex justify-between items-baseline text-[11px] font-mono-num tracking-widest uppercase">
            <span className="text-slate-400">Hlasitost</span>
            <span className="text-sky-300 font-bold">{Math.round(settings.masterVolume * 100)} %</span>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.masterVolume}
            onChange={(e) => onChange({ masterVolume: Number(e.target.value) })}
            className={sliderClass}
            aria-label="Hlasitost"
          />
        </label>

        <label className="flex flex-col gap-2">
          <span className="flex justify-between items-baseline text-[11px] font-mono-num tracking-widest uppercase">
            <span className="text-slate-400">Citlivost míření</span>
            <span className="text-sky-300 font-bold">{settings.lookSensitivity.toFixed(2)}×</span>
          </span>
          <input
            type="range"
            min={0.25}
            max={3}
            step={0.05}
            value={settings.lookSensitivity}
            onChange={(e) => onChange({ lookSensitivity: Number(e.target.value) })}
            className={sliderClass}
            aria-label="Citlivost míření"
          />
        </label>

        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-mono-num tracking-widest uppercase text-slate-400">
            Kvalita grafiky
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {QUALITY_OPTIONS.map((opt) => {
              const active = settings.quality === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChange({ quality: opt.value })}
                  aria-pressed={active}
                  className={`px-1 py-2 rounded border text-[10px] font-display font-bold tracking-[0.1em] uppercase cursor-pointer transition-colors ${
                    active
                      ? 'text-slate-950 border-sky-300'
                      : 'text-slate-300 border-slate-600/60 bg-slate-900/60 hover:bg-slate-800/70'
                  }`}
                  style={active ? { background: 'linear-gradient(135deg, #38bdf8, #0284c7)' } : undefined}
                  title={opt.hint}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="text-[10px] text-slate-500 font-mono-num">
            {QUALITY_OPTIONS.find((o) => o.value === settings.quality)?.hint}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 mt-1">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-md font-display font-bold text-sm tracking-[0.14em] uppercase text-slate-950 cursor-pointer transition-transform active:scale-[0.98]"
            style={{ background: 'linear-gradient(135deg, #38bdf8, #0284c7)' }}
          >
            HOTOVO
          </button>
          <button
            type="button"
            onClick={onReset}
            className="w-full py-2.5 rounded-md font-display font-semibold text-xs tracking-[0.12em] uppercase text-slate-300 border border-slate-700/70 bg-slate-900/70 hover:text-slate-100 cursor-pointer"
          >
            VÝCHOZÍ HODNOTY
          </button>
        </div>
      </div>
    </div>
  );
};
