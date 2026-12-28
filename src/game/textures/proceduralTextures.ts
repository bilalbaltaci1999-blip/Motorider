import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughnessMap: THREE.CanvasTexture;
  skidpadMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  checkerMap: THREE.CanvasTexture;
  bannerMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  tireTreadMap: THREE.CanvasTexture;
  kerbMap: THREE.CanvasTexture;
  dustParticleMap: THREE.CanvasTexture;
  skyEquirectMap: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  wrap = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(maxAnisotropy || 4, 8);
  const rand = seededRandom(40291);

  // 1. Road asphalt albedo texture (U = across road width, V = along road)
  const [asphaltCanvas, aCtx] = makeCanvas(512, 512);
  aCtx.fillStyle = '#333840';
  aCtx.fillRect(0, 0, 512, 512);

  // Subtle dual wheel-track rubber wear lanes
  const leftTrack = aCtx.createLinearGradient(80, 0, 210, 0);
  leftTrack.addColorStop(0, 'rgba(20, 22, 26, 0)');
  leftTrack.addColorStop(0.5, 'rgba(20, 22, 26, 0.28)');
  leftTrack.addColorStop(1, 'rgba(20, 22, 26, 0)');
  aCtx.fillStyle = leftTrack;
  aCtx.fillRect(80, 0, 130, 512);

  const rightTrack = aCtx.createLinearGradient(302, 0, 432, 0);
  rightTrack.addColorStop(0, 'rgba(20, 22, 26, 0)');
  rightTrack.addColorStop(0.5, 'rgba(20, 22, 26, 0.28)');
  rightTrack.addColorStop(1, 'rgba(20, 22, 26, 0)');
  aCtx.fillStyle = rightTrack;
  aCtx.fillRect(302, 0, 130, 512);

  // Aggregate mineral speckle
  for (let i = 0; i < 14000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 38 + Math.floor(rand() * 44);
    const sz = rand() > 0.85 ? 2 : 1;
    aCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    aCtx.fillRect(x, y, sz, sz);
  }

  // Solid crisp white outer edge lines
  aCtx.fillStyle = '#e7edf3';
  aCtx.fillRect(14, 0, 11, 512);
  aCtx.fillRect(487, 0, 11, 512);

  // Faint amber shoulder stripe inside edge
  aCtx.fillStyle = 'rgba(245, 158, 11, 0.25)';
  aCtx.fillRect(28, 0, 3, 512);
  aCtx.fillRect(481, 0, 3, 512);

  // Dashed white centerline
  aCtx.fillStyle = '#e2e8f0';
  aCtx.fillRect(250, 32, 12, 180);
  aCtx.fillRect(250, 288, 12, 180);

  const asphaltMap = finalizeColorTexture(asphaltCanvas, aniso, 1, 1, true);

  // 2. Asphalt linear roughness map (no sRGB!)
  const [roughCanvas, rCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = '#c8c8c8'; // ~0.78 roughness
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const v = 165 + Math.floor(rand() * 65);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  const asphaltRoughnessMap = new THREE.CanvasTexture(roughCanvas);
  asphaltRoughnessMap.wrapS = THREE.RepeatWrapping;
  asphaltRoughnessMap.wrapT = THREE.RepeatWrapping;
  asphaltRoughnessMap.anisotropy = aniso;

  // 3. Open Skidpad Test Plaza texture (clean grid + painted test ring)
  const [padCanvas, pCtx] = makeCanvas(512, 512);
  pCtx.fillStyle = '#383e47';
  pCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const v = 46 + Math.floor(rand() * 34);
    pCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    pCtx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  // White border frame
  pCtx.strokeStyle = 'rgba(235, 240, 245, 0.85)';
  pCtx.lineWidth = 8;
  pCtx.strokeRect(12, 12, 488, 488);
  // Subtle parking/test grid lines
  pCtx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
  pCtx.lineWidth = 2;
  for (let g = 64; g < 512; g += 64) {
    pCtx.beginPath();
    pCtx.moveTo(g, 16);
    pCtx.lineTo(g, 496);
    pCtx.stroke();
    pCtx.beginPath();
    pCtx.moveTo(16, g);
    pCtx.lineTo(496, g);
    pCtx.stroke();
  }
  // Skidpad turning circle markings
  pCtx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
  pCtx.lineWidth = 6;
  pCtx.beginPath();
  pCtx.arc(256, 256, 148, 0, Math.PI * 2);
  pCtx.stroke();

  pCtx.setLineDash([18, 14]);
  pCtx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  pCtx.lineWidth = 4;
  pCtx.beginPath();
  pCtx.arc(256, 256, 92, 0, Math.PI * 2);
  pCtx.stroke();
  pCtx.setLineDash([]);

  const skidpadMap = finalizeColorTexture(padCanvas, aniso, 1, 1, false);

  // 4. Grass / terrain texture with organic sunlit meadow patches
  const [grassCanvas, gCtx] = makeCanvas(512, 512);
  gCtx.fillStyle = '#5c7a44';
  gCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const radius = 8 + rand() * 26;
    const warm = rand() > 0.45;
    gCtx.fillStyle = warm ? 'rgba(110, 134, 68, 0.14)' : 'rgba(66, 92, 50, 0.15)';
    gCtx.beginPath();
    gCtx.arc(x, y, radius, 0, Math.PI * 2);
    gCtx.fill();
  }
  for (let i = 0; i < 12000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 74 + Math.floor(rand() * 38);
    const g = 104 + Math.floor(rand() * 44);
    const b = 52 + Math.floor(rand() * 26);
    gCtx.fillStyle = `rgb(${r},${g},${b})`;
    gCtx.fillRect(x, y, 2, 2);
  }
  const grassMap = finalizeColorTexture(grassCanvas, aniso, 56, 56, true);

  // 5. Checkered Start/Finish line strip
  const [checkerCanvas, cCtx] = makeCanvas(256, 64);
  const cell = 32;
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 8; x++) {
      cCtx.fillStyle = (x + y) % 2 === 0 ? '#f1f5f9' : '#11161d';
      cCtx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  const checkerMap = finalizeColorTexture(checkerCanvas, aniso, 2, 1, true);

  // 6. Start/Finish Overhead Gantry Banner ("MOTOR WORLD")
  const [bannerCanvas, bCtx] = makeCanvas(1024, 192);
  bCtx.fillStyle = '#0f1620';
  bCtx.fillRect(0, 0, 1024, 192);
  // Amber racing diagonal accents
  bCtx.fillStyle = '#f59e0b';
  bCtx.fillRect(0, 0, 1024, 12);
  bCtx.fillRect(0, 180, 1024, 12);
  bCtx.beginPath();
  bCtx.moveTo(0, 12);
  bCtx.lineTo(130, 12);
  bCtx.lineTo(80, 180);
  bCtx.lineTo(0, 180);
  bCtx.closePath();
  bCtx.fill();
  bCtx.beginPath();
  bCtx.moveTo(944, 12);
  bCtx.lineTo(1024, 12);
  bCtx.lineTo(1024, 180);
  bCtx.lineTo(894, 180);
  bCtx.closePath();
  bCtx.fill();
  // Text
  bCtx.fillStyle = '#ffffff';
  bCtx.font = '700 84px "Oxanium", system-ui, sans-serif';
  bCtx.textAlign = 'center';
  bCtx.textBaseline = 'middle';
  bCtx.fillText('MOTOR WORLD', 512, 90);
  bCtx.fillStyle = '#cbd5e1';
  bCtx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  bCtx.fillText('TEST SÜRÜŞÜ PİSTİ', 512, 148);
  const bannerMap = finalizeColorTexture(bannerCanvas, aniso, 1, 1, false);

  // 7. Radial soft contact shadow under motorcycle
  const [shadowCanvas, sCtx] = makeCanvas(256, 256);
  const sGrad = sCtx.createRadialGradient(128, 128, 16, 128, 128, 120);
  sGrad.addColorStop(0, 'rgba(6, 8, 12, 0.72)');
  sGrad.addColorStop(0.5, 'rgba(6, 8, 12, 0.34)');
  sGrad.addColorStop(1, 'rgba(6, 8, 12, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 256, 256);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);

  // 8. Tire tread texture
  const [treadCanvas, tCtx] = makeCanvas(256, 256);
  tCtx.fillStyle = '#1b1d21';
  tCtx.fillRect(0, 0, 256, 256);
  tCtx.strokeStyle = '#0e1013';
  tCtx.lineWidth = 7;
  for (let y = 0; y < 256; y += 32) {
    tCtx.beginPath();
    tCtx.moveTo(128, y + 6);
    tCtx.lineTo(34, y + 26);
    tCtx.moveTo(128, y + 6);
    tCtx.lineTo(222, y + 26);
    tCtx.stroke();
  }
  const tireTreadMap = finalizeColorTexture(treadCanvas, aniso, 1, 6, true);

  // 9. Red & white racing kerb stripe texture
  const [kerbCanvas, kCtx] = makeCanvas(64, 256);
  kCtx.fillStyle = '#dc2626';
  kCtx.fillRect(0, 0, 64, 128);
  kCtx.fillStyle = '#f1f5f9';
  kCtx.fillRect(0, 128, 64, 128);
  const kerbMap = finalizeColorTexture(kerbCanvas, aniso, 1, 1, true);

  // 10. Soft dust particle puff
  const [dustCanvas, dCtx] = makeCanvas(64, 64);
  const dGrad = dCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  dGrad.addColorStop(0, 'rgba(235, 224, 200, 0.75)');
  dGrad.addColorStop(0.55, 'rgba(205, 192, 165, 0.35)');
  dGrad.addColorStop(1, 'rgba(205, 192, 165, 0)');
  dCtx.fillStyle = dGrad;
  dCtx.fillRect(0, 0, 64, 64);
  const dustParticleMap = new THREE.CanvasTexture(dustCanvas);

  // 11. Daylight sky equirectangular gradient canvas texture with sun halo
  const [skyCanvas, skyCtx] = makeCanvas(1024, 512);
  const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0, '#1e5799');
  skyGrad.addColorStop(0.28, '#5395d1');
  skyGrad.addColorStop(0.47, '#a7cde8');
  skyGrad.addColorStop(0.51, '#dbe9f2');
  skyGrad.addColorStop(0.56, '#9cb09b');
  skyGrad.addColorStop(1, '#58684d');
  skyCtx.fillStyle = skyGrad;
  skyCtx.fillRect(0, 0, 1024, 512);

  // Soft wispy high-altitude clouds
  for (let i = 0; i < 24; i++) {
    const cx = rand() * 1024;
    const cy = 115 + rand() * 98;
    const rw = 55 + rand() * 115;
    const rh = 10 + rand() * 18;
    const cGrad = skyCtx.createRadialGradient(cx, cy, 4, cx, cy, rw);
    cGrad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    cGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    skyCtx.save();
    skyCtx.translate(cx, cy);
    skyCtx.scale(1, rh / rw);
    skyCtx.fillStyle = cGrad;
    skyCtx.beginPath();
    skyCtx.arc(0, 0, rw, 0, Math.PI * 2);
    skyCtx.fill();
    skyCtx.restore();
  }

  // Warm sun glow in upper sky
  const sunX = 280;
  const sunY = 162;
  const sunGrad = skyCtx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 120);
  sunGrad.addColorStop(0, 'rgba(255, 251, 235, 1)');
  sunGrad.addColorStop(0.14, 'rgba(255, 238, 195, 0.72)');
  sunGrad.addColorStop(0.5, 'rgba(255, 224, 170, 0.16)');
  sunGrad.addColorStop(1, 'rgba(255, 224, 170, 0)');
  skyCtx.fillStyle = sunGrad;
  skyCtx.beginPath();
  skyCtx.arc(sunX, sunY, 120, 0, Math.PI * 2);
  skyCtx.fill();

  const skyEquirectMap = new THREE.CanvasTexture(skyCanvas);
  skyEquirectMap.colorSpace = THREE.SRGBColorSpace;
  skyEquirectMap.mapping = THREE.EquirectangularReflectionMapping;

  return {
    asphaltMap,
    asphaltRoughnessMap,
    skidpadMap,
    grassMap,
    checkerMap,
    bannerMap,
    contactShadowMap,
    tireTreadMap,
    kerbMap,
    dustParticleMap,
    skyEquirectMap,
    dispose: () => {
      asphaltMap.dispose();
      asphaltRoughnessMap.dispose();
      skidpadMap.dispose();
      grassMap.dispose();
      checkerMap.dispose();
      bannerMap.dispose();
      contactShadowMap.dispose();
      tireTreadMap.dispose();
      kerbMap.dispose();
      dustParticleMap.dispose();
      skyEquirectMap.dispose();
    },
  };
}
