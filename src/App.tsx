/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { TacticalGameEngine } from './game/engine';
import { loadRecords } from './game/records';
import type { ClassKey, HudSnapshot, SavedRecords, ScopeLevel } from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { GameOverModal, PauseModal } from './components/Modals';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TacticalGameEngine | null>(null);

  const [selectedClass, setSelectedClass] = useState<ClassKey>('assault');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [records, setRecords] = useState<SavedRecords>(() => loadRecords());

  // Initialize Three.js WebGL engine exactly once in an isolated mount ref
  useEffect(() => {
    const mountEl = mountRef.current;
    if (!mountEl) return;

    const engine = new TacticalGameEngine({
      mountEl,
      onHudUpdate: (snap) => setHud(snap),
      onRecordsChange: () => setRecords(loadRecords()),
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startMatch('assault');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectClass = useCallback((cls: ClassKey) => {
    setSelectedClass(cls);
    engineRef.current?.setSelectedClass(cls);
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startMatch(selectedClass);
  }, [selectedClass]);

  const handleMinimapRef = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(canvas);
  }, []);

  const handleTogglePause = useCallback(() => engineRef.current?.togglePause(), []);
  const handleToggleMute = useCallback(() => engineRef.current?.toggleMute(), []);
  const handleToggleAutoFire = useCallback(() => engineRef.current?.toggleAutoFire(), []);
  const handleReload = useCallback(() => engineRef.current?.triggerReload(), []);
  const handleMedkit = useCallback(() => engineRef.current?.triggerMedkit(), []);
  const handleGrenade = useCallback(() => engineRef.current?.triggerGrenade(), []);
  const handleAbility = useCallback(() => engineRef.current?.triggerAbility(), []);
  const handleSwitchWeapon = useCallback((slot?: 0 | 1) => engineRef.current?.triggerSwitchWeapon(slot), []);
  const handlePickup = useCallback(() => engineRef.current?.triggerPickup(), []);
  const handleSelectScope = useCallback((lvl: ScopeLevel) => engineRef.current?.setScope(lvl), []);
  const handleFirePulse = useCallback(() => engineRef.current?.triggerFirePulse(), []);
  const handleReturnTitle = useCallback(() => engineRef.current?.returnToTitle(), []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#070b10]">
      {/* Dedicated WebGL canvas mount — React never renders children inside */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {hud && hud.phase === 'title' && (
        <TitleScreen
          selectedClass={selectedClass}
          records={records}
          isTouchDevice={hud.isTouchDevice}
          onSelectClass={handleSelectClass}
          onStart={handleStart}
        />
      )}

      {hud && (hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHUD
          hud={hud}
          onMinimapRef={handleMinimapRef}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onToggleAutoFire={handleToggleAutoFire}
          onReload={handleReload}
          onMedkit={handleMedkit}
          onGrenade={handleGrenade}
          onAbility={handleAbility}
          onSwitchWeapon={handleSwitchWeapon}
          onPickup={handlePickup}
          onSelectScope={handleSelectScope}
          onFirePulse={handleFirePulse}
        />
      )}

      {hud && hud.phase === 'paused' && (
        <PauseModal
          onResume={handleTogglePause}
          onRestart={handleStart}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {hud && hud.phase === 'gameover' && hud.endResult && (
        <GameOverModal
          result={hud.endResult}
          records={records}
          onPlayAgain={handleStart}
          onReturnTitle={handleReturnTitle}
        />
      )}
    </main>
  );
}
