import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CLASSES, MAPS, type ClassKey, type MapKey, type TimeOfDay } from '../game/types';
import { DOV_MAP_DATA } from '../game/maps/dovBuilder';
import { STODOLNI_MAP_DATA } from '../game/maps/stodolniBuilder';
import { BAZALY_MAP_DATA } from '../game/maps/bazalyBuilder';
import { EchoZoneLogo } from './Icons';

interface TitleScreenProps {
  selectedClass: ClassKey;
  selectedMap: MapKey;
  selectedTimeOfDay: TimeOfDay;
  isTouchDevice: boolean;
  onSelectClass: (cls: ClassKey) => void;
  onSelectMap: (map: MapKey) => void;
  onSelectTimeOfDay: (time: TimeOfDay) => void;
  onStart: () => void;
  onOrbitOperator: (deltaYaw: number) => void;
}

const CLASS_ORDER: ClassKey[] = ['assault', 'medic', 'tank', 'sniper'];
const MAP_ORDER: MapKey[] = ['yard', 'dov', 'stodolni', 'bazaly'];

const Chevron: React.FC<{ dir: 'left' | 'right' }> = ({ dir }) => (
  <svg viewBox="0 0 24 24" className="w-10 h-10 sm:w-12 sm:h-12" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
    {dir === 'left' ? (
      <path d="M15 5L8 12l7 7" strokeLinecap="round" strokeLinejoin="round" />
    ) : (
      <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
    )}
  </svg>
);

const YardBlueprintPreview: React.FC = () => (
  <svg viewBox="-64 -64 128 128" className="w-full h-full" aria-hidden="true">
    <rect x="-64" y="-64" width="128" height="128" fill="#09111b" />
    {/* Subtle grid */}
    {[-40, -20, 0, 20, 40].map((v) => (
      <g key={v} stroke="rgba(56,189,248,0.09)" strokeWidth="0.7">
        <line x1={v} y1="-60" x2={v} y2="60" />
        <line x1="-60" y1={v} x2="60" y2={v} />
      </g>
    ))}
    <rect x="-58" y="-58" width="116" height="116" fill="none" stroke="rgba(56,189,248,0.32)" strokeWidth="1.2" strokeDasharray="4 3" />
    {/* Iconic central containers + scattered yard layout */}
    <g fill="rgba(56,189,248,0.28)" stroke="#38bdf8" strokeWidth="0.9">
      <rect x="-16.3" y="-10.3" width="9.6" height="3.6" rx="0.6" />
      <rect x="9.7" y="-11.3" width="3.6" height="9.6" rx="0.6" />
      <rect x="-16.6" y="7.7" width="9.2" height="3.6" rx="0.6" />
      <rect x="4.7" y="9.2" width="9.6" height="3.6" rx="0.6" />
      <rect x="-42" y="-34" width="10" height="3.6" rx="0.6" />
      <rect x="26" y="-38" width="3.6" height="10" rx="0.6" />
      <rect x="-38" y="24" width="3.6" height="10" rx="0.6" />
      <rect x="30" y="26" width="10" height="3.6" rx="0.6" />
      <rect x="-6" y="-42" width="9.5" height="3.5" rx="0.6" />
      <rect x="-46" y="-4" width="3.5" height="9.5" rx="0.6" />
      <rect x="38" y="-6" width="3.5" height="9.5" rx="0.6" />
      <rect x="-12" y="38" width="9.5" height="3.5" rx="0.6" />
    </g>
    {/* Barriers */}
    <g fill="rgba(148,163,184,0.45)">
      <rect x="-4.8" y="-6.5" width="4.6" height="1.2" />
      <rect x="4.7" y="0.3" width="1.2" height="4.6" />
    </g>
    <circle cx="0" cy="0" r="2.2" fill="#38bdf8" />
    <text x="-53" y="-48" fill="rgba(148,163,184,0.75)" fontSize="6" fontFamily="monospace">
      120×120M
    </text>
  </svg>
);

