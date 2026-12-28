import { TRACK_CONFIG } from '../game/config';
import { TestTrackPath } from '../game/math/spline';

const TRACK_POINTS = new TestTrackPath().samples
  .map((s) => `${s.point.x.toFixed(1)},${s.point.z.toFixed(1)}`)
  .join(' ');
const PAD = TRACK_CONFIG.skidpad;

interface MiniMapProps {
  x: number;
  z: number;
  heading: number;
}

/** Top-down map: world -Z is up. */
export function MiniMap({ x, z, heading }: MiniMapProps) {
  return (
    <svg
      viewBox="-190 -190 380 380"
      className="mw-surface h-24 w-24 rounded-lg sm:h-36 sm:w-36"
      role="img"
      aria-label="Pist haritası"
    >
      <rect
        x={PAD.centerX - PAD.width / 2}
        y={PAD.centerZ - PAD.depth / 2}
        width={PAD.width}
        height={PAD.depth}
        fill="rgba(255,255,255,0.15)"
      />
      <polygon points={TRACK_POINTS} fill="none" stroke="#cbd5e1" strokeWidth={12} />
      <line x1={-12} y1={0} x2={12} y2={0} stroke="#f87171" strokeWidth={6} />
      <path
        d="M0,-16 L11,12 L0,6 L-11,12 Z"
        fill="#fbbf24"
        transform={`translate(${x} ${z}) rotate(${(-heading * 180) / Math.PI})`}
      />
    </svg>
  );
}
