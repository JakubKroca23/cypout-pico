import React, { useEffect, useRef, useState } from 'react';
import { SCOPES, WEAPONS, type HudSnapshot, type ScopeLevel } from '../game/types';
import {
  AbilityIcon,
  AdsIcon,
  AutoFireIcon,
  FireBurstIcon,
  GrenadeIcon,
  MedkitIcon,
  MeleeIcon,
  PauseIcon,
  ReloadIcon,
  SoundOffIcon,
  SoundOnIcon,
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
  onFireHold: (held: boolean) => void;
  /** Fire-button look stick (−1…1): dx = yaw aim, dy = mild view pitch flavor. */
  onFireLookStick: (dx: number, dy: number) => void;
  /** Tap to toggle ADS (optic 2x+). */
  onAdsToggle: () => void;
  onSwitchWeapon: (slot?: 0 | 1) => void;
  onPickup: () => void;
  onSelectScope: (level: ScopeLevel) => void;
  onMelee: () => void;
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
  onFireHold,
  onFireLookStick,
  onAdsToggle,
  onSwitchWeapon,
  onPickup,
  onSelectScope,
  onMelee,
}) => {
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hpGhostPct, setHpGhostPct] = useState(100);
  const [fireHeld, setFireHeld] = useState(false);
  const fireOriginXRef = useRef(0);
  const fireOriginYRef = useRef(0);
  /** Larger radius = finer fire-button drag aim (less twitchy). */
  const FIRE_LOOK_R = 118;
  const [grenadeDrag, setGrenadeDrag] = useState<{
    pointerId: number;
    originX: number;
    originY: number;
    curX: number;
    curY: number;
  } | null>(null);

  const GRENADE_DRAG_MAX = 140;
  const GRENADE_DRAG_THRESHOLD = 12;

  const handleGrenadePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (hud.grenades <= 0) return;
    e.stopPropagation();
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    e.currentTarget.setPointerCapture(e.pointerId);
    setGrenadeDrag({ pointerId: e.pointerId, originX: cx, originY: cy, curX: e.clientX, curY: e.clientY });
    onGrenadeAimPreview(true, 0, 1, 0.4);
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

  const handleFirePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (hud.downed) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    fireOriginXRef.current = e.clientX;
    fireOriginYRef.current = e.clientY;
    setFireHeld(true);
    onFireHold(true);
    onFireLookStick(0, 0);
  };

  const handleFirePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!fireHeld) return;
    e.stopPropagation();
    const rawX = (e.clientX - fireOriginXRef.current) / FIRE_LOOK_R;
    const rawY = (e.clientY - fireOriginYRef.current) / FIRE_LOOK_R;
    const dx = Math.max(-1, Math.min(1, rawX));
    const dy = Math.max(-1, Math.min(1, rawY));
    onFireLookStick(dx, dy);
  };

  const handleFirePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setFireHeld(false);
    onFireLookStick(0, 0);
    onFireHold(false);
    e.currentTarget.blur();
  };

  const handleAdsPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!hud.adsAvailable) {
      e.stopPropagation();
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    onAdsToggle();
    e.currentTarget.blur();
  };

  useEffect(() => {
    onMinimapRef(minimapCanvasRef.current);
    return () => onMinimapRef(null);
  }, [onMinimapRef]);

  useEffect(() => {
    return () => {
      onFireLookStick(0, 0);
      onFireHold(false);
    };
  }, [onFireHold, onFireLookStick]);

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

  const abilityReady = hud.abilityCd <= 0.05 && hud.abilityTimer <= 0;
  const abilityActive = hud.abilityTimer > 0;
  const abilityCdPct =
    hud.abilityMaxCd > 0 ? Math.max(0, Math.min(100, (hud.abilityCd / hud.abilityMaxCd) * 100)) : 0;
  const medkitUsable = hud.medkits > 0 && hud.hp < hud.maxHp && !hud.downed;

  const isLowHp = !hud.downed && hpPct > 0 && hpPct <= 30;
  const blurAfterClick = (fn: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    fn();
    e.currentTarget.blur();
  };
  /** Touch-safe tap: canvas never sees the pointer, click still works on desktop. */
  const tapAction = (fn: () => void) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    e.preventDefault();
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

      {/* Centre aim reticle — brightens when soft autofire lock is on an enemy */}
      {!hud.downed && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none z-[5]">
          <div
            className="relative flex items-center justify-center"
            style={{
              width: hud.aimLock ? 28 : 22,
              height: hud.aimLock ? 28 : 22,
              transition: 'width 80ms ease-out, height 80ms ease-out',
            }}
            aria-hidden="true"
          >
            <div
              className="absolute rounded-full border"
              style={{
                inset: 0,
                borderColor: hud.aimLock ? 'rgba(251, 146, 60, 0.95)' : 'rgba(226, 232, 240, 0.45)',
                boxShadow: hud.aimLock ? '0 0 10px rgba(249, 115, 22, 0.65)' : undefined,
                background: hud.aimLock ? 'rgba(249, 115, 22, 0.12)' : 'transparent',
              }}
            />
            <div
              className="absolute rounded-full"
              style={{
                width: 3,
                height: 3,
                background: hud.aimLock ? '#fdba74' : 'rgba(248, 250, 252, 0.85)',
              }}
            />
          </div>
        </div>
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

      {/* Visual Hitmarker (white = HP, cyan = armor, gold = crit, red = downed/kill) */}
      {hud.hitmarker && hud.hitmarker.alpha > 0.02 && (() => {
        const hmColor =
          hud.hitmarker.kind === 'kill'
            ? '#ef4444'
            : hud.hitmarker.kind === 'crit'
              ? '#facc15'
              : hud.hitmarker.kind === 'armor'
                ? '#38bdf8'
                : '#f8fafc';
        const scale = hud.hitmarker.kind === 'kill' ? 1.25 : 1.0;
        return (
          <div
            className="fixed inset-0 flex items-center justify-center pointer-events-none"
            style={{ opacity: hud.hitmarker.alpha }}
          >
            <svg
              width="34"
              height="34"
              viewBox="0 0 34 34"
              style={{
                transform: `scale(${scale})`,
                filter: `drop-shadow(0 0 6px ${hmColor})`,
              }}
            >
              <line x1="6" y1="6" x2="12" y2="12" stroke={hmColor} strokeWidth="2.4" strokeLinecap="round" />
              <line x1="28" y1="6" x2="22" y2="12" stroke={hmColor} strokeWidth="2.4" strokeLinecap="round" />
              <line x1="6" y1="28" x2="12" y2="22" stroke={hmColor} strokeWidth="2.4" strokeLinecap="round" />
              <line x1="28" y1="28" x2="22" y2="22" stroke={hmColor} strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </div>
        );
      })()}

      {/* Off-screen tactical edge markers (downed allies, Kontraband drops, safe zone in storm) */}
      {hud.offscreenMarkers.length > 0 && (
        <div className="fixed inset-0 pointer-events-none">
          {hud.offscreenMarkers.map((m) => {
            // angle = 0 is up, +PI/2 is right
            const sinA = Math.sin(m.angle);
            const cosA = Math.cos(m.angle);
            const leftPct = 50 + sinA * 40;
            const topPct = 50 - cosA * 38;
            const color =
              m.kind === 'downed'
                ? '#fef08a'
                : m.kind === 'supply'
                  ? '#fbbf24'
                  : '#f87171';
            const bg =
              m.kind === 'downed'
                ? 'rgba(120, 53, 15, 0.88)'
                : m.kind === 'supply'
                  ? 'rgba(113, 63, 18, 0.86)'
                  : 'rgba(127, 29, 29, 0.88)';
            const icon = m.kind === 'downed' ? '+' : m.kind === 'supply' ? '◆' : '▲';
            return (
              <div
                key={m.id}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5"
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              >
                <div
                  className="px-2 py-0.5 rounded-full flex items-center gap-1 font-mono-num text-[10px] font-bold whitespace-nowrap"
                  style={{
                    background: bg,
                    border: `1.5px solid ${color}`,
                    color,
                    boxShadow: `0 0 12px ${color}55`,
                  }}
                >
                  <span>{icon}</span>
                  <span>{m.distM}m</span>
                </div>
              </div>
            );
          })}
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
              SOLO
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
                  title="Přepnout optiku (C)"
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
            {!hud.isTouchDevice && (
              <span className="text-[9px] font-mono-num text-slate-400 px-1">C</span>
            )}
          </div>
        )}

        {/* Active tactical buffs (Ambush ready, Energeťák stim, Tlumič stealth) */}
        {(hud.ambushReady || hud.stimTimer > 0.1 || hud.stealthTimer > 0.1) && (
          <div className="flex items-center gap-1.5 flex-wrap justify-center">
            {hud.ambushReady && (
              <span
                className="px-2 py-0.5 rounded-sm font-mono-num text-[10px] font-bold tracking-wider uppercase"
                style={{
                  background: 'rgba(113, 63, 18, 0.86)',
                  border: '1px solid rgba(250, 204, 21, 0.72)',
                  color: '#fef08a',
                }}
              >
                PŘEPAD +30%
              </span>
            )}
            {hud.stimTimer > 0.1 && (
              <span
                className="px-2 py-0.5 rounded-sm font-mono-num text-[10px] font-bold tracking-wider uppercase"
                style={{
                  background: 'rgba(20, 83, 45, 0.86)',
                  border: '1px solid rgba(163, 230, 53, 0.72)',
                  color: '#d9f99d',
                }}
              >
                ENERGEŤÁK {hud.stimTimer.toFixed(1)}s
              </span>
            )}
            {hud.stealthTimer > 0.1 && (
              <span
                className="px-2 py-0.5 rounded-sm font-mono-num text-[10px] font-bold tracking-wider uppercase"
                style={{
                  background: 'rgba(88, 28, 135, 0.86)',
                  border: '1px solid rgba(192, 132, 252, 0.72)',
                  color: '#e9d5ff',
                }}
              >
                TLUMIČ {Math.ceil(hud.stealthTimer)}s
              </span>
            )}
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
          <div className="flex items-center gap-1.5 px-1.5 py-1 rounded-sm tac-hud-surface">
            <span className="text-[9px] sm:text-[10px] font-mono-num font-semibold text-slate-300">
              SELF-REZ:{' '}
              <span className={hud.selfRezAvailable ? 'text-emerald-300' : 'text-slate-500'}>
                {hud.selfRezAvailable ? '1×' : '0'}
              </span>
            </span>
          </div>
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
      {/* TOP-RIGHT: autofire + speaker + pause, then circular minimap     */}
      {/* ================================================================ */}
      <div className="fixed top-2.5 right-2.5 sm:top-3.5 sm:right-4 flex flex-row items-start gap-1.5 sm:gap-2">
        <div className="pointer-events-auto flex flex-col items-end gap-1 pt-0.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={blurAfterClick(onToggleAutoFire)}
            aria-label={hud.autoFire ? 'Vypnout autostřelbu' : 'Zapnout autostřelbu'}
            title={hud.autoFire ? 'Autostřelba ON — klepni pro vypnutí' : 'Autostřelba OFF — klepni pro zapnutí'}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded flex items-center justify-center tac-hud-surface cursor-pointer"
            style={{
              color: hud.autoFire ? '#fdba74' : 'rgb(226 232 240)',
              borderColor: hud.autoFire ? 'rgba(249, 115, 22, 0.7)' : undefined,
              boxShadow: hud.autoFire ? '0 0 10px rgba(249, 115, 22, 0.35)' : undefined,
            }}
          >
            <AutoFireIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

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
          className="fixed top-[38%] left-1/2 -translate-x-1/2 -translate-y-1/2 px-4 py-3 rounded tac-hud-surface flex flex-col items-center gap-2.5 min-w-[240px] max-w-[90vw] pointer-events-auto"
          style={{ borderColor: 'rgba(239, 68, 68, 0.65)' }}
        >
          <span className="font-display font-bold text-xs tracking-[0.14em] text-red-400 uppercase text-center">
            {hud.reviveProgress > 0.02
              ? 'SELF-REZ… VSTÁVEJ CYPU'
              : hud.selfRezAvailable
                ? 'LEŽÍŠ JAKO CYP'
                : 'LEŽÍŠ JAKO CYP — SELF-REZ UŽ NENÍ'}
          </span>
          <div className="w-full h-1.5 bg-slate-800 rounded-sm overflow-hidden">
            <div
              className="h-full transition-all"
              style={{
                width: `${hud.reviveProgress > 0.02 ? hud.reviveProgress * 100 : Math.max(0, hud.bleedHp)}%`,
                background: hud.reviveProgress > 0.02 ? '#34d399' : '#ef4444',
              }}
            />
          </div>
          {hud.selfRezAvailable && (
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={tapAction(onAbility)}
              disabled={hud.reviveProgress > 0.02}
              aria-label="Self-rez — vstaň"
              title="Self-rez (F / Mezerník)"
              className="pointer-events-auto tac-touch-btn relative w-full min-h-[3.4rem] sm:min-h-[3.8rem] rounded-xl flex items-center justify-center gap-2 px-4 text-emerald-100 cursor-pointer touch-none disabled:opacity-80 disabled:cursor-default overflow-hidden"
              style={{
                borderColor: hud.reviveProgress > 0.02 ? 'rgba(52, 211, 153, 0.9)' : 'rgba(52, 211, 153, 0.75)',
                background:
                  'radial-gradient(circle at 35% 25%, rgba(16, 185, 129, 0.45), rgba(6, 24, 18, 0.95))',
                boxShadow: '0 0 22px rgba(52, 211, 153, 0.35)',
              }}
            >
              {hud.reviveProgress > 0.02 && (
                <div
                  className="absolute inset-y-0 left-0 bg-emerald-400/25 pointer-events-none"
                  style={{ width: `${hud.reviveProgress * 100}%` }}
                />
              )}
              <span className="relative z-10 font-display font-bold text-sm sm:text-base tracking-[0.16em] uppercase">
                {hud.reviveProgress > 0.02
                  ? `VSTÁVÁM ${Math.round(hud.reviveProgress * 100)}%`
                  : 'SELF-REZ'}
              </span>
            </button>
          )}
        </div>
      )}

      {hud.nearbyPickup && !hud.downed && (
        <button
          type="button"
          tabIndex={-1}
          onClick={blurAfterClick(onPickup)}
          className="pointer-events-auto fixed bottom-28 left-1/2 -translate-x-1/2 px-4 py-2 rounded flex flex-col items-center gap-0.5 text-amber-200 cursor-pointer active:scale-95 transition-transform"
          style={{
            background: 'rgba(16, 24, 36, 0.94)',
            border: '1.5px solid rgba(245, 158, 11, 0.72)',
            boxShadow: '0 4px 16px rgba(0,0,0,0.65)',
          }}
        >
          <div className="flex items-center gap-2 font-display font-bold text-sm tracking-wider uppercase">
            <span className="font-mono-num px-2 py-0.5 rounded-sm bg-amber-400/20 text-amber-300 text-xs">
              E
            </span>
            <span>ČÓRNI {hud.nearbyPickup.label}</span>
          </div>
          {(hud.nearbyPickup.detail || hud.nearbyPickup.replaces) && (
            <div className="font-mono-num text-[10px] text-slate-300 tracking-wide">
              {hud.nearbyPickup.detail}
              {hud.nearbyPickup.replaces ? ` · nahradí ${hud.nearbyPickup.replaces}` : ''}
            </div>
          )}
        </button>
      )}

      {/* ================================================================ */}
      {/* BOTTOM-LEFT: move stick ghost · BOTTOM-RIGHT: look stick ghost   */}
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
      {hud.isTouchDevice && !hud.rightStick.active && !fireHeld && (
        <div
          className="fixed right-[7.5rem] sm:right-[8.5rem] bottom-28 w-20 h-20 rounded-full flex items-center justify-center opacity-30 pointer-events-none"
          style={{
            border: '1.5px solid rgba(251, 146, 60, 0.5)',
            background: 'radial-gradient(circle, rgba(40,18,8,0.16), rgba(28,12,6,0.42))',
          }}
          aria-hidden="true"
        >
          <div className="w-8 h-8 rounded-full bg-orange-200/30 border border-orange-100/40" />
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

      {/* Right look stick — yaw aim + mild view pitch */}
      {hud.rightStick.active && (
        <div className="fixed inset-0 pointer-events-none z-30">
          <div
            className="absolute w-36 h-36 -ml-[72px] -mt-[72px] rounded-full"
            style={{
              left: hud.rightStick.originX,
              top: hud.rightStick.originY,
              border: '1.5px solid rgba(251, 146, 60, 0.7)',
              background: 'rgba(28, 14, 8, 0.34)',
            }}
          />
          <div
            className="absolute w-14 h-14 -ml-7 -mt-7 rounded-full"
            style={{
              left: hud.rightStick.knobX,
              top: hud.rightStick.knobY,
              background: 'radial-gradient(circle at 35% 35%, rgba(254,215,170,0.95), rgba(249,115,22,0.72))',
              border: '1.5px solid rgba(255,255,255,0.8)',
              boxShadow: '0 0 14px rgba(249,115,22,0.55)',
            }}
          />
        </div>
      )}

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
      {/* BOTTOM: weapons side-by-side (left of combat lane)               */}
      {/* ================================================================ */}
      <div
        className={`pointer-events-auto ez-weapon-strip fixed bottom-3 left-3 flex flex-col gap-1 min-w-0${
          hud.isTouchDevice ? '' : ' ez-weapon-strip--desktop'
        }`}
      >
        {hud.reloading && !hud.downed && (
          <div className="px-2.5 py-1 rounded-sm tac-hud-surface flex flex-col gap-1">
            <div className="flex items-center justify-between text-[10px] font-mono-num font-bold tracking-wider text-sky-300 uppercase">
              <span>PŘEBÍJÍM</span>
              <span>{Math.round(hud.reloadProgress * 100)}%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-400 transition-all duration-75"
                style={{ width: `${Math.max(4, hud.reloadProgress * 100)}%` }}
              />
            </div>
          </div>
        )}
        <div className="flex flex-row items-stretch gap-2 w-full">
          {([0, 1] as const).map((slotIdx) => {
            const slot = hud.slots[slotIdx];
            const wpn = WEAPONS[slot.weaponKey];
            const active = hud.activeSlot === slotIdx;
            return (
              <button
                key={slotIdx}
                type="button"
                tabIndex={-1}
                onPointerDown={tapAction(() => onSwitchWeapon(slotIdx))}
                aria-label={`Slot ${slotIdx + 1} ${wpn.name}`}
                title={!hud.isTouchDevice ? `Přepnout zbraň (Q / ${slotIdx + 1})` : undefined}
                className="relative flex-1 min-w-0 px-2.5 sm:px-3 py-2 rounded-sm tac-hud-surface flex items-center gap-2 cursor-pointer overflow-hidden touch-none"
                style={{
                  borderColor: active ? `${wpn.tierColor}aa` : 'rgba(148,186,224,0.24)',
                  boxShadow: active ? '0 0 14px rgba(56,189,248,0.25)' : undefined,
                  opacity: active ? 1 : 0.88,
                }}
              >
                {!hud.isTouchDevice && active && (
                  <span className="absolute top-1 right-1.5 font-mono-num text-[9px] font-bold text-slate-400">
                    Q
                  </span>
                )}
                <div className="flex flex-col items-start min-w-0">
                  <span className="font-display font-bold text-[11px] sm:text-sm tracking-wide text-slate-100 leading-tight truncate max-w-full">
                    {wpn.name}
                  </span>
                  <div className="font-mono-num text-[11px] sm:text-sm font-bold leading-tight">
                    {slot.weaponKey === 'fists' ? (
                      <span className="text-slate-400">RUCE</span>
                    ) : (
                      <>
                        <span className={slot.ammo <= 2 ? 'text-red-400' : 'text-slate-50'}>{slot.ammo}</span>
                        <span className="text-slate-400 text-[10px]">/{slot.reserve}</span>
                      </>
                    )}
                  </div>
                </div>
                <WeaponSilhouette weapon={slot.weaponKey} className="w-10 sm:w-12 h-4 sm:h-5 text-slate-200 ml-auto shrink-0" />
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================ */}
      {/* RIGHT: touch = fire + ADS; desktop = action columns only (mouse) */}
      {/* ================================================================ */}
      <div
        className={`pointer-events-none ez-combat-arc fixed right-2 sm:right-3 bottom-2 sm:bottom-3${
          hud.isTouchDevice ? '' : ' ez-combat-arc--desktop'
        }`}
      >
        {hud.isTouchDevice && (
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={handleFirePointerDown}
            onPointerMove={handleFirePointerMove}
            onPointerUp={handleFirePointerUp}
            onPointerCancel={handleFirePointerUp}
            disabled={hud.downed}
            aria-label="Střílet — podrž a táhni vlevo/vpravo míříš"
            title="Podrž = palba · táhni L/R = míření · nahoru/dolů = mírný pohled"
            className="pointer-events-auto tac-touch-btn ez-fire-btn rounded-full flex flex-col items-center justify-center text-orange-100 cursor-pointer touch-none disabled:opacity-40"
            style={{
              borderColor: fireHeld || hud.rightStick.firing ? '#fdba74' : 'rgba(249, 115, 22, 0.85)',
              background: fireHeld || hud.rightStick.firing
                ? 'radial-gradient(circle at 35% 28%, rgba(234, 88, 12, 0.95), rgba(67, 20, 7, 0.98))'
                : 'radial-gradient(circle at 35% 28%, rgba(154, 52, 18, 0.92), rgba(28, 12, 8, 0.96))',
              boxShadow: fireHeld || hud.rightStick.firing
                ? '0 0 28px rgba(249, 115, 22, 0.75)'
                : '0 0 16px rgba(249, 115, 22, 0.35)',
              transform: fireHeld ? 'scale(0.96)' : undefined,
            }}
          >
            <FireBurstIcon className="w-[42%] h-[42%]" />
            <span className="font-display font-bold text-[10px] sm:text-xs tracking-[0.14em] uppercase mt-0.5">
              {fireHeld || hud.rightStick.firing ? 'PALBA' : 'STŘELBA'}
            </span>
          </button>
        )}

        <div className="ez-combat-actions pointer-events-none">
          {/* Mid column: Reload → Melee → Ability */}
          <div className="ez-combat-col ez-combat-col--mid pointer-events-none">
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={tapAction(onReload)}
              aria-label="Přebít zbraň"
              title="Přebít (R)"
              className="pointer-events-auto tac-touch-btn ez-arc-btn rounded-full flex items-center justify-center text-slate-100 cursor-pointer touch-none"
            >
              <ReloadIcon className={`w-[54%] h-[54%] ${hud.reloading ? 'animate-spin text-sky-300' : ''}`} />
              {!hud.isTouchDevice && (
                <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 font-mono-num text-[8px] font-bold text-slate-400">
                  R
                </span>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onPointerDown={tapAction(onMelee)}
              disabled={hud.meleeCd > 0.05}
              aria-label="Útok zblízka (V)"
              title="Útok zblízka (V)"
              className="pointer-events-auto tac-touch-btn ez-arc-btn relative overflow-hidden rounded-full flex items-center justify-center text-orange-300 disabled:opacity-60 cursor-pointer touch-none"
              style={{ borderColor: 'rgba(249, 115, 22, 0.72)' }}
            >
              {hud.meleeCd > 0.05 && hud.meleeMaxCd > 0 && (
                <div
                  className="absolute inset-x-0 bottom-0 bg-slate-950/75 pointer-events-none"
                  style={{ height: `${Math.min(100, (hud.meleeCd / hud.meleeMaxCd) * 100)}%` }}
                />
              )}
              <MeleeIcon className="relative z-10 w-[54%] h-[54%]" />
              {!hud.isTouchDevice && (
                <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 font-mono-num text-[8px] font-bold text-slate-400 z-10">
                  V
                </span>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onPointerDown={tapAction(onAbility)}
              aria-label={`Schopnost ${hud.abilityName}`}
              title={`${hud.abilityName} (F)`}
              className="pointer-events-auto tac-touch-btn ez-arc-anchor relative rounded-full flex items-center justify-center overflow-hidden cursor-pointer touch-none"
              style={{
                borderColor: abilityActive ? '#fbbf24' : abilityReady ? '#c084fc' : 'rgba(192, 132, 252, 0.35)',
                color: abilityActive ? '#fde68a' : abilityReady ? '#e9d5ff' : '#64748b',
                boxShadow: abilityActive
                  ? '0 0 22px rgba(251, 191, 36, 0.5)'
                  : abilityReady
                    ? '0 0 16px rgba(192, 132, 252, 0.4)'
                    : undefined,
                background: abilityReady || abilityActive
                  ? 'radial-gradient(circle at 35% 28%, rgba(88, 28, 135, 0.88), rgba(15, 10, 28, 0.96))'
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
                <AbilityIcon className="w-6 h-6" />
                <span className="font-mono-num text-[8px] font-bold leading-none tracking-wide uppercase opacity-90">
                  {abilityActive
                    ? `${hud.abilityTimer.toFixed(1)}s`
                    : !abilityReady
                      ? `${Math.ceil(hud.abilityCd)}s`
                      : hud.abilityName.slice(0, 5)}
                </span>
              </span>
              {!hud.isTouchDevice && (
                <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 font-mono-num text-[8px] font-bold text-slate-400 z-10">
                  F
                </span>
              )}
            </button>
          </div>

          {/* Outer column: Grenade → Medkit → ADS (touch only) */}
          <div className="ez-combat-col ez-combat-col--outer pointer-events-none">
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={handleGrenadePointerDown}
              onPointerMove={handleGrenadePointerMove}
              onPointerUp={handleGrenadePointerUp}
              onPointerCancel={handleGrenadePointerCancel}
              aria-label={`Podrž a táhni pro hod granátu, zbývá ${hud.grenades}`}
              title="Granát (G)"
              disabled={hud.grenades <= 0}
              className="pointer-events-auto tac-touch-btn ez-arc-btn ez-arc-btn--grenade rounded-full flex items-center justify-center text-amber-300 disabled:opacity-40 cursor-pointer touch-none"
              style={{
                borderColor: grenadeDrag ? '#fbbf24' : 'rgba(245, 158, 11, 0.72)',
                boxShadow: grenadeDrag ? '0 0 22px rgba(245, 158, 11, 0.7)' : undefined,
              }}
            >
              <GrenadeIcon className="w-[56%] h-[56%]" />
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-slate-950 border border-amber-400/85 text-[9px] font-mono-num font-bold text-amber-200 flex items-center justify-center">
                {hud.grenades}
              </span>
              {!hud.isTouchDevice && (
                <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 font-mono-num text-[8px] font-bold text-slate-400">
                  G
                </span>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onPointerDown={tapAction(onMedkit)}
              aria-label={`Lékárnička, zbývá ${hud.medkits}`}
              title="Lékárnička (H)"
              disabled={hud.medkits <= 0}
              className="pointer-events-auto tac-touch-btn ez-arc-btn rounded-full flex items-center justify-center text-emerald-300 disabled:opacity-40 cursor-pointer touch-none"
              style={{
                borderColor: medkitUsable ? 'rgba(52, 211, 153, 0.85)' : 'rgba(52, 211, 153, 0.35)',
                opacity: hud.medkits > 0 && !medkitUsable ? 0.55 : undefined,
              }}
            >
              <MedkitIcon className="w-[54%] h-[54%]" />
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-slate-950 border border-emerald-400/80 text-[9px] font-mono-num font-bold text-emerald-200 flex items-center justify-center">
                {hud.medkits}
              </span>
              {!hud.isTouchDevice && (
                <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 font-mono-num text-[8px] font-bold text-slate-400">
                  H
                </span>
              )}
            </button>

            {hud.isTouchDevice && (
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={handleAdsPointerDown}
                disabled={!hud.adsAvailable}
                aria-pressed={hud.adsActive}
                aria-label={
                  hud.adsAvailable
                    ? `ADS ${SCOPES[hud.activeScope].label} — klepni pro přepnutí`
                    : 'ADS potřebuje optiku 2x+'
                }
                title={
                  hud.adsAvailable
                    ? `ADS ${SCOPES[hud.activeScope].label}`
                    : 'ADS — najdi optiku 2x / 3x / 4x'
                }
                className="pointer-events-auto tac-touch-btn ez-ads-btn rounded-full flex flex-col items-center justify-center cursor-pointer touch-none disabled:opacity-35"
                style={{
                  borderColor: hud.adsActive
                    ? SCOPES[hud.activeScope].color
                    : 'rgba(56, 189, 248, 0.55)',
                  color: hud.adsActive ? SCOPES[hud.activeScope].color : '#7dd3fc',
                  background: hud.adsActive
                    ? `radial-gradient(circle at 35% 28%, ${SCOPES[hud.activeScope].color}55, rgba(8, 18, 28, 0.96))`
                    : 'radial-gradient(circle at 35% 28%, rgba(30, 58, 78, 0.9), rgba(10, 15, 23, 0.96))',
                  boxShadow: hud.adsActive ? `0 0 22px ${SCOPES[hud.activeScope].color}88` : undefined,
                  transform: hud.adsActive ? 'scale(0.96)' : undefined,
                }}
              >
                <AdsIcon className="w-[46%] h-[46%]" />
                <span className="font-display font-bold text-[9px] tracking-[0.12em] uppercase mt-0.5">
                  {hud.adsActive ? SCOPES[hud.activeScope].label : 'ADS'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
