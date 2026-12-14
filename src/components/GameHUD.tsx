import React, { useEffect, useRef, useState } from 'react';
import { SCOPES, WEAPONS, type HudSnapshot, type ScopeLevel } from '../game/types';
import {
  AutoFireIcon,
  GrenadeIcon,
  MedkitIcon,
  MeleeIcon,
  PauseIcon,
  ReloadIcon,
  ShieldIcon,
  SoundOffIcon,
  SoundOnIcon,
  SquadAvatar,
  WeaponSilhouette,
} from './Icons';

interface GameHUDProps {
  hud: HudSnapshot;
  onMinimapRef: (canvas: HTMLCanvasElement | null) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleAutoFire: () => void;
  onReload: () => void;
  onMedkit: () => void;
  onGrenade: () => void;
  onGrenadeAimPreview: (active: boolean, screenX?: number, screenY?: number, power?: number) => void;
  onGrenadeAimThrow: (screenX: number, screenY: number, power: number) => void;
  onAbility: () => void;
  onSwitchWeapon: (slot?: 0 | 1) => void;
  onPickup: () => void;
  onSelectScope: (level: ScopeLevel) => void;
  onFirePulse: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  onMinimapRef,
  onTogglePause,
  onToggleMute,
  onToggleAutoFire,
  onReload,
  onMedkit,
  onGrenade,
  onGrenadeAimPreview,
  onGrenadeAimThrow,
  onAbility,
  onSwitchWeapon,
  onPickup,
  onSelectScope,
  onFirePulse,
}) => {
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hpGhostPct, setHpGhostPct] = useState(100);
  const [grenadeDrag, setGrenadeDrag] = useState<{
    pointerId: number;
    originX: number;
    originY: number;
    curX: number;
    curY: number;
  } | null>(null);

  const GRENADE_DRAG_MAX = 110;
  const GRENADE_DRAG_THRESHOLD = 14;

  const handleGrenadePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (hud.grenades <= 0) return;
    e.stopPropagation();
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    e.currentTarget.setPointerCapture(e.pointerId);
    setGrenadeDrag({ pointerId: e.pointerId, originX: cx, originY: cy, curX: e.clientX, curY: e.clientY });
    onGrenadeAimPreview(true, 0, 1, 0.55);
  };

  const handleGrenadePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!grenadeDrag || grenadeDrag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - grenadeDrag.originX;
    const dy = e.clientY - grenadeDrag.originY;
    const dist = Math.hypot(dx, dy);
    const power = Math.min(1, dist / GRENADE_DRAG_MAX);
    setGrenadeDrag({ ...grenadeDrag, curX: e.clientX, curY: e.clientY });
    if (dist >= GRENADE_DRAG_THRESHOLD) {
      // Screen-up is +Y for screenDirToWorldXZ, so negate client dy
      onGrenadeAimPreview(true, dx / dist, -dy / dist, power);
    } else {
      onGrenadeAimPreview(true, 0, 1, 0.55);
    }
  };

  const handleGrenadePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!grenadeDrag || grenadeDrag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - grenadeDrag.originX;
    const dy = e.clientY - grenadeDrag.originY;
    const dist = Math.hypot(dx, dy);
    setGrenadeDrag(null);
    onGrenadeAimPreview(false);
    if (dist >= GRENADE_DRAG_THRESHOLD) {
      const power = Math.min(1, dist / GRENADE_DRAG_MAX);
      onGrenadeAimThrow(dx / dist, -dy / dist, power);
    } else {
      onGrenade();
    }
    e.currentTarget.blur();
  };

  const handleGrenadePointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!grenadeDrag || grenadeDrag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    setGrenadeDrag(null);
    onGrenadeAimPreview(false);
  };

  useEffect(() => {
    onMinimapRef(minimapCanvasRef.current);
    return () => onMinimapRef(null);
  }, [onMinimapRef]);

  const hpPct = hud.maxHp > 0 ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 0;
  const armorPct = hud.maxArmor > 0 ? Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100)) : 0;

  // Delayed trailing damage ghost bar for visceral damage feedback
  useEffect(() => {
    if (hpPct >= hpGhostPct) {
      setHpGhostPct(hpPct);
      return;
    }
    const timer = window.setTimeout(() => {
      setHpGhostPct(hpPct);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [hpPct, hpGhostPct]);

  const activeSlot = hud.slots[hud.activeSlot];
  const secondarySlotIdx: 0 | 1 = hud.activeSlot === 0 ? 1 : 0;
  const secondarySlot = hud.slots[secondarySlotIdx];
  const activeWeapon = WEAPONS[activeSlot.weaponKey];
  const secondaryWeapon = WEAPONS[secondarySlot.weaponKey];

  const abilityReady = hud.abilityCd <= 0.05 && hud.abilityTimer <= 0;
  const abilityActive = hud.abilityTimer > 0;
  const abilityCdPct =
    hud.abilityMaxCd > 0 ? Math.max(0, Math.min(100, (hud.abilityCd / hud.abilityMaxCd) * 100)) : 0;

  const isLowHp = !hud.downed && hpPct > 0 && hpPct <= 30;
  const blurAfterClick = (fn: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    fn();
    e.currentTarget.blur();
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Screen-edge atmospheric feedback vignettes */}
      {hud.inStorm && <div className="fixed inset-0 storm-vignette opacity-90 transition-opacity" />}
      {isLowHp && <div className="fixed inset-0 lowhp-vignette opacity-80" />}
      {hud.damageFlash > 0.02 && (
        <div
          className="fixed inset-0 damage-vignette"
          style={{ opacity: Math.min(1, hud.damageFlash) }}
        />
      )}

      {/* Directional damage hit arcs around screen center */}
      {hud.hitIndicators.length > 0 && (
        <div className="fixed inset-0 flex items-center justify-center">
          {hud.hitIndicators.map((ind) => (
            <div
              key={ind.id}
              className="absolute w-40 h-40 sm:w-52 sm:h-52"
              style={{
                transform: `rotate(${ind.angle}rad)`,
                opacity: Math.max(0, Math.min(1, ind.alpha)),
              }}
            >
              <div
                className="mx-auto w-14 h-2.5 rounded-b-full"
                style={{
                  background: 'linear-gradient(180deg, rgba(239,68,68,0.95), rgba(239,68,68,0))',
                  boxShadow: '0 0 14px rgba(239,68,68,0.85)',
                }}
              />
            </div>
          ))}
        </div>
      )}

      {/* ================================================================ */}
      {/* TOP-CENTER: NAŽIVU / TÝMY / ZÓNA                                 */}
      {/* ================================================================ */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1">
        <div
          className="tac-top-trapezoid px-5 sm:px-9 py-1 sm:py-2 flex items-center gap-2.5 sm:gap-5 border-b border-x border-sky-300/25 whitespace-nowrap"
          style={{
            background: 'rgba(10, 16, 24, 0.88)',
            boxShadow: '0 6px 22px rgba(0,0,0,0.65)',
          }}
        >
          <div className="flex items-baseline gap-1">
            <span className="text-[9px] sm:text-[11px] font-display tracking-wider text-slate-400">
              NAŽIVU:
            </span>
            <span className="font-mono-num font-bold text-[11px] sm:text-sm text-slate-50">
              {hud.aliveCount}
            </span>
          </div>

          <span className="h-3 w-px bg-slate-600/80" />

          <div className="flex items-baseline gap-1">
            <span className="text-[9px] sm:text-[11px] font-display tracking-wider text-slate-400">
              TÝMY:
            </span>
            <span className="font-mono-num font-bold text-[11px] sm:text-sm text-slate-50">
              {hud.teamsCount}
            </span>
          </div>

          <span className="h-3 w-px bg-slate-600/80" />

          <div className="flex items-baseline gap-1">
            <span
              className={`text-[9px] sm:text-[11px] font-display tracking-wider ${
                hud.zoneShrinking || hud.inStorm ? 'text-red-400' : 'text-slate-400'
              }`}
            >
              {hud.zoneShrinking ? 'BOUŘE:' : 'KRUH:'}
            </span>
            <span
              className={`font-mono-num font-bold text-[11px] sm:text-sm ${
                hud.zoneShrinking || hud.inStorm ? 'text-red-300' : 'text-amber-300'
              }`}
            >
              {formatClock(hud.zoneTimer)}
            </span>
          </div>
        </div>

        {hud.ownedScopes.length > 1 && (
          <div className="pointer-events-auto flex items-center gap-1 px-1.5 py-0.5 rounded tac-hud-surface">
            {hud.ownedScopes.map((lvl) => {
              const active = hud.activeScope === lvl;
              const def = SCOPES[lvl];
              return (
                <button
                  key={lvl}
                  type="button"
                  tabIndex={-1}
                  onClick={blurAfterClick(() => onSelectScope(lvl))}
                  className="px-2.5 py-1 rounded text-xs font-mono-num font-bold cursor-pointer transition-colors"
                  style={{
                    background: active ? `${def.color}30` : 'transparent',
                    color: active ? def.color : '#94a3b8',
                  }}
                >
                  {def.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ================================================================ */}
      {/* TOP-LEFT: HP / BRN, then SQUAD cards, then killfeed              */}
      {/* ================================================================ */}
      <div className="fixed top-2.5 left-2.5 sm:top-3.5 sm:left-4 flex flex-col gap-1 max-w-[168px] sm:max-w-[260px]">
        <div className="px-2 py-1.5 rounded-sm tac-hud-surface flex flex-col gap-1 w-[150px] sm:w-[220px]">
          <div className="flex items-center gap-1.5">
            <span className="w-6 sm:w-8 text-[9px] sm:text-[10px] font-mono-num font-semibold text-slate-300">
              HP
            </span>
            <div className="relative flex-1 h-2 sm:h-3 bg-slate-900 rounded-xs overflow-hidden border border-slate-700/70">
              <div
                className="absolute inset-y-0 left-0 bg-amber-200/80 transition-all duration-300"
                style={{ width: `${hpGhostPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 transition-all duration-100"
                style={{
                  width: `${hpPct}%`,
                  background: hpPct <= 30 ? '#ef4444' : 'linear-gradient(90deg, #22c55e, #4ade80)',
                }}
              />
            </div>
            <span className="w-12 sm:w-14 text-right font-mono-num text-[9px] sm:text-[11px] font-bold text-slate-100">
              {Math.ceil(hud.hp)}
              <span className="text-slate-400">/{hud.maxHp}</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="w-6 sm:w-8 text-[9px] sm:text-[10px] font-mono-num font-semibold text-slate-400">
              BRN
            </span>
            <div className="relative flex-1 h-1.5 sm:h-2.5 bg-slate-900 rounded-xs overflow-hidden border border-slate-700/70">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${armorPct}%`,
                  background: 'linear-gradient(90deg, #0284c7, #38bdf8)',
                }}
              />
            </div>
            <span className="w-12 sm:w-14 text-right font-mono-num text-[9px] sm:text-[11px] font-semibold text-sky-300">
              {Math.ceil(hud.armor)}
              <span className="text-slate-400">/{hud.maxArmor}</span>
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1 w-[150px] sm:w-[220px]">
          {hud.squad.map((mate) => {
            const matePct = mate.maxHp > 0 ? Math.max(0, Math.min(100, (mate.hp / mate.maxHp) * 100)) : 0;
            return (
              <div
                key={mate.id}
                className="flex items-center gap-1.5 px-1.5 py-1 rounded-sm tac-hud-surface"
                style={{ opacity: mate.alive ? 1 : 0.48 }}
              >
                <SquadAvatar
                  alive={mate.alive}
                  downed={mate.downed}
                  className="w-4 h-4 sm:w-6 sm:h-6 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-[9px] sm:text-[10px] leading-none mb-0.5 sm:mb-1">
                    <span className="font-mono-num font-semibold text-slate-200 truncate">{mate.name}</span>
                    {mate.downed && mate.alive && (
                      <span className="text-red-400 font-bold">
                        {mate.reviveProgress > 0 ? `${Math.round(mate.reviveProgress * 100)}%` : 'KO'}
                      </span>
                    )}
                    {!mate.alive && <span className="text-slate-500">KIA</span>}
                  </div>
                  <div className="h-1 bg-slate-800 rounded-xs overflow-hidden">
                    <div
                      className="h-full transition-all duration-150"
                      style={{
                        width: `${mate.alive ? (mate.downed ? Math.max(8, mate.bleedHp) : matePct) : 0}%`,
                        background: mate.downed ? '#ef4444' : '#e2e8f0',
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {hud.killFeed.slice(0, 3).map((item) => (
          <div
            key={item.id}
            className="px-2 py-0.5 rounded-sm text-[10px] sm:text-xs leading-snug truncate"
            style={{
              background: 'rgba(9, 14, 22, 0.78)',
              border: '1px solid rgba(148, 186, 224, 0.16)',
            }}
          >
            <span className={item.killerAlly ? 'text-sky-300 font-semibold' : 'text-red-400 font-semibold'}>
              {item.killer}
            </span>{' '}
            <span className="font-mono-num text-[9px] sm:text-[10px] text-slate-400">[{item.weapon}]</span>{' '}
            <span className={item.victimAlly ? 'text-sky-200' : 'text-slate-200'}>{item.victim}</span>
          </div>
        ))}

        {(hud.inStorm || hud.zoneShrinking) && (
          <div
            className="self-start px-2 py-0.5 rounded-sm text-[10px] sm:text-xs font-display tracking-wide uppercase"
            style={{
              background: hud.inStorm ? 'rgba(153, 27, 27, 0.85)' : 'rgba(12, 18, 28, 0.8)',
              color: hud.inStorm ? '#fecaca' : '#fca5a5',
              border: '1px solid rgba(239, 68, 68, 0.45)',
            }}
          >
            {hud.inStorm ? 'JSI V BOUŘI TY CYPU — UTEČ DO PIČI!' : 'BOUŘE SE ZAVÍRÁ PIČO'}
          </div>
        )}
      </div>

      {/* ================================================================ */}
      {/* TOP-RIGHT: speaker + pause, then circular minimap                */}
      {/* ================================================================ */}
      <div className="fixed top-2.5 right-2.5 sm:top-3.5 sm:right-4 flex flex-row items-start gap-1.5 sm:gap-2">
        <div className="pointer-events-auto flex flex-col items-end gap-1 pt-0.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={blurAfterClick(onToggleMute)}
            aria-label={hud.muted ? 'Zapnout zvuk' : 'Ztlumit zvuk'}
            title={hud.muted ? 'Zapnout zvuk (M)' : 'Ztlumit zvuk (M)'}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded flex items-center justify-center tac-hud-surface text-slate-200 hover:text-sky-300 cursor-pointer"
          >
            {hud.muted ? (
              <SoundOffIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400" />
            ) : (
              <SoundOnIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={blurAfterClick(onTogglePause)}
            aria-label="Pozastavit hru"
            title="Pauza (P / Esc)"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded flex items-center justify-center tac-hud-surface text-slate-200 hover:text-sky-300 cursor-pointer"
          >
            <PauseIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>

        <div
          className="ez-minimap relative rounded-full overflow-hidden shrink-0"
          style={{
            background: 'rgba(7, 12, 20, 0.9)',
            border: '2px solid rgba(148, 186, 224, 0.38)',
            boxShadow: '0 6px 22px rgba(0,0,0,0.72), inset 0 0 18px rgba(239,68,68,0.16)',
          }}
        >
          <canvas ref={minimapCanvasRef} width={156} height={156} className="w-full h-full block" />
        </div>
      </div>

      {/* ================================================================ */}
      {/* CENTERED TRANSIENT TOAST + PICKUP / DOWNED PROMPT                */}
      {/* ================================================================ */}
      {hud.toast && (
        <div
          className="fixed top-10 sm:top-16 left-1/2 -translate-x-1/2 px-3 py-1 rounded-sm font-display font-semibold text-[11px] sm:text-sm tracking-[0.12em] uppercase text-sky-100 whitespace-nowrap"
          style={{
            background: 'rgba(9, 15, 24, 0.9)',
            border: '1px solid rgba(56, 189, 248, 0.42)',
            boxShadow: '0 4px 18px rgba(0,0,0,0.65)',
          }}
        >
          {hud.toast}
        </div>
      )}

      {hud.downed && (
        <div
          className="fixed top-[42%] left-1/2 -translate-x-1/2 -translate-y-1/2 px-4 py-2 rounded tac-hud-surface flex flex-col items-center gap-1 min-w-[220px] max-w-[90vw]"
          style={{ borderColor: 'rgba(239, 68, 68, 0.65)' }}
        >
          <span className="font-display font-bold text-xs tracking-[0.14em] text-red-400 uppercase text-center">
            {hud.reviveProgress > 0 ? 'KAMOŠI TĚ TÁHNOU Z PIČI...' : 'LEŽÍŠ JAKO CYP — PLAZ SE KE KAMOŠŮM'}
          </span>
          <div className="w-full h-1.5 bg-slate-800 rounded-sm overflow-hidden">
            <div
              className="h-full transition-all"
              style={{
                width: `${hud.reviveProgress > 0 ? hud.reviveProgress * 100 : Math.max(0, hud.bleedHp)}%`,
                background: hud.reviveProgress > 0 ? '#34d399' : '#ef4444',
              }}
            />
          </div>
        </div>
      )}

      {hud.nearbyPickup && !hud.downed && (
        <button
          type="button"
          tabIndex={-1}
          onClick={blurAfterClick(onPickup)}
          className="pointer-events-auto fixed bottom-28 left-1/2 -translate-x-1/2 px-5 py-2.5 rounded flex items-center gap-2.5 font-display font-bold text-sm tracking-wider uppercase text-amber-200 cursor-pointer active:scale-95 transition-transform"
          style={{
            background: 'rgba(16, 24, 36, 0.94)',
            border: '1.5px solid rgba(245, 158, 11, 0.72)',
            boxShadow: '0 4px 16px rgba(0,0,0,0.65)',
          }}
        >
          <span className="font-mono-num px-2 py-0.5 rounded-sm bg-amber-400/20 text-amber-300 text-xs">
            E
          </span>
          <span>ČÓRNI {hud.nearbyPickup.label}</span>
        </button>
      )}

      {/* ================================================================ */}
      {/* BOTTOM-LEFT: virtual joystick only                               */}
      {/* ================================================================ */}
      {hud.isTouchDevice && !hud.leftStick.active && (
        <div
          className="fixed left-5 bottom-6 w-24 h-24 rounded-full flex items-center justify-center opacity-40"
          style={{
            border: '1.5px solid rgba(186, 214, 242, 0.55)',
            background: 'radial-gradient(circle, rgba(15,23,35,0.18), rgba(15,23,35,0.48))',
          }}
        >
          <div className="w-10 h-10 rounded-full bg-slate-200/35 border border-slate-100/50" />
        </div>
      )}

      {hud.leftStick.active && (
        <div className="fixed inset-0 pointer-events-none">
          <div
            className="absolute w-36 h-36 -ml-[72px] -mt-[72px] rounded-full"
            style={{
              left: hud.leftStick.originX,
              top: hud.leftStick.originY,
              border: '1.5px solid rgba(56, 189, 248, 0.65)',
              background: 'rgba(12, 22, 34, 0.32)',
            }}
          />
          <div
            className="absolute w-14 h-14 -ml-7 -mt-7 rounded-full"
            style={{
              left: hud.leftStick.knobX,
              top: hud.leftStick.knobY,
              background: 'radial-gradient(circle at 35% 35%, rgba(186,230,253,0.92), rgba(56,189,248,0.68))',
              border: '1.5px solid rgba(255,255,255,0.8)',
              boxShadow: '0 0 14px rgba(56,189,248,0.6)',
            }}
          />
        </div>
      )}

      {/* Minimal vertical slide-up fire guide above right thumb (NO joystick circle) */}
      {hud.isTouchDevice && hud.rightStick.active && (() => {
        const trackH = 82;
        const ratio = Math.max(0, Math.min(1, hud.rightStick.pushUpRatio ?? 0));
        const firing = !!hud.rightStick.firing;
        const x = hud.rightStick.originX;
        const baseY = hud.rightStick.originY;
        const topY = baseY - trackH;
        const fillH = Math.round(ratio * trackH);
        return (
          <div className="fixed inset-0 pointer-events-none z-30" aria-hidden="true">
            {/* Vertical guide rail */}
            <div
              className="absolute w-1.5 -ml-[3px] rounded-full overflow-hidden"
              style={{
                left: x,
                top: topY,
                height: trackH,
                background: 'rgba(148, 186, 224, 0.22)',
                border: '1px solid rgba(148, 186, 224, 0.32)',
              }}
            >
              <div
                className="absolute bottom-0 inset-x-0 rounded-full"
                style={{
                  height: fillH,
                  background: firing
                    ? 'linear-gradient(0deg, #f97316, #fde047)'
                    : 'linear-gradient(0deg, rgba(56,189,248,0.5), rgba(251,146,60,0.9))',
                }}
              />
            </div>
            {/* Top fire target chevron/pill */}
            <div
              className="absolute -translate-x-1/2 -translate-y-full px-2 py-0.5 rounded-full font-mono-num text-[9px] font-bold tracking-wider uppercase flex items-center gap-1"
              style={{
                left: x,
                top: topY - 4,
                background: firing ? 'rgba(234, 88, 12, 0.92)' : 'rgba(11, 17, 25, 0.78)',
                border: `1px solid ${firing ? '#fde047' : 'rgba(251, 146, 60, 0.55)'}`,
                color: firing ? '#fffbeb' : '#fdba74',
                boxShadow: firing ? '0 0 14px rgba(249, 115, 22, 0.85)' : 'none',
              }}
            >
              <span>▲</span>
              <span>{firing ? 'PALBA' : 'STŘELBA'}</span>
            </div>
          </div>
        );
      })()}

      {/* Grenade hold-and-drag directional aim overlay */}
      {grenadeDrag && (() => {
        const dx = grenadeDrag.curX - grenadeDrag.originX;
        const dy = grenadeDrag.curY - grenadeDrag.originY;
        const dist = Math.hypot(dx, dy);
        const clampedDist = Math.min(dist, GRENADE_DRAG_MAX);
        const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
        const endX = dist > 1 ? grenadeDrag.originX + (dx / dist) * clampedDist : grenadeDrag.originX;
        const endY = dist > 1 ? grenadeDrag.originY + (dy / dist) * clampedDist : grenadeDrag.originY;
        const activeDir = dist >= GRENADE_DRAG_THRESHOLD;
        return (
          <svg className="fixed inset-0 w-full h-full pointer-events-none z-40" aria-hidden="true">
            <circle
              cx={grenadeDrag.originX}
              cy={grenadeDrag.originY}
              r={GRENADE_DRAG_MAX}
              fill="rgba(245, 158, 11, 0.06)"
              stroke="rgba(251, 191, 36, 0.4)"
              strokeWidth="1.5"
              strokeDasharray="6 5"
            />
            {activeDir && (
              <>
                <line
                  x1={grenadeDrag.originX}
                  y1={grenadeDrag.originY}
                  x2={endX}
                  y2={endY}
                  stroke="#fbbf24"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <g transform={`translate(${endX}, ${endY}) rotate(${angleDeg})`}>
                  <polygon points="10,0 -8,-7 -5,0 -8,7" fill="#fef08a" stroke="#d97706" strokeWidth="1" />
                </g>
              </>
            )}
          </svg>
        );
      })()}

      {/* ================================================================ */}
      {/* BOTTOM-CENTER: weapon card (primary + secondary)                 */}
      {/* ================================================================ */}
      <div className="pointer-events-auto fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-stretch gap-1 min-w-[196px] sm:min-w-[240px]">
        <button
          type="button"
          tabIndex={-1}
          onClick={blurAfterClick(() => onSwitchWeapon())}
          aria-label={`Aktivní zbraň ${activeWeapon.name}, náboje ${activeSlot.ammo} z ${activeSlot.reserve}`}
          className="relative px-3 sm:px-3.5 py-2 rounded-sm tac-hud-surface flex items-center gap-2 sm:gap-3 cursor-pointer overflow-hidden"
          style={{ borderColor: `${activeWeapon.tierColor}66` }}
        >
          <div className="flex flex-col items-start min-w-0">
            <span className="font-display font-bold text-xs sm:text-base tracking-wide text-slate-100 leading-tight truncate">
              {activeWeapon.name}
            </span>
            <div className="font-mono-num text-xs sm:text-base font-bold leading-tight">
              <span
                className={
                  activeSlot.ammo <= Math.max(2, activeWeapon.mag * 0.2) ? 'text-red-400' : 'text-slate-50'
                }
              >
                {activeSlot.ammo}
              </span>
              <span className="text-slate-400 text-[10px] sm:text-sm">/{activeSlot.reserve}</span>
            </div>
          </div>

          <WeaponSilhouette
            weapon={activeSlot.weaponKey}
            className="w-14 sm:w-[4.5rem] h-5 sm:h-6 text-slate-200 ml-auto shrink-0"
          />

          {hud.reloading && (
            <div
              className="absolute bottom-0 left-0 h-1 bg-sky-400"
              style={{ width: `${Math.max(4, hud.reloadProgress * 100)}%` }}
            />
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={blurAfterClick(() => onSwitchWeapon(secondarySlotIdx))}
          aria-label={`Přepnout na ${secondaryWeapon.name}`}
          className="px-3 py-1.5 rounded-sm tac-hud-surface flex items-center justify-between gap-2 opacity-85 hover:opacity-100 cursor-pointer"
        >
          <span className="text-[11px] sm:text-xs font-mono-num font-bold text-sky-300 truncate">
            {secondaryWeapon.name}
          </span>
          <span className="text-[11px] sm:text-xs font-mono-num font-bold text-slate-300 shrink-0">
            {secondarySlot.ammo}/{secondarySlot.reserve}
          </span>
        </button>
      </div>

      {/* ================================================================ */}
      {/* RIGHT: Ergonomic bottom-right quarter-circle arc (mobile shooter) */}
      {/* Container is pointer-events-none so empty space passes to aim!    */}
      {/* ================================================================ */}
      <div className="pointer-events-none ez-combat-arc fixed right-6 sm:right-9 bottom-5 sm:bottom-8">
        {/* Corner anchor: Primary Ability button */}
        <button
          type="button"
          tabIndex={-1}
          onClick={blurAfterClick(onAbility)}
          aria-label={`Aktivovat schopnost ${hud.abilityName}`}
          title={`${hud.abilityName} (Mezerník)`}
          className="pointer-events-auto tac-touch-btn ez-arc-anchor relative rounded-full flex items-center justify-center overflow-hidden cursor-pointer"
          style={{
            borderColor: abilityActive ? '#34d399' : abilityReady ? '#38bdf8' : 'rgba(148, 186, 224, 0.28)',
            color: abilityActive ? '#6ee7b7' : abilityReady ? '#7dd3fc' : '#64748b',
            boxShadow: abilityActive
              ? '0 0 22px rgba(52, 211, 153, 0.5)'
              : abilityReady
                ? '0 0 18px rgba(56, 189, 248, 0.35)'
                : undefined,
          }}
        >
          {!abilityReady && !abilityActive && (
            <div
              className="absolute inset-x-0 bottom-0 bg-slate-950/75 pointer-events-none"
              style={{ height: `${abilityCdPct}%` }}
            />
          )}
          <span className="relative z-10 flex flex-col items-center justify-center gap-0.5">
            <ShieldIcon className="w-6 h-6 sm:w-7 sm:h-7" />
            {!abilityReady && !abilityActive && (
              <span className="font-mono-num text-[10px] font-bold text-slate-100 leading-none">
                {Math.ceil(hud.abilityCd)}s
              </span>
            )}
            {abilityActive && (
              <span className="font-mono-num text-[10px] font-bold text-emerald-300 leading-none">
                {hud.abilityTimer.toFixed(1)}s
              </span>
            )}
          </span>
        </button>

        {/* Arc slot 1 (bottom edge, left of Ability): Reload */}
        <button
          type="button"
          tabIndex={-1}
          onClick={blurAfterClick(onReload)}
          aria-label="Přebít zbraň"
          title="Přebít (R)"
          className="pointer-events-auto tac-touch-btn ez-arc-btn ez-arc-pos--reload rounded-full flex items-center justify-center text-slate-100 cursor-pointer"
        >
          <ReloadIcon className={`w-[54%] h-[54%] ${hud.reloading ? 'animate-spin text-sky-300' : ''}`} />
          <span className="absolute bottom-0.5 right-1.5 text-[9px] font-mono-num font-bold text-slate-400">R</span>
        </button>

        {/* Arc slot 2 (lower-mid arc): Hold-and-drag Grenade */}
        <button
          type="button"
          tabIndex={-1}
          onPointerDown={handleGrenadePointerDown}
          onPointerMove={handleGrenadePointerMove}
          onPointerUp={handleGrenadePointerUp}
          onPointerCancel={handleGrenadePointerCancel}
          aria-label={`Podrž a táhni pro hod granátu, zbývá ${hud.grenades}`}
          title="Granát (G) — podrž a táhni směrem hodu"
          disabled={hud.grenades <= 0}
          className="pointer-events-auto tac-touch-btn ez-arc-btn ez-arc-btn--grenade ez-arc-pos--grenade rounded-full flex items-center justify-center text-amber-300 disabled:opacity-40 cursor-pointer touch-none"
          style={{
            borderColor: grenadeDrag ? '#fbbf24' : 'rgba(245, 158, 11, 0.72)',
            boxShadow: grenadeDrag
              ? '0 0 22px rgba(245, 158, 11, 0.7), inset 0 1px 2px rgba(255,255,255,0.25)'
              : undefined,
          }}
        >
          <GrenadeIcon className="w-[56%] h-[56%]" />
          <span className="absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1 rounded-full bg-slate-950 border border-amber-400/85 text-[10px] font-mono-num font-bold text-amber-200 flex items-center justify-center">
            {hud.grenades}
          </span>
        </button>

        {/* Arc slot 3 (upper-mid arc): Medkit */}
        <button
          type="button"
          tabIndex={-1}
          onClick={blurAfterClick(onMedkit)}
          aria-label={`Použít lékárničku, zbývá ${hud.medkits}`}
          title="Lékárnička (Q)"
          disabled={hud.medkits <= 0}
          className="pointer-events-auto tac-touch-btn ez-arc-btn ez-arc-pos--medkit rounded-full flex items-center justify-center text-emerald-300 disabled:opacity-40 cursor-pointer"
          style={{ borderColor: 'rgba(52, 211, 153, 0.6)' }}
        >
          <MedkitIcon className="w-[54%] h-[54%]" />
          <span className="absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1 rounded-full bg-slate-950 border border-emerald-400/80 text-[10px] font-mono-num font-bold text-emerald-200 flex items-center justify-center">
            {hud.medkits}
          </span>
        </button>

        {/* Arc slot 4 (right edge, straight above Ability): Melee */}
        <button
          type="button"
          tabIndex={-1}
          onClick={blurAfterClick(onFirePulse)}
          aria-label="Útok zblízka"
          title="Melee"
          className="pointer-events-auto tac-touch-btn ez-arc-btn ez-arc-pos--melee rounded-full flex items-center justify-center text-orange-300 cursor-pointer"
          style={{ borderColor: 'rgba(249, 115, 22, 0.6)' }}
        >
          <MeleeIcon className="w-[54%] h-[54%]" />
        </button>

        {/* Utility pill tucked neatly along right edge above arc: AUTO */}
        <button
          type="button"
          tabIndex={-1}
          onClick={blurAfterClick(onToggleAutoFire)}
          aria-label={hud.autoFire ? 'Vypnout auto-střelbu' : 'Zapnout auto-střelbu'}
          title={hud.autoFire ? 'Auto-střelba: ZAP (F)' : 'Auto-střelba: VYP (F)'}
          className="pointer-events-auto ez-arc-auto rounded-md flex items-center gap-1 font-mono-num font-bold cursor-pointer transition-colors"
          style={{
            background: hud.autoFire ? 'rgba(14, 165, 233, 0.28)' : 'rgba(11, 17, 25, 0.86)',
            border: `1px solid ${hud.autoFire ? 'rgba(56, 189, 248, 0.72)' : 'rgba(148, 186, 224, 0.28)'}`,
            color: hud.autoFire ? '#7dd3fc' : '#94a3b8',
          }}
        >
          <AutoFireIcon className="w-3 h-3" />
          <span>AUTO</span>
        </button>
      </div>
    </div>
  );
};
