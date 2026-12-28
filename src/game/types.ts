export type BikeCategory = 'naked' | 'sport' | 'adventure';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'garage' | 'settings';

export type CameraMode = 'standard' | 'close' | 'wide' | 'cockpit';

export type SurfaceType = 'asphalt' | 'kerb' | 'grass';

export interface InputState {
  throttle: boolean;
  /** Front brake input (stronger stopping power, deeper front fork dive). */
  frontBrake: boolean;
  /** Rear brake input (softer deceleration, rear stability, light tail squat). */
  rearBrake: boolean;
  boost: boolean;
  left: boolean;
  right: boolean;
  /** Optional continuous analog steering override in [-1, 1] for future tilt/joystick. */
  analogSteer?: number;
}

export interface WorldCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  kind: 'building' | 'pillar' | 'canopy';
}

export interface BikeCustomization {
  primaryColor: string;
  rimAccentColor: string;
  exhaustLevel: number; // 0 = stok, 1 = performans (gelecek yükseltme altyapısı)
}

export interface MotorcycleState {
  x: number;
  y: number;
  z: number;
  /** Heading yaw in radians. 0 faces -Z, positive turns CCW (left). */
  heading: number;
  /** Forward linear speed in m/s (negative = reverse). */
  speed: number;
  /** Current visual & kinematic handlebar steer angle in radians (+ left, - right). */
  steerAngle: number;
  /** Current chassis lean roll angle in radians (+ left lean, - right lean). */
  leanAngle: number;
  /** Current suspension pitch angle in radians (+ nose up, - nose down). */
  pitchAngle: number;
  /** Front fork compression travel in meters [0, 0.11] (visual suspension response). */
  forkCompression: number;
  /** Accumulated wheel rotation angle in radians (decreases when rolling forward). */
  wheelAngle: number;
  /** Normalized throttle level [0, 1] after smoothing. */
  throttleLevel: number;
  /** Normalized front brake level [0, 1]. */
  frontBrakeLevel: number;
  /** Normalized rear brake level [0, 1]. */
  rearBrakeLevel: number;
  /** Current engine RPM [idleRpm, maxRpm]. */
  rpm: number;
  /** Current simulated gear: 0 = N, 1..6 = gears. */
  gear: number;
  /** Current ground surface under the tires. */
  surface: SurfaceType;
  /** Total distance traveled in meters since start/restart. */
  distanceMeters: number;
  /** Peak speed reached in km/h since start/restart. */
  topSpeedKmh: number;
  /** Elapsed driving time in seconds since start/restart. */
  elapsedSeconds: number;
  /** Current lap count around the test circuit. */
  lapCount: number;
  /** Nitro reserve [0, 1]. */
  nitro: number;
  isBoosting: boolean;
  /** elapsedSeconds when the timed lap began; null until the line is first crossed. */
  lapStartSeconds: number | null;
  lastLapSeconds: number;
  /** Whether the bike touched the outer boundary or a solid collider this frame. */
  boundaryHit: boolean;
  /** Active collision warning timer (seconds) for HUD feedback. */
  collisionAlertTimer: number;
  /** True if the bike fell/tipped out of safe limits (hook for future fall physics). */
  isFallen: boolean;
  /** Normalized slip/dust intensity [0, 1] for particles. */
  dustIntensity: number;
}

export interface HudSnapshot {
  speedKmh: number;
  rpmRatio: number;
  gear: number;
  leanDeg: number;
  distanceMeters: number;
  topSpeedKmh: number;
  elapsedSeconds: number;
  lapCount: number;
  surface: SurfaceType;
  isFrontBraking: boolean;
  isRearBraking: boolean;
  isOffTrack: boolean;
  isCollision: boolean;
  engineStatus: 'Rölanti' | 'Çalışıyor' | 'Fren' | 'Çarpışma';
  fps: number;
  activeBikeName: string;
  nitro: number;
  isBoosting: boolean;
  currentLapSeconds: number;
  lastLapSeconds: number;
  x: number;
  z: number;
  heading: number;
  onFoot: boolean;
  /** True when the dismount / mount action is currently possible. */
  canInteract: boolean;
}

export interface EngineCallbacks {
  onPhaseChange?: (phase: GamePhase) => void;
  onHudUpdate?: (snapshot: HudSnapshot) => void;
  onCameraModeChange?: (mode: CameraMode) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onWebglError?: (message: string) => void;
}
