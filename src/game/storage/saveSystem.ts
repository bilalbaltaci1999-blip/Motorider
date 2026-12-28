import { DEFAULT_BIKE_ID, getBikeSpec, getDefaultCustomization, MOTORCYCLE_CATALOG } from '../data/catalog';
import type { BikeCustomization, CameraMode, GraphicsQuality } from '../types';

export interface SaveData {
  version: number;
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  muted: boolean;
  graphicsQuality: GraphicsQuality;
  steeringSensitivity: number; // 0.6..1.5
  preferredCamera: CameraMode;
  selectedBikeId: string;
  ownedBikeIds: string[];
  bikeCustomizations: Record<string, BikeCustomization>;
  showTouchControls: boolean;
  bestTopSpeedKmh: number;
  totalDistanceMeters: number;
  bestLapSeconds: number; // 0 = henüz yok
}

const STORAGE_KEY = 'motor_world_save_v1';
const SAVE_VERSION = 1;

function detectTouchDefault(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

export function createDefaultSaveData(): SaveData {
  const starterOwned = MOTORCYCLE_CATALOG.filter((b) => b.starterOwned).map((b) => b.id);
  const customizations: Record<string, BikeCustomization> = {};
  for (const bike of MOTORCYCLE_CATALOG) {
    customizations[bike.id] = getDefaultCustomization(bike);
  }

  return {
    version: SAVE_VERSION,
    sfxVolume: 0.72,
    musicVolume: 0.35,
    muted: false,
    graphicsQuality: detectTouchDefault() ? 'medium' : 'high',
    steeringSensitivity: 1.0,
    preferredCamera: 'standard',
    selectedBikeId: DEFAULT_BIKE_ID,
    ownedBikeIds: starterOwned.length > 0 ? starterOwned : [DEFAULT_BIKE_ID],
    bikeCustomizations: customizations,
    showTouchControls: detectTouchDefault(),
    bestTopSpeedKmh: 0,
    totalDistanceMeters: 0,
    bestLapSeconds: 0,
  };
}

function clamp(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function sanitizeSaveData(raw: unknown): SaveData {
  const defaults = createDefaultSaveData();
  if (!raw || typeof raw !== 'object') return defaults;

  const src = raw as Partial<SaveData>;

  const validGraphics: GraphicsQuality[] = ['low', 'medium', 'high'];
  const graphicsQuality: GraphicsQuality = validGraphics.includes(
    src.graphicsQuality as GraphicsQuality,
  )
    ? (src.graphicsQuality as GraphicsQuality)
    : defaults.graphicsQuality;

  const validCameras: CameraMode[] = ['standard', 'close', 'wide', 'cockpit'];
  const preferredCamera: CameraMode = validCameras.includes(src.preferredCamera as CameraMode)
    ? (src.preferredCamera as CameraMode)
    : defaults.preferredCamera;

  const validIds = new Set(MOTORCYCLE_CATALOG.map((b) => b.id));
  const ownedBikeIds = Array.isArray(src.ownedBikeIds)
    ? src.ownedBikeIds.filter((id): id is string => typeof id === 'string' && validIds.has(id))
    : defaults.ownedBikeIds;
  if (ownedBikeIds.length === 0) ownedBikeIds.push(DEFAULT_BIKE_ID);

  const selectedBikeId =
    typeof src.selectedBikeId === 'string' && ownedBikeIds.includes(src.selectedBikeId)
      ? src.selectedBikeId
      : ownedBikeIds[0];

  const bikeCustomizations: Record<string, BikeCustomization> = {
    ...defaults.bikeCustomizations,
  };
  if (src.bikeCustomizations && typeof src.bikeCustomizations === 'object') {
    for (const [id, custom] of Object.entries(src.bikeCustomizations)) {
      if (!validIds.has(id) || !custom || typeof custom !== 'object') continue;
      const spec = getBikeSpec(id);
      bikeCustomizations[id] = {
        primaryColor:
          typeof custom.primaryColor === 'string' ? custom.primaryColor : spec.defaultColor,
        rimAccentColor:
          typeof custom.rimAccentColor === 'string' ? custom.rimAccentColor : spec.defaultRimAccent,
        exhaustLevel: Math.round(clamp(custom.exhaustLevel, 0, 2, 0)),
      };
    }
  }

  return {
    version: SAVE_VERSION,
    sfxVolume: clamp(src.sfxVolume, 0, 1, defaults.sfxVolume),
    musicVolume: clamp(src.musicVolume, 0, 1, defaults.musicVolume),
    muted: typeof src.muted === 'boolean' ? src.muted : defaults.muted,
    graphicsQuality,
    steeringSensitivity: clamp(src.steeringSensitivity, 0.6, 1.5, defaults.steeringSensitivity),
    preferredCamera,
    selectedBikeId,
    ownedBikeIds,
    bikeCustomizations,
    showTouchControls:
      typeof src.showTouchControls === 'boolean'
        ? src.showTouchControls
        : defaults.showTouchControls,
    bestTopSpeedKmh: clamp(src.bestTopSpeedKmh, 0, 600, 0),
    totalDistanceMeters: clamp(src.totalDistanceMeters, 0, 100_000_000, 0),
    bestLapSeconds: clamp(src.bestLapSeconds, 0, 86_400, 0),
  };
}

/**
 * Storage repository interface so localStorage can later be swapped
 * for a cloud/server API without changing gameplay or UI code.
 */
export interface SaveRepository {
  load(): SaveData;
  save(data: SaveData): void;
  reset(): SaveData;
}

export class LocalStorageSaveRepository implements SaveRepository {
  public load(): SaveData {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultSaveData();
      const parsed: unknown = JSON.parse(raw);
      return sanitizeSaveData(parsed);
    } catch {
      // Corrupt JSON or blocked storage: recover gracefully with defaults
      return createDefaultSaveData();
    }
  }

  public save(data: SaveData): void {
    try {
      const clean = sanitizeSaveData(data);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Quota exceeded or private browsing restriction — ignore safely
    }
  }

  public reset(): SaveData {
    const defaults = createDefaultSaveData();
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
    return defaults;
  }
}

export const saveRepository: SaveRepository = new LocalStorageSaveRepository();
