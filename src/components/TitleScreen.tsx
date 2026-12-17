import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CLASSES,
  CLASS_ORDER,
  MAPS,
  WEAPONS,
  isShieldClass,
  type ClassKey,
  type MapKey,
  type MatchMode,
  type SavedRecords,
  type SquadMates,
  type TimeOfDay,
} from '../game/types';
import { EchoZoneLogo } from './LobbyLogo';
import { WeaponSilhouette } from './Icons';
import { toLogicalPoint } from '../game/viewport';

interface TitleScreenProps {
  selectedClass: ClassKey;
  selectedMap: MapKey;
  selectedTimeOfDay: TimeOfDay;
  matchMode: MatchMode;
  squadMates: SquadMates;
  records: SavedRecords;
  isTouchDevice: boolean;
  onSelectClass: (cls: ClassKey) => void;
  onSelectMap: (map: MapKey) => void;
  onSelectTimeOfDay: (time: TimeOfDay) => void;
  onSelectMatchMode: (mode: MatchMode) => void;
  onSelectSquadMate: (index: 0 | 1, cls: ClassKey) => void;
  onPreviewClass: (cls: ClassKey) => void;
  onStart: () => void;
  onOrbitOperator: (deltaYaw: number) => void;
  onTitleStepChange: (step: 'mode' | 'class' | 'squad' | 'map') => void;
  onOpenSettings: () => void;
}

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