const DovBlueprintPreview: React.FC = () => (
  <svg viewBox="-64 -64 128 128" className="w-full h-full" aria-hidden="true">
    <rect x="-64" y="-64" width="128" height="128" fill="#0d0d12" />
    {/* OSM roads */}
    <g fill="none" stroke="rgba(148,163,184,0.22)" strokeLinecap="round" strokeLinejoin="round">
      {DOV_MAP_DATA.roads.map((road, idx) => (
        <polyline
          key={idx}
          points={road.points.map(([x, z]) => `${x},${z}`).join(' ')}
          strokeWidth={road.kind === 'main' ? 2.4 : road.kind === 'service' ? 1.5 : 0.8}
        />
      ))}
    </g>
    {/* OSM railway */}
    <g fill="none" stroke="rgba(226,232,240,0.42)" strokeWidth="1.2" strokeDasharray="2 2">
      {DOV_MAP_DATA.railways.map((track, idx) => (
        <polyline key={idx} points={track.map(([x, z]) => `${x},${z}`).join(' ')} />
      ))}
    </g>
    {/* OSM buildings */}
    {DOV_MAP_DATA.buildings.map((b) => {
      const isLandmark = b.kind === 'gong' || b.kind === 'blast_furnace' || b.kind === 'substation';
      return (
        <polygon
          key={b.id}
          points={b.polygon.map(([x, z]) => `${x},${z}`).join(' ')}
          fill={isLandmark ? 'rgba(249,115,22,0.34)' : 'rgba(148,163,184,0.22)'}
          stroke={isLandmark ? '#fb923c' : 'rgba(148,163,184,0.48)'}
          strokeWidth={isLandmark ? 1.1 : 0.7}
        />
      );
    })}
    {/* OSM overhead pipelines */}
    <g fill="none" stroke="rgba(251,146,60,0.55)" strokeWidth="0.9" strokeDasharray="3 2">
      {DOV_MAP_DATA.pipelines.map((p) => (
        <polyline key={p.id} points={p.points.map(([x, z]) => `${x},${z}`).join(' ')} />
      ))}
    </g>
    <rect x="-58" y="-58" width="116" height="116" fill="none" stroke="rgba(249,115,22,0.4)" strokeWidth="1.2" strokeDasharray="4 3" />
    {/* Landmark labels */}
    <text x="-53" y="-23" fill="#fdba74" fontSize="5.4" fontFamily="monospace" fontWeight="bold">
      VP č.1
    </text>
    <text x="27" y="3.5" fill="#fdba74" fontSize="5.4" fontFamily="monospace" fontWeight="bold">
      GONG
    </text>
    <text x="-27" y="25.5" fill="#cbd5e1" fontSize="4.6" fontFamily="monospace">
      TRAFO
    </text>
    <circle cx="0" cy="0" r="2.2" fill="#f97316" />
  </svg>
);

