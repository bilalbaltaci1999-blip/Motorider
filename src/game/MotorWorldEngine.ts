import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GRAPHICS_PRESETS, MOTORCYCLE_CONFIG, TRACK_CONFIG, WORLD_COLORS } from './config';
import { getBikeSpec, getDefaultCustomization, type BikeSpec } from './data/catalog';
import { createMotorcycleRig, type MotorcycleRig } from './entities/motorcycle';
import { walkingPose } from './entities/rider';
import { TestTrackPath } from './math/spline';
import { createInitialMotorcycleState, MotorcyclePhysics } from './physics/motorcyclePhysics';
import { createDefaultSaveData, type SaveData } from './storage/saveSystem';
import { EngineAudio } from './systems/audio';
import { ChaseCameraController } from './systems/chaseCamera';
import { InputManager, type TouchControlAction } from './systems/input';
import { DustParticleSystem } from './systems/particles';
import { createProceduralTextures, type ProceduralTextureSet } from './textures/proceduralTextures';
import type {
  BikeCustomization,
  CameraMode,
  EngineCallbacks,
  GamePhase,
  GraphicsQuality,
  HudSnapshot,
  InputState,
  MotorcycleState,
} from './types';
import { buildTestTrackWorld, type TestTrackWorld } from './world/testTrack';
import { WorldZoneManager } from './world/zones';

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class MotorWorldEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly isSoftwareGl: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly envRenderTarget: THREE.WebGLRenderTarget;
  private readonly sunLight: THREE.DirectionalLight;

  private readonly track: TestTrackPath;
  private readonly textures: ProceduralTextureSet;
  private readonly world: TestTrackWorld;
  private readonly zoneManager = new WorldZoneManager();
  private readonly motorcycle: MotorcycleRig;
  private readonly particles: DustParticleSystem;

  private readonly physics = new MotorcyclePhysics();
  private readonly chaseCamera = new ChaseCameraController();
  private readonly audio = new EngineAudio();
  private readonly input: InputManager;

  private readonly bikeState: MotorcycleState = createInitialMotorcycleState();
  private readonly inputState: InputState = {
    throttle: false,
    frontBrake: false,
    rearBrake: false,
    boost: false,
    left: false,
    right: false,
  };
  private readonly hudSnapshot: HudSnapshot = {
    speedKmh: 0,
    rpmRatio: 0,
    gear: 0,
    leanDeg: 0,
    distanceMeters: 0,
    topSpeedKmh: 0,
    elapsedSeconds: 0,
    lapCount: 1,
    surface: 'asphalt',
    isFrontBraking: false,
    isRearBraking: false,
    isOffTrack: false,
    isCollision: false,
    engineStatus: 'Rölanti',
    fps: 60,
    activeBikeName: 'Street 650',
    nitro: 1,
    isBoosting: false,
    currentLapSeconds: 0,
    lastLapSeconds: 0,
    x: 0,
    z: 34,
    heading: 0,
    onFoot: false,
    canInteract: false,
  };

  private onFoot = false;
  private readonly walk = { x: 0, z: 0, heading: 0, phase: 0, swing: 0 };
  private rideCameraMode: CameraMode | null = null;

  private activeBikeSpec: BikeSpec;
  private activeCustomization: BikeCustomization;
  private steeringSensitivity = 1.0;
  private graphicsQuality: GraphicsQuality = 'medium';

  private phase: GamePhase = 'menu';
  private returnPhaseAfterSettings: GamePhase = 'menu';
  private frameId = 0;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private fpsFrameCount = 0;
  private fpsTimer = 0;
  private currentFps = 60;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private readonly boundContextLost: (e: Event) => void;
  private readonly boundContextRestored: () => void;

  constructor(
    container: HTMLElement,
    initialSave: SaveData = createDefaultSaveData(),
    callbacks: EngineCallbacks = {},
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.activeBikeSpec = getBikeSpec(initialSave.selectedBikeId);
    this.activeCustomization =
      initialSave.bikeCustomizations[this.activeBikeSpec.id] ??
      getDefaultCustomization(this.activeBikeSpec);
    this.steeringSensitivity = initialSave.steeringSensitivity;
    this.graphicsQuality = initialSave.graphicsQuality;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const gPreset = GRAPHICS_PRESETS[this.graphicsQuality];

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, gPreset.maxPixelRatio),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && gPreset.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.boundContextLost = (e: Event) => {
      e.preventDefault();
      this.stopLoop();
      this.callbacks.onContextLost?.();
    };
    this.boundContextRestored = () => {
      this.callbacks.onContextRestored?.();
      this.lastTimestamp = performance.now();
      this.scheduleNextFrame();
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost, false);
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.boundContextRestored,
      false,
    );

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(WORLD_COLORS.fog, gPreset.fogDensity);

    this.camera = new THREE.PerspectiveCamera(56, width / height, 0.2, gPreset.farClip);
    this.chaseCamera.setMode(initialSave.preferredCamera);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmremGenerator.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.scene.background = this.textures.skyEquirectMap;

    const hemiLight = new THREE.HemisphereLight(
      WORLD_COLORS.hemiSky,
      WORLD_COLORS.hemiGround,
      0.85,
    );
    hemiLight.position.set(0, 60, 0);
    this.scene.add(hemiLight);

    this.sunLight = new THREE.DirectionalLight(WORLD_COLORS.sunColor, 2.2);
    this.sunLight.position.set(-38, 52, 28);
    this.sunLight.castShadow = !this.isSoftwareGl && gPreset.shadowsEnabled;
    const shadowSize = this.isSoftwareGl ? 512 : gPreset.shadowMapSize;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 160;
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rimLight = new THREE.DirectionalLight(0xcbe5ff, 0.6);
    rimLight.position.set(35, 22, -45);
    this.scene.add(rimLight);

    this.track = new TestTrackPath();
    this.world = buildTestTrackWorld(this.track, this.textures);
    this.world.applyQualityLOD(this.graphicsQuality);
    this.scene.add(this.world.group);

    this.motorcycle = createMotorcycleRig(
      this.textures.contactShadowMap,
      this.textures.tireTreadMap,
    );
    this.motorcycle.applyBikeVisuals(this.activeBikeSpec, this.activeCustomization);
    this.motorcycle.applyState(this.bikeState);
    this.scene.add(this.motorcycle.root);
    this.scene.add(this.motorcycle.walker.group);

    this.particles = new DustParticleSystem(this.textures.dustParticleMap);
    this.scene.add(this.particles.points);

    // Apply initial saved audio settings
    this.audio.setSfxVolume(initialSave.sfxVolume);
    this.audio.setMusicVolume(initialSave.musicVolume);
    this.audio.setMuted(initialSave.muted);

    this.input = new InputManager({
      onRestart: () => {
        if (this.phase === 'playing' || this.phase === 'paused') {
          this.restart();
        }
      },
      onTogglePause: () => {
        if (this.phase === 'playing') this.pause();
        else if (this.phase === 'paused') this.resume();
        else if (this.phase === 'settings') this.closeSettings();
        else if (this.phase === 'garage') this.exitToMenu();
      },
      onCycleCamera: () => {
        if (this.phase === 'playing') this.cycleCamera();
      },
      onToggleMute: () => {
        this.audio.toggleMute();
      },
      onInteract: () => this.toggleDismount(),
    });

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTimestamp = performance.now();
    this.tick(this.lastTimestamp);
  }

  public getZoneManager(): WorldZoneManager {
    return this.zoneManager;
  }

  public start(): void {
    this.mount();
    this.audio.unlock();
    this.physics.reset(this.bikeState);
    this.motorcycle.applyBikeVisuals(this.activeBikeSpec, this.activeCustomization);
    this.motorcycle.applyState(this.bikeState);
    this.input.clearAll();
    this.setPhase('playing');
    this.chaseCamera.snapToBike(this.camera, this.bikeState);
    this.emitHud();
  }

  public openGarage(): void {
    this.mount();
    this.audio.unlock();
    this.input.clearAll();
    this.physics.reset(this.bikeState);
    this.motorcycle.applyState(this.bikeState);
    this.setPhase('garage');
    this.audio.update(this.bikeState, this.phase);
  }

  public openSettings(fromPhase: GamePhase = this.phase): void {
    this.returnPhaseAfterSettings = fromPhase;
    this.input.clearAll();
    this.setPhase('settings');
    this.audio.update(this.bikeState, this.phase);
  }

  public closeSettings(): void {
    this.setPhase(this.returnPhaseAfterSettings);
    this.audio.update(this.bikeState, this.phase);
  }

  public resume(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.input.clearAll();
    this.setPhase('playing');
  }

  public pause(): void {
    if (this.phase !== 'playing') return;
    this.input.clearAll();
    this.setPhase('paused');
    this.audio.update(this.bikeState, this.phase);
    this.emitHud();
  }

  public respawnOnTrack(): void {
    this.mount();
    this.audio.unlock();
    this.physics.respawnOnTrack(this.bikeState, this.track);
    this.motorcycle.applyState(this.bikeState);
    this.input.clearAll();
    this.setPhase('playing');
    this.chaseCamera.snapToBike(this.camera, this.bikeState);
    this.emitHud();
  }

  public restart(): void {
    this.mount();
    this.audio.unlock();
    this.physics.reset(this.bikeState);
    this.motorcycle.applyBikeVisuals(this.activeBikeSpec, this.activeCustomization);
    this.motorcycle.applyState(this.bikeState);
    this.input.clearAll();
    this.setPhase('playing');
    this.chaseCamera.snapToBike(this.camera, this.bikeState);
    this.emitHud();
  }

  public exitToMenu(): void {
    this.mount();
    this.input.clearAll();
    this.physics.reset(this.bikeState);
    this.motorcycle.applyBikeVisuals(this.activeBikeSpec, this.activeCustomization);
    this.motorcycle.applyState(this.bikeState);
    this.setPhase('menu');
    this.audio.update(this.bikeState, this.phase);
    this.emitHud();
  }

  private canInteract(): boolean {
    if (this.phase !== 'playing') return false;
    if (!this.onFoot) return Math.abs(this.bikeState.speed) < 1;
    return Math.hypot(this.walk.x - this.bikeState.x, this.walk.z - this.bikeState.z) < 2.5;
  }

  /** E key / HUD button: get off a stopped bike, or back on when next to it. */
  public toggleDismount(): void {
    if (!this.canInteract()) return;
    if (this.onFoot) {
      this.mount();
      this.chaseCamera.snapToBike(this.camera, this.bikeState);
    } else {
      this.dismount();
    }
    this.input.clearAll();
    this.emitHud();
  }

  private dismount(): void {
    const s = this.bikeState;
    s.speed = 0;
    s.leanAngle = 0;
    s.steerAngle = 0;
    s.pitchAngle = 0;
    s.forkCompression = 0;
    s.throttleLevel = 0;
    s.dustIntensity = 0;
    s.isBoosting = false;
    s.rpm = MOTORCYCLE_CONFIG.idleRpm;
    s.gear = 0;
    this.motorcycle.applyState(s);
    this.motorcycle.leanPivot.rotation.z = 0.14; // resting on the side stand
    this.motorcycle.rider.group.visible = false;

    // Step off to the left of the bike
    this.walk.x = s.x - Math.cos(s.heading) * 0.9;
    this.walk.z = s.z + Math.sin(s.heading) * 0.9;
    this.walk.heading = s.heading;
    this.walk.phase = 0;
    this.walk.swing = 0;
    this.onFoot = true;

    if (this.chaseCamera.getMode() === 'cockpit') {
      this.rideCameraMode = 'cockpit';
      this.chaseCamera.setMode('close');
    }
    this.motorcycle.walker.group.visible = true;
    this.updateWalker(0);
    this.audio.update(s, this.phase);
  }

  private mount(): void {
    this.onFoot = false;
    this.motorcycle.walker.group.visible = false;
    this.motorcycle.rider.group.visible = true;
    this.motorcycle.leanPivot.rotation.z = this.bikeState.leanAngle;
    if (this.rideCameraMode) {
      this.chaseCamera.setMode(this.rideCameraMode);
      this.rideCameraMode = null;
    }
  }

  private updateWalker(dt: number): void {
    const w = this.walk;
    const i = this.inputState;
    const move = (i.throttle ? 1 : 0) - (i.frontBrake ? 0.6 : 0);
    const pace = i.boost ? 5.2 : 2.4;
    w.heading += ((i.left ? 1 : 0) - (i.right ? 1 : 0)) * 2.6 * dt;
    w.x -= Math.sin(w.heading) * move * pace * dt;
    w.z -= Math.cos(w.heading) * move * pace * dt;

    const r = 0.35;
    for (const c of this.world.colliders) {
      const dx = w.x - THREE.MathUtils.clamp(w.x, c.minX, c.maxX);
      const dz = w.z - THREE.MathUtils.clamp(w.z, c.minZ, c.maxZ);
      const d = Math.hypot(dx, dz);
      if (d > 0.0001 && d < r) {
        w.x += (dx / d) * (r - d);
        w.z += (dz / d) * (r - d);
      }
    }
    const fromCenter = Math.hypot(w.x, w.z);
    const max = TRACK_CONFIG.arenaBoundaryRadius;
    if (fromCenter > max) {
      w.x *= max / fromCenter;
      w.z *= max / fromCenter;
    }

    w.swing = THREE.MathUtils.damp(w.swing, move !== 0 ? 1 : 0, 10, dt);
    w.phase += dt * pace * 3.2 * Math.sign(move);
    const walker = this.motorcycle.walker;
    walker.group.position.set(w.x, 0, w.z);
    walker.group.rotation.y = w.heading;
    walker.pose(walkingPose(w.phase, w.swing));
  }

  /** What the camera, sun and minimap follow. */
  private focusState(): MotorcycleState {
    if (!this.onFoot) return this.bikeState;
    const { x, z, heading } = this.walk;
    return { ...this.bikeState, x, z, heading, speed: 0, leanAngle: 0, pitchAngle: 0 };
  }

  /** Updates the 3D bike mesh live (used both in Garage preview and on selection). */
  public applyBikeConfiguration(bikeId: string, customization: BikeCustomization): void {
    this.activeBikeSpec = getBikeSpec(bikeId);
    this.activeCustomization = customization;
    this.motorcycle.applyBikeVisuals(this.activeBikeSpec, customization);
    this.emitHud();
  }

  public applyGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality;
    const preset = GRAPHICS_PRESETS[quality];
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio),
    );
    const enableShadows = !this.isSoftwareGl && preset.shadowsEnabled;
    this.renderer.shadowMap.enabled = enableShadows;
    this.sunLight.castShadow = enableShadows;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = preset.fogDensity;
    }
    this.camera.far = preset.farClip;
    this.camera.updateProjectionMatrix();
    this.world.applyQualityLOD(quality);
  }

  public setSteeringSensitivity(value: number): void {
    this.steeringSensitivity = THREE.MathUtils.clamp(value, 0.6, 1.5);
  }

  public setSfxVolume(vol: number): void {
    this.audio.unlock();
    this.audio.setSfxVolume(vol);
  }

  public setMusicVolume(vol: number): void {
    this.audio.unlock();
    this.audio.setMusicVolume(vol);
  }

  public setCameraMode(mode: CameraMode): void {
    this.chaseCamera.setMode(mode);
    this.callbacks.onCameraModeChange?.(mode);
  }

  public cycleCamera(): CameraMode {
    const mode = this.chaseCamera.cycleMode();
    this.callbacks.onCameraModeChange?.(mode);
    return mode;
  }

  public setTouchControl(action: TouchControlAction, active: boolean): void {
    if (active) this.audio.unlock();
    this.input.setTouchControl(action, active);
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    return this.audio.toggleMute();
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  private setPhase(next: GamePhase): void {
    if (this.phase === next) return;
    this.phase = next;
    this.callbacks.onPhaseChange?.(next);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private updateSunShadowAnchor(): void {
    const { x, z } = this.focusState();
    this.sunLight.target.position.set(x, 0, z);
    this.sunLight.position.set(x - 38, 52, z + 28);
  }

  private emitHud(): void {
    const cfg = MOTORCYCLE_CONFIG;
    const speedKmh = Math.round(Math.abs(this.bikeState.speed) * 3.6);
    const isFrontBraking = this.bikeState.frontBrakeLevel > 0.15;
    const isRearBraking = this.bikeState.rearBrakeLevel > 0.15;
    const isCollision = this.bikeState.collisionAlertTimer > 0;

    let engineStatus: HudSnapshot['engineStatus'] = 'Rölanti';
    if (isCollision) engineStatus = 'Çarpışma';
    else if (isFrontBraking || isRearBraking) engineStatus = 'Fren';
    else if (speedKmh > 1 || this.bikeState.throttleLevel > 0.12) engineStatus = 'Çalışıyor';

    this.hudSnapshot.speedKmh = speedKmh;
    this.hudSnapshot.rpmRatio = THREE.MathUtils.clamp(
      (this.bikeState.rpm - cfg.idleRpm) / (cfg.maxRpm - cfg.idleRpm),
      0,
      1,
    );
    this.hudSnapshot.gear = this.bikeState.gear;
    this.hudSnapshot.leanDeg = Math.round(THREE.MathUtils.radToDeg(this.bikeState.leanAngle));
    this.hudSnapshot.distanceMeters = Math.round(this.bikeState.distanceMeters);
    this.hudSnapshot.topSpeedKmh = Math.round(this.bikeState.topSpeedKmh);
    this.hudSnapshot.elapsedSeconds = this.bikeState.elapsedSeconds;
    this.hudSnapshot.lapCount = this.bikeState.lapCount;
    this.hudSnapshot.surface = this.bikeState.surface;
    this.hudSnapshot.isFrontBraking = isFrontBraking;
    this.hudSnapshot.isRearBraking = isRearBraking;
    this.hudSnapshot.isOffTrack = this.bikeState.surface === 'grass';
    this.hudSnapshot.isCollision = isCollision;
    this.hudSnapshot.engineStatus = engineStatus;
    this.hudSnapshot.fps = this.currentFps;
    this.hudSnapshot.activeBikeName = this.activeBikeSpec.model;

    const s = this.bikeState;
    this.hudSnapshot.nitro = s.nitro;
    this.hudSnapshot.isBoosting = s.isBoosting;
    this.hudSnapshot.currentLapSeconds =
      s.lapStartSeconds === null ? 0 : s.elapsedSeconds - s.lapStartSeconds;
    this.hudSnapshot.lastLapSeconds = s.lastLapSeconds;
    const focus = this.focusState();
    this.hudSnapshot.x = focus.x;
    this.hudSnapshot.z = focus.z;
    this.hudSnapshot.heading = focus.heading;
    this.hudSnapshot.onFoot = this.onFoot;
    this.hudSnapshot.canInteract = this.canInteract();

    this.callbacks.onHudUpdate?.({ ...this.hudSnapshot });
  }

  private tick = (now?: number): void => {
    if (this.disposed) return;

    const current = typeof now === 'number' ? now : performance.now();
    const rawDt = (current - this.lastTimestamp) * 0.001;
    this.lastTimestamp = current;
    const dt = THREE.MathUtils.clamp(rawDt || 0.016, 0.001, 0.05);

    // Smooth real-time FPS counter
    this.fpsFrameCount++;
    this.fpsTimer += rawDt > 0 && rawDt < 2 ? rawDt : 0.016;
    if (this.fpsTimer >= 0.5) {
      this.currentFps = Math.max(1, Math.round(this.fpsFrameCount / this.fpsTimer));
      this.fpsFrameCount = 0;
      this.fpsTimer = 0;
    }

    if (this.phase === 'playing') {
      this.input.getState(this.inputState);
      if (this.onFoot) {
        this.updateWalker(dt);
        this.particles.update(this.bikeState, dt);
      } else {
        this.physics.step(
          this.bikeState,
          this.inputState,
          this.track,
          this.world.colliders,
          this.activeBikeSpec,
          this.steeringSensitivity,
          dt,
        );
        this.motorcycle.applyState(this.bikeState);
        this.particles.update(this.bikeState, dt);
        this.audio.update(this.bikeState, this.phase);
      }
      this.updateSunShadowAnchor();

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    } else if (this.phase === 'menu' || this.phase === 'garage' || this.phase === 'settings') {
      this.particles.update(this.bikeState, dt);
      this.updateSunShadowAnchor();
    }

    this.chaseCamera.update(
      this.camera,
      this.focusState(),
      this.phase,
      this.world.colliders,
      this.motorcycle.cockpitMount,
      dt,
    );
    this.motorcycle.rider.head.visible = !(
      this.phase === 'playing' && this.chaseCamera.getMode() === 'cockpit'
    );
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopLoop();
    this.resizeObserver?.disconnect();
    this.input.dispose();
    this.audio.dispose();
    this.particles.dispose();
    this.motorcycle.dispose();
    this.world.dispose();
    this.textures.dispose();
    this.envRenderTarget.dispose();

    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.boundContextRestored,
    );
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