const ClassAbilityIcon: React.FC<{ cls: ClassKey; className?: string }> = ({ cls, className = 'w-6 h-6 sm:w-7 sm:h-7' }) => {
  if (isShieldClass(cls)) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
        <path d="M12 2.5L4.5 5.8v5.7c0 4.9 3.2 9.2 7.5 10.5 4.3-1.3 7.5-5.6 7.5-10.5V5.8L12 2.5z" strokeLinejoin="round" />
        <path d="M12 7v9M8.5 11.5h7" strokeLinecap="round" />
      </svg>
    );
  }
  if (cls === 'medic') {
    // Medkit cross (Pracák: +35 HP)
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className={className} aria-hidden="true">
        <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
        <path d="M12 7.5v9M7.5 12h9" strokeLinecap="round" />
      </svg>
    );
  }
  if (cls === 'tank') {
    // Lightning sprint bolt (Dojezd: +35 % speed)
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
        <path d="M13 2L5.5 13h5.5l-1 9 8.5-12H13l0-8z" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    );
  }
  // Sniper (Kotel: armor-piercing reticle)
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" strokeLinecap="round" />
    </svg>
  );
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedClass,
  selectedMap,
  selectedTimeOfDay,
  matchMode,
  squadMates,
  records,
  isTouchDevice,
  onSelectClass,
  onSelectMap,
  onSelectTimeOfDay,
  onSelectMatchMode,
  onSelectSquadMate,
  onPreviewClass,
  onStart,
  onOrbitOperator,
  onTitleStepChange,
  onOpenSettings,
}) => {
  const [step, setStep] = useState<'class' | 'squad' | 'map'>('class');
  const [mateSlot, setMateSlot] = useState<0 | 1>(0);
  const dragRef = useRef<{ pointerId: number; lastX: number } | null>(null);

  useEffect(() => {
    onTitleStepChange(step);
  }, [step, onTitleStepChange]);

  const pickMode = useCallback(
    (mode: MatchMode) => {
      onSelectMatchMode(mode);
      if (mode === 'squad') {
        setMateSlot(0);
        onPreviewClass(squadMates[0]);
        setStep('squad');
      } else {
        setStep('map');
      }
    },
    [onPreviewClass, onSelectMatchMode, squadMates],
  );

  const focusMate = useCallback(
    (slot: 0 | 1) => {
      setMateSlot(slot);
      onPreviewClass(squadMates[slot]);
    },
    [onPreviewClass, squadMates],
  );

  const cyclePicker = useCallback(
    (dir: -1 | 1) => {
      const current = step === 'squad' ? squadMates[mateSlot] : selectedClass;
      const idx = CLASS_ORDER.indexOf(current);
      const next = CLASS_ORDER[(idx + dir + CLASS_ORDER.length) % CLASS_ORDER.length];
      if (step === 'squad') onSelectSquadMate(mateSlot, next);
      else onSelectClass(next);
    },
    [mateSlot, onSelectClass, onSelectSquadMate, selectedClass, squadMates, step],
  );

  const pickListedClass = useCallback(
    (key: ClassKey) => {
      if (step === 'squad') onSelectSquadMate(mateSlot, key);
      else onSelectClass(key);
    },
    [mateSlot, onSelectClass, onSelectSquadMate, step],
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
          cyclePicker(-1);
          return;
        }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          cyclePicker(1);
        }
      } else if (step === 'squad') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          setStep('map');
          return;
        }
        if (e.code === 'Escape' || e.code === 'Backspace') {
          e.preventDefault();
          setStep('class');
          return;
        }
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          cyclePicker(-1);
          return;
        }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          cyclePicker(1);
          return;
        }
        if (e.code === 'ArrowUp' || e.code === 'Digit1') {
          e.preventDefault();
          focusMate(0);
          return;
        }
        if (e.code === 'ArrowDown' || e.code === 'Digit2') {
          e.preventDefault();
          focusMate(1);
        }
      } else {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          onStart();
          return;
        }
        if (e.code === 'Escape' || e.code === 'Backspace') {
          e.preventDefault();
          if (matchMode === 'squad') {
            onPreviewClass(squadMates[mateSlot]);
            setStep('squad');
          } else {
            setStep('class');
          }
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
  }, [step, cyclePicker, cycleMap, focusMate, mateSlot, onPreviewClass, onSelectTimeOfDay, selectedTimeOfDay, onStart, pickMode, matchMode, squadMates]);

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

  const pickerClass = step === 'squad' ? squadMates[mateSlot] : selectedClass;
  const activeDef = CLASSES[pickerClass];
  const activeWpn = WEAPONS[activeDef.primary];
  const activeIndex = CLASS_ORDER.indexOf(pickerClass);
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

      <button
        type="button"
        onClick={onOpenSettings}
        aria-label="Nastavení"
        data-testid="open-settings"
        className="absolute top-2 right-3 sm:top-3 sm:right-4 z-30 pointer-events-auto w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-full text-slate-200 bg-slate-900/75 backdrop-blur-md border border-slate-600/70 hover:text-sky-300 hover:border-sky-400/70 transition-colors cursor-pointer"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <circle cx="12" cy="12" r="3.1" />
          <path
            d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.9 19.3a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.7 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.09A1.7 1.7 0 0 0 15.1 4.7a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.14.33.4.6.73.76.2.1.42.15.65.15H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1.09z"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {step !== 'map' ? (
        <>
          <div className="relative h-full flex flex-col justify-between">
            <div className="self-start pointer-events-auto">
              <EchoZoneLogo
                records={records}
                className="ez-logo-corner"
              />
            </div>

            {/* Top-center step title */}
            <div className="absolute top-2 sm:top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none text-center">
              <div className="text-xs sm:text-sm font-mono-num font-bold tracking-[0.22em] text-slate-200/90 uppercase drop-shadow">
                {step === 'squad' ? `2/3 · PARŤÁK ${mateSlot + 1}` : '1/2 · VYBER SI CYPA'}
              </div>
            </div>

            {/* Operator info (left) + vertical stats (middle-right) + switcher underneath */}
            <div className="absolute top-[16%] sm:top-[18%] bottom-[15%] left-0 w-[62%] sm:w-[64%] flex flex-col items-center justify-center px-3 sm:px-7 pointer-events-none">
              <div className="w-full max-w-[540px] sm:max-w-[620px] flex flex-col items-center pointer-events-auto">
                {/* Two columns: Left = name, weapon, weapon stats, ability. Right = HP / VESTA / RYCHLOST */}
                <div className="w-full flex items-start justify-between gap-4 sm:gap-7">
                  <div className="flex-1 min-w-0 flex flex-col items-start text-left">
                    {step === 'squad' && (
                      <div className="mb-3 flex w-full gap-2">
                        {([0, 1] as const).map((i) => {
                          const key = squadMates[i];
                          const def = CLASSES[key];
                          const on = mateSlot === i;
                          return (
                            <button
                              key={i}
                              type="button"
                              data-squad-slot={i}
                              aria-pressed={on}
                              onClick={() => focusMate(i)}
                              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md text-left cursor-pointer"
                              style={{
                                background: on ? 'rgba(249, 115, 22, 0.18)' : 'rgba(8, 15, 26, 0.72)',
                                border: on
                                  ? '1.5px solid rgba(251, 146, 60, 0.9)'
                                  : '1px solid rgba(148, 186, 224, 0.28)',
                              }}
                            >
                              <div className="font-mono-num text-[10px] tracking-wider text-slate-400">
                                PARŤÁK {i + 1}
                              </div>
                              <div
                                className="font-display font-bold text-sm truncate"
                                style={{ color: def.accentColor }}
                              >
                                {def.name}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <span
                      className="font-display font-bold text-3xl sm:text-4xl tracking-wide leading-none drop-shadow"
                      style={{ color: activeDef.accentColor }}
                    >
                      {activeDef.name}
                    </span>

                    <div className="mt-2 flex items-center gap-2 text-slate-100">
                      <WeaponSilhouette weapon={activeWpn.key} className="w-11 h-4 text-slate-200" />
                      <span className="font-display font-semibold text-sm sm:text-base tracking-wide leading-none">
                        {activeWpn.name}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-col gap-0.5 text-xs sm:text-sm leading-snug text-slate-200">
                      <span>
                        Škoda{' '}
                        <span className="text-slate-50 font-semibold">
                          {activeWpn.pellets > 1
                            ? `${Math.round(activeWpn.dmg * activeWpn.pellets)} (${activeWpn.pellets} broků)`
                            : activeWpn.dmg}
                        </span>
                      </span>
                      <span>
                        <span className="text-slate-50 font-semibold">{activeWpn.mag}</span> nábojů v zásobníku
                      </span>
                      <span>
                        <span className="text-slate-50 font-semibold">
                          {activeWpn.fireRate > 0 ? Math.round(60 / activeWpn.fireRate) : 0}
                        </span>{' '}
                        ran za minutu
                      </span>
                      <span>
                        Dostřel <span className="text-slate-50 font-semibold">{activeWpn.range} m</span>
                      </span>
                    </div>

                    <div className="mt-3 flex items-start gap-2.5 max-w-[18rem] sm:max-w-[20rem]">
                      <span className="mt-0.5 shrink-0" style={{ color: activeDef.accentColor }}>
                        <ClassAbilityIcon cls={pickerClass} className="w-6 h-6 sm:w-7 sm:h-7" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2" style={{ color: activeDef.accentColor }}>
                          <span className="font-display font-bold text-base sm:text-lg tracking-wide leading-none">
                            {activeDef.abilityName}
                          </span>
                          <span className="font-mono-num text-xs text-slate-400 leading-none">
                            obnova {activeDef.abilityCd} s
                          </span>
                        </div>
                        <p className="mt-1 text-sm leading-snug text-slate-200">
                          {activeDef.desc}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Right (between description and 3D character): HP, VESTA, RYCHLOST stacked vertically */}
                  <div className="w-[140px] sm:w-[178px] shrink-0 flex flex-col gap-3.5 pt-2 sm:pt-3 font-mono-num text-xs sm:text-[13px]">
                    {[
                      { label: 'HP', val: activeDef.hp, max: 130, color: '#22c55e' },
                      { label: 'VESTA', val: activeDef.armor, max: 110, color: '#38bdf8' },
                      { label: 'RYCHLOST', val: activeDef.speed, max: 7.0, color: activeDef.accentColor, fmt: (v: number) => v.toFixed(1) },
                    ].map((st) => (
                      <div key={st.label} className="flex flex-col gap-1.5">
                        <div className="flex justify-between items-baseline">
                          <span className="text-slate-400 tracking-wider text-[11px] sm:text-xs">{st.label}</span>
                          <span className="text-slate-50 font-bold">{st.fmt ? st.fmt(st.val) : st.val}</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-800/95 overflow-hidden border border-slate-700/60">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.min(100, Math.round((st.val / st.max) * 100))}%`,
                              backgroundColor: st.color,
                              boxShadow: `0 0 8px ${st.color}88`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Operator switcher buttons directly underneath description & stats */}
                <div className="mt-8 sm:mt-11 flex items-center justify-center gap-5">
                  <button
                    type="button"
                    aria-label="Předchozí operátor"
                    onClick={() => cyclePicker(-1)}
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
                        onClick={() => pickListedClass(key)}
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
                    onClick={() => cyclePicker(1)}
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
              {step === 'squad'
                ? isTouchDevice
                  ? 'Táhni a toč cypem · Šipky mění parťáka'
                  : 'Táhni myší · ← → třída · ↑ ↓ parťák · Enter mapa'
                : isTouchDevice
                  ? 'Táhni a toč cypem · Šipky mění kamoše'
                  : 'Táhni myší · ← → kamoš · Enter mapa'}
            </div>
          </div>

          <div className="absolute bottom-[max(12px,env(safe-area-inset-bottom,0px))] left-0 right-0 flex justify-center pointer-events-none z-10 px-4">
            <div className="flex flex-row gap-3 sm:gap-4 w-full max-w-[24rem] justify-center pointer-events-auto">
              {step === 'squad' ? (
                <>
                  <button
                    type="button"
                    onClick={() => setStep('class')}
                    className="flex-1 min-h-[3rem] px-5 py-2.5 rounded-md font-display font-bold text-sm sm:text-base tracking-[0.16em] uppercase text-slate-100 transition-transform active:scale-[0.98] cursor-pointer bg-slate-900/85 border border-slate-500/70"
                  >
                    ZPĚT
                  </button>
                  <button
                    type="button"
                    data-next-step="map"
                    onClick={() => setStep('map')}
                    className="flex-1 min-h-[3rem] px-5 py-2.5 rounded-md font-display font-bold text-sm sm:text-base tracking-[0.16em] uppercase text-slate-950 transition-transform active:scale-[0.98] cursor-pointer"
                    style={{
                      background: 'linear-gradient(135deg, #fb923c 0%, #f97316 55%, #ea580c 100%)',
                      boxShadow: '0 8px 24px rgba(249, 115, 22, 0.34), inset 0 1px 0 rgba(255,255,255,0.45)',
                    }}
                  >
                    MAPA
                  </button>
                </>
              ) : (
                <>
                <button
                type="button"
                data-mode="solo"
                data-next-step="map"
                onClick={() => pickMode('solo')}
                className="flex-1 min-h-[3rem] px-5 py-2.5 rounded-md font-display font-bold text-sm sm:text-base tracking-[0.16em] uppercase text-slate-950 transition-transform active:scale-[0.98] cursor-pointer"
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
                data-next-step="squad"
                onClick={() => pickMode('squad')}
                className="flex-1 min-h-[3rem] px-5 py-2.5 rounded-md font-display font-bold text-sm sm:text-base tracking-[0.16em] uppercase text-slate-950 transition-transform active:scale-[0.98] cursor-pointer"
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
                </>
              )}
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
              className="ez-logo-corner"
            />
          </div>

          {/* Map info + switcher centered on the left (matching character description layout) */}
          <div className="absolute top-[18%] sm:top-[20%] bottom-[10%] left-0 w-[58%] sm:w-[60%] flex items-center justify-center px-4 sm:px-8 pointer-events-none">
            <div className="w-full max-w-[28rem] sm:max-w-[31rem] flex flex-col items-center text-center pointer-events-auto">
              <div className="text-xs sm:text-sm font-mono-num tracking-[0.18em] text-slate-300/90 uppercase drop-shadow">
                {matchMode === 'squad' ? '3/3' : '2/2'} · {matchMode === 'squad' ? 'Squad' : 'Solo'} · Vyber si flek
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
              onClick={() => {
                if (matchMode === 'squad') {
                  onPreviewClass(squadMates[mateSlot]);
                  setStep('squad');
                } else {
                  setStep('class');
                }
              }}
              className="pointer-events-auto w-full max-w-[17rem] sm:max-w-[19rem] min-h-[2.85rem] px-5 py-2.5 rounded-lg font-display font-bold text-sm sm:text-base tracking-[0.14em] uppercase text-slate-100 bg-slate-900/85 backdrop-blur-md border border-slate-600/70 hover:border-slate-400 hover:bg-slate-800/90 transition-colors cursor-pointer"
            >
              {matchMode === 'squad' ? '← ZPĚT NA PARŤÁKY' : '← ZPĚT NA CYPA'}
            </button>

            <div className="pointer-events-auto w-full max-w-[17rem] sm:max-w-[19rem] flex flex-col gap-2.5 sm:gap-3">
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
                className="w-full min-h-[3.5rem] px-5 py-3 rounded-lg font-display font-bold text-base sm:text-lg tracking-[0.16em] uppercase text-slate-950 transition-transform hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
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
            {matchMode === 'squad'
              ? isTouchDevice
                ? `Ty: ${CLASSES[selectedClass].name} · ${CLASSES[squadMates[0]].name} + ${CLASSES[squadMates[1]].name}`
                : `Ty: ${CLASSES[selectedClass].name} · Parťáci: ${CLASSES[squadMates[0]].name}, ${CLASSES[squadMates[1]].name} · Esc zpět`
              : isTouchDevice
                ? `Operátor: ${activeDef.name} · Šipky mění flek`
                : `Operátor: ${activeDef.name} · ← → mapa · ↑ ↓ den/noc · Esc zpět · Enter start`}
          </div>
        </div>
      )}
    </div>
  );
};