const StodolniBlueprintPreview: React.FC = () => (
  <svg viewBox="-64 -64 128 128" className="w-full h-full" aria-hidden="true">
    <rect x="-64" y="-64" width="128" height="128" fill="#100914" />
    {STODOLNI_MAP_DATA.roads.map((road, idx) => (
      <polyline
        key={idx}
        fill="none"
        points={road.points.map(([x, z]) => `${x},${z}`).join(' ')}
        stroke={road.kind === 'stodolni' ? 'rgba(236,72,153,0.34)' : 'rgba(148,163,184,0.2)'}
        strokeWidth={road.kind === 'stodolni' ? 11 : road.kind === 'avenue' ? 8 : 4.2}
      />
    ))}
    <g stroke="#38bdf8" strokeWidth="0.7" strokeDasharray="3 2" opacity="0.7">
      <line x1="-48.5" y1="-60" x2="-48.5" y2="60" />
      <line x1="-45" y1="-60" x2="-45" y2="60" />
    </g>
    {STODOLNI_MAP_DATA.buildings.map((b) => (
      <rect
        key={b.id}
        x={b.cx - b.w / 2}
        y={b.cz - b.d / 2}
        width={b.w}
        height={b.d}
        rx="0.8"
        fill="rgba(30, 24, 40, 0.85)"
        stroke={b.neonColor}
        strokeWidth="1.05"
      />
    ))}
    <rect x="-58" y="-58" width="116" height="116" fill="none" stroke="rgba(236,72,153,0.45)" strokeWidth="1.2" strokeDasharray="4 3" />
    <text x="-35" y="-15.5" fill="#fdba74" fontSize="4.2" fontFamily="monospace" fontWeight="bold">
      DESPERADO
    </text>
    <text x="21" y="-15.5" fill="#f472b6" fontSize="4.4" fontFamily="monospace" fontWeight="bold">
      FABRIC
    </text>
    <text x="-35" y="19.5" fill="#6ee7b7" fontSize="4.2" fontFamily="monospace" fontWeight="bold">
      BERNIE&apos;S
    </text>
    <text x="-4" y="19.5" fill="#fde047" fontSize="4.2" fontFamily="monospace" fontWeight="bold">
      KEBAB
    </text>
    <text x="-53" y="2" fill="#f9a8d4" fontSize="4.4" fontFamily="monospace" fontWeight="bold">
      STODOLNÍ
    </text>
  </svg>
);

