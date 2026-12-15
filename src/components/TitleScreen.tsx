import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CLASSES,
  MAPS,
  type ClassKey,
  type MapKey,
  type MatchMode,
  type SavedRecords,
  type TimeOfDay,
} from '../game/types';
import { EchoZoneLogo } from './LobbyLogo';
import { toLogicalPoint } from '../game/viewport';

interface TitleScreenProps {
  selectedClass: ClassKey;
  selectedMap: MapKey;
  selectedTimeOfDay: TimeOfDay;
  matchMode: MatchMode;
  records: SavedRecords;
  isTouchDevice: boolean;
  onSelectClass: (cls: ClassKey) => void;
  onSelectMap: (map: MapKey) => void;
  onSelectTimeOfDay: (time: TimeOfDay) => void;
  onSelectMatchMode: (mode: MatchMode) => void;
  onStart: () => void;
  onOrbitOperator: (deltaYaw: number) => void;
  onTitleStepChange: (step: 'mode' | 'class' | 'map') => void;
}

const CLASS_ORDER: ClassKey[] = ['assault', 'medic', 'tank', 'sniper'];
const MAP_ORDER: MapKey[] = ['dov', 'yard', 'stodolni', 'bazaly', 'svinov'];

const Chevron: React.FC<{ dir: 'left' | 'right' }> = ({ dir }) => (
  <svg viewBox="0 0 24 24" className="w-8 h-8 sm:w-11 sm:h-11" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
    {dir === 'left' ? (
      <path d="M15 5L8 12l7 7" strokeLinecap="round" strokeLinejoin="round" />
    ) : (
      <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
    )}
  </svg>
);

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedClass,
  selectedMap,
  selectedTimeOfDay,
  matchMode,
  records,
  isTouchDevice,
  onSelectClass,
  onSelectMap,
  onSelectTimeOfDay,
  onSelectMatchMode,
  onStart,
  onOrbitOperator,
  onTitleStepChange,
}) => {
  const [step, setStep] = useState<'class' | 'map'>('class');
  const dragRef = useRef<{ pointerId: number; lastX: number } | null>(null);

  useEffect(() => {
    onTitleStepChange(step);
  }, [step, onTitleStepChange]);

  const pickMode = useCallback(
    (mode: MatchMode) => {
      onSelectMatchMode(mode);
      setStep('map');
    },
    [onSelectMatchMode],
  );

  const cycleClass = useCallback(
    (dir: -1 | 1) => {
      const idx = CLASS_ORDER.indexOf(selectedClass);
      const next = CLASS_ORDER[(idx + dir + CLASS_ORDER.length) % CLASS_ORDER.length];
      onSelectClass(next);
    },
    [onSelectClass, selectedClass],
  );

  const cycleMap = useCallback(
    (dir: -1 | 1) => {
      const idx = MAP_ORDER.indexOf(selectedMap);
      const next = MAP_ORDER[(idx + dir + MAP_ORDER.length) % MAP_ORDER.length];
      onSelectMap(next);
    },
    [onSelectMap, selectedMap],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (step === 'class') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          pickMode(matchMode);
          return;
        }
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          cycleClass(-1);
          return;
        }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          cycleClass(1);
        }
      } else {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          onStart();
          return;
        }
        if (e.code === 'Escape' || e.code === 'Backspace') {
          e.preventDefault();
          setStep('class');
          return;
        }
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          cycleMap(-1);
          return;
        }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          cycleMap(1);
          return;
        }
        if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'KeyW' || e.code === 'KeyS') {
          e.preventDefault();
          onSelectTimeOfDay(selectedTimeOfDay === 'night' ? 'day' : 'night');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step, cycleClass, cycleMap, onSelectTimeOfDay, selectedTimeOfDay, onStart, pickMode, matchMode]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const pt = toLogicalPoint(e.clientX, e.clientY);
    dragRef.current = { pointerId: e.pointerId, lastX: pt.x };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const pt = toLogicalPoint(e.clientX, e.clientY);
    const dx = pt.x - drag.lastX;
    drag.lastX = pt.x;
    if (dx !== 0) onOrbitOperator(dx * 0.012);
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) dragRef.current = null;
  };

  const activeDef = CLASSES[selectedClass];
  const activeIndex = CLASS_ORDER.indexOf(selectedClass);
  const activeMapDef = MAPS[selectedMap];
  const activeMapIndex = MAP_ORDER.indexOf(selectedMap);

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none"
      style={{
        paddingTop: 'max(10px, env(safe-area-inset-top, 0px))',
        paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
        paddingBottom: 'max(12px, env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'max(18px, calc(env(safe-area-inset-left, 0px) + 10px))',
      }}
    >
      <div
        className="absolute inset-0 sm:hidden pointer-events-none"
        style={{
          background:
            step === 'map'
              ? 'linear-gradient(95deg, rgba(4,8,14,0.82) 0%, rgba(4,8,14,0.52) 48%, rgba(4,8,14,0.28) 100%)'
              : 'linear-gradient(180deg, rgba(4,8,14,0.68) 0%, rgba(4,8,14,0.28) 38%, rgba(4,8,14,0.40) 72%, rgba(4,8,14,0.88) 100%)',
        }}
      />
      <div
        className="absolute inset-0 hidden sm:block pointer-events-none"
        style={{
          background:
            step === 'map'
              ? 'linear-gradient(100deg, rgba(4,8,14,0.84) 0%, rgba(5,10,18,0.52) 44%, rgba(5,10,18,0.20) 72%, rgba(4,8,14,0.34) 100%)'
              : 'linear-gradient(100deg, rgba(4,8,14,0.88) 0%, rgba(5,10,18,0.62) 38%, rgba(5,10,18,0.18) 64%, rgba(4,8,14,0.12) 100%)',
        }}
      />

      {step === 'class' ? (
        <>
          <div className="relative h-full flex flex-col justify-between">
            <div className="self-start pointer-events-auto">
              <EchoZoneLogo
                records={records}
                className="w-[min(76vw,340px)] sm:w-[390px] h-auto shrink-0"
              />
            </div>

            {/* Operator info + selector centered between left edge and 3D character */}
            <div className="absolute top-[20%] sm:top-[22%] bottom-[15%] left-0 w-[60%] sm:w-[62%] flex items-center justify-center px-3 sm:px-6 pointer-events-none">
              <div className="w-full max-w-[380px] sm:max-w-[420px] flex flex-col items-center text-center pointer-events-auto">
                <div className="text-[11px] sm:text-xs font-mono-num tracking-[0.18em] text-slate-400 uppercase">
                  1/2 · Vyber si cypa
                </div>
                <div className="mt-1 flex flex-wrap items-baseline justify-center gap-x-3 gap-y-1">
                  <span className="font-display font-bold text-3xl sm:text-4xl tracking-wide" style={{ color: activeDef.accentColor }}>
                    {activeDef.name}
                  </span>
                  <span className="font-mono-num text-xs sm:text-sm text-slate-400">
                    {activeDef.wpnLabel} · CD {activeDef.abilityCd}s
                  </span>
                </div>
                <p className="mt-2 text-sm sm:text-base leading-snug text-slate-200/95">
                  <span className="font-semibold text-slate-50">{activeDef.abilityName}:</span> {activeDef.desc}
                </p>

                {/* Compact balanced stat bars */}
                <div className="mt-3 grid grid-cols-3 gap-2.5 w-full max-w-[320px] font-mono-num text-[11px]">
                  {[
                    { label: 'HP', val: activeDef.hp, max: 130, color: '#22c55e' },
                    { label: 'VESTA', val: activeDef.armor, max: 110, color: '#38bdf8' },
                    { label: 'RYCHLOST', val: activeDef.speed, max: 7.0, color: activeDef.accentColor, fmt: (v: number) => v.toFixed(1) },
                  ].map((st) => (
                    <div key={st.label} className="flex flex-col gap-1">
                      <div className="flex justify-between text-slate-400">
                        <span>{st.label}</span>
                        <span className="text-slate-100">{st.fmt ? st.fmt(st.val) : st.val}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-800/90 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.min(100, Math.round((st.val / st.max) * 100))}%`,
                            backgroundColor: st.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Operator switcher buttons directly underneath description & stats */}
                <div className="mt-11 sm:mt-14 flex items-center justify-center gap-5">
                  <button
                    type="button"
                    aria-label="Předchozí operátor"
                    onClick={() => cycleClass(-1)}
                    className="w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center rounded-full text-slate-50 transition-all hover:scale-105 active:scale-95 cursor-pointer backdrop-blur-sm"
                    style={{
                      background:
                        'radial-gradient(circle at 30% 24%, rgba(30, 58, 95, 0.78), rgba(7, 13, 24, 0.94))',
                      border: `1.5px solid ${activeDef.accentColor}88`,
                      boxShadow: `0 8px 24px rgba(0, 0, 0, 0.55), 0 0 16px ${activeDef.accentColor}30, inset 0 1px 0 rgba(255, 255, 255, 0.24)`,
                    }}
                  >
                    <Chevron dir="left" />
                  </button>

                  <div
                    className="flex items-center justify-center gap-3 px-4 py-2.5 rounded-full backdrop-blur-sm"
                    style={{
                      background: 'rgba(7, 13, 24, 0.72)',
                      border: '1px solid rgba(148, 186, 224, 0.24)',
                      boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
                    }}
                  >
                    {CLASS_ORDER.map((key, i) => (
                      <button
                        key={key}
                        type="button"
                        aria-label={CLASSES[key].name}
                        aria-pressed={i === activeIndex}
                        onClick={() => onSelectClass(key)}
                        className="w-2.5 h-2.5 rounded-full cursor-pointer transition-all"
                        style={{
                          background: i === activeIndex ? CLASSES[key].accentColor : 'rgba(148, 186, 224, 0.38)',
                          boxShadow: i === activeIndex ? `0 0 10px ${CLASSES[key].accentColor}` : undefined,
                          transform: i === activeIndex ? 'scale(1.45)' : undefined,
                        }}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    aria-label="Další operátor"
                    onClick={() => cycleClass(1)}
                    className="w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center rounded-full text-slate-50 transition-all hover:scale-105 active:scale-95 cursor-pointer backdrop-blur-sm"
                    style={{
                      background:
                        'radial-gradient(circle at 30% 24%, rgba(30, 58, 95, 0.78), rgba(7, 13, 24, 0.94))',
                      border: `1.5px solid ${activeDef.accentColor}88`,
                      boxShadow: `0 8px 24px rgba(0, 0, 0, 0.55), 0 0 16px ${activeDef.accentColor}30, inset 0 1px 0 rgba(255, 255, 255, 0.24)`,
                    }}
                  >
                    <Chevron dir="right" />
                  </button>
                </div>
              </div>
            </div>

            <div className="text-[11px] sm:text-xs text-slate-400/90 tracking-wide pointer-events-auto max-w-[340px]">
              {isTouchDevice
                ? 'Táhni a toč cypem · Šipky mění kamoše'
                : 'Táhni myší · ← → kamoš · Enter mapa'}
            </div>
          </div>

          <div className="absolute bottom-[max(18px,env(safe-area-inset-bottom,0px))] left-0 right-0 flex justify-center pointer-events-none z-10 px-4">
            <div className="flex flex-row gap-3 sm:gap-4 w-full max-w-[420px] justify-center pointer-events-auto">
              <button
                type="button"
                data-mode="solo"
                data-next-step="map"
                onClick={() => pickMode('solo')}
                className="flex-1 min-h-[50px] sm:min-h-[54px] px-6 py-3 rounded-md font-display font-bold text-sm sm:text-base tracking-[0.16em] uppercase text-slate-950 transition-transform active:scale-[0.98] cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, #38bdf8 0%, #0ea5e9 55%, #0284c7 100%)',
                  boxShadow:
                    matchMode === 'solo'
                      ? '0 0 0 2px rgba(255,255,255,0.5), 0 8px 26px rgba(14, 165, 233, 0.42)'
                      : '0 8px 24px rgba(14, 165, 233, 0.34), inset 0 1px 0 rgba(255,255,255,0.45)',
                }}
              >
                SOLO
              </button>
              <button
                type="button"
                data-mode="squad"
                data-next-step="map"
                onClick={() => pickMode('squad')}
                className="flex-1 min-h-[50px] sm:min-h-[54px] px-6 py-3 rounded-md font-display font-bold text-sm sm:text-base tracking-[0.16em] uppercase text-slate-950 transition-transform active:scale-[0.98] cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, #fb923c 0%, #f97316 55%, #ea580c 100%)',
                  boxShadow:
                    matchMode === 'squad'
                      ? '0 0 0 2px rgba(255,255,255,0.5), 0 8px 26px rgba(249, 115, 22, 0.42)'
                      : '0 8px 24px rgba(249, 115, 22, 0.34), inset 0 1px 0 rgba(255,255,255,0.45)',
                }}
              >
                SQUAD
              </button>
            </div>
          </div>

          {/* Drag-to-orbit surface over the 3D character on the right */}
          <div
            className="absolute top-[16%] bottom-[16%] right-[2%] sm:right-[4%] w-[38%] sm:w-[34%] touch-none pointer-events-auto"
            aria-label="Otáčení 3D operátora"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            style={{ cursor: 'grab' }}
          />
        </>
      ) : (
        /* Step 2: Auto-spinning 3D Map Preview — mirrors class selection layout */
        <div className="relative h-full flex flex-col justify-between pointer-events-none">
          <div className="self-start pointer-events-auto">
            <EchoZoneLogo
              records={records}
              className="w-[min(76vw,340px)] sm:w-[390px] h-auto shrink-0"
            />
          </div>

          {/* Map info + switcher centered on the left (matching character description layout) */}
          <div className="absolute top-[18%] sm:top-[20%] bottom-[10%] left-0 w-[58%] sm:w-[60%] flex items-center justify-center px-4 sm:px-8 pointer-events-none">
            <div className="w-full max-w-[440px] sm:max-w-[520px] flex flex-col items-center text-center pointer-events-auto">
              <div className="text-xs sm:text-sm font-mono-num tracking-[0.18em] text-slate-300/90 uppercase drop-shadow">
                2/2 · {matchMode === 'squad' ? 'Squad' : 'Solo'} · Vyber si flek
              </div>
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
                <span
                  className="font-display font-bold text-4xl sm:text-5xl tracking-wide drop-shadow"
                  style={{ color: activeMapDef.accentColor }}
                >
                  {activeMapDef.name}
                </span>
                <span
                  className="px-2.5 py-0.5 rounded text-[11px] sm:text-xs font-mono-num font-bold tracking-wider uppercase"
                  style={{
                    background: `${activeMapDef.accentColor}24`,
                    color: activeMapDef.accentColor,
                    border: `1px solid ${activeMapDef.accentColor}66`,
                  }}
                >
                  {activeMapDef.badge}
                </span>
              </div>
              <div className="mt-1 font-mono-num text-xs sm:text-sm text-slate-300/90 drop-shadow">
                {activeMapDef.subtitle} · {activeMapDef.location}
              </div>
              <p className="mt-6 sm:mt-8 text-base sm:text-xl leading-relaxed text-slate-100 drop-shadow">
                {activeMapDef.desc}
              </p>

              {/* Map switcher buttons directly underneath description */}
              <div className="mt-8 sm:mt-11 flex items-center justify-center gap-5">
                <button
                  type="button"
                  aria-label="Předchozí mapa"
                  onClick={() => cycleMap(-1)}
                  className="w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center rounded-full text-slate-50 transition-all hover:scale-105 active:scale-95 cursor-pointer backdrop-blur-sm"
                  style={{
                    background:
                      'radial-gradient(circle at 30% 24%, rgba(30, 58, 95, 0.78), rgba(7, 13, 24, 0.94))',
                    border: `1.5px solid ${activeMapDef.accentColor}88`,
                    boxShadow: `0 8px 24px rgba(0, 0, 0, 0.55), 0 0 16px ${activeMapDef.accentColor}30, inset 0 1px 0 rgba(255, 255, 255, 0.24)`,
                  }}
                >
                  <Chevron dir="left" />
                </button>

                <div
                  className="flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-full backdrop-blur-sm"
                  role="group"
                  aria-label="Výběr mapy"
                  style={{
                    background: 'rgba(7, 13, 24, 0.72)',
                    border: '1px solid rgba(148, 186, 224, 0.24)',
                    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
                  }}
                >
                  {MAP_ORDER.map((mapKey, i) => {
                    const def = MAPS[mapKey];
                    const isSelected = i === activeMapIndex;
                    return (
                      <button
                        key={mapKey}
                        type="button"
                        data-map={mapKey}
                        aria-label={def.name}
                        aria-pressed={isSelected}
                        onClick={() => onSelectMap(mapKey)}
                        className="w-2.5 h-2.5 rounded-full cursor-pointer transition-all"
                        style={{
                          background: isSelected ? def.accentColor : 'rgba(148, 186, 224, 0.38)',
                          boxShadow: isSelected ? `0 0 10px ${def.accentColor}` : undefined,
                          transform: isSelected ? 'scale(1.45)' : undefined,
                        }}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  aria-label="Další mapa"
                  onClick={() => cycleMap(1)}
                  className="w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center rounded-full text-slate-50 transition-all hover:scale-105 active:scale-95 cursor-pointer backdrop-blur-sm"
                  style={{
                    background:
                      'radial-gradient(circle at 30% 24%, rgba(30, 58, 95, 0.78), rgba(7, 13, 24, 0.94))',
                    border: `1.5px solid ${activeMapDef.accentColor}88`,
                    boxShadow: `0 8px 24px rgba(0, 0, 0, 0.55), 0 0 16px ${activeMapDef.accentColor}30, inset 0 1px 0 rgba(255, 255, 255, 0.24)`,
                  }}
                >
                  <Chevron dir="right" />
                </button>
              </div>
            </div>
          </div>

          {/* Right half centered column: ZPĚT NA CYPA at top; NOC/DEN above JDEM DO PIČI at bottom */}
          <div className="absolute right-0 top-[10%] sm:top-[12%] bottom-[8%] sm:bottom-[10%] w-[42%] sm:w-[40%] z-20 flex flex-col items-center justify-between px-4 sm:px-6 pointer-events-none">
            <button
              type="button"
              onClick={() => setStep('class')}
              className="pointer-events-auto w-full max-w-[270px] sm:max-w-[320px] min-h-[48px] sm:min-h-[54px] px-6 py-3 rounded-lg font-display font-bold text-sm sm:text-base tracking-[0.14em] uppercase text-slate-100 bg-slate-900/85 backdrop-blur-md border border-slate-600/70 hover:border-slate-400 hover:bg-slate-800/90 transition-colors cursor-pointer"
            >
              ← ZPĚT NA CYPA
            </button>

            <div className="pointer-events-auto w-full max-w-[270px] sm:max-w-[320px] flex flex-col gap-3 sm:gap-3.5">
              {/* Day / Night toggle right above JDEM DO PIČI */}
              <div
                className="grid grid-cols-2 p-1 rounded-lg bg-slate-950/85 backdrop-blur-md border border-slate-700/80 shadow-lg"
                role="group"
                aria-label="Denní nebo noční režim"
              >
                <button
                  type="button"
                  data-time="night"
                  aria-pressed={selectedTimeOfDay === 'night'}
                  onClick={() => onSelectTimeOfDay('night')}
                  className="px-3 py-2.5 rounded-md text-xs sm:text-sm font-display font-bold tracking-wider uppercase transition-all cursor-pointer"
                  style={{
                    background: selectedTimeOfDay === 'night' ? 'rgba(56, 189, 248, 0.24)' : 'transparent',
                    color: selectedTimeOfDay === 'night' ? '#7dd3fc' : '#94a3b8',
                    border: selectedTimeOfDay === 'night' ? '1px solid rgba(56, 189, 248, 0.6)' : '1px solid transparent',
                  }}
                >
                  🌙 NOC
                </button>
                <button
                  type="button"
                  data-time="day"
                  aria-pressed={selectedTimeOfDay === 'day'}
                  onClick={() => onSelectTimeOfDay('day')}
                  className="px-3 py-2.5 rounded-md text-xs sm:text-sm font-display font-bold tracking-wider uppercase transition-all cursor-pointer"
                  style={{
                    background: selectedTimeOfDay === 'day' ? 'rgba(250, 204, 21, 0.24)' : 'transparent',
                    color: selectedTimeOfDay === 'day' ? '#fde047' : '#94a3b8',
                    border: selectedTimeOfDay === 'day' ? '1px solid rgba(250, 204, 21, 0.6)' : '1px solid transparent',
                  }}
                >
                  ☀️ DEN
                </button>
              </div>

              <button
                type="button"
                data-start="true"
                onClick={onStart}
                className="w-full min-h-[60px] sm:min-h-[68px] px-6 py-4 rounded-lg font-display font-bold text-base sm:text-lg tracking-[0.16em] uppercase text-slate-950 transition-transform hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
                style={{
                  background:
                    selectedMap === 'dov'
                      ? 'linear-gradient(135deg, #fb923c 0%, #f97316 55%, #ea580c 100%)'
                      : selectedMap === 'stodolni'
                        ? 'linear-gradient(135deg, #f472b6 0%, #ec4899 55%, #db2777 100%)'
                        : selectedMap === 'bazaly'
                          ? 'linear-gradient(135deg, #60a5fa 0%, #3b82f6 55%, #2563eb 100%)'
                          : selectedMap === 'svinov'
                            ? 'linear-gradient(135deg, #fb923c 0%, #ea580c 55%, #c2410c 100%)'
                            : 'linear-gradient(135deg, #38bdf8 0%, #0ea5e9 55%, #0284c7 100%)',
                  boxShadow:
                    selectedMap === 'dov'
                      ? '0 10px 28px rgba(249, 115, 22, 0.45), inset 0 1px 0 rgba(255,255,255,0.45)'
                      : selectedMap === 'stodolni'
                        ? '0 10px 28px rgba(236, 72, 153, 0.45), inset 0 1px 0 rgba(255,255,255,0.45)'
                        : selectedMap === 'bazaly'
                          ? '0 10px 28px rgba(59, 130, 246, 0.48), inset 0 1px 0 rgba(255,255,255,0.45)'
                          : selectedMap === 'svinov'
                            ? '0 10px 28px rgba(234, 88, 12, 0.48), inset 0 1px 0 rgba(255,255,255,0.45)'
                            : '0 10px 28px rgba(14, 165, 233, 0.45), inset 0 1px 0 rgba(255,255,255,0.45)',
                }}
              >
                JDEM DO PIČI
              </button>
            </div>
          </div>

          <div className="text-[11px] sm:text-xs text-slate-300/85 tracking-wide pointer-events-auto max-w-[380px] drop-shadow">
            {isTouchDevice
              ? `Operátor: ${activeDef.name} · Šipky mění flek`
              : `Operátor: ${activeDef.name} · ← → mapa · ↑ ↓ den/noc · Esc zpět · Enter start`}
          </div>
        </div>
      )}
    </div>
  );
};
