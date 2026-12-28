import { Camera, Gamepad2, Pause, RotateCcw, Settings, Volume2, VolumeX } from 'lucide-react';
import { CAMERA_PRESETS } from '../game/config';
import type { CameraMode, HudSnapshot } from '../game/types';
import { MiniMap } from './MiniMap';

interface GameHudProps {
  hud: HudSnapshot;
  cameraMode: CameraMode;
  muted: boolean;
  bestLapSeconds: number;
  showTouchControls: boolean;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onPause: () => void;
  onInteract: () => void;
}

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatLap(seconds: number): string {
  if (seconds <= 0) return '–:––.–';
  const tenths = Math.floor(seconds * 10);
  const mins = Math.floor(tenths / 600);
  return `${mins}:${((tenths % 600) / 10).toFixed(1).padStart(4, '0')}`;
}

function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }
  return `${meters} m`;
}

export function GameHud({
  hud,
  cameraMode,
  muted,
  bestLapSeconds,
  showTouchControls,
  onCycleCamera,
  onToggleMute,
  onToggleTouchControls,
  onOpenSettings,
  onRestart,
  onPause,
  onInteract,
}: GameHudProps) {
  const rpmSegments = 14;
  const activeSegments = Math.round(hud.rpmRatio * rpmSegments);
  const gearLabel = hud.gear === 0 ? 'N' : String(hud.gear);
  const leanClamped = Math.max(-40, Math.min(40, hud.leanDeg));
  const leanPercent = 50 - (leanClamped / 40) * 50;
  const isBraking = hud.isFrontBraking || hud.isRearBraking;

  const statusColor =
    hud.engineStatus === 'Çarpışma'
      ? 'text-red-400'
      : hud.engineStatus === 'Fren'
        ? 'text-amber-300'
        : hud.engineStatus === 'Çalışıyor'
          ? 'text-emerald-300'
          : 'text-slate-300';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* TOP BAR */}
      <header className="flex items-start justify-between gap-2 safe-top safe-sides pt-2.5 sm:pt-4">
        <div className="mw-surface pointer-events-auto flex flex-col rounded-lg px-3 py-1.5 sm:px-3.5 sm:py-2">
          <div className="flex items-baseline gap-2 whitespace-nowrap">
            <span className="font-display text-sm font-bold tracking-wider text-white sm:text-base">
              MOTOR WORLD
            </span>
            <span className="hidden text-[11px] font-medium text-amber-400 sm:inline">
              {hud.activeBikeName}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300 tabular-nums whitespace-nowrap">
            <span>Tur {hud.lapCount}</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span>{formatDistance(hud.distanceMeters)}</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span>{formatTime(hud.elapsedSeconds)}</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="text-slate-200">{hud.fps} FPS</span>
          </div>
        </div>

        {/* Action buttons */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCycleCamera}
            title={`Kamera: ${CAMERA_PRESETS[cameraMode].label} (C)`}
            aria-label="Kamera açısını değiştir"
            className="mw-surface flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-100 transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0"
          >
            <Camera className="h-4 w-4 text-amber-400" />
            <span className="hidden sm:inline">{CAMERA_PRESETS[cameraMode].label}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTouchControls}
            title="Dokunmatik kontrolleri göster / gizle"
            aria-label="Dokunmatik kontrolleri aç veya kapat"
            className={`mw-surface flex h-10 w-10 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 shrink-0 ${
              showTouchControls
                ? 'border-amber-400/60 text-amber-400'
                : 'text-slate-200 hover:bg-white/15'
            }`}
          >
            <Gamepad2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Sesi aç (M)' : 'Sesi kapat (M)'}
            aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
            className="mw-surface flex h-10 w-10 items-center justify-center rounded-lg text-slate-200 transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-amber-400 shrink-0"
          >
            {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Ayarlar"
            aria-label="Ayarlar"
            className="mw-surface hidden h-10 w-10 items-center justify-center rounded-lg text-slate-200 transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-amber-400 sm:flex shrink-0"
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onRestart}
            title="Yeniden Başlat (R)"
            aria-label="Yeniden başlat"
            className="mw-surface hidden h-10 w-10 items-center justify-center rounded-lg text-slate-200 transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-amber-400 sm:flex shrink-0"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onPause}
            title="Duraklat (Esc)"
            aria-label="Duraklat"
            className="mw-surface flex h-10 w-10 items-center justify-center rounded-lg text-slate-200 transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-amber-400 shrink-0"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* LAP TIMES + MINIMAP */}
      <aside className="safe-sides absolute left-0 top-20 flex flex-col items-start gap-1.5">
        <div className="mw-surface rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-300 tabular-nums">
          <div>Bu tur <span className="text-white">{formatLap(hud.currentLapSeconds)}</span></div>
          <div>Son <span className="text-white">{formatLap(hud.lastLapSeconds)}</span></div>
          <div>Rekor <span className="text-amber-400">{formatLap(bestLapSeconds)}</span></div>
        </div>
        <MiniMap x={hud.x} z={hud.z} heading={hud.heading} />
      </aside>

      {/* BOTTOM TELEMETRY */}
      <div
        className={`flex flex-col items-center gap-1.5 safe-bottom pb-3 sm:pb-5 ${
          showTouchControls ? 'max-sm:mb-[108px]' : ''
        }`}
      >
        {hud.canInteract && (
          <button
            type="button"
            onClick={onInteract}
            className="mw-surface pointer-events-auto rounded-lg px-4 py-2 text-xs font-bold text-amber-300"
          >
            {hud.onFoot ? 'Motora bin (E)' : 'Motordan in (E)'}
          </button>
        )}
        {hud.onFoot && !hud.canInteract && (
          <div className="text-[11px] font-semibold text-slate-100">
            Gaz: yürü · Sol/Sağ: dön · Nitro: koş
          </div>
        )}

        {(hud.isOffTrack || hud.isCollision) && (
          <div
            className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${
              hud.isCollision ? 'bg-red-500/95 text-white' : 'bg-amber-500/90 text-slate-950'
            }`}
          >
            {hud.isCollision ? 'Engelle Temas' : 'Pist dışı'}
          </div>
        )}

        <div className="mw-surface mw-compact-pad flex flex-col items-center rounded-xl px-4 py-2 sm:px-5 sm:py-2.5 min-w-[172px] sm:min-w-[232px]">
          {/* RPM Shift Bar */}
          <div
            className="mb-1.5 flex w-full items-center gap-0.5 sm:gap-1"
            aria-label="Motor devir göstergesi"
          >
            {Array.from({ length: rpmSegments }).map((_, idx) => {
              const active = idx < activeSegments;
              const isRedline = idx >= rpmSegments - 3;
              const isMid = idx >= rpmSegments - 6 && idx < rpmSegments - 3;
              let color = 'bg-white/12';
              if (active) {
                if (isRedline) color = 'bg-red-500';
                else if (isMid) color = 'bg-amber-400';
                else color = 'bg-slate-100';
              }
              return <div key={idx} className={`h-1.5 flex-1 rounded-xs ${color}`} />;
            })}
          </div>

          {/* Speed + Gear + Engine Status */}
          <div className="flex w-full items-baseline justify-between gap-3">
            <div className="flex items-baseline gap-1">
              <span className="font-display mw-compact-hud-speed text-3xl font-bold leading-none text-white tabular-nums sm:text-5xl">
                {hud.speedKmh}
              </span>
              <span className="text-[11px] font-semibold text-slate-400">km/s</span>
            </div>

            <div className="flex flex-col items-end">
              <span
                className={`font-display text-lg font-bold leading-none sm:text-2xl ${
                  isBraking ? 'text-red-400' : 'text-amber-400'
                }`}
              >
                {gearLabel}
              </span>
              <span className="text-[10px] font-medium text-slate-400 tabular-nums">
                {Math.abs(hud.leanDeg)}° · <span className={statusColor}>{hud.engineStatus}</span>
              </span>
            </div>
          </div>

          {/* Nitro reserve */}
          <div className="mt-1.5 flex w-full items-center gap-1.5">
            <span className="text-[10px] font-semibold text-cyan-300">NİTRO</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12">
              <div
                className={`h-full ${hud.isBoosting ? 'bg-white' : 'bg-cyan-400'}`}
                style={{ width: `${hud.nitro * 100}%` }}
              />
            </div>
          </div>

          {/* Lean angle balance rail */}
          <div className="relative mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/12">
            <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white/40" />
            <div
              className="absolute top-0 h-full w-2.5 -translate-x-1/2 rounded-full bg-amber-400"
              style={{ left: `${leanPercent}%` }}
            />
          </div>
        </div>

        {/* Desktop keyboard legend */}
        {!showTouchControls && (
          <div className="hidden items-center gap-2 text-[11px] font-medium text-slate-100/85 md:flex">
            <span>W/↑ Gaz</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span>S/↓ Ön Fren</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span>Space Arka Fren</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span>A/D Yön</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span>C Kamera</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span>Shift Nitro</span>
          </div>
        )}
      </div>
    </div>
  );
}
