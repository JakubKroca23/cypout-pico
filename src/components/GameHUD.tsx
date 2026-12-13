import React, { useEffect, useRef, useState } from 'react';
import { SCOPES, WEAPONS, type HudSnapshot, type ScopeLevel } from '../game/types';
import {
  AutoFireIcon,
  ClassIcon,
  FireBurstIcon,
  GrenadeIcon,
  MedkitIcon,
  PauseIcon,
  ReloadIcon,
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
  onAbility,
  onSwitchWeapon,
  onPickup,
  onSelectScope,
  onFirePulse,
}) => {
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hpGhostPct, setHpGhostPct] = useState(100);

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
      {/* TOP-CENTER TRAPEZOID STATUS BAR                                  */}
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
              {hud.zoneShrinking ? 'BOUŘE:' : 'ZÓNA:'}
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

        {/* Scope switcher (only visible when player owns > 1 scope) */}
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
                  className="px-2 py-0.5 rounded text-[10px] font-mono-num font-bold cursor-pointer transition-colors"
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
      {/* TOP-LEFT: MOBILE VITALS (HP / ARMOR / SQUAD) + KILLFEED           */}
      {/* Desktop keeps vitals bottom-left; killfeed stays top on both.    */}
      {/* ================================================================ */}
      <div className="fixed top-9 left-2.5 sm:top-3.5 sm:left-4 flex flex-col gap-1 max-w-[165px] sm:max-w-[260px]">
        {/* Mobile-only vitals — frees bottom-left for the move stick */}
        <div className="sm:hidden flex flex-col gap-1 w-[142px]">
          <div className="flex flex-col gap-1">
            {hud.squad.map((mate) => {
              const matePct = mate.maxHp > 0 ? Math.max(0, Math.min(100, (mate.hp / mate.maxHp) * 100)) : 0;
              return (
                <div
                  key={mate.id}
                  className="flex items-center gap-1.5 px-1.5 py-1 rounded-sm tac-hud-surface"
                  style={{ opacity: mate.alive ? 1 : 0.48 }}
                >
                  <SquadAvatar alive={mate.alive} downed={mate.downed} className="w-4 h-4 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between text-[9px] leading-none mb-0.5">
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

          <div className="px-2 py-1.5 rounded-sm tac-hud-surface flex flex-col gap-1">
            <div className="flex items-center gap-1.5">
              <span className="w-6 text-[9px] font-mono-num font-semibold text-slate-300">HP</span>
              <div className="relative flex-1 h-2 bg-slate-900 rounded-xs overflow-hidden border border-slate-700/70">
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
              <span className="w-9 text-right font-mono-num text-[9px] font-bold text-slate-100">
                {Math.ceil(hud.hp)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="w-6 text-[9px] font-mono-num font-semibold text-slate-400">BRN</span>
              <div className="relative flex-1 h-1.5 bg-slate-900 rounded-xs overflow-hidden border border-slate-700/70">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${armorPct}%`,
                    background: 'linear-gradient(90deg, #0284c7, #38bdf8)',
                  }}
                />
              </div>
              <span className="w-9 text-right font-mono-num text-[9px] font-semibold text-sky-300">
                {Math.ceil(hud.armor)}
              </span>
            </div>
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
            {hud.inStorm ? 'JSI V BOUŘI — PŘESUŇ SE!' : 'BOUŘE SE UZAVÍRÁ'}
          </div>
        )}
      </div>

      {/* ================================================================ */}
      {/* TOP-RIGHT CIRCULAR RADAR MINIMAP + COMPACT UTILITY CONTROLS      */}
      {/* ================================================================ */}
      <div className="fixed top-9 right-2.5 sm:top-3.5 sm:right-4 flex flex-col items-end gap-1.5">
        <div
          className="relative w-[78px] h-[78px] sm:w-[132px] sm:h-[132px] rounded-full overflow-hidden"
          style={{
            background: 'rgba(7, 12, 20, 0.9)',
            border: '2px solid rgba(148, 186, 224, 0.38)',
            boxShadow: '0 6px 22px rgba(0,0,0,0.72), inset 0 0 18px rgba(239,68,68,0.16)',
          }}
        >
          <canvas
            ref={minimapCanvasRef}
            width={156}
            height={156}
            className="w-full h-full block"
          />
        </div>

        {/* Utility icon buttons */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={blurAfterClick(onToggleAutoFire)}
            aria-label={hud.autoFire ? 'Vypnout auto-střelbu' : 'Zapnout auto-střelbu'}
            title={hud.autoFire ? 'Auto-střelba: ZAP (F)' : 'Auto-střelba: VYP (F)'}
            className="h-7 sm:h-8 px-1.5 sm:px-2 rounded flex items-center gap-1 text-[10px] font-mono-num font-semibold cursor-pointer transition-colors"
            style={{
              background: hud.autoFire ? 'rgba(14, 165, 233, 0.28)' : 'rgba(11, 17, 25, 0.86)',
              border: `1px solid ${hud.autoFire ? 'rgba(56, 189, 248, 0.7)' : 'rgba(148, 186, 224, 0.24)'}`,
              color: hud.autoFire ? '#7dd3fc' : '#94a3b8',
            }}
          >
            <AutoFireIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AUTO</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={blurAfterClick(onToggleMute)}
            aria-label={hud.muted ? 'Zapnout zvuk' : 'Ztlumit zvuk'}
            title={hud.muted ? 'Zapnout zvuk (M)' : 'Ztlumit zvuk (M)'}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded flex items-center justify-center tac-hud-surface text-slate-200 hover:text-sky-300 cursor-pointer"
          >
            {hud.muted ? <SoundOffIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400" /> : <SoundOnIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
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
          className="fixed bottom-44 sm:bottom-24 left-1/2 -translate-x-1/2 px-4 py-2 rounded tac-hud-surface flex flex-col items-center gap-1 min-w-[200px]"
          style={{ borderColor: 'rgba(239, 68, 68, 0.65)' }}
        >
          <span className="font-display font-bold text-xs tracking-[0.14em] text-red-400 uppercase">
            {hud.reviveProgress > 0 ? 'ČETA TĚ OŽIVUJE...' : 'JSI SESTŘELEN — PLAZ SE KE SPOJENCI'}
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
          className="pointer-events-auto fixed bottom-44 sm:bottom-24 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded flex items-center gap-2 font-display font-bold text-xs tracking-wider uppercase text-amber-200 cursor-pointer active:scale-95 transition-transform"
          style={{
            background: 'rgba(16, 24, 36, 0.94)',
            border: '1.5px solid rgba(245, 158, 11, 0.72)',
            boxShadow: '0 4px 16px rgba(0,0,0,0.65)',
          }}
        >
          <span className="font-mono-num px-1.5 py-0.5 rounded-sm bg-amber-400/20 text-amber-300 text-[10px]">
            E
          </span>
          <span>SEBRAT {hud.nearbyPickup.label}</span>
        </button>
      )}

      {/* ================================================================ */}
      {/* RESTING & ACTIVE DUAL-THUMBSTICK VISUALS (MOBILE / TOUCH)        */}
      {/* ================================================================ */}
      {/* Resting move stick — bottom-left only; vitals live at top on mobile */}
      {hud.isTouchDevice && !hud.leftStick.active && (
        <div
          className="fixed left-5 bottom-8 w-20 h-20 rounded-full flex items-center justify-center opacity-35"
          style={{
            border: '1.5px solid rgba(186, 214, 242, 0.55)',
            background: 'radial-gradient(circle, rgba(15,23,35,0.18), rgba(15,23,35,0.48))',
          }}
        >
          <div className="w-8 h-8 rounded-full bg-slate-200/35 border border-slate-100/50" />
        </div>
      )}

      {hud.leftStick.active && (
        <div className="fixed inset-0 pointer-events-none">
          <div
            className="absolute w-28 h-28 -ml-14 -mt-14 rounded-full"
            style={{
              left: hud.leftStick.originX,
              top: hud.leftStick.originY,
              border: '1.5px solid rgba(56, 189, 248, 0.65)',
              background: 'rgba(12, 22, 34, 0.32)',
            }}
          />
          <div
            className="absolute w-11 h-11 -ml-[22px] -mt-[22px] rounded-full"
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

      {hud.rightStick.active && (
        <div className="fixed inset-0 pointer-events-none">
          <div
            className="absolute w-28 h-28 -ml-14 -mt-14 rounded-full"
            style={{
              left: hud.rightStick.originX,
              top: hud.rightStick.originY,
              border: `1.5px solid ${hud.rightStick.firing ? 'rgba(249, 115, 22, 0.85)' : 'rgba(186, 214, 242, 0.6)'}`,
              background: hud.rightStick.firing ? 'rgba(124, 45, 18, 0.24)' : 'rgba(12, 22, 34, 0.3)',
            }}
          />
          <div
            className="absolute w-11 h-11 -ml-[22px] -mt-[22px] rounded-full"
            style={{
              left: hud.rightStick.knobX,
              top: hud.rightStick.knobY,
              background: hud.rightStick.firing
                ? 'radial-gradient(circle at 35% 35%, rgba(254,215,170,0.96), rgba(249,115,22,0.82))'
                : 'radial-gradient(circle at 35% 35%, rgba(226,232,240,0.9), rgba(148,163,184,0.65))',
              border: '1.5px solid rgba(255,255,255,0.85)',
              boxShadow: hud.rightStick.firing ? '0 0 16px rgba(249,115,22,0.75)' : 'none',
            }}
          />
        </div>
      )}

      {/* ================================================================ */}
      {/* DESKTOP-ONLY BOTTOM-LEFT SQUAD + HP / ARMOR                      */}
      {/* Mobile vitals live in the top-left column above.                 */}
      {/* ================================================================ */}
      <div className="hidden sm:flex fixed bottom-4 left-4 flex-col gap-1.5 w-[238px]">
        <div className="flex flex-col gap-1">
          {hud.squad.map((mate) => {
            const matePct = mate.maxHp > 0 ? Math.max(0, Math.min(100, (mate.hp / mate.maxHp) * 100)) : 0;
            return (
              <div
                key={mate.id}
                className="flex items-center gap-1.5 px-1.5 py-1 rounded-sm tac-hud-surface"
                style={{ opacity: mate.alive ? 1 : 0.48 }}
              >
                <SquadAvatar alive={mate.alive} downed={mate.downed} className="w-6 h-6 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-[10px] leading-none mb-1">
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

        <div className="px-2.5 py-2 rounded-sm tac-hud-surface flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <span className="w-10 text-[10px] font-mono-num font-semibold text-slate-300">HP</span>
            <div className="relative flex-1 h-3 bg-slate-900 rounded-xs overflow-hidden border border-slate-700/70">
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
            <span className="w-14 text-right font-mono-num text-[11px] font-bold text-slate-100">
              {Math.ceil(hud.hp)}
              <span className="text-slate-400">/{hud.maxHp}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="w-10 text-[10px] font-mono-num font-semibold text-slate-400">BRN</span>
            <div className="relative flex-1 h-2.5 bg-slate-900 rounded-xs overflow-hidden border border-slate-700/70">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${armorPct}%`,
                  background: 'linear-gradient(90deg, #0284c7, #38bdf8)',
                }}
              />
            </div>
            <span className="w-14 text-right font-mono-num text-[11px] font-semibold text-sky-300">
              {Math.ceil(hud.armor)}
              <span className="text-slate-400">/{hud.maxArmor}</span>
            </span>
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* RIGHT TACTICAL ACTIONS & WEAPON SWITCHER                         */}
      {/* Mobile: raised mid-right for thumb reach, clear of bezel+stick.  */}
      {/* Desktop: classic bottom-right cluster.                           */}
      {/* ================================================================ */}
      <div className="fixed bottom-28 right-2.5 sm:bottom-4 sm:right-4 flex flex-col items-end gap-2.5 sm:gap-2 pb-[env(safe-area-inset-bottom,0px)]">
        {/* Weapon card above combat buttons on mobile so ammo stays readable */}
        <div className="pointer-events-auto flex items-stretch gap-1.5 sm:gap-1.5 order-1 sm:order-2">
          <button
            type="button"
            tabIndex={-1}
            onClick={blurAfterClick(() => onSwitchWeapon(secondarySlotIdx))}
            aria-label={`Přepnout na ${secondaryWeapon.name}`}
            className="px-1.5 sm:px-2 py-1.5 sm:py-1.5 rounded-sm tac-hud-surface flex flex-col justify-center sm:justify-between items-center sm:items-end opacity-80 hover:opacity-100 cursor-pointer"
          >
            <span className="text-[9px] font-mono-num font-bold text-sky-300 sm:text-slate-400">
              <span className="sm:hidden">{secondarySlotIdx + 1}</span>
              <span className="hidden sm:inline">[{secondarySlotIdx + 1}] {secondaryWeapon.name}</span>
            </span>
            <span className="hidden sm:inline text-[10px] font-mono-num font-bold text-slate-300">
              {secondarySlot.ammo}/{secondarySlot.reserve}
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={blurAfterClick(() => onSwitchWeapon())}
            aria-label={`Aktivní zbraň ${activeWeapon.name}, náboje ${activeSlot.ammo} z ${activeSlot.reserve}`}
            className="relative px-2.5 sm:px-3 py-1.5 sm:py-1.5 rounded-sm tac-hud-surface flex items-center gap-2 sm:gap-3 min-w-[136px] sm:min-w-[196px] cursor-pointer overflow-hidden"
            style={{ borderColor: `${activeWeapon.tierColor}66` }}
          >
            <div className="flex flex-col items-start">
              <span className="font-display font-bold text-[11px] sm:text-sm tracking-wide text-slate-100 leading-tight">
                {activeWeapon.name}
              </span>
              <div className="font-mono-num text-[11px] sm:text-sm font-bold leading-tight">
                <span className={activeSlot.ammo <= Math.max(2, activeWeapon.mag * 0.2) ? 'text-red-400' : 'text-slate-50'}>
                  {activeSlot.ammo}
                </span>
                <span className="text-slate-400 text-[9px] sm:text-xs">/{activeSlot.reserve}</span>
              </div>
            </div>

            <WeaponSilhouette
              weapon={activeSlot.weaponKey}
              className="w-11 sm:w-16 h-4 sm:h-5 text-slate-200 ml-auto shrink-0"
            />

            {hud.reloading && (
              <div
                className="absolute bottom-0 left-0 h-1 bg-sky-400"
                style={{ width: `${Math.max(4, hud.reloadProgress * 100)}%` }}
              />
            )}
          </button>
        </div>

        <div className="pointer-events-auto flex flex-col sm:flex-row items-end gap-2.5 sm:gap-2 order-2 sm:order-1">
          <div className="flex items-center gap-2.5 sm:gap-2 order-2 sm:order-1">
            <button
              type="button"
              tabIndex={-1}
              onClick={blurAfterClick(onReload)}
              aria-label="Přebít zbraň"
              title="Přebít (R)"
              className="tac-touch-btn relative w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <ReloadIcon className={`w-4 h-4 sm:w-5 sm:h-5 ${hud.reloading ? 'animate-spin text-sky-300' : ''}`} />
              <span className="hidden sm:block absolute -bottom-1 right-0 text-[9px] font-mono-num text-slate-400">
                R
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={blurAfterClick(onGrenade)}
              aria-label={`Hodit granát, zbývá ${hud.grenades}`}
              title="Granát (G)"
              disabled={hud.grenades <= 0}
              className="tac-touch-btn relative w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-amber-300 disabled:opacity-40 cursor-pointer"
            >
              <GrenadeIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-slate-950 border border-amber-400/70 text-[9px] font-mono-num font-bold text-amber-200 flex items-center justify-center">
                {hud.grenades}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={blurAfterClick(onMedkit)}
              aria-label={`Použít lékárničku, zbývá ${hud.medkits}`}
              title="Lékárnička (Q)"
              disabled={hud.medkits <= 0}
              className="tac-touch-btn relative w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-emerald-300 disabled:opacity-40 cursor-pointer"
            >
              <MedkitIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-slate-950 border border-emerald-400/70 text-[9px] font-mono-num font-bold text-emerald-200 flex items-center justify-center">
                {hud.medkits}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-2 order-1 sm:order-2">
            {hud.isTouchDevice && (
              <button
                type="button"
                tabIndex={-1}
                onClick={blurAfterClick(onFirePulse)}
                aria-label="Vystřelit"
                className="tac-touch-btn w-[3.25rem] h-[3.25rem] sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-orange-300 cursor-pointer"
                style={{ borderColor: 'rgba(249, 115, 22, 0.72)' }}
              >
                <FireBurstIcon className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              onClick={blurAfterClick(onAbility)}
              aria-label={`Aktivovat schopnost ${hud.abilityName}`}
              title={`${hud.abilityName} (Mezerník)`}
              className="tac-touch-btn relative w-[3.25rem] h-[3.25rem] sm:w-14 sm:h-14 rounded-full flex items-center justify-center overflow-hidden cursor-pointer"
              style={{
                borderColor: abilityActive
                  ? '#34d399'
                  : abilityReady
                  ? '#38bdf8'
                  : 'rgba(148, 186, 224, 0.25)',
                color: abilityActive ? '#6ee7b7' : abilityReady ? '#7dd3fc' : '#64748b',
              }}
            >
              {!abilityReady && !abilityActive && (
                <div
                  className="absolute inset-x-0 bottom-0 bg-slate-950/75 pointer-events-none"
                  style={{ height: `${abilityCdPct}%` }}
                />
              )}
              <span className="relative z-10 flex flex-col items-center">
                <ClassIcon classKey={hud.classKey} className="w-5 h-5 sm:w-6 sm:h-6" />
                {!abilityReady && !abilityActive && (
                  <span className="font-mono-num text-[9px] font-bold text-slate-200 leading-none">
                    {Math.ceil(hud.abilityCd)}
                  </span>
                )}
                {abilityActive && (
                  <span className="font-mono-num text-[9px] font-bold text-emerald-300 leading-none">
                    {hud.abilityTimer.toFixed(1)}s
                  </span>
                )}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
