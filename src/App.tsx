/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { TacticalGameEngine } from './game/engine';
import { loadRecords } from './game/records';
import { loadQuaterniusAssets } from './game/quaterniusAssets';
import {
  defaultSquadMates,
  randomSquadMates,
  type ClassKey,
  type HudSnapshot,
  type MapKey,
  type MatchMode,
  type SavedRecords,
  type SquadMates,
  type TimeOfDay,
  type WeaponKey,
} from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { LoadingScreen } from './components/LoadingScreen';
import { GameOverModal, PauseModal } from './components/Modals';
import { RotateLandscapeOverlay } from './components/RotateLandscapeOverlay';
import { FatalErrorScreen } from './components/ErrorScreen';
import { SettingsModal } from './components/SettingsModal';
import {
  loadSettings,
  resetSettings,
  saveSettings,
  type GameSettings,
} from './game/settings';

function isPortraitViewport(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(orientation: portrait)').matches) return true;
  return window.innerHeight > window.innerWidth;
}

function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const noHover = window.matchMedia?.('(hover: none)').matches ?? false;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  return mobileUa || (coarsePointer && noHover);
}

/** Cheap preflight so unsupported devices get a readable error instead of a blank boot screen. */
function hasWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

function applySettingsToEngine(engine: TacticalGameEngine, settings: GameSettings): void {
  engine.setMasterVolume(settings.masterVolume);
  engine.setLookSensitivity(settings.lookSensitivity);
  engine.setQuality(settings.quality);
}

