import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CLASSES,
  MAPS,
  type ClassKey,
  type MapKey,
  type MatchMode,
  type TimeOfDay,
} from '../game/types';
import { EchoZoneLogo } from './LobbyLogo';

interface TitleScreenProps {
  selectedClass: ClassKey;
  selectedMap: MapKey;
  selectedTimeOfDay: TimeOfDay;
  matchMode: MatchMode;
  isTouchDevice: boolean;
  onSelectClass: (cls: ClassKey) => void;
  onSelectMap: (map: MapKey) => void;
  onSelectTimeOfDay: (time: TimeOfDay) => void;
  onSelectMatchMode: (mode: MatchMode) => void;
  onStart: () => void;
  onOrbitOperator: (deltaYaw: number) => void;
  onTitleStepChange: (step: 'mode' | 'class' | 'map') => void;
  onOrbitMap: (deltaYaw: number, deltaPitch: number) => void;
  onZoomMap: (scaleFactor: number) => void;
  onPanMap: (screenDx: number, screenDy: number) => void;
  onResetMapCamera: () => void;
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
  isTouchDevice,
  onSelectClass,
  onSelectMap,
  onSelectTimeOfDay,
  onSelectMatchMode,
  onStart,
  onOrbitOperator,
  onTitleStepChange,
  onOrbitMap,
  onZoomMap,
  onPanMap,
  onResetMapCamera,
}) => {
  const [step, setStep] = useState<'mode' | 'class' | 'map'>('mode');
  const [modeHighlight, setModeHighlight] = useState<MatchMode>(matchMode);
  const dragRef = useRef<{ pointerId: number; lastX: number } | null>(null);
  const mapPointersRef = useRef<Map<number, { x: number; y: number; button: number }>>(new Map());
  const pinchDistRef = useRef<number | null>(null);
  const mapRef = useRef(selectedMap);
  mapRef.current = selectedMap;

  useEffect(() => {
    onTitleStepChange(step);
  }, [step, onTitleStepChange]);

  // Splash: auto-flip Svinov ↔ DOV every 10s
  useEffect(() => {
    if (step !== 'mode') return;
    if (mapRef.current !== 'svinov' && mapRef.current !== 'dov') {
      onSelectMap('dov');
    }
    const id = window.setInterval(() => {
      onSelectMap(mapRef.current === 'svinov' ? 'dov' : 'svinov');
    }, 10000);
    return () => window.clearInterval(id);
  }, [step, onSelectMap]);

  const pickMode = useCallback(
    (mode: MatchMode) => {
      onSelectMatchMode(mode);
      setModeHighlight(mode);
      setStep('class');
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
      if (step === 'mode') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          setModeHighlight('solo');
          return;
        }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          setModeHighlight('squad');
          return;
        }
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          pickMode(modeHighlight);
        }
        return;
      }
      if (step === 'class') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          setStep('map');
          return;
        }
        if (e.code === 'Escape' || e.code === 'Backspace') {
          e.preventDefault();
          setStep('mode');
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
  }, [step, cycleClass, cycleMap, onSelectTimeOfDay, selectedTimeOfDay, onStart, pickMode, modeHighlight]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragRef.current = { pointerId: e.pointerId, lastX: e.clientX };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.lastX;
    drag.lastX = e.clientX;
    if (dx !== 0) onOrbitOperator(dx * 0.012);
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) dragRef.current = null;
  };

  const onMapPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    mapPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button });
    e.currentTarget.setPointerCapture(e.pointerId);
    if (mapPointersRef.current.size === 2) {
      const pts = Array.from(mapPointersRef.current.values());
      pinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  };

  const onMapPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = mapPointersRef.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    mapPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY, button: prev.button });

    if (mapPointersRef.current.size === 1) {
      if (prev.button === 2 || e.shiftKey || (e.buttons & 2) !== 0) {
        onPanMap(dx, dy);
      } else {
        onOrbitMap(dx * 0.0085, dy * 0.0065);
      }
    } else if (mapPointersRef.current.size >= 2) {
      const pts = Array.from(mapPointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (pinchDistRef.current && dist > 10) {
        onZoomMap(pinchDistRef.current / dist);
      }
      pinchDistRef.current = dist;
      onPanMap(dx * 0.5, dy * 0.5);
    }
  };

  const endMapPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    mapPointersRef.current.delete(e.pointerId);
    if (mapPointersRef.current.size < 2) {
      pinchDistRef.current = null;
    }
  };

  const onMapWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY === 0) return;
    onZoomMap(e.deltaY > 0 ? 1.1 : 0.91);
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
            step === 'map' || step === 'mode'
              ? 'linear-gradient(180deg, rgba(6,10,16,0.55) 0%, transparent 22%, transparent 62%, rgba(6,10,16,0.88) 100%)'
              : 'linear-gradient(180deg, rgba(6,10,16,0.55) 0%, rgba(6,10,16,0.18) 38%, rgba(6,10,16,0.28) 72%, rgba(6,10,16,0.82) 100%)',
        }}
      />
      <div
        className="absolute inset-0 hidden sm:block pointer-events-none"
        style={{
          background:
            step === 'map' || step === 'mode'
              ? 'linear-gradient(180deg, rgba(6,10,16,0.5) 0%, transparent 20%, transparent 68%, rgba(6,10,16,0.86) 100%)'
              : 'linear-gradient(100deg, rgba(6,10,16,0.92) 0%, rgba(7,12,20,0.58) 34%, rgba(7,12,20,0.08) 58%, transparent 100%)',
        }}
      />

      {step === 'mode' ? (
        <div className="relative h-full flex flex-col items-center justify-between pointer-events-none">
          <div className="pt-2 sm:pt-4 pointer-events-auto">
            <EchoZoneLogo className="w-[360px] sm:w-[560px] h-auto shrink-0 mx-auto" />
          </div>

          <div className="flex flex-col items-center gap-3 sm:gap-4 pb-[max(28px,env(safe-area-inset-bottom,0px))] pointer-events-auto w-full max-w-[520px] px-4">
            <div className="text-[11px] sm:text-xs font-mono-num tracking-[0.2em] text-slate-300/90 uppercase drop-shadow">
              {selectedMap === 'svinov' ? 'Svinov nádraží' : 'DOV · Vítkovice'} · průlet
            </div>
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 w-full justify-center">
              <button
                type="button"
                data-mode="solo"
                aria-pressed={modeHighlight === 'solo'}
                onClick={() => pickMode('solo')}
                className="flex-1 min-h-[56px] sm:min-h-[64px] px-6 py-3.5 rounded-md font-display font-bold text-base sm:text-lg tracking-[0.16em] uppercase text-slate-950 transition-transform active:scale-[0.98] cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, #38bdf8 0%, #0ea5e9 55%, #0284c7 100%)',
                  boxShadow:
                    modeHighlight === 'solo'
                      ? '0 0 0 2px rgba(255,255,255,0.55), 0 10px 28px rgba(14, 165, 233, 0.45)'
                      : '0 8px 26px rgba(14, 165, 233, 0.35), inset 0 1px 0 rgba(255,255,255,0.45)',
                }}
              >
                SOLO
              </button>
              <button
                type="button"
                data-mode="squad"
                aria-pressed={modeHighlight === 'squad'}
                onClick={() => pickMode('squad')}
                className="flex-1 min-h-[56px] sm:min-h-[64px] px-6 py-3.5 rounded-md font-display font-bold text-base sm:text-lg tracking-[0.16em] uppercase text-slate-950 transition-transform active:scale-[0.98] cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, #fb923c 0%, #f97316 55%, #ea580c 100%)',
                  boxShadow:
                    modeHighlight === 'squad'
                      ? '0 0 0 2px rgba(255,255,255,0.55), 0 10px 28px rgba(249, 115, 22, 0.45)'
                      : '0 8px 26px rgba(249, 115, 22, 0.35), inset 0 1px 0 rgba(255,255,255,0.45)',
                }}
              >
                SQUAD
              </button>
            </div>
            <div className="text-[10px] sm:text-[11px] font-mono-num text-slate-400/90 text-center">
              {isTouchDevice ? 'Solo = sám · Squad = +2 AI kámoši' : '← → výběr · Enter potvrdit · Solo / Squad'}
            </div>
          </div>
        </div>
      ) : step === 'class' ? (
        <>
          <div className="relative h-full flex flex-col justify-between">
            <div className="w-full max-w-[560px] pointer-events-auto">
              <EchoZoneLogo className="w-[400px] sm:w-[600px] h-auto shrink-0" />
            </div>

            <div className="absolute top-[28%] sm:top-[32%] left-4 sm:left-8 max-w-[380px] sm:max-w-[420px] pointer-events-auto">
              <div className="text-[11px] sm:text-xs font-mono-num tracking-[0.18em] text-slate-400 uppercase">
                2/3 · {matchMode === 'squad' ? 'Squad' : 'Solo'} · Vyber si cypa
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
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
              <div className="mt-3 grid grid-cols-3 gap-2.5 max-w-[320px] font-mono-num text-[11px]">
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
            </div>

            <div className="text-[11px] sm:text-xs text-slate-400/90 tracking-wide pointer-events-auto max-w-[340px]">
              {isTouchDevice
                ? 'Táhni a toč cypem · Šipky mění kamoše · Zpět = režim'
                : 'Táhni myší · ← → kamoš · Enter mapa · Esc režim'}
            </div>
          </div>

          <div className="absolute bottom-[max(18px,env(safe-area-inset-bottom,0px))] left-0 right-0 flex justify-center pointer-events-auto z-10">
            <button
              type="button"
              data-next-step="map"
              onClick={() => setStep('map')}
              className="w-auto min-w-[230px] px-8 py-3.5 rounded-md font-display font-bold text-sm sm:text-base tracking-[0.14em] uppercase text-slate-950 transition-transform active:scale-[0.98] cursor-pointer"
              style={{
                background: 'linear-gradient(135deg, #38bdf8 0%, #0ea5e9 55%, #0284c7 100%)',
                boxShadow: '0 8px 26px rgba(14, 165, 233, 0.38), inset 0 1px 0 rgba(255,255,255,0.45)',
              }}
            >
              VYBRAT FLEK →
            </button>
          </div>

          <div
            className="absolute top-[22%] bottom-[20%] right-[2%] sm:right-[4%] w-[38%] sm:w-[34%] flex items-center justify-between touch-none pointer-events-auto"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            style={{ cursor: 'grab' }}
          >
            <button
              type="button"
              aria-label="Předchozí operátor"
              onClick={() => cycleClass(-1)}
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center rounded-full text-slate-100 cursor-pointer"
              style={{
                background: 'rgba(8, 14, 22, 0.55)',
                border: '1px solid rgba(148, 186, 224, 0.32)',
                boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
              }}
            >
              <Chevron dir="left" />
            </button>
            <button
              type="button"
              aria-label="Další operátor"
              onClick={() => cycleClass(1)}
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center rounded-full text-slate-100 cursor-pointer"
              style={{
                background: 'rgba(8, 14, 22, 0.55)',
                border: '1px solid rgba(148, 186, 224, 0.32)',
                boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
              }}
            >
              <Chevron dir="right" />
            </button>
          </div>

          <div className="absolute bottom-[14%] sm:bottom-[12%] right-[2%] sm:right-[4%] w-[38%] sm:w-[34%] flex justify-center gap-2 pointer-events-auto">
            {CLASS_ORDER.map((key, i) => (
              <button
                key={key}
                type="button"
                aria-label={CLASSES[key].name}
                aria-pressed={i === activeIndex}
                onClick={() => onSelectClass(key)}
                className="w-2 h-2 rounded-full cursor-pointer transition-all"
                style={{
                  background: i === activeIndex ? CLASSES[key].accentColor : 'rgba(148, 186, 224, 0.4)',
                  transform: i === activeIndex ? 'scale(1.4)' : undefined,
                }}
              />
            ))}
          </div>
        </>
      ) : (
        /* Step 2: Interactive 3D Map Preview + Left/Right Edge Arrows */
        <div className="relative h-full flex flex-col justify-between gap-2 px-2 sm:px-5 py-1 sm:py-2 overflow-hidden pointer-events-none">
          {/* Full-screen interactive 3D map gesture surface */}
          <div
            className="absolute inset-0 touch-none pointer-events-auto cursor-grab active:cursor-grabbing"
            aria-label="Interaktivní 3D náhled mapy"
            onPointerDown={onMapPointerDown}
            onPointerMove={onMapPointerMove}
            onPointerUp={endMapPointer}
            onPointerCancel={endMapPointer}
            onWheel={onMapWheel}
            onContextMenu={(e) => e.preventDefault()}
          />

          {/* Top header: title + Day/Night toggle + selected operator badge */}
          <div className="relative z-10 shrink-0 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
            <div className="pointer-events-auto">
              <div className="text-[10px] sm:text-xs font-mono-num tracking-[0.16em] text-slate-300 uppercase leading-none drop-shadow">
                3/3 · Vyber si flek a dobu
              </div>
              <h2 className="font-display font-bold text-lg sm:text-2xl tracking-wide text-slate-50 leading-tight drop-shadow">
                KAM TO ROZJEDEM?
              </h2>
            </div>

            {/* Day / Night toggle */}
            <div
              className="pointer-events-auto flex items-center p-0.5 rounded-md bg-slate-950/80 backdrop-blur-sm border border-slate-700/80"
              role="group"
              aria-label="Denní nebo noční režim"
            >
              <button
                type="button"
                data-time="night"
                aria-pressed={selectedTimeOfDay === 'night'}
                onClick={() => onSelectTimeOfDay('night')}
                className="px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded text-[11px] sm:text-xs font-display font-bold tracking-wider uppercase transition-all cursor-pointer"
                style={{
                  background: selectedTimeOfDay === 'night' ? 'rgba(56, 189, 248, 0.22)' : 'transparent',
                  color: selectedTimeOfDay === 'night' ? '#7dd3fc' : '#94a3b8',
                  border: selectedTimeOfDay === 'night' ? '1px solid rgba(56, 189, 248, 0.55)' : '1px solid transparent',
                }}
              >
                🌙 NOC · Tma + stopy
              </button>
              <button
                type="button"
                data-time="day"
                aria-pressed={selectedTimeOfDay === 'day'}
                onClick={() => onSelectTimeOfDay('day')}
                className="px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded text-[11px] sm:text-xs font-display font-bold tracking-wider uppercase transition-all cursor-pointer"
                style={{
                  background: selectedTimeOfDay === 'day' ? 'rgba(250, 204, 21, 0.22)' : 'transparent',
                  color: selectedTimeOfDay === 'day' ? '#fde047' : '#94a3b8',
                  border: selectedTimeOfDay === 'day' ? '1px solid rgba(250, 204, 21, 0.55)' : '1px solid transparent',
                }}
              >
                ☀️ DEN · Bez mlhy
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-950/80 backdrop-blur-sm border border-slate-700/70 pointer-events-auto">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: activeDef.accentColor }}
              />
              <div className="text-right">
                <div className="font-display font-bold text-xs leading-tight" style={{ color: activeDef.accentColor }}>
                  {activeDef.name}
                </div>
                <div className="font-mono-num text-[10px] text-slate-400">{activeDef.wpnLabel}</div>
              </div>
            </div>
          </div>

          {/* Left / Right Edge Arrows for switching maps */}
          <button
            type="button"
            aria-label="Předchozí mapa"
            onClick={() => cycleMap(-1)}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute left-1.5 sm:left-4 top-1/2 -translate-y-1/2 z-20 pointer-events-auto w-11 h-11 sm:w-14 sm:h-14 flex items-center justify-center rounded-full text-slate-100 transition-transform active:scale-95 hover:scale-105 cursor-pointer"
            style={{
              background: 'rgba(8, 14, 22, 0.72)',
              border: '1px solid rgba(148, 186, 224, 0.38)',
              boxShadow: '0 6px 20px rgba(0,0,0,0.55)',
              backdropFilter: 'blur(6px)',
            }}
          >
            <Chevron dir="left" />
          </button>

          <button
            type="button"
            aria-label="Další mapa"
            onClick={() => cycleMap(1)}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute right-1.5 sm:right-4 top-1/2 -translate-y-1/2 z-20 pointer-events-auto w-11 h-11 sm:w-14 sm:h-14 flex items-center justify-center rounded-full text-slate-100 transition-transform active:scale-95 hover:scale-105 cursor-pointer"
            style={{
              background: 'rgba(8, 14, 22, 0.72)',
              border: '1px solid rgba(148, 186, 224, 0.38)',
              boxShadow: '0 6px 20px rgba(0,0,0,0.55)',
              backdropFilter: 'blur(6px)',
            }}
          >
            <Chevron dir="right" />
          </button>

          {/* Bottom selected map info banner + dots + action bar */}
          <div className="relative z-10 shrink-0 flex flex-col gap-1.5 sm:gap-2 pointer-events-none">
            <div className="flex flex-col items-center gap-1.5">
              {/* Compact single-map info overlay */}
              <div
                className="pointer-events-auto w-full max-w-[680px] rounded-lg px-3 py-2 sm:px-4 sm:py-2.5 backdrop-blur-md"
                onPointerDown={(e) => e.stopPropagation()}
                style={{
                  background: 'rgba(8, 14, 24, 0.78)',
                  border: `1.5px solid ${activeMapDef.accentColor}88`,
                  boxShadow: `0 8px 24px rgba(0,0,0,0.55), 0 0 18px ${activeMapDef.accentColor}22`,
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-mono-num font-bold tracking-wider uppercase shrink-0"
                      style={{
                        background: `${activeMapDef.accentColor}22`,
                        color: activeMapDef.accentColor,
                        border: `1px solid ${activeMapDef.accentColor}66`,
                      }}
                    >
                      {activeMapDef.badge}
                    </span>
                    <h3
                      className="font-display font-bold text-base sm:text-xl tracking-wide truncate"
                      style={{ color: activeMapDef.accentColor }}
                    >
                      {activeMapDef.name}
                    </h3>
                    <span className="hidden sm:inline font-mono-num text-[11px] text-slate-400 truncate">
                      · {activeMapDef.subtitle}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={onResetMapCamera}
                      className="px-2 py-0.5 rounded text-[10px] font-mono-num text-slate-300 hover:text-white bg-slate-800/80 border border-slate-600/60 hover:border-slate-400 transition-colors cursor-pointer"
                      title="Vycentrovat kameru"
                    >
                      ↺ Reset pohledu
                    </button>
                    <div className="flex items-center gap-1.5" role="group" aria-label="Výběr mapy">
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
                            className="h-2 rounded-full cursor-pointer transition-all"
                            style={{
                              width: isSelected ? '20px' : '8px',
                              background: isSelected ? def.accentColor : 'rgba(148, 186, 224, 0.4)',
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="mt-1 flex items-center justify-between gap-3">
                  <p className="text-[11px] sm:text-xs leading-snug text-slate-200/90 line-clamp-1 sm:line-clamp-2">
                    {activeMapDef.desc}
                  </p>
                  <span className="hidden md:inline shrink-0 font-mono-num text-[10px] text-slate-400">
                    {activeMapDef.location}
                  </span>
                </div>
              </div>

              <div className="text-[10px] sm:text-[11px] font-mono-num text-slate-300/85 drop-shadow">
                {isTouchDevice
                  ? '1 prst: otáčení 3D mapy · 2 prsty: pinch zoom & posun · Šipky mění flek'
                  : 'Tažení myší: otáčení 3D mapy · Kolečko: zoom · Pravé tlačítko: posun'}
              </div>
            </div>

            {/* Bottom action bar (always visible) */}
            <div className="flex items-center justify-between gap-2 pointer-events-auto">
              <button
                type="button"
                onClick={() => setStep('class')}
                className="px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-md font-display font-bold text-xs sm:text-sm tracking-[0.12em] uppercase text-slate-200 bg-slate-900/85 border border-slate-600/60 hover:border-slate-400 transition-colors cursor-pointer"
              >
                ← ZPĚT NA CYPA
              </button>

              <div className="hidden lg:block text-[11px] text-slate-300/85 font-mono-num drop-shadow">
                ← → mapa · ↑ ↓ den/noc · Esc zpět · Enter start
              </div>

              <button
                type="button"
                data-start="true"
                onClick={onStart}
                className="min-w-[175px] sm:min-w-[220px] px-5 sm:px-7 py-2 sm:py-2.5 rounded-md font-display font-bold text-xs sm:text-sm tracking-[0.14em] uppercase text-slate-950 transition-transform active:scale-[0.98] cursor-pointer"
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
                      ? '0 6px 20px rgba(249, 115, 22, 0.38), inset 0 1px 0 rgba(255,255,255,0.45)'
                      : selectedMap === 'stodolni'
                        ? '0 6px 20px rgba(236, 72, 153, 0.38), inset 0 1px 0 rgba(255,255,255,0.45)'
                        : selectedMap === 'bazaly'
                          ? '0 6px 20px rgba(59, 130, 246, 0.42), inset 0 1px 0 rgba(255,255,255,0.45)'
                          : selectedMap === 'svinov'
                            ? '0 6px 20px rgba(234, 88, 12, 0.42), inset 0 1px 0 rgba(255,255,255,0.45)'
                            : '0 6px 20px rgba(14, 165, 233, 0.38), inset 0 1px 0 rgba(255,255,255,0.45)',
                }}
              >
                JDEM DO PIČI · {activeMapDef.name.toUpperCase()} ({selectedTimeOfDay === 'day' ? 'DEN' : 'NOC'})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
