import type { CameraMode, GraphicsQuality } from './types';

export const MOTORCYCLE_CONFIG = {
  // Geometry dimensions (meters, real-world sportbike scale)
  wheelRadius: 0.315,
  wheelWidthFront: 0.125,
  wheelWidthRear: 0.185,
  wheelbase: 1.44,
  seatHeight: 0.81,

  // Speed & engine (m/s; 1 m/s = 3.6 km/h)
  maxSpeedMs: 62, // ~223 km/h baseline
  maxReverseMs: -5.5, // ~20 km/h backing up
  maxOffRoadSpeedMs: 28, // ~100 km/h on grass
  baseAcceleration: 13.8,
  frontBrakeDeceleration: 21.5, // primary stopping force (~75% of total)
  rearBrakeDeceleration: 10.5, // secondary rear wheel stabilizer
  engineBrakeDecel: 4.2,
  aerodynamicDrag: 0.0026,
  rollingResistance: 1.25,
  offRoadDrag: 5.5,

  // Simulated 6-speed gearbox
  idleRpm: 1350,
  maxRpm: 12500,
  gearMaxSpeeds: [0, 17, 26, 35, 44, 53, 63],

  // Steering & lean kinematics
  maxSteerAngleLowSpeed: 0.48,
  maxSteerAngleHighSpeed: 0.14,
  steerInputSpeed: 6.2,
  steerReturnSpeed: 8.5,
  maxLeanAngle: 0.68,
  leanResponseLambda: 9.0,
  leanReturnLambda: 7.5,
  lowSpeedTurnRate: 2.05,
  highSpeedLeanTurnFactor: 1.38,

  // Suspension pitch & fork travel (visual weight transfer)
  maxAccelPitch: 0.055,
  maxFrontBrakePitch: -0.088, // deep nose dive on front brake
  maxRearBrakePitch: -0.022, // subtle flat squat on rear brake
  maxForkCompression: 0.095, // meters of front fork plunge under braking
  pitchLambda: 8.8,

  // Starting spawn on the main straight approaching the start gantry
  spawnX: 0,
  spawnZ: 34,
  spawnHeading: 0,
} as const;

export const TRACK_CONFIG = {
  roadWidth: 12.5,
  kerbWidth: 1.15,
  shoulderWidth: 4.5,
  roadElevationY: 0.03,
  kerbElevationY: 0.038,
  flatZoneRadius: 195,
  arenaBoundaryRadius: 184,
  terrainSize: 1280,
  terrainSegments: 88,

  skidpad: {
    centerX: 66,
    centerZ: -12,
    width: 68,
    depth: 74,
  },
} as const;

export const CAMERA_PRESETS: Record<
  CameraMode,
  {
    label: string;
    distance: number;
    height: number;
    lookAhead: number;
    lookHeight: number;
    baseFov: number;
    speedFovBoost: number;
    bankFactor: number;
  }
> = {
  standard: {
    label: 'Standart',
    distance: 4.7,
    height: 1.95,
    lookAhead: 4.5,
    lookHeight: 1.12,
    baseFov: 56,
    speedFovBoost: 15,
    bankFactor: 0.14,
  },
  close: {
    label: 'Yakın',
    distance: 3.15,
    height: 1.48,
    lookAhead: 5.5,
    lookHeight: 1.05,
    baseFov: 60,
    speedFovBoost: 18,
    bankFactor: 0.22,
  },
  wide: {
    label: 'Geniş',
    distance: 6.9,
    height: 2.85,
    lookAhead: 4.0,
    lookHeight: 1.0,
    baseFov: 54,
    speedFovBoost: 12,
    bankFactor: 0.08,
  },
  cockpit: {
    label: 'Kokpit',
    distance: 0,
    height: 1.24,
    lookAhead: 12.0,
    lookHeight: 1.16,
    baseFov: 66,
    speedFovBoost: 14,
    bankFactor: 0.35,
  },
};

export const GRAPHICS_PRESETS: Record<
  GraphicsQuality,
  {
    label: string;
    maxPixelRatio: number;
    shadowsEnabled: boolean;
    shadowMapSize: number;
    fogDensity: number;
    farClip: number;
  }
> = {
  low: {
    label: 'Düşük',
    maxPixelRatio: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    fogDensity: 0.0029,
    farClip: 620,
  },
  medium: {
    label: 'Orta',
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    fogDensity: 0.0022,
    farClip: 850,
  },
  high: {
    label: 'Yüksek',
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    fogDensity: 0.0019,
    farClip: 1020,
  },
};

export const WORLD_COLORS = {
  skyTop: 0x2c6eb5,
  skyMid: 0x76b1de,
  skyHorizon: 0xd9e8f2,
  fog: 0xcfe2ee,
  sunColor: 0xfff3d6,
  hemiSky: 0x99cbf2,
  hemiGround: 0x616b4f,
  grassBase: '#5d7a47',
  asphaltBase: '#2d3138',
} as const;
