import type { BikeCategory, BikeCustomization } from '../types';

export interface BikeSpec {
  id: string;
  brand: string;
  model: string;
  category: BikeCategory;
  /** Explicitly flagged as example/prototype values until real verified specs are supplied. */
  isSampleData: true;
  sampleWeightKg: number;
  samplePowerHp: number;
  sampleTopSpeedKmh: number;
  /** Relative multipliers applied to the baseline motorcycle physics engine. */
  physics: {
    accelerationMult: number;
    maxSpeedMult: number;
    brakeMult: number;
    handlingMult: number;
    maxLeanRad: number;
  };
  /** Visual reference key for procedural or future GLTF 3D model loaders. */
  modelRef: string;
  defaultColor: string;
  defaultRimAccent: string;
  availableColors: string[];
  availableRimColors: string[];
  /** Visual chassis tweaks for distinct silhouettes in the garage. */
  visual: {
    bodyScaleZ: number;
    tankScaleY: number;
    forkColorHex: number;
    frameColorHex: number;
  };
  /** Whether included in the starter V1.0 garage by default. */
  starterOwned: boolean;
  /** Planned currency price for future economy module (display only in V1.0). */
  plannedPriceCredits: number;
}

export const MOTORCYCLE_CATALOG: readonly BikeSpec[] = [
  {
    id: 'mw-street-650',
    brand: 'MW Motors',
    model: 'Street 650',
    category: 'naked',
    isSampleData: true,
    sampleWeightKg: 186,
    samplePowerHp: 74,
    sampleTopSpeedKmh: 210,
    physics: {
      accelerationMult: 1.0,
      maxSpeedMult: 0.96,
      brakeMult: 1.0,
      handlingMult: 1.05,
      maxLeanRad: 0.66,
    },
    modelRef: 'procedural:streetfighter_v1',
    defaultColor: '#ea6a0c',
    defaultRimAccent: '#f59e0b',
    availableColors: ['#ea6a0c', '#2563eb', '#dc2626', '#10b981', '#e2e8f0', '#181c22'],
    availableRimColors: ['#f59e0b', '#e2e8f0', '#ef4444', '#38bdf8', '#334155'],
    visual: {
      bodyScaleZ: 1.0,
      tankScaleY: 1.0,
      forkColorHex: 0xd4a443,
      frameColorHex: 0x3b424c,
    },
    starterOwned: true,
    plannedPriceCredits: 0,
  },
  {
    id: 'mw-apex-900r',
    brand: 'MW Motors',
    model: 'Apex 900R',
    category: 'sport',
    isSampleData: true,
    sampleWeightKg: 194,
    samplePowerHp: 118,
    sampleTopSpeedKmh: 255,
    physics: {
      accelerationMult: 1.24,
      maxSpeedMult: 1.15,
      brakeMult: 1.15,
      handlingMult: 1.12,
      maxLeanRad: 0.72,
    },
    modelRef: 'procedural:superbike_v1',
    defaultColor: '#dc2626',
    defaultRimAccent: '#f8fafc',
    availableColors: ['#dc2626', '#0ea5e9', '#f59e0b', '#f8fafc', '#111827'],
    availableRimColors: ['#f8fafc', '#ef4444', '#f59e0b', '#06b6d4'],
    visual: {
      bodyScaleZ: 1.05,
      tankScaleY: 0.94,
      forkColorHex: 0xe6c064,
      frameColorHex: 0x262b33,
    },
    starterOwned: true,
    plannedPriceCredits: 18500,
  },
  {
    id: 'mw-terra-750',
    brand: 'MW Motors',
    model: 'Terra 750',
    category: 'adventure',
    isSampleData: true,
    sampleWeightKg: 212,
    samplePowerHp: 82,
    sampleTopSpeedKmh: 198,
    physics: {
      accelerationMult: 0.94,
      maxSpeedMult: 0.9,
      brakeMult: 0.95,
      handlingMult: 0.96,
      maxLeanRad: 0.58,
    },
    modelRef: 'procedural:adventure_v1',
    defaultColor: '#1f6f54',
    defaultRimAccent: '#d97706',
    availableColors: ['#1f6f54', '#b45309', '#475569', '#e2e8f0'],
    availableRimColors: ['#d97706', '#e2e8f0', '#64748b'],
    visual: {
      bodyScaleZ: 1.03,
      tankScaleY: 1.12,
      forkColorHex: 0xb6bec9,
      frameColorHex: 0x4b5563,
    },
    starterOwned: false,
    plannedPriceCredits: 14200,
  },
];

export const DEFAULT_BIKE_ID = MOTORCYCLE_CATALOG[0].id;

export function getBikeSpec(id: string): BikeSpec {
  return MOTORCYCLE_CATALOG.find((b) => b.id === id) ?? MOTORCYCLE_CATALOG[0];
}

export function getDefaultCustomization(spec: BikeSpec): BikeCustomization {
  return {
    primaryColor: spec.defaultColor,
    rimAccentColor: spec.defaultRimAccent,
    exhaustLevel: 0,
  };
}

export function getCategoryLabelTr(category: BikeCategory): string {
  switch (category) {
    case 'naked':
      return 'Naked';
    case 'sport':
      return 'Spor';
    case 'adventure':
      return 'Adventure';
  }
}
