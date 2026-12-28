import * as THREE from 'three';
import { CAMERA_PRESETS, MOTORCYCLE_CONFIG } from '../config';
import type { CameraMode, GamePhase, MotorcycleState, WorldCollider } from '../types';

export class ChaseCameraController {
  private mode: CameraMode = 'standard';
  private currentPos = new THREE.Vector3(0, 2.2, 41);
  private currentLookAt = new THREE.Vector3(0, 1.0, 32);
  private currentFov = CAMERA_PRESETS.standard.baseFov;
  private currentRoll = 0;
  private orbitAngle = 0.68;

  private readonly _desiredPos = new THREE.Vector3();
  private readonly _desiredLook = new THREE.Vector3();
  private readonly _forward = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _up = new THREE.Vector3(0, 1, 0);
  private readonly _cockpitPos = new THREE.Vector3();

  public getMode(): CameraMode {
    return this.mode;
  }

  public cycleMode(): CameraMode {
    const order: CameraMode[] = ['standard', 'close', 'wide', 'cockpit'];
    const idx = order.indexOf(this.mode);
    this.mode = order[(idx + 1) % order.length];
    return this.mode;
  }

  public setMode(mode: CameraMode): void {
    this.mode = mode;
  }

  public snapToBike(camera: THREE.PerspectiveCamera, state: MotorcycleState): void {
    const preset = CAMERA_PRESETS[this.mode];
    const fx = -Math.sin(state.heading);
    const fz = -Math.cos(state.heading);

    this.currentPos.set(
      state.x - fx * preset.distance,
      state.y + preset.height,
      state.z - fz * preset.distance,
    );
    this.currentLookAt.set(
      state.x + fx * preset.lookAhead,
      state.y + preset.lookHeight,
      state.z + fz * preset.lookAhead,
    );
    this.currentFov = preset.baseFov;
    this.currentRoll = 0;

    camera.position.copy(this.currentPos);
    camera.fov = this.currentFov;
    camera.up.set(0, 1, 0);
    camera.lookAt(this.currentLookAt);
    camera.updateProjectionMatrix();
  }

