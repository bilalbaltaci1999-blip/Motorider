import { Compass, LogOut, Play, RotateCcw, Settings, Warehouse } from 'lucide-react';
import type { GamePhase, HudSnapshot } from '../game/types';

interface MenuOverlayProps {
  phase: GamePhase;
  hud: HudSnapshot;
  activeBikeName: string;
  bestTopSpeedKmh: number;
  totalDistanceMeters: number;
  onStart: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onResume: () => void;
  onRespawnOnTrack: () => void;
  onRestart: () => void;
  onExitToMenu: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatTotalDist(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters)} m`;
}

export function MenuOverlay({
  phase,
  hud,
  activeBikeName,
  bestTopSpeedKmh,
  totalDistanceMeters,
  onStart,
  onOpenGarage,
  onOpenSettings,
  onResume,
  onRespawnOnTrack,
  onRestart,
  onExitToMenu,
}: MenuOverlayProps) {
  if (phase === 'playing' || phase === 'garage' || phase === 'settings') return null;

  if (phase === 'menu') {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-t from-black/75 via-transparent to-black/35 safe-top safe-bottom safe-sides p-5 sm:p-8">
        {/* Clean minimal top brand header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col">
            <h1 className="font-display text-4xl font-bold tracking-wider text-white sm:text-6xl">
              MOTOR WORLD
            </h1>
            <p className="mt-1 text-sm font-medium text-slate-200/90 sm:text-base">
              3D Açık Dünya Motosiklet Temeli
            </p>
          </div>

          {(bestTopSpeedKmh > 0 || totalDistanceMeters > 0) && (
            <div className="mw-surface hidden flex-col items-end rounded-xl px-3.5 py-2 text-right sm:flex">
              <span className="text-[11px] font-medium text-slate-300">Kayıtlı İlerleme</span>
              <span className="font-display text-sm font-bold text-amber-400 tabular-nums">
                {Math.round(bestTopSpeedKmh)} km/s · {formatTotalDist(totalDistanceMeters)}
              </span>
            </div>
          )}
        </div>

        {/* Bottom action cluster leaving the 3D motorcycle open in center viewport */}
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="pointer-events-auto flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onStart}
                className="flex h-12 items-center justify-center gap-2.5 rounded-xl bg-amber-500 px-7 text-base font-bold text-slate-950 transition-colors hover:bg-amber-400 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>Oyuna Başla</span>
              </button>

              <button
                type="button"
                onClick={onOpenGarage}
                className="mw-surface flex h-12 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap"
              >
                <Warehouse className="h-4 w-4 text-amber-400" />
                <span>Garaj</span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="mw-surface flex h-12 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap"
              >
                <Settings className="h-4 w-4 text-slate-300" />
                <span>Ayarlar</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-200/90">
              <span>Seçili: {activeBikeName}</span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span>Test Pisti ve Skidpad</span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span>Mobil ve Masaüstü</span>
            </div>
          </div>

          <div className="hidden items-center gap-2 text-xs font-medium text-slate-200/80 md:flex">
            <span>W/↑ Gaz</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span>S/↓ Ön Fren</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span>Space Arka Fren</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span>A/D Yön</span>
          </div>
        </div>
      </div>
    );
  }

  // PAUSED MENU
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4 safe-top safe-bottom">
      <div className="mw-surface-strong flex w-full max-w-sm flex-col rounded-2xl p-6 text-white">
        <div className="mb-4">
          <h2 className="font-display text-2xl font-bold tracking-wide text-white">
            Sürüş Duraklatıldı
          </h2>
          <p className="mt-0.5 text-xs font-medium text-slate-400">
            {activeBikeName} · Mevcut sürüş özeti
          </p>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-3 border-y border-white/10 py-3.5 text-sm tabular-nums">
          <div className="flex flex-col">
            <span className="text-[11px] font-medium text-slate-400">En Yüksek Hız</span>
            <span className="font-display text-lg font-bold text-amber-400">
              {hud.topSpeedKmh} km/s
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] font-medium text-slate-400">Mesafe</span>
            <span className="font-display text-lg font-bold text-white">
              {formatTotalDist(hud.distanceMeters)}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] font-medium text-slate-400">Süre</span>
            <span className="font-display text-lg font-bold text-white">
              {formatDuration(hud.elapsedSeconds)}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] font-medium text-slate-400">Tur</span>
            <span className="font-display text-lg font-bold text-white">{hud.lapCount}</span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Devam Et</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRespawnOnTrack}
              className="mw-surface flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-white transition-colors hover:bg-white/15"
            >
              <Compass className="h-3.5 w-3.5 text-amber-400" />
              <span>Piste Dön</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="mw-surface flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-white transition-colors hover:bg-white/15"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Yeniden Başlat</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenGarage}
              className="mw-surface flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-white transition-colors hover:bg-white/15"
            >
              <Warehouse className="h-3.5 w-3.5 text-amber-400" />
              <span>Garaj</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="mw-surface flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-white transition-colors hover:bg-white/15"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Ayarlar</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onExitToMenu}
            className="mw-surface flex h-10 w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold text-slate-200 transition-colors hover:bg-red-500/20 hover:border-red-400/40 hover:text-red-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Ana Menüye Dön</span>
          </button>
        </div>
      </div>
    </div>
  );
}
