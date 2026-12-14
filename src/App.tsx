/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { TacticalGameEngine } from './game/engine';
import { loadRecords } from './game/records';
import { loadQuaterniusAssets } from './game/quaterniusAssets';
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
import { RotateLandscapeOverlay } from './components/RotateLandscapeOverlay';

function isPortraitOrientation(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(orientation: portrait)').matches) return true;
  return window.innerHeight > window.innerWidth;
}

async function tryLockLandscape(): Promise<boolean> {
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (orientation: string) => Promise<void>;
  };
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
  const [portraitBlocked, setPortraitBlocked] = useState(() => isPortraitOrientation());

  // Landscape-only: try Screen Orientation lock; fall back to rotate overlay.
  useEffect(() => {
    const syncPortrait = () => {
      const portrait = isPortraitOrientation();
      setPortraitBlocked(portrait);
      if (!portrait) {
        void tryLockLandscape();
      }
    };

    syncPortrait();
    void tryLockLandscape();

    const onGestureLock = () => {
      void tryLockLandscape();
    };

    window.addEventListener('orientationchange', syncPortrait);
    window.addEventListener('resize', syncPortrait);
    window.addEventListener('pointerdown', onGestureLock, { passive: true });
    window.addEventListener('touchstart', onGestureLock, { passive: true });

    const orientation = screen.orientation;
    orientation?.addEventListener?.('change', syncPortrait);

    return () => {
      window.removeEventListener('orientationchange', syncPortrait);
      window.removeEventListener('resize', syncPortrait);
      window.removeEventListener('pointerdown', onGestureLock);
      window.removeEventListener('touchstart', onGestureLock);
      orientation?.removeEventListener?.('change', syncPortrait);
    };
  }, []);

  // Load Quaternius GLB packs, then boot the WebGL engine once
  useEffect(() => {
    const mountEl = mountRef.current;
    if (!mountEl) return;
    let cancelled = false;

    void (async () => {
      const ok = await loadQuaterniusAssets();
      if (cancelled || !mountRef.current) return;
      if (ok) console.info('[echo-zone] Quaternius GLB packs loaded');
      else console.warn('[echo-zone] Quaternius unavailable — procedural models');

      const engine = new TacticalGameEngine({
        mountEl: mountRef.current,
        onHudUpdate: (snap) => setHud(snap),
        onRecordsChange: () => setRecords(loadRecords()),
      });
      engineRef.current = engine;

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
        engine.startMatch('assault', paramMap, paramTime);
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
  const handleFireLookStick = useCallback(
    (dx: number, dy: number) => engineRef.current?.setHudFireLookStick(dx, dy),
    [],
  );
  const handleAdsToggle = useCallback(() => engineRef.current?.toggleHudAds(), []);
  const handleSwitchWeapon = useCallback((slot?: 0 | 1) => engineRef.current?.triggerSwitchWeapon(slot), []);
  const handlePickup = useCallback(() => engineRef.current?.triggerPickup(), []);
  const handleSelectScope = useCallback((lvl: ScopeLevel) => engineRef.current?.setScope(lvl), []);
  const handleMelee = useCallback(() => engineRef.current?.triggerMelee(), []);
  const handleReturnTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
    setSelectedMap('dov');
  }, []);

  const bootLoading = !hud;
  const showLoading = bootLoading || matchLoading;
  const loadingDetail = bootLoading ? 'ZAŽÍHÁM TO DO PIČI' : 'FÁRÁME DO BOJE';

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#070b10]">
      {/* Dedicated WebGL canvas mount — React never renders children inside */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {hud && hud.phase === 'title' && !matchLoading && (
        <TitleScreen
          selectedClass={selectedClass}
          selectedMap={selectedMap}
          selectedTimeOfDay={selectedTimeOfDay}
          matchMode={matchMode}
          isTouchDevice={hud.isTouchDevice}
          onSelectClass={handleSelectClass}
          onSelectMap={handleSelectMap}
          onSelectTimeOfDay={handleSelectTimeOfDay}
          onSelectMatchMode={handleSelectMatchMode}
          onStart={handleStart}
          onOrbitOperator={(delta) => engineRef.current?.orbitTitleOperator(delta)}
          onTitleStepChange={(step) => engineRef.current?.setTitleStep(step)}
          onOrbitMap={(dyaw, dpitch) => engineRef.current?.orbitMapPreview(dyaw, dpitch)}
          onZoomMap={(scale) => engineRef.current?.zoomMapPreview(scale)}
          onPanMap={(dx, dy) => engineRef.current?.panMapPreview(dx, dy)}
          onResetMapCamera={() => engineRef.current?.resetMapPreviewCamera()}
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
          onFireLookStick={handleFireLookStick}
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

      {showLoading && <LoadingScreen detail={loadingDetail} />}

      <div className="ez-rotate-host">
        {portraitBlocked && <RotateLandscapeOverlay />}
      </div>
    </main>
  );
}
