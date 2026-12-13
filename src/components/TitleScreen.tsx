import React, { useEffect } from 'react';
import { CLASSES, type ClassKey, type SavedRecords } from '../game/types';
import { ClassIcon, EchoZoneLogo } from './Icons';

interface TitleScreenProps {
  selectedClass: ClassKey;
  records: SavedRecords;
  isTouchDevice: boolean;
  onSelectClass: (cls: ClassKey) => void;
  onStart: () => void;
}

const CLASS_ORDER: ClassKey[] = ['assault', 'medic', 'tank', 'sniper'];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedClass,
  records,
  isTouchDevice,
  onSelectClass,
  onStart,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart]);

  const activeDef = CLASSES[selectedClass];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-end sm:justify-between px-4 py-5 sm:px-10 sm:py-8 pointer-events-auto">
      {/* Responsive dark scrim: bottom-weighted on portrait mobile so live 3D arena shows at top; left-weighted on desktop */}
      <div
        className="fixed inset-0 -z-10 sm:hidden"
        style={{
          background:
            'linear-gradient(180deg, rgba(6,10,16,0.12) 0%, rgba(6,10,16,0.42) 28%, rgba(6,10,16,0.88) 54%, rgba(6,10,16,0.96) 100%)',
        }}
      />
      <div
        className="fixed inset-0 -z-10 hidden sm:block"
        style={{
          background:
            'linear-gradient(100deg, rgba(6,10,16,0.92) 0%, rgba(7,12,20,0.72) 46%, rgba(7,12,20,0.16) 100%)',
        }}
      />

      {/* Brand + tactical loadout column */}
      <div className="sm:my-auto w-full max-w-[460px] flex flex-col gap-4 sm:gap-6">
        <EchoZoneLogo className="w-[248px] sm:w-[360px] h-auto" />

        {/* Tactical class selector */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-[11px] font-mono-num tracking-[0.18em] text-slate-400 uppercase">
            <span>VÝBĚR OPERÁTORA</span>
            <span className="text-sky-300">{activeDef.wpnLabel}</span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
            {CLASS_ORDER.map((key) => {
              const def = CLASSES[key];
              const isSelected = key === selectedClass;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelectClass(key)}
                  aria-pressed={isSelected}
                  className="group text-left px-2.5 py-2 sm:px-3.5 sm:py-3 rounded-md border transition-all cursor-pointer"
                  style={{
                    background: isSelected ? 'rgba(18, 34, 52, 0.94)' : 'rgba(10, 16, 24, 0.84)',
                    borderColor: isSelected ? def.accentColor : 'rgba(148, 186, 224, 0.22)',
                    boxShadow: isSelected
                      ? `0 0 18px ${def.accentColor}33, inset 0 1px 0 rgba(255,255,255,0.12)`
                      : '0 4px 12px rgba(0,0,0,0.45)',
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="shrink-0 flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded"
                      style={{
                        background: `${def.accentColor}20`,
                        color: def.accentColor,
                      }}
                    >
                      <ClassIcon classKey={key} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </span>
                    <span className="font-display font-bold text-[13px] sm:text-[15px] tracking-wide text-slate-100 leading-tight">
                      {def.name}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px] sm:text-[11px] text-slate-300/90">
                    <span className="truncate">{def.abilityName}</span>
                    <span className="font-mono-num text-[10px] text-slate-400 shrink-0">
                      {def.hp}/{def.armor}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <p className="text-xs sm:text-[13px] leading-relaxed text-slate-300/90 min-h-[2.4em]">
            <span className="font-semibold text-slate-100">{activeDef.abilityName}:</span> {activeDef.desc}
          </p>
        </div>

        {/* Primary CTA */}
        <div className="flex flex-col gap-2.5 sm:gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="w-full sm:w-auto sm:min-w-[260px] self-start px-7 py-3.5 rounded-md font-display font-bold text-base sm:text-lg tracking-[0.14em] uppercase text-slate-950 transition-transform active:scale-[0.98] cursor-pointer"
            style={{
              background: 'linear-gradient(135deg, #38bdf8 0%, #0ea5e9 55%, #0284c7 100%)',
              boxShadow: '0 8px 26px rgba(14, 165, 233, 0.38), inset 0 1px 0 rgba(255,255,255,0.45)',
            }}
          >
            NASADIT DO BOJE
          </button>

          {/* Compact unboxed records strip */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs font-mono-num text-slate-400">
            <span>
              VÝHRY <strong className="text-slate-100">{records.wins}</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span>
              ZÁPASY <strong className="text-slate-100">{records.games}</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span>
              ELIMINACE <strong className="text-slate-100">{records.totalKills}</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span>
              REKORD <strong className="text-amber-300">{records.bestKills}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Single flat borderless bottom control hint */}
      <div className="mt-3 sm:mt-0 text-[11px] sm:text-xs text-slate-400/90 tracking-wide">
        {isTouchDevice
          ? 'Levý palec pohyb · Pravý palec míření a střelba · Ikony pro schopnosti'
          : 'WASD pohyb · Myš míření a střelba · G granát · Q lékárna · Mezerník schopnost · 1/2 zbraně · R přebití'}
      </div>
    </div>
  );
};
