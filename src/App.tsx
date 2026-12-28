import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GarageOverlay } from './components/GarageOverlay';
import { MenuOverlay } from './components/MenuOverlay';
import { SettingsOverlay } from './components/SettingsOverlay';
import { TouchControls } from './components/TouchControls';
import { getBikeSpec, getDefaultCustomization } from './game/data/catalog';
import { MotorWorldEngine } from './game/MotorWorldEngine';
import { saveRepository, type SaveData } from './game/storage/saveSystem';
import type { TouchControlAction } from './game/systems/input';
import type { BikeCustomization, CameraMode, GamePhase, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  speedKmh: 0,
  rpmRatio: 0,
  gear: 0,
  leanDeg: 0,
  distanceMeters: 0,
  topSpeedKmh: 0,
  elapsedSeconds: 0,
  lapCount: 1,
  surface: 'asphalt',
  isFrontBraking: false,
  isRearBraking: false,
  isOffTrack: false,
  isCollision: false,
  engineStatus: 'Rölanti',
  fps: 60,
  activeBikeName: 'Street 650',
  nitro: 1,
  isBoosting: false,
  currentLapSeconds: 0,
  lastLapSeconds: 0,
  x: 0,
  z: 34,
  heading: 0,
  onFoot: false,
  canInteract: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MotorWorldEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => saveRepository.load());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [phase, setPhase] = useState<GamePhase>('menu');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [cameraMode, setCameraMode] = useState<CameraMode>(save.preferredCamera);
  const [previewBikeId, setPreviewBikeId] = useState<string>(save.selectedBikeId);
  const [contextLost, setContextLost] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const lastSessionDistRef = useRef(0);

  const persistSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveRepository.save(next);
      return next;
    });
  }, []);

  const commitSessionStats = useCallback(
    (snapshot: HudSnapshot) => {
      const distDelta = Math.max(0, snapshot.distanceMeters - lastSessionDistRef.current);
      lastSessionDistRef.current = snapshot.distanceMeters;
      if (distDelta === 0 && snapshot.topSpeedKmh <= saveRef.current.bestTopSpeedKmh) return;
      persistSave((prev) => ({
        ...prev,
        bestTopSpeedKmh: Math.max(prev.bestTopSpeedKmh, snapshot.topSpeedKmh),
        totalDistanceMeters: prev.totalDistanceMeters + distDelta,
      }));
    },
    [persistSave],
  );

  useEffect(() => {
    const lap = hud.lastLapSeconds;
    if (lap <= 0) return;
    persistSave((prev) =>
      prev.bestLapSeconds === 0 || lap < prev.bestLapSeconds
        ? { ...prev, bestLapSeconds: lap }
        : prev,
    );
  }, [hud.lastLapSeconds, persistSave]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let engine: MotorWorldEngine | null = null;
    try {
      engine = new MotorWorldEngine(container, saveRef.current, {
        onPhaseChange: (nextPhase) => setPhase(nextPhase),
        onHudUpdate: (snapshot) => setHud(snapshot),
        onCameraModeChange: (mode) => {
          setCameraMode(mode);
          persistSave((prev) => ({ ...prev, preferredCamera: mode }));
        },
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
        onWebglError: (msg) => setWebglError(msg),
      });
      engineRef.current = engine;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : '3D grafik motoru başlatılamadı.';
      setWebglError(message);
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, [persistSave]);

  const handleStart = useCallback(() => {
    lastSessionDistRef.current = 0;
    const spec = getBikeSpec(saveRef.current.selectedBikeId);
    const custom =
      saveRef.current.bikeCustomizations[spec.id] ?? getDefaultCustomization(spec);
    engineRef.current?.applyBikeConfiguration(spec.id, custom);
    engineRef.current?.start();
  }, []);

  const handleOpenGarage = useCallback(() => {
    commitSessionStats(hud);
    setPreviewBikeId(saveRef.current.selectedBikeId);
    engineRef.current?.openGarage();
  }, [commitSessionStats, hud]);

  const handleOpenSettings = useCallback(() => {
    engineRef.current?.openSettings(phase);
  }, [phase]);

  const handleCloseSettings = useCallback(() => {
    engineRef.current?.closeSettings();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resume();
  }, []);

  const handlePause = useCallback(() => {
    commitSessionStats(hud);
    engineRef.current?.pause();
  }, [commitSessionStats, hud]);

  const handleRespawnOnTrack = useCallback(() => {
    engineRef.current?.respawnOnTrack();
  }, []);

  const handleRestart = useCallback(() => {
    commitSessionStats(hud);
    lastSessionDistRef.current = 0;
    engineRef.current?.restart();
  }, [commitSessionStats, hud]);

  const handleExitToMenu = useCallback(() => {
    commitSessionStats(hud);
    lastSessionDistRef.current = 0;
    const spec = getBikeSpec(saveRef.current.selectedBikeId);
    const custom =
      saveRef.current.bikeCustomizations[spec.id] ?? getDefaultCustomization(spec);
    engineRef.current?.applyBikeConfiguration(spec.id, custom);
    engineRef.current?.exitToMenu();
  }, [commitSessionStats, hud]);

  const handleCycleCamera = useCallback(() => {
    engineRef.current?.cycleCamera();
  }, []);

  const handleToggleMute = useCallback(() => {
    if (!engineRef.current) return;
    const isNowMuted = engineRef.current.toggleMute();
    persistSave((prev) => ({ ...prev, muted: isNowMuted }));
  }, [persistSave]);

  const handleToggleTouch = useCallback(() => {
    persistSave((prev) => ({ ...prev, showTouchControls: !prev.showTouchControls }));
  }, [persistSave]);

  const handleTouchControl = useCallback((action: TouchControlAction, active: boolean) => {
    engineRef.current?.setTouchControl(action, active);
  }, []);

  const handlePreviewBike = useCallback((bikeId: string) => {
    setPreviewBikeId(bikeId);
    const spec = getBikeSpec(bikeId);
    const custom =
      saveRef.current.bikeCustomizations[bikeId] ?? getDefaultCustomization(spec);
    engineRef.current?.applyBikeConfiguration(bikeId, custom);
  }, []);

  const handleSelectBike = useCallback(
    (bikeId: string) => {
      if (!saveRef.current.ownedBikeIds.includes(bikeId)) return;
      persistSave((prev) => ({ ...prev, selectedBikeId: bikeId }));
      const spec = getBikeSpec(bikeId);
      const custom =
        saveRef.current.bikeCustomizations[bikeId] ?? getDefaultCustomization(spec);
      engineRef.current?.applyBikeConfiguration(bikeId, custom);
    },
    [persistSave],
  );

  const handleChangeCustomization = useCallback(
    (bikeId: string, custom: BikeCustomization) => {
      persistSave((prev) => ({
        ...prev,
        bikeCustomizations: {
          ...prev.bikeCustomizations,
          [bikeId]: custom,
        },
      }));
      engineRef.current?.applyBikeConfiguration(bikeId, custom);
    },
    [persistSave],
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<SaveData>) => {
      persistSave((prev) => ({ ...prev, ...patch }));
      if (typeof patch.sfxVolume === 'number') {
        engineRef.current?.setSfxVolume(patch.sfxVolume);
      }
      if (typeof patch.musicVolume === 'number') {
        engineRef.current?.setMusicVolume(patch.musicVolume);
      }
      if (patch.graphicsQuality) {
        engineRef.current?.applyGraphicsQuality(patch.graphicsQuality);
      }
      if (typeof patch.steeringSensitivity === 'number') {
        engineRef.current?.setSteeringSensitivity(patch.steeringSensitivity);
      }
      if (patch.preferredCamera) {
        setCameraMode(patch.preferredCamera);
        engineRef.current?.setCameraMode(patch.preferredCamera);
      }
    },
    [persistSave],
  );

  const handleResetSettings = useCallback(() => {
    const defaults = saveRepository.reset();
    setSave(defaults);
    setCameraMode(defaults.preferredCamera);
    engineRef.current?.setSfxVolume(defaults.sfxVolume);
    engineRef.current?.setMusicVolume(defaults.musicVolume);
    engineRef.current?.applyGraphicsQuality(defaults.graphicsQuality);
    engineRef.current?.setSteeringSensitivity(defaults.steeringSensitivity);
    engineRef.current?.setCameraMode(defaults.preferredCamera);
    const spec = getBikeSpec(defaults.selectedBikeId);
    engineRef.current?.applyBikeConfiguration(spec.id, getDefaultCustomization(spec));
  }, []);

  const activeBikeName = getBikeSpec(save.selectedBikeId).model;

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#0c1016]">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="h-full w-full" aria-label="3D motosiklet sürüş sahnesi" />

      {/* Active gameplay HUD */}
      {phase === 'playing' && !webglError && (
        <>
          <GameHud
            hud={hud}
            cameraMode={cameraMode}
            bestLapSeconds={save.bestLapSeconds}
            muted={save.muted}
            showTouchControls={save.showTouchControls}
            onCycleCamera={handleCycleCamera}
            onToggleMute={handleToggleMute}
            onToggleTouchControls={handleToggleTouch}
            onOpenSettings={handleOpenSettings}
            onRestart={handleRestart}
            onPause={handlePause}
            onInteract={() => engineRef.current?.toggleDismount()}
          />
          {save.showTouchControls && <TouchControls onControl={handleTouchControl} />}
        </>
      )}

      {/* Garage live 3D showcase overlay */}
      {phase === 'garage' && !webglError && (
        <GarageOverlay
          selectedBikeId={save.selectedBikeId}
          previewBikeId={previewBikeId}
          ownedBikeIds={save.ownedBikeIds}
          customizations={save.bikeCustomizations}
          onPreviewBike={handlePreviewBike}
          onSelectBike={handleSelectBike}
          onChangeCustomization={handleChangeCustomization}
          onStartRide={handleStart}
          onBack={handleExitToMenu}
        />
      )}

      {/* Persistent Settings overlay */}
      {phase === 'settings' && !webglError && (
        <SettingsOverlay
          save={save}
          onUpdate={handleUpdateSettings}
          onResetDefaults={handleResetSettings}
          onBack={handleCloseSettings}
        />
      )}

      {/* Main Menu / Pause overlay */}
      {!webglError && (
        <MenuOverlay
          phase={phase}
          hud={hud}
          activeBikeName={activeBikeName}
          bestTopSpeedKmh={save.bestTopSpeedKmh}
          totalDistanceMeters={save.totalDistanceMeters}
          onStart={handleStart}
          onOpenGarage={handleOpenGarage}
          onOpenSettings={handleOpenSettings}
          onResume={handleResume}
          onRespawnOnTrack={handleRespawnOnTrack}
          onRestart={handleRestart}
          onExitToMenu={handleExitToMenu}
        />
      )}

      {/* WebGL context recovery notice */}
      {contextLost && !webglError && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 text-center">
          <div className="mw-surface-strong max-w-xs rounded-xl p-5">
            <h2 className="font-display text-lg font-bold text-white">Grafik Bağlantısı Kesildi</h2>
            <p className="mt-2 text-xs text-slate-300">
              WebGL bağlamı yeniden kuruluyor. Görüntü gelmezse sayfayı yenileyin.
            </p>
          </div>
        </div>
      )}

      {/* Graceful fallback if WebGL is unavailable */}
      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c1016] p-6 text-center">
          <div className="mw-surface-strong max-w-md rounded-2xl p-6">
            <h1 className="font-display text-2xl font-bold text-white">MOTOR WORLD</h1>
            <p className="mt-3 text-sm text-slate-300">
              Tarayıcınızda WebGL 3D desteği başlatılamadı: {webglError}
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
