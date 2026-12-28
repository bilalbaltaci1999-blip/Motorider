import { MOTORCYCLE_CONFIG } from '../config';
import type { GamePhase, MotorcycleState } from '../types';

/**
 * Procedural Web Audio synthesizer for MOTOR WORLD.
 * Provides separate SFX and Music gain buses so real audio assets (.mp3/.ogg)
 * can be plugged in later without rewriting the volume/settings contract.
 * Unlocks safely on the first user gesture for mobile browser compliance.
 */
export class EngineAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;

  private engineGain: GainNode | null = null;
  private oscMain: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private brakeGain: GainNode | null = null;
  private brakeFilter: BiquadFilterNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;

  private musicPadOscA: OscillatorNode | null = null;
  private musicPadOscB: OscillatorNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;

  private sfxVolume = 0.72;
  private musicVolume = 0.35;
  private muted = false;
  private initialized = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    this.applyBusVolumes();
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    this.applyBusVolumes();
  }

  public setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    this.applyBusVolumes();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private applyBusVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxBus || !this.musicBus) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, now, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.sfxVolume * 0.55, now, 0.05);
    this.musicBus.gain.setTargetAtTime(this.musicVolume * 0.22, now, 0.1);
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const masterGain = ctx.createGain();
      const sfxBus = ctx.createGain();
      const musicBus = ctx.createGain();

      sfxBus.connect(masterGain);
      musicBus.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Engine harmonic synth
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 340;
      engineFilter.Q.value = 2.6;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0.001;

      const oscMain = ctx.createOscillator();
      oscMain.type = 'sawtooth';
      oscMain.frequency.value = 68;

      const oscHarmonic = ctx.createOscillator();
      oscHarmonic.type = 'triangle';
      oscHarmonic.frequency.value = 136;

      const harmGain = ctx.createGain();
      harmGain.gain.value = 0.45;

      oscMain.connect(engineFilter);
      oscHarmonic.connect(harmGain);
      harmGain.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(sfxBus);

      oscMain.start();
      oscHarmonic.start();

      // Shared white noise buffer for wind rush + tire/brake scrub
      const bufferLen = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferLen; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = buffer;
      noiseSource.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 520;
      windFilter.Q.value = 0.9;
      const windGain = ctx.createGain();
      windGain.gain.value = 0;
      noiseSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(sfxBus);

      const brakeFilter = ctx.createBiquadFilter();
      brakeFilter.type = 'bandpass';
      brakeFilter.frequency.value = 1850;
      brakeFilter.Q.value = 3.2;
      const brakeGain = ctx.createGain();
      brakeGain.gain.value = 0;
      noiseSource.connect(brakeFilter);
      brakeFilter.connect(brakeGain);
      brakeGain.connect(sfxBus);

      noiseSource.start();

      // Subtle atmospheric synth background music bed (replaced easily by real soundtrack later)
      const musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 480;
      const padA = ctx.createOscillator();
      padA.type = 'sine';
      padA.frequency.value = 110; // A2
      const padB = ctx.createOscillator();
      padB.type = 'triangle';
      padB.frequency.value = 164.81; // E3
      const padGain = ctx.createGain();
      padGain.gain.value = 0.5;
      padA.connect(musicFilter);
      padB.connect(padGain);
      padGain.connect(musicFilter);
      musicFilter.connect(musicBus);
      padA.start();
      padB.start();

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.sfxBus = sfxBus;
      this.musicBus = musicBus;
      this.engineGain = engineGain;
      this.oscMain = oscMain;
      this.oscHarmonic = oscHarmonic;
      this.engineFilter = engineFilter;
      this.windGain = windGain;
      this.windFilter = windFilter;
      this.brakeGain = brakeGain;
      this.brakeFilter = brakeFilter;
      this.noiseSource = noiseSource;
      this.musicPadOscA = padA;
      this.musicPadOscB = padB;
      this.musicFilter = musicFilter;
      this.initialized = true;

      this.applyBusVolumes();
    } catch {
      // Silently ignore audio initialization restrictions
    }
  }

  public update(state: MotorcycleState, phase: GamePhase): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.engineGain ||
      !this.oscMain ||
      !this.oscHarmonic ||
      !this.engineFilter ||
      !this.windGain ||
      !this.windFilter ||
      !this.brakeGain ||
      !this.brakeFilter ||
      !this.musicFilter
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const isPlaying = phase === 'playing';
    const musicActive = !this.muted && this.musicVolume > 0.01 && phase !== 'paused';

    // Subtle harmonic drift for ambient synth music
    if (musicActive) {
      const targetMusicCut = isPlaying ? 560 + state.throttleLevel * 280 : 380;
      this.musicFilter.frequency.setTargetAtTime(targetMusicCut, now, 0.25);
    }

    if (!isPlaying || this.muted) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.12);
      this.windGain.gain.setTargetAtTime(0, now, 0.12);
      this.brakeGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const rpmNorm = Math.max(
      0,
      Math.min(
        1,
        (state.rpm - MOTORCYCLE_CONFIG.idleRpm) /
          (MOTORCYCLE_CONFIG.maxRpm - MOTORCYCLE_CONFIG.idleRpm),
      ),
    );
    const speedNorm = Math.min(Math.abs(state.speed) / MOTORCYCLE_CONFIG.maxSpeedMs, 1);

    const baseFreq = 58 + rpmNorm * 195 + state.throttleLevel * 10;
    this.oscMain.frequency.setTargetAtTime(baseFreq, now, 0.045);
    this.oscHarmonic.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.045);
    this.engineFilter.frequency.setTargetAtTime(
      260 + rpmNorm * 1150 + state.throttleLevel * 420,
      now,
      0.06,
    );
    this.engineGain.gain.setTargetAtTime(
      0.11 + rpmNorm * 0.16 + state.throttleLevel * 0.1,
      now,
      0.05,
    );

    // Wind rush scales with speed
    this.windFilter.frequency.setTargetAtTime(340 + speedNorm * 1100, now, 0.1);
    this.windGain.gain.setTargetAtTime(speedNorm * speedNorm * 0.22, now, 0.08);

    // Brake scrub / off-road gravel texture
    const brakeIntensity =
      Math.max(state.frontBrakeLevel, state.rearBrakeLevel) *
      Math.min(Math.abs(state.speed) / 14, 1);
    const offRoadScrub = state.surface === 'grass' ? Math.min(Math.abs(state.speed) / 18, 0.7) : 0;
    const totalScrub = Math.max(brakeIntensity * 0.2, offRoadScrub * 0.16);
    this.brakeFilter.frequency.setTargetAtTime(brakeIntensity > offRoadScrub ? 1900 : 620, now, 0.06);
    this.brakeGain.gain.setTargetAtTime(totalScrub, now, 0.05);
  }

  public dispose(): void {
    try {
      this.oscMain?.stop();
      this.oscHarmonic?.stop();
      this.noiseSource?.stop();
      this.musicPadOscA?.stop();
      this.musicPadOscB?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.initialized = false;
  }
}
