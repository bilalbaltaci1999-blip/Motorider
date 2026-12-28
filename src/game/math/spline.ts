import * as THREE from 'three';
import { TRACK_CONFIG } from '../config';
import type { SurfaceType } from '../types';

export interface TrackSample {
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  u: number;
}

export interface ClosestTrackResult {
  distanceSq: number;
  distance: number;
  u: number;
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  lateralOffset: number;
}

/**
 * Closed-loop test circuit control points (CCW from above).
 * Main straight runs north (-Z) along x = 0 from z = 75 to z = -88,
 * sweeping through a fast northern hairpin, rolling back-straight chicane,
 * and wide southern corner back onto the main straight.
 */
const CONTROL_POINTS: ReadonlyArray<[number, number]> = [
  [0, 74],
  [0, 32],
  [0, -18],
  [0, -72],
  [-8, -112],
  [-44, -138],
  [-92, -124],
  [-126, -86],
  [-128, -32],
  [-98, 8],
  [-116, 56],
  [-102, 108],
  [-56, 128],
  [-16, 114],
];

export class TestTrackPath {
  public readonly curve: THREE.CatmullRomCurve3;
  public readonly length: number;
  public readonly samples: TrackSample[];
  private readonly sampleCount = 260;

  constructor() {
    const pts = CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
    this.length = this.curve.getLength();
    this.samples = [];

    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < this.sampleCount; i++) {
      const u = i / this.sampleCount;
      const point = this.curve.getPointAt(u);
      const tangent = this.curve.getTangentAt(u).setY(0).normalize();
      const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
      this.samples.push({ point, tangent, right, u });
    }
  }

  public getPointAt(u: number, target = new THREE.Vector3()): THREE.Vector3 {
    const wrapped = ((u % 1) + 1) % 1;
    return this.curve.getPointAt(wrapped, target);
  }

  public getTangentAt(u: number, target = new THREE.Vector3()): THREE.Vector3 {
    const wrapped = ((u % 1) + 1) % 1;
    return this.curve.getTangentAt(wrapped, target).setY(0).normalize();
  }

  /** Fast nearest-point lookup over pre-sampled centerline points (zero GC). */
  public findClosest(x: number, z: number, out: ClosestTrackResult): ClosestTrackResult {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    for (let i = 0; i < this.sampleCount; i++) {
      const p = this.samples[i].point;
      const dx = x - p.x;
      const dz = z - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }

    const s = this.samples[bestIdx];
    const dx = x - s.point.x;
    const dz = z - s.point.z;
    const lateral = dx * s.right.x + dz * s.right.z;

    out.distanceSq = bestDistSq;
    out.distance = Math.sqrt(bestDistSq);
    out.u = s.u;
    out.point.copy(s.point);
    out.tangent.copy(s.tangent);
    out.lateralOffset = lateral;
    return out;
  }

  /** Check if a point lies on the open asphalt skidpad apron east of the main straight. */
  public isOnSkidpad(x: number, z: number): boolean {
    const pad = TRACK_CONFIG.skidpad;
    const halfW = pad.width * 0.5;
    const halfD = pad.depth * 0.5;
    const insidePad =
      x >= pad.centerX - halfW &&
      x <= pad.centerX + halfW &&
      z >= pad.centerZ - halfD &&
      z <= pad.centerZ + halfD;
    if (insidePad) return true;

    // Connecting access apron between main straight (x=0..34) and skidpad
    return x >= 0 && x <= pad.centerX - halfW + 4 && z >= -26 && z <= 6;
  }

  /** Returns surface material classification at world (x, z). */
  public getSurfaceAt(x: number, z: number, scratch: ClosestTrackResult): SurfaceType {
    if (this.isOnSkidpad(x, z)) return 'asphalt';

    const closest = this.findClosest(x, z, scratch);
    const halfRoad = TRACK_CONFIG.roadWidth * 0.5;
    if (closest.distance <= halfRoad) return 'asphalt';
    if (closest.distance <= halfRoad + TRACK_CONFIG.kerbWidth) return 'kerb';
    return 'grass';
  }
}

/**
 * Deterministic terrain elevation function.
 * Perfectly flat (y = 0) across the entire playable proving ground so bike physics
 * and grounding stay rock-solid, rising into scenic rolling hills & mountain ring outside.
 */
export function getGroundHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const flatR = TRACK_CONFIG.flatZoneRadius;
  if (dist <= flatR) return 0;

  const t = Math.min((dist - flatR) / 280, 1);
  const smooth = t * t * (3 - 2 * t);

  const angle = Math.atan2(z, x);
  const ridgeA = Math.sin(angle * 3 + 0.7) * 0.5 + 0.5;
  const ridgeB = Math.cos(angle * 5 - 1.2) * 0.5 + 0.5;
  const wave =
    Math.sin(x * 0.011) * Math.cos(z * 0.01) * 14 +
    Math.sin(x * 0.023 + z * 0.019) * 6.5;

  const mountainRing = smooth * (26 + ridgeA * 48 + ridgeB * 32) + smooth * wave;
  return Math.max(0, mountainRing);
}
