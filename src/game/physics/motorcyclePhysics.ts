import * as THREE from 'three';
import { MOTORCYCLE_CONFIG, TRACK_CONFIG } from '../config';
import type { BikeSpec } from '../data/catalog';
import type { ClosestTrackResult, TestTrackPath } from '../math/spline';
import type { InputState, MotorcycleState, WorldCollider } from '../types';

/**
 * NOTE ON PHYSICS MODEL BOUNDARIES (V1.0):
 * This module implements a deterministic single-track arcade-sim kinematic model:
 * real 3D position, heading, speed, speed-sensitive steering, corner lean, separate
 * front/rear brake transfer, fork compression, gear/RPM curves, and AABB obstacle
 * deflection. It intentionally does not yet simulate full tire Pacejka slip curves,
 * gyroscopic precession, or ragdoll crashes — those are reserved for future phases.
 */
export function createInitialMotorcycleState(): MotorcycleState {
  return {
    x: MOTORCYCLE_CONFIG.spawnX,
    y: 0,
    z: MOTORCYCLE_CONFIG.spawnZ,
    heading: MOTORCYCLE_CONFIG.spawnHeading,
    speed: 0,
    steerAngle: 0,
    leanAngle: 0,
    pitchAngle: 0,
    forkCompression: 0,
    wheelAngle: 0,
    throttleLevel: 0,
    frontBrakeLevel: 0,
    rearBrakeLevel: 0,
    rpm: MOTORCYCLE_CONFIG.idleRpm,
    gear: 0,
    surface: 'asphalt',
    distanceMeters: 0,
    topSpeedKmh: 0,
    elapsedSeconds: 0,
    lapCount: 1,
    nitro: 1,
    isBoosting: false,
    lapStartSeconds: null,
    lastLapSeconds: 0,
    boundaryHit: false,
    collisionAlertTimer: 0,
    isFallen: false,
    dustIntensity: 0,
  };
}

export class MotorcyclePhysics {
  private readonly trackScratch: ClosestTrackResult = {
    distanceSq: 0,
    distance: 0,
    u: 0,
    point: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    lateralOffset: 0,
  };
  private hasPassedHalfway = false;
  private readonly bikeRadius = 0.85;

  public reset(state: MotorcycleState): void {
    const init = createInitialMotorcycleState();
    Object.assign(state, init);
    this.hasPassedHalfway = false;
  }

  /** Safe recovery hook: places the bike upright back on the nearest centerline spot. */
  public respawnOnTrack(state: MotorcycleState, track: TestTrackPath): void {
    const closest = track.findClosest(state.x, state.z, this.trackScratch);
    state.x = closest.point.x;
    state.y = 0;
    state.z = closest.point.z;
    state.heading = Math.atan2(-closest.tangent.x, -closest.tangent.z);
    state.speed = 0;
    state.steerAngle = 0;
    state.leanAngle = 0;
    state.pitchAngle = 0;
    state.forkCompression = 0;
    state.frontBrakeLevel = 0;
    state.rearBrakeLevel = 0;
    state.throttleLevel = 0;
    state.isBoosting = false;
    state.isFallen = false;
    state.collisionAlertTimer = 0;
  }

