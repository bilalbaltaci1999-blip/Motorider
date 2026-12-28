import { ArrowLeft, Check, Lock, Play } from 'lucide-react';
import {
  getBikeSpec,
  getCategoryLabelTr,
  getDefaultCustomization,
  MOTORCYCLE_CATALOG,
} from '../game/data/catalog';
import type { BikeCustomization } from '../game/types';

interface GarageOverlayProps {
  selectedBikeId: string;
  previewBikeId: string;
  ownedBikeIds: string[];
  customizations: Record<string, BikeCustomization>;
  onPreviewBike: (bikeId: string) => void;
  onSelectBike: (bikeId: string) => void;
  onChangeCustomization: (bikeId: string, custom: BikeCustomization) => void;
  onStartRide: () => void;
  onBack: () => void;
}

export function GarageOverlay({
  selectedBikeId,
  previewBikeId,
  ownedBikeIds,
  customizations,
  onPreviewBike,
  onSelectBike,
  onChangeCustomization,
  onStartRide,
  onBack,
}: GarageOverlayProps) {
  const spec = getBikeSpec(previewBikeId);
  const isOwned = ownedBikeIds.includes(spec.id);
  const isSelected = selectedBikeId === spec.id;
  const custom = customizations[spec.id] ?? getDefaultCustomization(spec);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-t from-black/80 via-transparent to-black/45 safe-top safe-bottom safe-sides p-4 sm:p-6">
      {/* Top header */}
      <header className="pointer-events-auto flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="mw-surface flex h-10 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Ana Menü</span>
        </button>

        <div className="text-right">
          <h1 className="font-display text-xl font-bold tracking-wider text-white sm:text-2xl">
            GARAJ
          </h1>
          <p className="text-[11px] font-medium text-slate-300">
            Motosiklet ve görünüm seçimi
          </p>
        </div>
      </header>

      {/* Bottom compact dock so 3D rotating motorcycle stays unobstructed in the center */}
      <div className="pointer-events-auto mx-auto flex w-full max-w-4xl flex-col gap-3 mw-surface-strong rounded-2xl p-4 sm:p-5">
        {/* Bike catalog selector tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {MOTORCYCLE_CATALOG.map((bike) => {
            const owned = ownedBikeIds.includes(bike.id);
            const active = bike.id === previewBikeId;
            return (
              <button
                key={bike.id}
                type="button"
                onClick={() => onPreviewBike(bike.id)}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/10 text-slate-100 hover:bg-white/20'
                }`}
              >
                {!owned && <Lock className="h-3.5 w-3.5 opacity-80" />}
                <span>{bike.model}</span>
                {selectedBikeId === bike.id && <Check className="h-3.5 w-3.5" />}
              </button>
            );
          })}
        </div>

        {/* Bike specs (clearly labeled as sample values) + paint/rim swatches + actions */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-display text-lg font-bold text-white">
                {spec.brand} {spec.model}
              </span>
              <span className="text-xs font-medium text-slate-400">
                {getCategoryLabelTr(spec.category)} · Örnek Değerler
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-200 tabular-nums">
              <span>Güç: {spec.samplePowerHp} bg</span>
              <span>Ağırlık: {spec.sampleWeightKg} kg</span>
              <span>Azami Hız: ~{spec.sampleTopSpeedKmh} km/s</span>
            </div>

            {/* Real-time paint & rim swatches */}
            <div className="mt-1 flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-400">Gövde</span>
                {spec.availableColors.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Gövde rengi ${hex}`}
                    onClick={() =>
                      onChangeCustomization(spec.id, { ...custom, primaryColor: hex })
                    }
                    className={`h-6 w-6 rounded-full border-2 transition-transform ${
                      custom.primaryColor === hex
                        ? 'scale-110 border-white'
                        : 'border-white/25 hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-400">Jant Şeridi</span>
                {spec.availableRimColors.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Jant rengi ${hex}`}
                    onClick={() =>
                      onChangeCustomization(spec.id, { ...custom, rimAccentColor: hex })
                    }
                    className={`h-5 w-5 rounded-full border-2 transition-transform ${
                      custom.rimAccentColor === hex
                        ? 'scale-110 border-white'
                        : 'border-white/25 hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {isOwned ? (
              <>
                {!isSelected && (
                  <button
                    type="button"
                    onClick={() => onSelectBike(spec.id)}
                    className="mw-surface flex h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-white transition-colors hover:bg-white/15 whitespace-nowrap"
                  >
                    <Check className="h-4 w-4 text-amber-400" />
                    <span>Seç</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onSelectBike(spec.id);
                    onStartRide();
                  }}
                  className="flex h-11 items-center gap-2 rounded-xl bg-amber-500 px-5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Sürüşe Çık</span>
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-medium text-slate-300">
                <Lock className="h-3.5 w-3.5 text-amber-400" />
                <span>Sonraki güncellemede açılacak ({spec.plannedPriceCredits.toLocaleString('tr-TR')} kr)</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
