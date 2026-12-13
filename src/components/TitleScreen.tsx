import React, { useCallback, useEffect, useRef } from 'react';
import { CLASSES, type ClassKey } from '../game/types';
import { EchoZoneLogo } from './Icons';

interface TitleScreenProps {
  selectedClass: ClassKey;
  isTouchDevice: boolean;
  onSelectClass: (cls: ClassKey) => void;
  onStart: () => void;
  onOrbitOperator: (deltaYaw: number) => void;
}

const CLASS_ORDER: ClassKey[] = ['assault', 'medic', 'tank', 'sniper'];

const Chevron: React.FC<{ dir: 'left' | 'right' }> = ({ dir }) => (
  <svg viewBox="0 0 24 24" className="w-10 h-10 sm:w-12 sm:h-12" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
    {dir === 'left' ? (
      <path d="M15 5L8 12l7 7" strokeLinecap="round" strokeLinejoin="round" />
    ) : (
      <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
    )}
  </svg>
);

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedClass,
  isTouchDevice,
  onSelectClass,
  onStart,
  onOrbitOperator,
}) => {
  const dragRef = useRef<{ pointerId: number; lastX: number } | null>(null);

  const cycleClass = useCallback(
    (dir: -1 | 1) => {
      const idx = CLASS_ORDER.indexOf(selectedClass);
      const next = CLASS_ORDER[(idx + dir + CLASS_ORDER.length) % CLASS_ORDER.length];
      onSelectClass(next);
    },
    [onSelectClass, selectedClass],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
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
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cycleClass, onStart]);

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
            'linear-gradient(180deg, rgba(6,10,16,0.55) 0%, rgba(6,10,16,0.18) 38%, rgba(6,10,16,0.28) 72%, rgba(6,10,16,0.82) 100%)',
        }}
      />
      <div
        className="absolute inset-0 hidden sm:block"
        style={{
          background:
            'linear-gradient(100deg, rgba(6,10,16,0.92) 0%, rgba(7,12,20,0.58) 34%, rgba(7,12,20,0.08) 58%, transparent 100%)',
        }}
      />

      <div className="relative h-full flex flex-col justify-between">
        <div className="w-full max-w-[520px] pointer-events-auto">
          <EchoZoneLogo className="w-[300px] sm:w-[440px] h-auto shrink-0" />
        </div>

        <div className="absolute top-[38%] sm:top-[42%] left-4 sm:left-8 max-w-[380px] sm:max-w-[420px] pointer-events-auto">
          <div className="text-[11px] sm:text-xs font-mono-num tracking-[0.18em] text-slate-400 uppercase">Vyber si cypa</div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display font-bold text-3xl sm:text-4xl tracking-wide" style={{ color: activeDef.accentColor }}>
              {activeDef.name}
            </span>
            <span className="font-mono-num text-sm sm:text-base text-slate-400">
              {activeDef.hp}/{activeDef.armor} · {activeDef.wpnLabel}
            </span>
          </div>
          <p className="mt-2.5 text-sm sm:text-base leading-snug text-slate-200/95">
            <span className="font-semibold text-slate-50">{activeDef.abilityName}:</span> {activeDef.desc}
          </p>
        </div>

        <div className="text-[11px] sm:text-xs text-slate-400/90 tracking-wide pointer-events-auto max-w-[340px]">
          {isTouchDevice
            ? 'Táhni a toč cypem · Šipky mění kamoše'
            : 'Táhni myší · ← → kamoš · Enter do piči'}
        </div>
      </div>

      <div className="absolute bottom-[max(18px,env(safe-area-inset-bottom,0px))] left-0 right-0 flex justify-center pointer-events-auto z-10">
        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="w-auto min-w-[220px] px-8 py-3.5 rounded-md font-display font-bold text-sm sm:text-base tracking-[0.14em] uppercase text-slate-950 transition-transform active:scale-[0.98] cursor-pointer"
          style={{
            background: 'linear-gradient(135deg, #38bdf8 0%, #0ea5e9 55%, #0284c7 100%)',
            boxShadow: '0 8px 26px rgba(14, 165, 233, 0.38), inset 0 1px 0 rgba(255,255,255,0.45)',
          }}
        >
          JDEM DO PIČI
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
    </div>
  );
};