  /**
   * Pulls chase camera slightly closer to the bike if a building/pillar collider
   * intersects the straight line between bike and camera position.
   */
  private applyAntiClipping(
    bikeX: number,
    bikeZ: number,
    camPos: THREE.Vector3,
    colliders: readonly WorldCollider[],
  ): void {
    const pad = 0.6;
    const dx = camPos.x - bikeX;
    const dz = camPos.z - bikeZ;

    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (camPos.y > c.height + 0.5) continue;

      // Sample 4 points along ray from bike to camera
      for (const t of [0.35, 0.55, 0.78, 1.0]) {
        const sx = bikeX + dx * t;
        const sz = bikeZ + dz * t;
        if (sx >= c.minX - pad && sx <= c.maxX + pad && sz >= c.minZ - pad && sz <= c.maxZ + pad) {
          const safeT = Math.max(0.28, t - 0.18);
          camPos.x = bikeX + dx * safeT;
          camPos.z = bikeZ + dz * safeT;
          camPos.y = Math.max(camPos.y, 1.6);
          break;
        }
      }
    }
  }

  public update(
    camera: THREE.PerspectiveCamera,
    state: MotorcycleState,
    phase: GamePhase,
    colliders: readonly WorldCollider[],
    cockpitMount: THREE.Object3D,
    dt: number,
  ): void {
    if (phase === 'menu' || phase === 'garage' || phase === 'settings') {
      const isGarage = phase === 'garage';
      this.orbitAngle += dt * (isGarage ? 0.34 : 0.22);
      const dist = isGarage ? 3.5 : 4.7;
      const height = isGarage ? 1.28 : 1.68;

      this._desiredPos.set(
        state.x + Math.sin(this.orbitAngle) * dist,
        state.y + height,
        state.z + Math.cos(this.orbitAngle) * dist,
      );
      this._desiredLook.set(state.x, state.y + (isGarage ? 0.72 : 0.85), state.z - 0.08);
      this.applyAntiClipping(state.x, state.z, this._desiredPos, colliders);

      const alpha = 1 - Math.exp(-5.0 * dt);
      this.currentPos.lerp(this._desiredPos, alpha);
      this.currentLookAt.lerp(this._desiredLook, alpha);
      this.currentFov = THREE.MathUtils.damp(this.currentFov, isGarage ? 44 : 48, 4.5, dt);
      this.currentRoll = THREE.MathUtils.damp(this.currentRoll, 0, 5, dt);

      camera.position.copy(this.currentPos);
      camera.up.set(0, 1, 0);
      camera.lookAt(this.currentLookAt);
      if (Math.abs(camera.fov - this.currentFov) > 0.05) {
        camera.fov = this.currentFov;
        camera.updateProjectionMatrix();
      }
      return;
    }

    const preset = CAMERA_PRESETS[this.mode];
    const speedRatio = THREE.MathUtils.clamp(
      Math.abs(state.speed) / MOTORCYCLE_CONFIG.maxSpeedMs,
      0,
      1,
    );

    this._forward.set(-Math.sin(state.heading), 0, -Math.cos(state.heading));
    this._right.set(Math.cos(state.heading), 0, -Math.sin(state.heading));

    if (this.mode === 'cockpit') {
      cockpitMount.getWorldPosition(this._cockpitPos);
      this._desiredPos.copy(this._cockpitPos);
      this._desiredLook
        .copy(this._cockpitPos)
        .addScaledVector(this._forward, preset.lookAhead)
        .addScaledVector(this._right, -state.leanAngle * 2.2);
      this._desiredLook.y += state.pitchAngle * 6.5 - 0.14;

      this.currentPos.copy(this._desiredPos);
      this.currentLookAt.copy(this._desiredLook);
      this.currentFov = THREE.MathUtils.damp(
        this.currentFov,
        preset.baseFov + speedRatio * preset.speedFovBoost,
        6,
        dt,
      );
      this.currentRoll = THREE.MathUtils.damp(
        this.currentRoll,
        state.leanAngle * preset.bankFactor,
        10,
        dt,
      );

      camera.position.copy(this.currentPos);
      camera.up.copy(this._up);
      camera.lookAt(this.currentLookAt);
      camera.rotateZ(this.currentRoll);
      if (Math.abs(camera.fov - this.currentFov) > 0.05) {
        camera.fov = this.currentFov;
        camera.updateProjectionMatrix();
      }
      return;
    }

    // Third-person chase camera with dynamic pullback, apex shift & anti-clipping
    const dynamicDist = preset.distance + speedRatio * 0.85;
    const lateralShift = -state.leanAngle * 0.42;

    this._desiredPos
      .set(state.x, state.y + preset.height, state.z)
      .addScaledVector(this._forward, -dynamicDist)
      .addScaledVector(this._right, lateralShift);

    this.applyAntiClipping(state.x, state.z, this._desiredPos, colliders);

    this._desiredLook
      .set(state.x, state.y + preset.lookHeight, state.z)
      .addScaledVector(this._forward, preset.lookAhead)
      .addScaledVector(this._right, -state.leanAngle * 1.15);

    const posLambda = phase === 'paused' ? 3.5 : 8.5;
    const lookLambda = phase === 'paused' ? 4.5 : 12.0;

    this.currentPos.x = THREE.MathUtils.damp(this.currentPos.x, this._desiredPos.x, posLambda, dt);
    this.currentPos.y = THREE.MathUtils.damp(this.currentPos.y, this._desiredPos.y, posLambda, dt);
    this.currentPos.z = THREE.MathUtils.damp(this.currentPos.z, this._desiredPos.z, posLambda, dt);

    this.currentLookAt.x = THREE.MathUtils.damp(
      this.currentLookAt.x,
      this._desiredLook.x,
      lookLambda,
      dt,
    );
    this.currentLookAt.y = THREE.MathUtils.damp(
      this.currentLookAt.y,
      this._desiredLook.y,
      lookLambda,
      dt,
    );
    this.currentLookAt.z = THREE.MathUtils.damp(
      this.currentLookAt.z,
      this._desiredLook.z,
      lookLambda,
      dt,
    );

    if (this.currentPos.y < 0.75) this.currentPos.y = 0.75;

    const targetFov = preset.baseFov + speedRatio * preset.speedFovBoost;
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 5.5, dt);

    const targetRoll = -state.leanAngle * preset.bankFactor;
    this.currentRoll = THREE.MathUtils.damp(this.currentRoll, targetRoll, 7.0, dt);

    camera.position.copy(this.currentPos);
    camera.up.copy(this._up);
    camera.lookAt(this.currentLookAt);
    if (Math.abs(this.currentRoll) > 0.0005) {
      camera.rotateZ(this.currentRoll);
    }

    if (Math.abs(camera.fov - this.currentFov) > 0.05) {
      camera.fov = this.currentFov;
      camera.updateProjectionMatrix();
    }
  }
}
