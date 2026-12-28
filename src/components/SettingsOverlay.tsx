import { ArrowLeft, RotateCcw } from 'lucide-react';
import { CAMERA_PRESETS, GRAPHICS_PRESETS } from '../game/config';
import type { SaveData } from '../game/storage/saveSystem';
import type { CameraMode, GraphicsQuality } from '../game/types';

interface SettingsOverlayProps {
  save: SaveData;
  onUpdate: (patch: Partial<SaveData>) => void;
  onResetDefaults: () => void;
  onBack: () => void;
}

const QUALITY_OPTIONS: GraphicsQuality[] = ['low', 'medium', 'high'];
const CAMERA_OPTIONS: CameraMode[] = ['standard', 'close', 'wide', 'cockpit'];

export function SettingsOverlay({
  save,
  onUpdate,
  onResetDefaults,
  onBack,
}: SettingsOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4 safe-top safe-bottom">
      <div className="mw-surface-strong flex max-h-full w-full max-w-lg flex-col overflow-y-auto rounded-2xl p-5 text-white sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">Ayarlar</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Tercihler cihazınızda otomatik saklanır
            </p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="mw-surface flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Geri</span>
          </button>
        </div>

        <div className="flex flex-col gap-5">
          {/* Audio volumes */}
          <div className="flex flex-col gap-3 border-b border-white/10 pb-4">
            <label className="flex flex-col gap-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-200">Ses Efektleri (Motor / Fren)</span>
                <span className="font-display text-xs font-semibold text-amber-400 tabular-nums">
                  {Math.round(save.sfxVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(save.sfxVolume * 100)}
                onChange={(e) => onUpdate({ sfxVolume: Number(e.target.value) / 100 })}
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-amber-500"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-200">Arka Plan Müziği</span>
                <span className="font-display text-xs font-semibold text-amber-400 tabular-nums">
                  {Math.round(save.musicVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(save.musicVolume * 100)}
                onChange={(e) => onUpdate({ musicVolume: Number(e.target.value) / 100 })}
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-amber-500"
              />
            </label>
          </div>

          {/* Graphics quality */}
          <div className="flex flex-col gap-2 border-b border-white/10 pb-4">
            <span className="text-sm font-medium text-slate-200">Grafik Kalitesi</span>
            <div className="grid grid-cols-3 gap-2">
              {QUALITY_OPTIONS.map((q) => {
                const active = save.graphicsQuality === q;
                return (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onUpdate({ graphicsQuality: q })}
                    className={`h-10 rounded-lg text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-white/10 text-slate-200 hover:bg-white/20'
                    }`}
                  >
                    {GRAPHICS_PRESETS[q].label}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400">
              Mobil cihazlarda daha yüksek FPS için Düşük veya Orta seçeneği önerilir.
            </p>
          </div>

          {/* Steering sensitivity */}
          <div className="flex flex-col gap-2 border-b border-white/10 pb-4">
            <label className="flex flex-col gap-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-200">Direksiyon Hassasiyeti</span>
                <span className="font-display text-xs font-semibold text-amber-400 tabular-nums">
                  {save.steeringSensitivity.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={60}
                max={150}
                step={5}
                value={Math.round(save.steeringSensitivity * 100)}
                onChange={(e) => onUpdate({ steeringSensitivity: Number(e.target.value) / 100 })}
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-amber-500"
              />
            </label>
          </div>

          {/* Preferred camera mode */}
          <div className="flex flex-col gap-2 border-b border-white/10 pb-4">
            <span className="text-sm font-medium text-slate-200">Varsayılan Kamera Açısı</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CAMERA_OPTIONS.map((cam) => {
                const active = save.preferredCamera === cam;
                return (
                  <button
                    key={cam}
                    type="button"
                    onClick={() => onUpdate({ preferredCamera: cam })}
                    className={`h-10 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-white/10 text-slate-200 hover:bg-white/20'
                    }`}
                  >
                    {CAMERA_PRESETS[cam].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Touch controls toggle */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-sm font-medium text-slate-200">Dokunmatik Kontroller</span>
              <p className="text-[11px] text-slate-400">Ekranda gaz, ön/arka fren ve yön düğmeleri</p>
            </div>
            <button
              type="button"
              onClick={() => onUpdate({ showTouchControls: !save.showTouchControls })}
              className={`h-9 min-w-[74px] rounded-lg px-3 text-xs font-bold transition-colors ${
                save.showTouchControls
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-white/10 text-slate-300 hover:bg-white/20'
              }`}
            >
              {save.showTouchControls ? 'Açık' : 'Kapalı'}
            </button>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onResetDefaults}
            className="flex h-10 items-center gap-1.5 rounded-lg bg-white/10 px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Varsayılanlara Sıfırla</span>
          </button>

          <button
            type="button"
            onClick={onBack}
            className="h-10 rounded-lg bg-amber-500 px-5 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400"
          >
            Tamam
          </button>
        </div>
      </div>
    </div>
  );
}
