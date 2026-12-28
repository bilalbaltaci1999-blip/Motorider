import * as THREE from 'three';
import type { MotorcycleState } from '../types';

interface Particle {
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
  x: number;
  y: number;
  z: number;
  scale: number;
}

const MAX_PARTICLES = 48;

export class DustParticleSystem {
  public readonly points: THREE.Points;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.PointsMaterial;
  private readonly positions: Float32Array;
  private readonly particles: Particle[] = [];
  private spawnAccum = 0;

  constructor(particleTexture: THREE.Texture) {
    this.positions = new Float32Array(MAX_PARTICLES * 3);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.positions[i * 3] = 0;
      this.positions[i * 3 + 1] = -100;
      this.positions[i * 3 + 2] = 0;
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 0.65,
        vx: 0,
        vy: 0,
        vz: 0,
        x: 0,
        y: -100,
        z: 0,
        scale: 1,
      });
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));

    this.material = new THREE.PointsMaterial({
      map: particleTexture,
      size: 1.35,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      color: 0xe6d9be,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
  }

  public update(state: MotorcycleState, dt: number): void {
    const posAttr = this.geometry.attributes.position as THREE.BufferAttribute;

    // Spawn dust behind rear tire when off-road or hard braking
    if (state.dustIntensity > 0.05) {
      this.spawnAccum += dt * (14 + state.dustIntensity * 26);
      const backX = Math.sin(state.heading);
      const backZ = Math.cos(state.heading);
      while (this.spawnAccum >= 1) {
        this.spawnAccum -= 1;
        this.spawn(
          state.x + backX * 0.85 + (Math.random() - 0.5) * 0.3,
          0.16,
          state.z + backZ * 0.85 + (Math.random() - 0.5) * 0.3,
          backX * 2.5 + (Math.random() - 0.5) * 2.0,
          1.2 + Math.random() * 1.4,
          backZ * 2.5 + (Math.random() - 0.5) * 2.0,
        );
      }
    } else {
      this.spawnAccum = 0;
    }

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.y = -100;
        posAttr.setXYZ(i, 0, -100, 0);
        continue;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy *= 0.94;
      p.vx *= 0.95;
      p.vz *= 0.95;
      posAttr.setXYZ(i, p.x, p.y, p.z);
    }

    posAttr.needsUpdate = true;
  }

  private spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.life = 0;
        p.maxLife = 0.45 + Math.random() * 0.35;
        p.x = x;
        p.y = y;
        p.z = z;
        p.vx = vx;
        p.vy = vy;
        p.vz = vz;
        return;
      }
    }
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