  public step(
    state: MotorcycleState,
    input: InputState,
    track: TestTrackPath,
    colliders: readonly WorldCollider[],
    spec: BikeSpec,
    steeringSensitivity: number,
    dt: number,
  ): void {
    const cfg = MOTORCYCLE_CONFIG;
    const prevX = state.x;
    const prevZ = state.z;
    state.boundaryHit = false;
    if (state.collisionAlertTimer > 0) {
      state.collisionAlertTimer = Math.max(0, state.collisionAlertTimer - dt);
    }

    state.elapsedSeconds += dt;

    const surface = track.getSurfaceAt(state.x, state.z, this.trackScratch);
    state.surface = surface;
    const isOffRoad = surface === 'grass';

    const targetThrottle = input.throttle ? 1 : 0;
    const targetFrontBrake = input.frontBrake ? 1 : 0;
    const targetRearBrake = input.rearBrake ? 1 : 0;
    state.throttleLevel = THREE.MathUtils.damp(state.throttleLevel, targetThrottle, 12, dt);
    state.frontBrakeLevel = THREE.MathUtils.damp(state.frontBrakeLevel, targetFrontBrake, 16, dt);
    state.rearBrakeLevel = THREE.MathUtils.damp(state.rearBrakeLevel, targetRearBrake, 14, dt);

    let rawSteer = 0;
    if (typeof input.analogSteer === 'number') {
      rawSteer = THREE.MathUtils.clamp(input.analogSteer, -1, 1);
    } else {
      if (input.left) rawSteer -= 1;
      if (input.right) rawSteer += 1;
    }
    rawSteer = THREE.MathUtils.clamp(rawSteer * steeringSensitivity, -1.25, 1.25);

    const bikeMaxSpeed = cfg.maxSpeedMs * spec.physics.maxSpeedMult;
    const absSpeed = Math.abs(state.speed);
    const speedFactor = THREE.MathUtils.clamp(absSpeed / bikeMaxSpeed, 0, 1);

    const maxSteer = THREE.MathUtils.lerp(
      cfg.maxSteerAngleLowSpeed,
      cfg.maxSteerAngleHighSpeed,
      Math.pow(speedFactor, 0.72),
    );
    const targetSteerAngle = THREE.MathUtils.clamp(-rawSteer, -1, 1) * maxSteer;
    const steerRate = rawSteer !== 0 ? cfg.steerInputSpeed : cfg.steerReturnSpeed;
    state.steerAngle = THREE.MathUtils.damp(state.steerAngle, targetSteerAngle, steerRate, dt);

    // --- LONGITUDINAL FORCES (Throttle + Separate Front / Rear Brake) ---
    let accel = 0;
    state.isBoosting =
      input.boost && input.throttle && !isOffRoad && state.speed > 1 && state.nitro > 0;
    state.nitro = THREE.MathUtils.clamp(
      state.nitro + (state.isBoosting ? -0.33 : input.boost ? 0 : 0.07) * dt,
      0,
      1,
    );
    if (state.isBoosting) accel += 9;
    const maxAllowedSpeed = isOffRoad
      ? cfg.maxOffRoadSpeedMs
      : bikeMaxSpeed * (state.isBoosting ? 1.2 : 1);

    if (input.throttle) {
      if (state.speed < -0.5) {
        accel += cfg.frontBrakeDeceleration * spec.physics.brakeMult;
      } else {
        const gearFactor = 1 - Math.pow(speedFactor, 1.55) * 0.68;
        const offRoadPenalty = isOffRoad ? 0.65 : 1.0;
        accel +=
          cfg.baseAcceleration * spec.physics.accelerationMult * gearFactor * offRoadPenalty;
      }
    }

    const anyBrake = input.frontBrake || input.rearBrake;
    if (anyBrake) {
      if (state.speed > 0.6) {
        let brakeForce = 0;
        if (input.frontBrake) brakeForce += cfg.frontBrakeDeceleration;
        if (input.rearBrake) brakeForce += cfg.rearBrakeDeceleration;
        const gripPenalty = isOffRoad ? 0.72 : 1.0;
        accel -= brakeForce * spec.physics.brakeMult * gripPenalty;
      } else if (input.rearBrake && state.speed > cfg.maxReverseMs) {
        // Gentle reverse maneuvering when holding rear brake at standstill
        accel -= 5.8;
      } else if (input.frontBrake && state.speed > cfg.maxReverseMs) {
        accel -= 3.5;
      }
    }

    if (!input.throttle && !anyBrake) {
      if (absSpeed < 0.25) {
        state.speed = 0;
      } else {
        accel -= Math.sign(state.speed) * cfg.engineBrakeDecel;
      }
    }

    const drag =
      cfg.aerodynamicDrag * state.speed * absSpeed +
      Math.sign(state.speed) * cfg.rollingResistance;
    accel -= drag;

    if (isOffRoad && absSpeed > 0.5) {
      accel -= Math.sign(state.speed) * cfg.offRoadDrag;
    }

    state.speed += accel * dt;

    if (state.speed > maxAllowedSpeed) {
      state.speed = THREE.MathUtils.damp(state.speed, maxAllowedSpeed, 4.5, dt);
    } else if (state.speed < cfg.maxReverseMs) {
      state.speed = cfg.maxReverseMs;
    }

    // --- STEERING, YAW RATE & LEAN ANGLE ---
    if (absSpeed > 0.25) {
      const dirSign = state.speed >= 0 ? 1 : -1;
      const grip = isOffRoad ? 0.78 : 1.0;
      const steerNormalized = state.steerAngle / maxSteer;
      const turnRate =
        (cfg.lowSpeedTurnRate * (1 - speedFactor * 0.55) +
          cfg.highSpeedLeanTurnFactor * speedFactor) *
        spec.physics.handlingMult *
        THREE.MathUtils.smoothstep(absSpeed, 0.25, 4.5) *
        grip;

      state.heading += steerNormalized * turnRate * dirSign * dt;

      const leanGain = THREE.MathUtils.smoothstep(absSpeed, 1.5, 18.0);
      const targetLean =
        steerNormalized * spec.physics.maxLeanRad * leanGain * (dirSign > 0 ? 1 : -0.35);
      const leanLambda = rawSteer !== 0 ? cfg.leanResponseLambda : cfg.leanReturnLambda;
      state.leanAngle = THREE.MathUtils.damp(state.leanAngle, targetLean, leanLambda, dt);
    } else {
      state.leanAngle = THREE.MathUtils.damp(state.leanAngle, 0, cfg.leanReturnLambda, dt);
    }

    // --- SUSPENSION PITCH & FRONT FORK COMPRESSION ---
    let targetPitch = 0;
    let targetFork = 0;
    if (input.frontBrake && state.speed > 1.8) {
      targetPitch = cfg.maxFrontBrakePitch;
      targetFork = cfg.maxForkCompression * THREE.MathUtils.clamp(state.speed / 20, 0.35, 1);
    } else if (input.rearBrake && state.speed > 1.8) {
      targetPitch = cfg.maxRearBrakePitch;
      targetFork = cfg.maxForkCompression * 0.2;
    } else if (input.throttle && state.speed >= 0 && state.speed < maxAllowedSpeed - 2) {
      targetPitch = cfg.maxAccelPitch * (1 - speedFactor * 0.45);
      targetFork = -0.015; // slight rebound extension under hard throttle
    }
    state.pitchAngle = THREE.MathUtils.damp(state.pitchAngle, targetPitch, cfg.pitchLambda, dt);
    state.forkCompression = THREE.MathUtils.damp(state.forkCompression, targetFork, 11.5, dt);

    // --- INTEGRATE WORLD POSITION ---
    const forwardX = -Math.sin(state.heading);
    const forwardZ = -Math.cos(state.heading);
    state.x += forwardX * state.speed * dt;
    state.z += forwardZ * state.speed * dt;

    // --- WORLD BUILDING & PILLAR AABB COLLISIONS ---
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const closestX = THREE.MathUtils.clamp(state.x, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(state.z, c.minZ, c.maxZ);
      const dx = state.x - closestX;
      const dz = state.z - closestZ;
      const distSq = dx * dx + dz * dz;
      const r = this.bikeRadius;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq);
        let nx = 0;
        let nz = 1;
        if (dist > 0.0001) {
          nx = dx / dist;
          nz = dz / dist;
        }
        const push = r - dist;
        state.x += nx * push;
        state.z += nz * push;

        if (absSpeed > 1.2) {
          state.speed *= 0.35;
          state.boundaryHit = true;
          state.collisionAlertTimer = 0.7;
        } else {
          state.speed = 0;
        }
      }
    }

    // --- SOFT OUTER ARENA BOUNDARY ---
    const distFromCenter = Math.hypot(state.x, state.z);
    const maxRadius = TRACK_CONFIG.arenaBoundaryRadius;
    if (distFromCenter > maxRadius) {
      const nx = state.x / distFromCenter;
      const nz = state.z / distFromCenter;
      state.x = nx * maxRadius;
      state.z = nz * maxRadius;
      const outwardDot = forwardX * nx + forwardZ * nz;
      if (outwardDot > 0) {
        state.speed *= 0.55;
        state.boundaryHit = true;
        state.collisionAlertTimer = 0.6;
      }
    }

    // --- WHEEL ROTATION ---
    state.wheelAngle -= (state.speed * dt) / cfg.wheelRadius;
    if (state.wheelAngle < -Math.PI * 200 || state.wheelAngle > Math.PI * 200) {
      state.wheelAngle = state.wheelAngle % (Math.PI * 2);
    }

    // --- SIMULATED 6-SPEED GEARBOX & RPM ---
    const kmh = Math.abs(state.speed) * 3.6;
    if (kmh < 2 && !input.throttle) {
      state.gear = 0;
      state.rpm = THREE.MathUtils.damp(state.rpm, cfg.idleRpm, 8, dt);
    } else {
      const forwardSpeed = Math.max(0, state.speed);
      if (state.gear === 0) state.gear = 1;
      const scale = spec.physics.maxSpeedMult;
      let desiredGear = state.gear;
      const curTop = cfg.gearMaxSpeeds[state.gear] * scale;
      if (forwardSpeed / curTop > 0.9 && state.gear < 6) {
        desiredGear = state.gear + 1;
      } else if (state.gear > 1 && forwardSpeed < cfg.gearMaxSpeeds[state.gear - 1] * scale * 0.72) {
        desiredGear = state.gear - 1;
      }
      state.gear = desiredGear;

      const gearFloor =
        state.gear === 1 ? 0 : cfg.gearMaxSpeeds[state.gear - 1] * scale * 0.42;
      const gearCeil = cfg.gearMaxSpeeds[state.gear] * scale;
      const bandRatio = THREE.MathUtils.clamp(
        (forwardSpeed - gearFloor) / Math.max(1, gearCeil - gearFloor),
        0,
        1,
      );
      const targetRpm =
        state.speed < -0.2
          ? cfg.idleRpm + 2600 * (absSpeed / Math.abs(cfg.maxReverseMs))
          : cfg.idleRpm + (cfg.maxRpm - cfg.idleRpm) * bandRatio + state.throttleLevel * 450;
      state.rpm = THREE.MathUtils.damp(
        state.rpm,
        Math.min(targetRpm, cfg.maxRpm),
        10.5,
        dt,
      );
    }

    // --- TELEMETRY & LAP TRACKING ---
    state.distanceMeters += Math.hypot(state.x - prevX, state.z - prevZ);
    if (kmh > state.topSpeedKmh) state.topSpeedKmh = kmh;

    if (state.z < -95 || state.x < -95) {
      this.hasPassedHalfway = true;
    }
    const crossedLine =
      prevZ > 0 && state.z <= 0 && Math.abs(state.x) <= TRACK_CONFIG.roadWidth * 0.65;
    if (crossedLine && state.lapStartSeconds === null) {
      state.lapStartSeconds = state.elapsedSeconds;
      this.hasPassedHalfway = false;
    } else if (crossedLine && this.hasPassedHalfway) {
      state.lastLapSeconds = state.elapsedSeconds - (state.lapStartSeconds ?? 0);
      state.lapStartSeconds = state.elapsedSeconds;
      state.lapCount += 1;
      this.hasPassedHalfway = false;
    }

    if (isOffRoad && absSpeed > 3) {
      state.dustIntensity = THREE.MathUtils.clamp(absSpeed / 22, 0.2, 1.0);
    } else if (input.rearBrake && absSpeed > 12) {
      state.dustIntensity = 0.55;
    } else if (input.frontBrake && absSpeed > 20) {
      state.dustIntensity = 0.35;
    } else {
      state.dustIntensity = 0;
    }
  }
}