const BazalyBlueprintPreview: React.FC = () => (
  <svg viewBox="-64 -64 128 128" className="w-full h-full" aria-hidden="true">
    <rect x="-64" y="-64" width="128" height="128" fill="#08111d" />
    {/* Football pitch */}
    <rect
      x={BAZALY_MAP_DATA.pitch.minX}
      y={BAZALY_MAP_DATA.pitch.minZ}
      width={BAZALY_MAP_DATA.pitch.maxX - BAZALY_MAP_DATA.pitch.minX}
      height={BAZALY_MAP_DATA.pitch.maxZ - BAZALY_MAP_DATA.pitch.minZ}
      fill="rgba(22, 101, 52, 0.36)"
      stroke="rgba(226, 232, 240, 0.55)"
      strokeWidth="0.9"
    />
    <line x1="0" y1="-23" x2="0" y2="23" stroke="rgba(226,232,240,0.45)" strokeWidth="0.8" />
    <circle cx="0" cy="0" r="7.8" fill="none" stroke="rgba(226,232,240,0.5)" strokeWidth="0.8" />
    {/* Center Kontraband diamond */}
    <rect x="-2.2" y="-2.2" width="4.4" height="4.4" transform="rotate(45)" fill="#fbbf24" />
    {/* Stepped grandstands */}
    {BAZALY_MAP_DATA.stands.map((st) => (
      <rect
        key={st.id}
        x={st.cx - st.w / 2}
        y={st.cz - st.d / 2}
        width={st.w}
        height={st.d}
        rx="0.8"
        fill="rgba(37, 99, 235, 0.35)"
        stroke="#60a5fa"
        strokeWidth="1.05"
      />
    ))}
    {/* 4 Floodlight pylons */}
    {BAZALY_MAP_DATA.towers.map(([tx, tz], i) => (
      <circle key={i} cx={tx} cy={tz} r="2.1" fill="#fef08a" stroke="#1e293b" strokeWidth="0.6" />
    ))}
    <rect x="-58" y="-58" width="116" height="116" fill="none" stroke="rgba(59,130,246,0.45)" strokeWidth="1.2" strokeDasharray="4 3" />
    <text x="-13" y="-39.5" fill="#e2e8f0" fontSize="4.2" fontFamily="monospace" fontWeight="bold">
      HLAVNÍ TRIBUNA
    </text>
    <text x="-9" y="42.5" fill="#fde047" fontSize="4.4" fontFamily="monospace" fontWeight="bold">
      KOTEL
    </text>
  </svg>
);

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedClass,
  selectedMap,
  selectedTimeOfDay,
  isTouchDevice,
  onSelectClass,
  onSelectMap,
  onSelectTimeOfDay,
  onStart,
  onOrbitOperator,
}) => {
  const [step, setStep] = useState<'class' | 'map'>('class');
  const dragRef = useRef<{ pointerId: number; lastX: number } | null>(null);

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
          setStep('map');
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
  }, [step, cycleClass, cycleMap, onSelectTimeOfDay, selectedTimeOfDay, onStart]);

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

  const activeDef = CLASSES[selectedClass];
  const activeIndex = CLASS_ORDER.indexOf(selectedClass);
  const activeMapDef = MAPS[selectedMap];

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
        className="absolute inset-0 sm:hidden"
        style={{
          background:
            step === 'map'
              ? 'rgba(6, 10, 16, 0.84)'
              : 'linear-gradient(180deg, rgba(6,10,16,0.55) 0%, rgba(6,10,16,0.18) 38%, rgba(6,10,16,0.28) 72%, rgba(6,10,16,0.82) 100%)',
        }}
      />
      <div
        className="absolute inset-0 hidden sm:block"
        style={{
          background:
            step === 'map'
              ? 'linear-gradient(100deg, rgba(6,10,16,0.92) 0%, rgba(7,12,20,0.82) 55%, rgba(7,12,20,0.55) 100%)'
              : 'linear-gradient(100deg, rgba(6,10,16,0.92) 0%, rgba(7,12,20,0.58) 34%, rgba(7,12,20,0.08) 58%, transparent 100%)',
        }}
      />

      {step === 'class' ? (
        <>
          <div className="relative h-full flex flex-col justify-between">
            <div className="w-full max-w-[560px] pointer-events-auto">
              <EchoZoneLogo className="w-[315px] sm:w-[470px] h-auto shrink-0" />
            </div>

            <div className="absolute top-[37%] sm:top-[41%] left-4 sm:left-8 max-w-[380px] sm:max-w-[420px] pointer-events-auto">
              <div className="text-[11px] sm:text-xs font-mono-num tracking-[0.18em] text-slate-400 uppercase">
                1/2 · Vyber si cypa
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
                ? 'Táhni a toč cypem · Šipky mění kamoše'
                : 'Táhni myší · ← → kamoš · Enter vybrat mapu'}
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
        /* Step 2: Compact Map & Time-of-Day Selection (always fits viewport with pinned bottom actions) */
        <div className="relative h-full flex flex-col justify-between gap-2 px-2 sm:px-5 py-1 sm:py-2 overflow-hidden pointer-events-auto">
          {/* Top header: title + Day/Night toggle + selected operator badge */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] sm:text-xs font-mono-num tracking-[0.16em] text-slate-400 uppercase leading-none">
                2/2 · Vyber si flek a dobu
              </div>
              <h2 className="font-display font-bold text-lg sm:text-2xl tracking-wide text-slate-50 leading-tight">
                KAM TO ROZJEDEM?
              </h2>
            </div>

            {/* Day / Night toggle */}
            <div
              className="flex items-center p-0.5 rounded-md bg-slate-900/90 border border-slate-700/80"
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

            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-900/80 border border-slate-700/70">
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

          {/* Four compact tactical map cards */}
          <div className="flex-1 min-h-0 flex items-center justify-center overflow-y-auto">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 max-w-[1060px] w-full">
              {MAP_ORDER.map((mapKey) => {
                const def = MAPS[mapKey];
                const isSelected = selectedMap === mapKey;
                return (
                  <button
                    key={mapKey}
                    type="button"
                    data-map={mapKey}
                    aria-pressed={isSelected}
                    onClick={() => onSelectMap(mapKey)}
                    className="group text-left rounded-lg overflow-hidden transition-all cursor-pointer flex flex-col"
                    style={{
                      background: isSelected ? 'rgba(13, 21, 33, 0.94)' : 'rgba(9, 15, 24, 0.78)',
                      border: `2px solid ${isSelected ? def.accentColor : 'rgba(148, 163, 184, 0.24)'}`,
                      boxShadow: isSelected
                        ? `0 8px 22px rgba(0,0,0,0.55), 0 0 18px ${def.accentColor}33`
                        : '0 4px 14px rgba(0,0,0,0.35)',
                    }}
                  >
                    {/* Compact fixed-height blueprint preview */}
                    <div className="relative w-full h-[68px] sm:h-[96px] md:h-[116px] overflow-hidden border-b border-slate-800/90 shrink-0">
                      {mapKey === 'yard' ? (
                        <YardBlueprintPreview />
                      ) : mapKey === 'dov' ? (
                        <DovBlueprintPreview />
                      ) : mapKey === 'stodolni' ? (
                        <StodolniBlueprintPreview />
                      ) : (
                        <BazalyBlueprintPreview />
                      )}
                      <span
                        className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-mono-num font-bold tracking-wider uppercase"
                        style={{
                          background: 'rgba(6, 10, 16, 0.84)',
                          color: def.accentColor,
                          border: `1px solid ${def.accentColor}66`,
                        }}
                      >
                        {def.badge}
                      </span>
                      {isSelected && (
                        <span
                          className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[9px] font-mono-num font-bold tracking-wider uppercase text-slate-950"
                          style={{ backgroundColor: def.accentColor }}
                        >
                          VYBRÁNO
                        </span>
                      )}
                    </div>

                    {/* Map details */}
                    <div className="p-2 sm:p-2.5 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span
                            className="font-display font-bold text-sm sm:text-base tracking-wide"
                            style={{ color: isSelected ? def.accentColor : '#f1f5f9' }}
                          >
                            {def.name}
                          </span>
                          <span className="hidden md:inline font-mono-num text-[10px] text-slate-400">
                            {def.location}
                          </span>
                        </div>
                        <div className="font-mono-num text-[10px] text-slate-400 mt-0.5 truncate">
                          {def.subtitle}
                        </div>
                        <p className="hidden md:block mt-1 text-[11px] leading-snug text-slate-300/90 line-clamp-2">
                          {def.desc}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom action bar (always visible) */}
          <div className="shrink-0 flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setStep('class')}
              className="px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-md font-display font-bold text-xs sm:text-sm tracking-[0.12em] uppercase text-slate-200 bg-slate-900/85 border border-slate-600/60 hover:border-slate-400 transition-colors cursor-pointer"
            >
              ← ZPĚT NA CYPA
            </button>

            <div className="hidden md:block text-[11px] text-slate-400 font-mono-num">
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
                        : 'linear-gradient(135deg, #38bdf8 0%, #0ea5e9 55%, #0284c7 100%)',
                boxShadow:
                  selectedMap === 'dov'
                    ? '0 6px 20px rgba(249, 115, 22, 0.38), inset 0 1px 0 rgba(255,255,255,0.45)'
                    : selectedMap === 'stodolni'
                      ? '0 6px 20px rgba(236, 72, 153, 0.38), inset 0 1px 0 rgba(255,255,255,0.45)'
                      : selectedMap === 'bazaly'
                        ? '0 6px 20px rgba(59, 130, 246, 0.42), inset 0 1px 0 rgba(255,255,255,0.45)'
                        : '0 6px 20px rgba(14, 165, 233, 0.38), inset 0 1px 0 rgba(255,255,255,0.45)',
              }}
            >
              JDEM DO PIČI · {activeMapDef.name.toUpperCase()} ({selectedTimeOfDay === 'day' ? 'DEN' : 'NOC'})
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
