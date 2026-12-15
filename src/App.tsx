/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { TacticalGameEngine } from './game/engine';
import { loadRecords } from './game/records';
import { loadQuaterniusAssets } from './game/quaterniusAssets';
import { isVirtualLandscape } from './game/viewport';
import type {
  ClassKey,
  HudSnapshot,
  MapKey,
  MatchMode,
  SavedRecords,
  ScopeLevel,
  TimeOfDay,
} from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { LoadingScreen } from './components/LoadingScreen';
import { GameOverModal, PauseModal } from './components/Modals';

function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const noHover = window.matchMedia?.('(hover: none)').matches ?? false;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  return mobileUa || (coarsePointer && noHover);
}

async function tryLockLandscape(withFullscreen = false): Promise<boolean> {
  if (!isMobileDevice()) return false;

  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (orientation: string) => Promise<void>;
  };

  if (withFullscreen && !document.fullscreenElement) {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      }
    } catch {
      // Fullscreen may be unavailable (e.g. iOS Safari) — continue to orientation lock attempt.
    }
  }

  if (!orientation?.lock) return false;
  try {
    await orientation.lock('landscape');
    return true;
  } catch {
    // Browsers often reject lock outside fullscreen / without user gesture.
    return false;
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TacticalGameEngine | null>(null);
  const matchLoadGenRef = useRef(0);

  const [selectedClass, setSelectedClass] = useState<ClassKey>('assault');
  const [selectedMap, setSelectedMap] = useState<MapKey>('dov');
  const [selectedTimeOfDay, setSelectedTimeOfDay] = useState<TimeOfDay>('night');
  const [matchMode, setMatchMode] = useState<MatchMode>('solo');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [records, setRecords] = useState<SavedRecords>(() => loadRecords());
  /** Covers match rebuild gap so TitleScreen does not freeze without feedback */
  const [matchLoading, setMatchLoading] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const [lobbyEntered, setLobbyEntered] = useState(false);
  const [bootProgress, setBootProgress] = useState(0.05);
  const [bootDetail, setBootDetail] = useState('NAČÍTÁNÍ 3D MODELŮ');
  const [virtualLandscape, setVirtualLandscape] = useState(() => isVirtualLandscape());

  // Auto-lock to landscape on mobile/touch devices, and fall back to a 90deg virtual landscape container in portrait.
  useEffect(() => {
    const syncOrientation = () => {
      setVirtualLandscape(isVirtualLandscape());
    };
    syncOrientation();
    void tryLockLandscape(false);

    const onGestureLock = () => {
      void tryLockLandscape(true);
    };

    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    window.addEventListener('pointerdown', onGestureLock, { passive: true });
    window.addEventListener('touchstart', onGestureLock, { passive: true });

    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
      window.removeEventListener('pointerdown', onGestureLock);
      window.removeEventListener('touchstart', onGestureLock);
    };
  }, []);

  // Load Quaternius GLB packs, then boot the WebGL engine once
  useEffect(() => {
    const mountEl = mountRef.current;
    if (!mountEl) return;
    let cancelled = false;

    void (async () => {
      setBootDetail('NAČÍTÁNÍ 3D MODELŮ');
      setBootProgress(0.08);
      const ok = await loadQuaterniusAssets();
      if (cancelled || !mountRef.current) return;
      if (ok) console.info('[echo-zone] Quaternius GLB packs loaded');
      else console.warn('[echo-zone] Quaternius unavailable — procedural models');

      setBootDetail('INICIALIZACE ARÉNY');
      setBootProgress(0.2);
      const engine = new TacticalGameEngine({
        mountEl: mountRef.current,
        onHudUpdate: (snap) => setHud(snap),
        onRecordsChange: () => setRecords(loadRecords()),
      });
      engineRef.current = engine;
      setBootProgress(0.25);

      await engine.preloadAudio((loaded, total) => {
        if (!cancelled) {
          setBootDetail(`NAČÍTÁNÍ ZVUKŮ (${loaded}/${total})`);
          setBootProgress(total > 0 ? 0.25 + 0.75 * (loaded / total) : 1);
        }
      });
      if (cancelled) return;
      setBootProgress(1);
      setAssetsReady(true);

      const params = new URLSearchParams(window.location.search);
      const rawMap = params.get('map');
      const paramMap: MapKey =
        rawMap === 'yard'
          ? 'yard'
          : rawMap === 'stodolni'
            ? 'stodolni'
            : rawMap === 'bazaly'
              ? 'bazaly'
              : rawMap === 'svinov'
                ? 'svinov'
                : 'dov';
      const paramTime: TimeOfDay = params.get('time') === 'day' ? 'day' : 'night';
      if (rawMap) {
        setSelectedMap(paramMap);
        engine.setSelectedMap(paramMap);
      }
      if (paramTime === 'day') {
        setSelectedTimeOfDay('day');
        engine.setTimeOfDay('day');
      }
      if (params.get('autostart') === '1') {
        setLobbyEntered(true);
        engine.startMatch('assault', paramMap, paramTime);
      } else {
        const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
        if (ua?.hasBeenActive) {
          engine.enterLobby();
          setLobbyEntered(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectClass = useCallback((cls: ClassKey) => {
    setSelectedClass(cls);
    engineRef.current?.setSelectedClass(cls);
  }, []);

  const handleSelectMap = useCallback((mapKey: MapKey) => {
    setSelectedMap(mapKey);
    engineRef.current?.setSelectedMap(mapKey);
  }, []);

  const handleSelectTimeOfDay = useCallback((timeOfDay: TimeOfDay) => {
    setSelectedTimeOfDay(timeOfDay);
    engineRef.current?.setTimeOfDay(timeOfDay);
  }, []);

  const handleStart = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || matchLoading) return;

    const gen = ++matchLoadGenRef.current;
    setMatchLoading(true);

    // Paint the loading overlay for at least one frame before the sync arena rebuild
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (matchLoadGenRef.current !== gen) return;
        try {
          engine.startMatch(selectedClass, selectedMap, selectedTimeOfDay, matchMode);
        } finally {
          if (matchLoadGenRef.current === gen) {
            setMatchLoading(false);
          }
        }
      });
    });
  }, [selectedClass, selectedMap, selectedTimeOfDay, matchMode, matchLoading]);

  const handleSelectMatchMode = useCallback((mode: MatchMode) => {
    setMatchMode(mode);
    engineRef.current?.setMatchMode(mode);
  }, []);

  const handleMinimapRef = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(canvas);
  }, []);

  const handleTogglePause = useCallback(() => engineRef.current?.togglePause(), []);
  const handleToggleMute = useCallback(() => engineRef.current?.toggleMute(), []);
  const handleToggleAutoFire = useCallback(() => engineRef.current?.toggleAutoFire(), []);
  const handleReload = useCallback(() => engineRef.current?.triggerReload(), []);
  const handleMedkit = useCallback(() => engineRef.current?.triggerMedkit(), []);
  const handleGrenade = useCallback(() => engineRef.current?.triggerGrenade(), []);
  const handleGrenadeAimPreview = useCallback(
    (active: boolean, screenX = 0, screenY = 1, power = 0) =>
      engineRef.current?.setGrenadeAimPreview(active, screenX, screenY, power),
    [],
  );
  const handleGrenadeAimThrow = useCallback(
    (screenX: number, screenY: number, power: number) =>
      engineRef.current?.triggerGrenadeInScreenDir(screenX, screenY, power),
    [],
  );
  const handleAbility = useCallback(() => engineRef.current?.triggerAbility(), []);
  const handleFireHold = useCallback((held: boolean) => engineRef.current?.setHudFireHeld(held), []);
  const handleAdsToggle = useCallback(() => engineRef.current?.toggleHudAds(), []);
  const handleSwitchWeapon = useCallback((slot?: 0 | 1) => engineRef.current?.triggerSwitchWeapon(slot), []);
  const handlePickup = useCallback(() => engineRef.current?.triggerPickup(), []);
  const handleSelectScope = useCallback((lvl: ScopeLevel) => engineRef.current?.setScope(lvl), []);
  const handleMelee = useCallback(() => engineRef.current?.triggerMelee(), []);
  const handleReturnTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
    setSelectedMap('dov');
  }, []);

  const handleEnterLobby = useCallback(() => {
    void tryLockLandscape(true);
    engineRef.current?.enterLobby();
    setLobbyEntered(true);
  }, []);

  const bootLoading = !hud || !assetsReady;
  const waitingLobbyEnter = !bootLoading && !lobbyEntered;
  const showLoading = bootLoading || waitingLobbyEnter || matchLoading;
  const loadingDetail = bootLoading ? bootDetail : 'FÁRÁME DO BOJE';

  return (
    <main
      className="relative w-full h-full overflow-hidden bg-[#070b10]"
      style={
        virtualLandscape
          ? {
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100dvh',
              height: '100dvw',
              transformOrigin: 'top left',
              transform: 'translate(100dvw, 0) rotate(90deg)',
            }
          : undefined
      }
    >
      {/* Dedicated WebGL canvas mount — React never renders children inside */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {hud && assetsReady && lobbyEntered && hud.phase === 'title' && !matchLoading && (
        <TitleScreen
          selectedClass={selectedClass}
          selectedMap={selectedMap}
          selectedTimeOfDay={selectedTimeOfDay}
          matchMode={matchMode}
          records={records}
          isTouchDevice={hud.isTouchDevice}
          onSelectClass={handleSelectClass}
          onSelectMap={handleSelectMap}
          onSelectTimeOfDay={handleSelectTimeOfDay}
          onSelectMatchMode={handleSelectMatchMode}
          onStart={handleStart}
          onOrbitOperator={(delta) => engineRef.current?.orbitTitleOperator(delta)}
          onTitleStepChange={(step) => engineRef.current?.setTitleStep(step)}
        />
      )}

      {hud && (hud.phase === 'playing' || hud.phase === 'paused') && !matchLoading && (
        <GameHUD
          hud={hud}
          onMinimapRef={handleMinimapRef}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onToggleAutoFire={handleToggleAutoFire}
          onReload={handleReload}
          onMedkit={handleMedkit}
          onGrenade={handleGrenade}
          onGrenadeAimPreview={handleGrenadeAimPreview}
          onGrenadeAimThrow={handleGrenadeAimThrow}
          onAbility={handleAbility}
          onFireHold={handleFireHold}
          onAdsToggle={handleAdsToggle}
          onSwitchWeapon={handleSwitchWeapon}
          onPickup={handlePickup}
          onSelectScope={handleSelectScope}
          onMelee={handleMelee}
        />
      )}

      {hud && hud.phase === 'paused' && !matchLoading && (
        <PauseModal
          onResume={handleTogglePause}
          onRestart={handleStart}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {hud && hud.phase === 'gameover' && hud.endResult && !matchLoading && (
        <GameOverModal
          result={hud.endResult}
          records={records}
          onPlayAgain={handleStart}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {showLoading && (
        <LoadingScreen
          detail={loadingDetail}
          progress={matchLoading ? undefined : bootProgress}
          ready={waitingLobbyEnter && !matchLoading}
          onEnterLobby={handleEnterLobby}
          records={records}
        />
      )}
    </main>
  );
}