interface FatalError {
  title: string;
  message: string;
  detail?: string;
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
    await orientation.lock('landscape-primary');
    return true;
  } catch {
    try {
      await orientation.lock('landscape');
      return true;
    } catch {
      // Browsers often reject lock outside fullscreen / without user gesture.
      return false;
    }
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TacticalGameEngine | null>(null);
  const matchLoadGenRef = useRef(0);

  const [selectedClass, setSelectedClass] = useState<ClassKey>('assault');
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponKey>('m4a1');
  const [squadMates, setSquadMates] = useState<SquadMates>(() => defaultSquadMates('assault'));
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
  const [portraitBlocked, setPortraitBlocked] = useState(() => isPortraitViewport());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fatalError, setFatalError] = useState<FatalError | null>(null);

  // Landscape-only: try Screen Orientation lock on mobile; block portrait with large rotate pictogram.
  useEffect(() => {
    const syncOrientation = () => {
      setPortraitBlocked(isPortraitViewport());
    };
    syncOrientation();
    void tryLockLandscape(false);

    const onFullscreenChange = () => {
      syncOrientation();
      if (document.fullscreenElement) {
        void tryLockLandscape(false);
      }
    };

    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    document.addEventListener('fullscreenchange', onFullscreenChange);

    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, []);

  // Load Quaternius GLB packs, then boot the WebGL engine once
  useEffect(() => {
    const mountEl = mountRef.current;
    if (!mountEl) return;
    let cancelled = false;

    void (async () => {
      try {
        if (!hasWebGLSupport()) {
          setFatalError({
            title: 'CHYBÍ WEBGL',
            message:
              'Tvůj prohlížeč nebo zařízení nepodporuje WebGL, které hra potřebuje. Zkus zapnout hardwarovou akceleraci nebo jiný prohlížeč.',
          });
          return;
        }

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
        applySettingsToEngine(engine, loadSettings());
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
      } catch (error) {
        if (cancelled) return;
        console.error('[ova-bg] engine boot failed', error);
        engineRef.current?.dispose();
        engineRef.current = null;
        setFatalError({
          title: 'START SELHAL',
          message:
            'Nepovedlo se nastartovat 3D engine. Zkus obnovit stránku nebo vypnout hardwarovou akceleraci.',
          detail: error instanceof Error ? error.message : String(error),
        });
      }
    })();

    return () => {
      cancelled = true;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleChangeSettings = useCallback((patch: Partial<GameSettings>) => {
    const next = saveSettings(patch);
    setSettings(next);
    if (engineRef.current) applySettingsToEngine(engineRef.current, next);
  }, []);

  const handleResetSettings = useCallback(() => {
    const next = resetSettings();
    setSettings(next);
    if (engineRef.current) applySettingsToEngine(engineRef.current, next);
  }, []);

  const handleOpenSettings = useCallback(() => setSettingsOpen(true), []);
  const handleCloseSettings = useCallback(() => setSettingsOpen(false), []);
  const handleRetryBoot = useCallback(() => {
    setFatalError(null);
    window.location.reload();
  }, []);

  const handleSelectClass = useCallback((cls: ClassKey) => {
    setSelectedClass(cls);
    engineRef.current?.setSelectedClass(cls);
  }, []);

  const handleSelectWeapon = useCallback((key: WeaponKey) => {
    setSelectedWeapon(key);
    engineRef.current?.setSelectedWeapon(key);
  }, []);

  const handleRollSquad = useCallback(() => {
    setSquadMates(randomSquadMates(selectedClass));
  }, [selectedClass]);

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
          engine.startMatch(selectedClass, selectedMap, selectedTimeOfDay, matchMode, squadMates);
        } finally {
          if (matchLoadGenRef.current === gen) {
            setMatchLoading(false);
          }
        }
      });
    });
  }, [selectedClass, selectedMap, selectedTimeOfDay, matchMode, squadMates, matchLoading]);

  const handleSelectMatchMode = useCallback((mode: MatchMode) => {
    setMatchMode(mode);
    engineRef.current?.setMatchMode(mode);
  }, []);

  const handleMinimapRef = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(canvas);
  }, []);

  const handleTogglePause = useCallback(() => engineRef.current?.togglePause(), []);
  const handleToggleMute = useCallback(() => engineRef.current?.toggleMute(), []);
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
  const handleFireAimStart = useCallback(
    (clientX: number, clientY: number, source: 'touch' | 'mouse') =>
      engineRef.current?.beginHudFireAim(clientX, clientY, source),
    [],
  );
  const handleFireAimMove = useCallback(
    (clientX: number, clientY: number) => engineRef.current?.moveHudFireAim(clientX, clientY),
    [],
  );
  const handleFireAimEnd = useCallback(() => engineRef.current?.endHudFireAim(), []);
  const handleSwitchWeapon = useCallback((slot?: 0 | 1) => engineRef.current?.triggerSwitchWeapon(slot), []);
  const handlePickup = useCallback(() => engineRef.current?.triggerPickup(), []);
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
    <main className="relative w-full h-full overflow-hidden bg-[#070b10]">
      {/* Dedicated WebGL canvas mount — React never renders children inside */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {hud && assetsReady && lobbyEntered && hud.phase === 'title' && !matchLoading && (
        <TitleScreen
          selectedClass={selectedClass}
          selectedWeapon={selectedWeapon}
          selectedMap={selectedMap}
          selectedTimeOfDay={selectedTimeOfDay}
          matchMode={matchMode}
          squadMates={squadMates}
          records={records}
          isTouchDevice={hud.isTouchDevice}
          onSelectClass={handleSelectClass}
          onSelectWeapon={handleSelectWeapon}
          onSelectMap={handleSelectMap}
          onSelectTimeOfDay={handleSelectTimeOfDay}
          onSelectMatchMode={handleSelectMatchMode}
          onRollSquad={handleRollSquad}
          onStart={handleStart}
          onOrbitOperator={(delta) => engineRef.current?.orbitTitleOperator(delta)}
          onTitleStepChange={(step) => engineRef.current?.setTitleStep(step)}
          onOpenSettings={handleOpenSettings}
        />
      )}

      {hud && (hud.phase === 'playing' || hud.phase === 'paused') && !matchLoading && (
        <GameHUD
          hud={hud}
          onMinimapRef={handleMinimapRef}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onReload={handleReload}
          onMedkit={handleMedkit}
          onGrenade={handleGrenade}
          onGrenadeAimPreview={handleGrenadeAimPreview}
          onGrenadeAimThrow={handleGrenadeAimThrow}
          onAbility={handleAbility}
          onFireHold={handleFireHold}
          onFireAimStart={handleFireAimStart}
          onFireAimMove={handleFireAimMove}
          onFireAimEnd={handleFireAimEnd}
          onSwitchWeapon={handleSwitchWeapon}
          onPickup={handlePickup}
          onMelee={handleMelee}
        />
      )}

      {hud && hud.phase === 'paused' && !matchLoading && (
        <PauseModal
          onResume={handleTogglePause}
          onRestart={handleStart}
          onReturnTitle={handleReturnTitle}
          onOpenSettings={handleOpenSettings}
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

      {showLoading && !fatalError && (
        <LoadingScreen
          detail={loadingDetail}
          progress={matchLoading ? undefined : bootProgress}
          ready={waitingLobbyEnter && !matchLoading}
          onEnterLobby={handleEnterLobby}
          records={records}
        />
      )}

      {settingsOpen && !fatalError && (
        <SettingsModal
          settings={settings}
          onChange={handleChangeSettings}
          onReset={handleResetSettings}
          onClose={handleCloseSettings}
        />
      )}

      {fatalError && (
        <FatalErrorScreen
          title={fatalError.title}
          message={fatalError.message}
          detail={fatalError.detail}
          onRetry={handleRetryBoot}
        />
      )}

      {portraitBlocked && <RotateLandscapeOverlay />}
    </main>
  );
}
