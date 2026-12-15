import React, { useEffect, useRef, useState } from 'react';
import { SCOPES, WEAPONS, type HudSnapshot, type ScopeLevel } from '../game/types';
import { toLogicalPoint } from '../game/viewport';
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
  onAdsToggle,
  onSwitchWeapon,
  onPickup,
  onSelectScope,
  onMelee,
}) => {
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const firePointerIdRef = useRef<number | null>(null);
  const [hpGhostPct, setHpGhostPct] = useState(100);
  const [fireHeld, setFireHeld] = useState(false);
  const [minimapExpanded, setMinimapExpanded] = useState(false);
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
    e.stopPropagation();
    e.preventDefault();
    if (hud.grenades <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const center = toLogicalPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    const cur = toLogicalPoint(e.clientX, e.clientY);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on rapid multitouch
    }
    setGrenadeDrag({ pointerId: e.pointerId, originX: center.x, originY: center.y, curX: cur.x, curY: cur.y });
    onGrenadeAimPreview(true, 0, 1, 0.4);
  };

  const handleGrenadePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!grenadeDrag || grenadeDrag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    const cur = toLogicalPoint(e.clientX, e.clientY);
    const dx = cur.x - grenadeDrag.originX;
    const dy = cur.y - grenadeDrag.originY;
    const dist = Math.hypot(dx, dy);
    const power = Math.min(1, dist / GRENADE_DRAG_MAX);
    setGrenadeDrag({ ...grenadeDrag, curX: cur.x, curY: cur.y });
    if (dist >= GRENADE_DRAG_THRESHOLD) {
      // Screen-up is +Y for screenDirToWorldXZ, so negate logical dy
      onGrenadeAimPreview(true, dx / dist, -dy / dist, power);
    } else {
      onGrenadeAimPreview(true, 0, 1, 0.55);
    }
  };

  const handleGrenadePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!grenadeDrag || grenadeDrag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    const cur = toLogicalPoint(e.clientX, e.clientY);
    const dx = cur.x - grenadeDrag.originX;
    const dy = cur.y - grenadeDrag.originY;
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
    e.stopPropagation();
    e.preventDefault();
    if (hud.downed) return;
    firePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on rapid multitouch
    }
    setFireHeld(true);
    onFireHold(true);
  };

  const handleFirePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (firePointerIdRef.current !== null && firePointerIdRef.current !== e.pointerId) return;
    firePointerIdRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    setFireHeld(false);
    onFireHold(false);
    e.currentTarget.blur();
  };

  const handleAdsPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (!hud.adsAvailable) return;
    onAdsToggle();
    e.currentTarget.blur();
  };

  useEffect(() => {
    onMinimapRef(minimapCanvasRef.current);
    return () => onMinimapRef(null);
  }, [onMinimapRef]);

  useEffect(() => {
    return () => {
      onFireHold(false);
    };
  }, [onFireHold]);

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
  /** Touch-safe tap: fires immediately even during multitouch, never leaks to canvas. */
  const tapAction = (fn: () => void, blocked = false) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    e.preventDefault();
    if (!blocked) fn();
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
      {/* TOP-CENTER: Sleek rounded pill — NAŽIVU • ZAB. • ZÓNA            */}
      {/* ================================================================ */}
      <div
        className="fixed left-1/2 -translate-x-1/2 flex flex-col items-center gap-1"
        style={{ top: 'max(8px, env(safe-area-inset-top, 0px))' }}
      >
        <div
          className="px-4 sm:px-5 py-1 sm:py-1.5 rounded-full flex items-center gap-2.5 sm:gap-3.5 whitespace-nowrap backdrop-blur-sm"
          style={{
            background: 'rgba(8, 13, 21, 0.72)',
            border: '1px solid rgba(148, 186, 224, 0.28)',
            boxShadow: '0 4px 18px rgba(0, 0, 0, 0.5)',
          }}
        >
          <div className="flex items-baseline gap-1.5">
            <span className="text-[10px] sm:text-xs font-display font-bold tracking-wider text-slate-200">
              NAŽIVU
            </span>
            <span className="font-mono-num font-bold text-xs sm:text-sm text-cyan-300">
              {hud.aliveCount}
            </span>
          </div>

          <span className="text-slate-500 text-xs">•</span>

          <div className="flex items-baseline gap-1.5">
            <span className="text-[10px] sm:text-xs font-display font-bold tracking-wider text-slate-200">
              ZAB.
            </span>
            <span className="font-mono-num font-bold text-xs sm:text-sm text-amber-300">
              {hud.kills}
            </span>
          </div>

          <span className="text-slate-500 text-xs">•</span>

          <div className="flex items-baseline gap-1.5">
            <span
              className={`text-[10px] sm:text-xs font-display font-bold tracking-wider ${
                hud.zoneShrinking || hud.inStorm ? 'text-red-400' : 'text-slate-200'
              }`}
            >
              {hud.zoneShrinking ? 'BOUŘE' : 'ZÓNA'}
            </span>
            <span className="font-mono-num font-bold text-xs sm:text-sm text-rose-400">
              {formatClock(hud.zoneTimer)}
            </span>
          </div>
        </div>

        {/* Active tactical buffs (Ambush ready, Energeťák stim, Tlumič stealth) */}
        {(hud.ambushReady || hud.stimTimer > 0.1 || hud.stealthTimer > 0.1) && (
          <div className="flex items-center gap-1.5 flex-wrap justify-center">
            {hud.ambushReady && (
              <span
                className="px-2 py-0.5 rounded-full font-mono-num text-[10px] font-bold tracking-wider uppercase"
                style={{
                  background: 'rgba(113, 63, 18, 0.72)',
                  border: '1px solid rgba(250, 204, 21, 0.65)',
                  color: '#fef08a',
                }}
              >
                PŘEPAD +30%
              </span>
            )}
            {hud.stimTimer > 0.1 && (
              <span
                className="px-2 py-0.5 rounded-full font-mono-num text-[10px] font-bold tracking-wider uppercase"
                style={{
                  background: 'rgba(20, 83, 45, 0.72)',
                  border: '1px solid rgba(163, 230, 53, 0.65)',
                  color: '#d9f99d',
                }}
              >
                ENERGEŤÁK {hud.stimTimer.toFixed(1)}s
              </span>
            )}
            {hud.stealthTimer > 0.1 && (
              <span
                className="px-2 py-0.5 rounded-full font-mono-num text-[10px] font-bold tracking-wider uppercase"
                style={{
                  background: 'rgba(88, 28, 135, 0.72)',
                  border: '1px solid rgba(192, 132, 252, 0.65)',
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
      {/* TOP-LEFT: Clean killfeed & storm alert (HP moved to bottom-ctr)  */}
      {/* ================================================================ */}
      <div
        className="fixed flex flex-col gap-1 max-w-[14rem]"
        style={{
          top: 'max(10px, env(safe-area-inset-top, 0px))',
          left: 'max(10px, env(safe-area-inset-left, 0px))',
        }}
      >
        {hud.selfRezAvailable && (
          <div
            className="self-start px-2 py-0.5 rounded-md font-mono-num text-[9px] font-bold tracking-wider text-emerald-300"
            style={{
              background: 'rgba(8, 13, 21, 0.62)',
              border: '1px solid rgba(52, 211, 153, 0.32)',
            }}
          >
            SELF-REZ 1×
          </div>
        )}

        {hud.killFeed.slice(0, 3).map((item) => (
          <div
            key={item.id}
            className="px-2 py-0.5 rounded-sm text-[10px] sm:text-xs leading-snug truncate"
            style={{
              background: 'rgba(9, 14, 22, 0.68)',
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
              background: hud.inStorm ? 'rgba(153, 27, 27, 0.8)' : 'rgba(12, 18, 28, 0.72)',
              color: hud.inStorm ? '#fecaca' : '#fca5a5',
              border: '1px solid rgba(239, 68, 68, 0.45)',
            }}
          >
            {hud.inStorm ? 'JSI V BOUŘI — UTEČ!' : 'BOUŘE SE ZAVÍRÁ'}
          </div>
        )}
      </div>

      {/* ================================================================ */}
      {/* TOP-RIGHT: Squad bars left of square minimap, Sound+Pause below  */}
      {/* ================================================================ */}
      {minimapExpanded && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[2px] pointer-events-auto"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            setMinimapExpanded(false);
          }}
          aria-hidden="true"
        />
      )}

      <div
        className="fixed flex flex-row items-start gap-2"
        style={{
          top: 'max(8px, env(safe-area-inset-top, 0px))',
          right: 'max(10px, env(safe-area-inset-right, 0px))',
        }}
      >
        {/* Larger squad teammate status bars right next to minimap */}
        {hud.squad.length > 0 && (
          <div className="flex flex-col gap-1.5 pt-0.5">
            {hud.squad.map((mate, idx) => {
              const matePct = mate.maxHp > 0 ? Math.max(0, Math.min(100, (mate.hp / mate.maxHp) * 100)) : 0;
              return (
                <div
                  key={`${mate.name}-${idx}`}
                  className="px-3 py-1.5 rounded-lg flex items-center gap-2.5 min-w-[11.5rem] sm:min-w-[13rem] backdrop-blur-sm"
                  style={{
                    background: 'rgba(8, 13, 21, 0.72)',
                    border: '1px solid rgba(148, 186, 224, 0.3)',
                    opacity: mate.alive ? 1 : 0.45,
                  }}
                >
                  <span className="font-display font-bold text-xs sm:text-sm text-slate-100 truncate w-[4.5rem] sm:w-[5.2rem]">
                    {mate.name}
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-slate-800/90 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${matePct}%`,
                        background: mate.downed ? '#f87171' : '#2dd4bf',
                      }}
                    />
                  </div>
                  <span className="font-mono-num text-xs sm:text-sm font-bold text-slate-100 w-7 text-right">
                    {Math.ceil(mate.hp)}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Right column: Square expandable minimap + Sound & Pause buttons directly below */}
        <div className="flex flex-col items-end gap-1.5">
          <div
            role="button"
            tabIndex={-1}
            aria-label={minimapExpanded ? 'Zmenšit minimapu' : 'Zvětšit minimapu'}
            aria-expanded={minimapExpanded}
            title={minimapExpanded ? 'Zavřít velkou mapu' : 'Klikni pro zvětšení mapy'}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              setMinimapExpanded((v) => !v);
            }}
            className={
              minimapExpanded
                ? 'pointer-events-auto fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(80vmin,420px)] h-[min(80vmin,420px)] rounded-lg overflow-hidden z-50 cursor-pointer touch-none transition-all'
                : 'pointer-events-auto ez-minimap relative rounded-lg overflow-hidden shrink-0 cursor-pointer touch-none transition-all'
            }
            style={{
              background: 'rgba(7, 12, 20, 0.92)',
              border: minimapExpanded
                ? '2px solid rgba(56, 189, 248, 0.72)'
                : '1.5px solid rgba(148, 186, 224, 0.42)',
              boxShadow: minimapExpanded
                ? '0 20px 60px rgba(0,0,0,0.88), 0 0 28px rgba(56,189,248,0.22)'
                : '0 6px 22px rgba(0,0,0,0.68)',
            }}
          >
            <canvas ref={minimapCanvasRef} width={312} height={312} className="w-full h-full block" />
            <span
              className="absolute bottom-1 right-1 px-1 py-0.5 rounded-xs font-mono-num text-[8px] font-bold tracking-wider uppercase text-sky-200/90 pointer-events-none"
              style={{ background: 'rgba(7, 12, 20, 0.78)' }}
            >
              {minimapExpanded ? '✕' : '⤢'}
            </span>
          </div>

          <div className="pointer-events-auto flex flex-row items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={tapAction(onToggleMute)}
              aria-label={hud.muted ? 'Zapnout zvuk' : 'Ztlumit zvuk'}
              title={hud.muted ? 'Zapnout zvuk (M)' : 'Ztlumit zvuk (M)'}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center tac-touch-btn text-slate-100 hover:text-sky-300 cursor-pointer touch-none"
            >
              {hud.muted ? (
                <SoundOffIcon className="w-4 h-4 sm:w-5 sm:h-5 text-red-400" />
              ) : (
                <SoundOnIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onPointerDown={tapAction(onTogglePause)}
              aria-label="Pozastavit hru"
              title="Pauza (P / Esc)"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center tac-touch-btn text-slate-100 hover:text-sky-300 cursor-pointer touch-none"
            >
              <PauseIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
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
          onPointerDown={tapAction(onPickup)}
          className="pointer-events-auto fixed bottom-28 left-1/2 -translate-x-1/2 px-4 py-2 rounded flex flex-col items-center gap-0.5 text-amber-200 cursor-pointer touch-none active:scale-95 transition-transform"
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
      {/* BOTTOM-LEFT: semi-transparent floating movement joystick         */}
      {/* ================================================================ */}
      {hud.isTouchDevice && !hud.leftStick.active && (
        <div
          className="fixed w-28 h-28 rounded-full flex items-center justify-center pointer-events-none"
          style={{
            left: 'calc(max(12px, env(safe-area-inset-left, 0px)) + 3.2rem)',
            bottom: 'calc(max(10px, env(safe-area-inset-bottom, 0px)) + 3.4rem)',
            border: '1.5px solid rgba(186, 214, 242, 0.34)',
            background: 'radial-gradient(circle, rgba(15,23,35,0.14), rgba(15,23,35,0.28))',
          }}
        >
          <div
            className="w-11 h-11 rounded-full"
            style={{
              background: 'rgba(226, 232, 240, 0.22)',
              border: '1.5px solid rgba(241, 245, 249, 0.34)',
            }}
          />
        </div>
      )}

      {hud.leftStick.active && (
        <div className="fixed inset-0 pointer-events-none">
          <div
            className="absolute w-36 h-36 -ml-[72px] -mt-[72px] rounded-full"
            style={{
              left: hud.leftStick.originX,
              top: hud.leftStick.originY,
              border: '1.5px solid rgba(56, 189, 248, 0.45)',
              background: 'rgba(12, 22, 34, 0.18)',
            }}
          />
          <div
            className="absolute w-14 h-14 -ml-7 -mt-7 rounded-full"
            style={{
              left: hud.leftStick.knobX,
              top: hud.leftStick.knobY,
              background: 'radial-gradient(circle at 35% 35%, rgba(186,230,253,0.58), rgba(56,189,248,0.36))',
              border: '1.5px solid rgba(255,255,255,0.55)',
              boxShadow: '0 0 12px rgba(56,189,248,0.35)',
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
      {/* BOTTOM-CENTER: Weapon slots snug next to HP & Armor card         */}
      {/* ================================================================ */}
      <div
        className="fixed left-1/2 -translate-x-1/2 flex flex-row items-end gap-2 z-20 pointer-events-none"
        style={{ bottom: 'max(10px, env(safe-area-inset-bottom, 0px))' }}
      >
        {/* 2 vertically stacked weapon cards directly beside HP */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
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
                className="relative w-[9.2rem] sm:w-[10.4rem] px-2.5 py-1.5 rounded-lg flex items-center gap-2 cursor-pointer overflow-hidden touch-none backdrop-blur-sm transition-all"
                style={{
                  background: active ? 'rgba(14, 34, 52, 0.72)' : 'rgba(8, 13, 21, 0.56)',
                  border: active
                    ? '1.5px solid rgba(56, 189, 248, 0.85)'
                    : '1px solid rgba(148, 186, 224, 0.24)',
                  boxShadow: active ? '0 0 16px rgba(56, 189, 248, 0.32)' : '0 4px 14px rgba(0,0,0,0.45)',
                  opacity: active ? 1 : 0.72,
                }}
              >
                <span className="absolute top-1 left-1.5 font-mono-num text-[9px] font-bold text-slate-400/90 leading-none">
                  {slotIdx + 1}
                </span>
                <WeaponSilhouette
                  weapon={slot.weaponKey}
                  className={`w-8 sm:w-9 h-4 shrink-0 ml-2 ${active ? 'text-slate-100' : 'text-slate-400'}`}
                />
                <div className="flex flex-col items-start min-w-0 flex-1">
                  <span className="font-display font-bold text-xs sm:text-sm tracking-wide text-slate-50 leading-tight truncate max-w-full">
                    {wpn.name}
                  </span>
                  <div className="font-mono-num text-[11px] sm:text-xs font-bold leading-tight">
                    {slot.weaponKey === 'fists' ? (
                      <span className="text-slate-300">NABL.</span>
                    ) : (
                      <>
                        <span className={slot.ammo <= 2 ? 'text-red-400' : 'text-slate-100'}>{slot.ammo}</span>
                        <span className="text-slate-400 text-[9px]">/{slot.reserve}</span>
                      </>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Compact HP & Armor card */}
        <div className="flex flex-col items-center gap-1.5">
          {hud.reloading && !hud.downed && (
            <div
              className="w-[11rem] sm:w-[12.5rem] px-2.5 py-1 rounded-md flex flex-col gap-1 backdrop-blur-sm"
              style={{
                background: 'rgba(8, 13, 21, 0.72)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
              }}
            >
              <div className="flex items-center justify-between text-[9px] font-mono-num font-bold tracking-wider text-sky-300 uppercase">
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

          <div
            className="w-[11rem] sm:w-[12.5rem] px-3 py-1.5 rounded-lg flex flex-col gap-1.5 backdrop-blur-sm"
            style={{
              background: 'rgba(8, 13, 21, 0.68)',
              border: '1px solid rgba(148, 186, 224, 0.28)',
              boxShadow: '0 4px 16px rgba(0, 0, 0, 0.5)',
            }}
          >
            {/* HP Row */}
            <div className="flex items-center gap-2">
              <svg viewBox="0 0 20 20" fill="#fb7185" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
                <path d="M10 17.3l-1.2-1.1C4.4 12.2 1.8 9.8 1.8 6.8 1.8 4.4 3.7 2.6 6 2.6c1.4 0 2.7.7 4 1.9 1.3-1.2 2.6-1.9 4-1.9 2.3 0 4.2 1.8 4.2 4.2 0 3-2.6 5.4-7 9.4L10 17.3z" />
              </svg>
              <div className="relative flex-1 h-2 bg-slate-800/90 rounded-full overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-amber-200/80 transition-all duration-300"
                  style={{ width: `${hpGhostPct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 rounded-full transition-all duration-100"
                  style={{
                    width: `${hpPct}%`,
                    background: hpPct <= 30 ? '#ef4444' : 'linear-gradient(90deg, #10b981, #84cc16)',
                  }}
                />
              </div>
              <span className="w-7 text-right font-mono-num text-[11px] font-bold text-slate-100">
                {Math.ceil(hud.hp)}
              </span>
            </div>

            {/* Armor Row */}
            <div className="flex items-center gap-2">
              <svg viewBox="0 0 20 20" fill="#38bdf8" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
                <path d="M10 2l6 2.5v4.8c0 3.7-2.4 6.6-6 8.2-3.6-1.6-6-4.5-6-8.2V4.5L10 2z" />
              </svg>
              <div className="relative flex-1 h-1.5 bg-slate-800/90 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${armorPct}%`,
                    background: 'linear-gradient(90deg, #0284c7, #38bdf8)',
                  }}
                />
              </div>
              <span className="w-7 text-right font-mono-num text-[11px] font-bold text-sky-300">
                {Math.ceil(hud.armor)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* BOTTOM-RIGHT: Clean, open reference combat cluster               */}
      {/* ================================================================ */}
      <div
        className="pointer-events-none fixed flex flex-col items-end gap-2.5 z-30"
        style={{
          right: 'max(10px, env(safe-area-inset-right, 0px))',
          bottom: 'max(10px, env(safe-area-inset-bottom, 0px))',
        }}
      >
        {/* Upper compact tactical row: Melee (knife) · Ability · Medkit */}
        <div className="flex flex-row items-center gap-2.5 pr-1">
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={tapAction(onMelee, hud.meleeCd > 0.05)}
            aria-disabled={hud.meleeCd > 0.05}
            aria-label="Útok nožem (V)"
            title="Útok nožem (V)"
            className={`pointer-events-auto tac-touch-btn w-[3.35rem] h-[3.35rem] rounded-full relative overflow-hidden flex items-center justify-center text-orange-300 cursor-pointer touch-none ${hud.meleeCd > 0.05 ? 'opacity-45' : ''}`}
            style={{ borderColor: 'rgba(249, 115, 22, 0.55)' }}
          >
            {hud.meleeCd > 0.05 && hud.meleeMaxCd > 0 && (
              <div
                className="absolute inset-x-0 bottom-0 bg-slate-950/60 pointer-events-none"
                style={{ height: `${Math.min(100, (hud.meleeCd / hud.meleeMaxCd) * 100)}%` }}
              />
            )}
            <MeleeIcon className="relative z-10 w-[56%] h-[56%]" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onPointerDown={tapAction(onAbility)}
            aria-label={`Schopnost ${hud.abilityName}`}
            title={`${hud.abilityName} (F)`}
            className="pointer-events-auto tac-touch-btn w-[3.35rem] h-[3.35rem] rounded-full relative overflow-hidden flex flex-col items-center justify-center cursor-pointer touch-none"
            style={{
              borderColor: abilityActive ? '#fbbf24' : abilityReady ? 'rgba(192, 132, 252, 0.72)' : 'rgba(192, 132, 252, 0.3)',
              color: abilityActive ? '#fde68a' : abilityReady ? '#e9d5ff' : '#94a3b8',
              boxShadow: abilityReady || abilityActive ? '0 0 12px rgba(192, 132, 252, 0.32)' : undefined,
              background: abilityReady || abilityActive
                ? 'radial-gradient(circle at 35% 28%, rgba(88, 28, 135, 0.42), rgba(15, 10, 28, 0.3))'
                : undefined,
            }}
          >
            {!abilityReady && !abilityActive && (
              <div
                className="absolute inset-x-0 bottom-0 bg-slate-950/60 pointer-events-none"
                style={{ height: `${abilityCdPct}%` }}
              />
            )}
            <AbilityIcon className="relative z-10 w-6 h-6" />
            {!abilityReady && !abilityActive && (
              <span className="relative z-10 font-mono-num text-[8px] font-bold leading-none">
                {Math.ceil(hud.abilityCd)}s
              </span>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onPointerDown={tapAction(onMedkit, hud.medkits <= 0)}
            aria-label={`Lékárnička, zbývá ${hud.medkits}`}
            title="Lékárnička (H)"
            aria-disabled={hud.medkits <= 0}
            className={`pointer-events-auto tac-touch-btn w-[3.35rem] h-[3.35rem] rounded-full relative flex items-center justify-center text-emerald-300 cursor-pointer touch-none ${hud.medkits <= 0 ? 'opacity-35' : ''}`}
            style={{
              borderColor: medkitUsable ? 'rgba(52, 211, 153, 0.72)' : 'rgba(52, 211, 153, 0.3)',
              opacity: hud.medkits > 0 && !medkitUsable ? 0.5 : undefined,
            }}
          >
            <MedkitIcon className="w-[54%] h-[54%]" />
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-slate-950/85 border border-emerald-400/75 text-[9px] font-mono-num font-bold text-emerald-200 flex items-center justify-center">
              {hud.medkits}
            </span>
          </button>
        </div>

        {/* Middle hero row: Horizontal AUTO toggle pill + Large Fire button */}
        <div className="flex flex-row items-center gap-3 pr-3">
          <button
            type="button"
            role="switch"
            tabIndex={-1}
            onPointerDown={tapAction(onToggleAutoFire)}
            aria-checked={hud.autoFire}
            aria-label={hud.autoFire ? 'Autostřelba zapnuta — přepnout na vypnuto' : 'Autostřelba vypnuta — přepnout na zapnuto'}
            title={hud.autoFire ? 'Autostřelba ON' : 'Autostřelba OFF'}
            className="pointer-events-auto tac-touch-btn h-10 px-3.5 rounded-full flex items-center gap-2.5 cursor-pointer touch-none"
            style={{
              borderColor: hud.autoFire ? 'rgba(249, 115, 22, 0.85)' : 'rgba(148, 186, 224, 0.35)',
              background: hud.autoFire ? 'rgba(28, 14, 8, 0.56)' : 'rgba(10, 15, 23, 0.45)',
              boxShadow: hud.autoFire ? '0 0 14px rgba(249, 115, 22, 0.35)' : undefined,
            }}
          >
            <span
              className={`font-mono-num text-xs font-bold tracking-[0.14em] uppercase ${
                hud.autoFire ? 'text-orange-100' : 'text-slate-400'
              }`}
            >
              AUTO
            </span>
            <span
              className="w-4 h-4 rounded-full transition-all duration-150"
              style={{
                background: hud.autoFire ? '#f97316' : '#475569',
                boxShadow: hud.autoFire ? '0 0 8px rgba(249, 115, 22, 0.9)' : undefined,
              }}
            />
          </button>

          {hud.isTouchDevice && (
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={handleFirePointerDown}
              onPointerUp={handleFirePointerUp}
              onPointerCancel={handleFirePointerUp}
              aria-disabled={hud.downed}
              aria-label="Střílet"
              title="Podrž = palba"
              className={`pointer-events-auto tac-touch-btn w-[6.1rem] h-[6.1rem] rounded-full flex items-center justify-center text-slate-50 cursor-pointer touch-none ${hud.downed ? 'opacity-35' : ''}`}
              style={{
                borderColor: fireHeld || hud.rightStick.firing ? '#fdba74' : 'rgba(226, 232, 240, 0.52)',
                background: fireHeld || hud.rightStick.firing
                  ? 'radial-gradient(circle at 35% 28%, rgba(234, 88, 12, 0.58), rgba(67, 20, 7, 0.42))'
                  : 'radial-gradient(circle at 35% 28%, rgba(30, 41, 59, 0.42), rgba(7, 11, 18, 0.32))',
                boxShadow: fireHeld || hud.rightStick.firing
                  ? '0 0 24px rgba(249, 115, 22, 0.6)'
                  : '0 4px 18px rgba(0, 0, 0, 0.45)',
                transform: fireHeld ? 'scale(0.95)' : undefined,
              }}
            >
              <AutoFireIcon className="w-[48%] h-[48%]" />
            </button>
          )}
        </div>

        {/* Bottom row: Grenade (shifted ~2 buttons left & slightly up) + Reload + far-right Scope/ADS */}
        <div className="flex flex-row items-end gap-2.5">
          <div className="flex flex-col items-center gap-0.5 -translate-x-[6rem] sm:-translate-x-[6.5rem] -translate-y-3.5">
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={handleGrenadePointerDown}
              onPointerMove={handleGrenadePointerMove}
              onPointerUp={handleGrenadePointerUp}
              onPointerCancel={handleGrenadePointerCancel}
              aria-label={`Podrž a táhni pro hod granátu, zbývá ${hud.grenades}`}
              title="Granát (G)"
              aria-disabled={hud.grenades <= 0}
              className={`pointer-events-auto tac-touch-btn w-[3.65rem] h-[3.65rem] rounded-full relative flex items-center justify-center text-amber-300 cursor-pointer touch-none ${hud.grenades <= 0 ? 'opacity-40' : ''}`}
              style={{
                borderColor: grenadeDrag ? '#fbbf24' : 'rgba(226, 232, 240, 0.42)',
                boxShadow: grenadeDrag ? '0 0 18px rgba(245, 158, 11, 0.6)' : undefined,
              }}
            >
              <GrenadeIcon className="w-[54%] h-[54%]" />
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-slate-950/90 border border-amber-400/85 text-[9px] font-mono-num font-bold text-amber-200 flex items-center justify-center">
                {hud.grenades}
              </span>
            </button>
            <span className="font-mono-num text-[8px] font-bold tracking-wider uppercase text-slate-300/85 leading-none">
              GRANÁT
            </span>
          </div>

          <div className="flex flex-col items-center gap-0.5 mr-3">
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={tapAction(onReload)}
              aria-label="Přebít zbraň"
              title="Přebít (R)"
              className="pointer-events-auto tac-touch-btn w-[3.65rem] h-[3.65rem] rounded-full flex items-center justify-center text-amber-200 cursor-pointer touch-none"
              style={{ borderColor: 'rgba(226, 232, 240, 0.42)' }}
            >
              <ReloadIcon className={`w-[58%] h-[58%] ${hud.reloading ? 'animate-spin text-sky-300' : ''}`} />
            </button>
            <span className="font-mono-num text-[8px] font-bold tracking-wider uppercase text-transparent leading-none select-none">
              ·
            </span>
          </div>

          {/* Far bottom-right corner: Scope / ADS glowing square pill */}
          <div className="flex flex-col items-end gap-1">
            {hud.ownedScopes.length > 1 && (
              <div className="pointer-events-auto flex items-center gap-1">
                {hud.ownedScopes.map((lvl) => {
                  const active = hud.activeScope === lvl;
                  const def = SCOPES[lvl];
                  return (
                    <button
                      key={lvl}
                      type="button"
                      tabIndex={-1}
                      onPointerDown={tapAction(() => onSelectScope(lvl))}
                      className="px-2 py-0.5 rounded font-mono-num text-[10px] font-bold cursor-pointer touch-none"
                      style={{
                        background: active ? `${def.color}33` : 'rgba(8, 13, 21, 0.65)',
                        color: active ? def.color : '#94a3b8',
                        border: active ? `1px solid ${def.color}aa` : '1px solid rgba(148,186,224,0.2)',
                      }}
                    >
                      {def.label}
                    </button>
                  );
                })}
              </div>
            )}
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={handleAdsPointerDown}
              aria-disabled={!hud.adsAvailable}
              aria-pressed={hud.adsActive}
              aria-label={
                hud.adsAvailable
                  ? `ADS ${SCOPES[hud.activeScope].label}`
                  : `Optika ${SCOPES[hud.activeScope].label}`
              }
              title={hud.adsAvailable ? `ADS ${SCOPES[hud.activeScope].label}` : 'Optika 1x (najdi 2x+ pro ADS)'}
              className="pointer-events-auto tac-touch-btn min-w-[3.4rem] h-[3rem] px-3 rounded-lg flex items-center justify-center font-mono-num font-bold text-sm sm:text-base cursor-pointer touch-none"
              style={{
                borderColor: hud.adsActive ? SCOPES[hud.activeScope].color : 'rgba(56, 189, 248, 0.72)',
                color: hud.adsActive ? SCOPES[hud.activeScope].color : '#e0f2fe',
                background: hud.adsActive
                  ? `${SCOPES[hud.activeScope].color}38`
                  : 'rgba(14, 58, 82, 0.55)',
                boxShadow: hud.adsActive
                  ? `0 0 18px ${SCOPES[hud.activeScope].color}88`
                  : '0 0 14px rgba(56, 189, 248, 0.32)',
              }}
            >
              {SCOPES[hud.activeScope].label}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
