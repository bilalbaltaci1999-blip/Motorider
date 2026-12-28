import * as THREE from 'three';
import { TRACK_CONFIG } from '../config';
import { getGroundHeight, TestTrackPath } from '../math/spline';
import type { ProceduralTextureSet } from '../textures/proceduralTextures';
import type { GraphicsQuality, WorldCollider } from '../types';

export interface TestTrackWorld {
  group: THREE.Group;
  colliders: WorldCollider[];
  applyQualityLOD: (quality: GraphicsQuality) => void;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildRibbonGeometry(
  track: TestTrackPath,
  segments: number,
  halfLeft: number,
  halfRight: number,
  yOffset: number,
  uvLengthMeters: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();
  const right = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    track.getPointAt(u, p);
    track.getTangentAt(u, t);
    right.crossVectors(t, up).normalize();

    const lx = p.x + right.x * halfLeft;
    const lz = p.z + right.z * halfLeft;
    const rx = p.x + right.x * halfRight;
    const rz = p.z + right.z * halfRight;

    positions.push(lx, yOffset, lz, rx, yOffset, rz);
    normals.push(0, 1, 0, 0, 1, 0);

    const v = (u * track.length) / uvLengthMeters;
    uvs.push(0, v, 1, v);

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function buildTestTrackWorld(
  track: TestTrackPath,
  textures: ProceduralTextureSet,
): TestTrackWorld {
  const group = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const rand = seededRand(90125);

  const registerBoxCollider = (
    id: string,
    cx: number,
    cz: number,
    sizeX: number,
    sizeZ: number,
    height: number,
    kind: WorldCollider['kind'],
  ) => {
    colliders.push({
      id,
      minX: cx - sizeX * 0.5,
      maxX: cx + sizeX * 0.5,
      minZ: cz - sizeZ * 0.5,
      maxZ: cz + sizeZ * 0.5,
      height,
      kind,
    });
  };

  // --- 1. CONTINUOUS TERRAIN WITH SCENIC OUTER HILLS & MOUNTAINS ---
  const terrainGeo = new THREE.PlaneGeometry(
    TRACK_CONFIG.terrainSize,
    TRACK_CONFIG.terrainSize,
    TRACK_CONFIG.terrainSegments,
    TRACK_CONFIG.terrainSegments,
  );
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cLow = new THREE.Color(0x6e874e);
  const cMid = new THREE.Color(0x7c8f5e);
  const cHigh = new THREE.Color(0x889182);
  const cPeak = new THREE.Color(0xbfc6cc);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = getGroundHeight(x, z);
    posAttr.setY(i, h);

    if (h < 2) {
      tmpColor.copy(cLow);
    } else if (h < 32) {
      tmpColor.lerpColors(cLow, cMid, (h - 2) / 30);
    } else if (h < 72) {
      tmpColor.lerpColors(cMid, cHigh, (h - 32) / 40);
    } else {
      tmpColor.lerpColors(cHigh, cPeak, Math.min((h - 72) / 35, 1));
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.grassMap,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);
  disposables.push(terrainGeo, terrainMat);

  // --- 2. CLOSED-LOOP ASPHALT ROAD ---
  const halfRoad = TRACK_CONFIG.roadWidth * 0.5;
  const roadGeo = buildRibbonGeometry(
    track,
    240,
    -halfRoad,
    halfRoad,
    TRACK_CONFIG.roadElevationY,
    18,
  );
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    roughnessMap: textures.asphaltRoughnessMap,
    roughness: 0.86,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.receiveShadow = true;
  group.add(road);
  disposables.push(roadGeo, roadMat);

  // --- 3. RED & WHITE RACING KERBS ---
  const kerbMat = new THREE.MeshStandardMaterial({
    map: textures.kerbMap,
    roughness: 0.72,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const leftKerbGeo = buildRibbonGeometry(
    track,
    240,
    -(halfRoad + TRACK_CONFIG.kerbWidth),
    -halfRoad + 0.05,
    TRACK_CONFIG.kerbElevationY,
    4.5,
  );
  const rightKerbGeo = buildRibbonGeometry(
    track,
    240,
    halfRoad - 0.05,
    halfRoad + TRACK_CONFIG.kerbWidth,
    TRACK_CONFIG.kerbElevationY,
    4.5,
  );
  const leftKerb = new THREE.Mesh(leftKerbGeo, kerbMat);
  const rightKerb = new THREE.Mesh(rightKerbGeo, kerbMat);
  leftKerb.receiveShadow = true;
  rightKerb.receiveShadow = true;
  group.add(leftKerb, rightKerb);
  disposables.push(leftKerbGeo, rightKerbGeo, kerbMat);

  // --- 4. OPEN ASPHALT SKIDPAD & ACCESS APRON ---
  const pad = TRACK_CONFIG.skidpad;
  const padGeo = new THREE.PlaneGeometry(pad.width, pad.depth);
  padGeo.rotateX(-Math.PI / 2);
  const padMat = new THREE.MeshStandardMaterial({
    map: textures.skidpadMap,
    roughness: 0.84,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const padMesh = new THREE.Mesh(padGeo, padMat);
  padMesh.position.set(pad.centerX, TRACK_CONFIG.roadElevationY - 0.004, pad.centerZ);
  padMesh.receiveShadow = true;
  group.add(padMesh);
  disposables.push(padGeo, padMat);

  const apronGeo = new THREE.PlaneGeometry(34, 32);
  apronGeo.rotateX(-Math.PI / 2);
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x363b42,
    roughness: 0.88,
    metalness: 0.04,
  });
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.position.set(17, TRACK_CONFIG.roadElevationY - 0.006, -10);
  apron.receiveShadow = true;
  group.add(apron);
  disposables.push(apronGeo, apronMat);

  // --- 5. START / FINISH CHECKERED LINE & OVERHEAD GANTRY ---
  const lineGeo = new THREE.PlaneGeometry(TRACK_CONFIG.roadWidth - 0.4, 2.2);
  lineGeo.rotateX(-Math.PI / 2);
  const lineMat = new THREE.MeshStandardMaterial({
    map: textures.checkerMap,
    roughness: 0.78,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const startLine = new THREE.Mesh(lineGeo, lineMat);
  startLine.position.set(0, TRACK_CONFIG.roadElevationY + 0.012, 0);
  startLine.receiveShadow = true;
  group.add(startLine);
  disposables.push(lineGeo, lineMat);

  const gantry = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x1e2530,
    metalness: 0.72,
    roughness: 0.35,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.3,
    roughness: 0.4,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7db3d9,
    metalness: 0.25,
    roughness: 0.14,
    clearcoat: 0.9,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0x9aa2ab,
    roughness: 0.88,
    metalness: 0.02,
  });
  disposables.push(steelMat, amberMat, glassMat, sidewalkMat);

  const spanHalf = halfRoad + 2.4;
  const colGeo = new THREE.BoxGeometry(0.95, 7.6, 0.95);
  const plinthGeo = new THREE.BoxGeometry(1.5, 0.85, 1.5);
  for (const side of [-1, 1]) {
    const plinth = new THREE.Mesh(plinthGeo, amberMat);
    plinth.position.set(side * spanHalf, 0.425, 0);
    plinth.castShadow = true;
    gantry.add(plinth);

    const col = new THREE.Mesh(colGeo, steelMat);
    col.position.set(side * spanHalf, 3.8, 0);
    col.castShadow = true;
    col.receiveShadow = true;
    gantry.add(col);

    registerBoxCollider(
      side < 0 ? 'gantry_left' : 'gantry_right',
      side * spanHalf,
      0,
      1.6,
      1.6,
      7.6,
      'pillar',
    );
  }
  const trussGeo = new THREE.BoxGeometry(spanHalf * 2 + 1.2, 0.55, 0.95);
  const truss = new THREE.Mesh(trussGeo, steelMat);
  truss.position.set(0, 7.55, 0);
  truss.castShadow = true;
  gantry.add(truss);

  const bannerGeo = new THREE.BoxGeometry(spanHalf * 2 - 1.2, 2.25, 0.22);
  const bannerFaceMat = new THREE.MeshStandardMaterial({
    map: textures.bannerMap,
    roughness: 0.45,
    metalness: 0.15,
  });
  const banner = new THREE.Mesh(bannerGeo, [
    steelMat,
    steelMat,
    steelMat,
    steelMat,
    bannerFaceMat,
    bannerFaceMat,
  ]);
  banner.position.set(0, 6.25, 0);
  banner.castShadow = true;
  gantry.add(banner);
  group.add(gantry);
  disposables.push(colGeo, plinthGeo, trussGeo, bannerGeo, bannerFaceMat);

  // --- 6. ARCHITECTURAL TEST-CENTER BUILDINGS, GARAGE & SIDEWALKS ---
  const wallLightMat = new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.78 });
  const wallMidMat = new THREE.MeshStandardMaterial({ color: 0xbfc8d2, roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x252c36, metalness: 0.55, roughness: 0.45 });
  disposables.push(wallLightMat, wallMidMat, roofMat);

  // Pit garage & raised concrete sidewalk apron east of skidpad
  const garageX = pad.centerX + 34;
  const garageZ = pad.centerZ - 16;
  const sidewalkGeo = new THREE.BoxGeometry(16, 0.14, 28);
  const sidewalk = new THREE.Mesh(sidewalkGeo, sidewalkMat);
  sidewalk.position.set(garageX, 0.07, garageZ);
  sidewalk.receiveShadow = true;
  group.add(sidewalk);

  const wallGeo = new THREE.BoxGeometry(11, 4.8, 22);
  const roofGeo = new THREE.BoxGeometry(14.5, 0.5, 24);
  const stripeGeo = new THREE.BoxGeometry(11.15, 0.55, 22.15);
  const windowBandGeo = new THREE.BoxGeometry(11.12, 1.5, 16);
  const pitWalls = new THREE.Mesh(wallGeo, wallLightMat);
  pitWalls.position.set(garageX, 2.4, garageZ);
  pitWalls.castShadow = true;
  pitWalls.receiveShadow = true;
  const pitRoof = new THREE.Mesh(roofGeo, roofMat);
  pitRoof.position.set(garageX - 1.2, 4.95, garageZ);
  pitRoof.castShadow = true;
  const pitStripe = new THREE.Mesh(stripeGeo, amberMat);
  pitStripe.position.set(garageX, 3.85, garageZ);
  const pitGlass = new THREE.Mesh(windowBandGeo, glassMat);
  pitGlass.position.set(garageX, 2.1, garageZ);
  group.add(pitWalls, pitRoof, pitStripe, pitGlass);
  registerBoxCollider('pit_garage', garageX, garageZ, 11.4, 22.4, 5.2, 'building');
  disposables.push(sidewalkGeo, wallGeo, roofGeo, stripeGeo, windowBandGeo);

  // Small fuel station canopy prototype (landmark for future gas_stations zone)
  const gasX = pad.centerX + 20;
  const gasZ = pad.centerZ - 46;
  const canopyGeo = new THREE.BoxGeometry(14, 0.7, 9);
  const canopyMesh = new THREE.Mesh(canopyGeo, roofMat);
  canopyMesh.position.set(gasX, 4.9, gasZ);
  canopyMesh.castShadow = true;
  const canopyBandGeo = new THREE.BoxGeometry(14.1, 0.28, 9.1);
  const canopyBand = new THREE.Mesh(canopyBandGeo, amberMat);
  canopyBand.position.set(gasX, 4.65, gasZ);
  group.add(canopyMesh, canopyBand);

  const gasPillarGeo = new THREE.BoxGeometry(0.65, 4.8, 0.65);
  for (const sx of [-4.6, 4.6]) {
    const pMesh = new THREE.Mesh(gasPillarGeo, wallLightMat);
    pMesh.position.set(gasX + sx, 2.4, gasZ);
    pMesh.castShadow = true;
    group.add(pMesh);
    registerBoxCollider(
      sx < 0 ? 'gas_pillar_l' : 'gas_pillar_r',
      gasX + sx,
      gasZ,
      0.85,
      0.85,
      4.8,
      'canopy',
    );
  }
  const pumpGeo = new THREE.BoxGeometry(0.8, 1.5, 0.6);
  const pumpMesh = new THREE.Mesh(pumpGeo, amberMat);
  pumpMesh.position.set(gasX, 0.75, gasZ);
  group.add(pumpMesh);
  disposables.push(canopyGeo, canopyBandGeo, gasPillarGeo, pumpGeo);

  // Scenic background buildings / test campus skyline west & north-east (gives city-edge scale)
  const buildings: Array<{ id: string; x: number; z: number; w: number; d: number; h: number }> = [
    { id: 'campus_tower_1', x: -34, z: -28, w: 14, d: 18, h: 11 },
    { id: 'campus_tower_2', x: -58, z: -10, w: 12, d: 16, h: 8.5 },
    { id: 'campus_tower_3', x: -38, z: 18, w: 16, d: 14, h: 7.2 },
    { id: 'campus_ctrl', x: -24, z: 6, w: 8, d: 10, h: 14 }, // control tower along main straight
    { id: 'campus_east_1', x: 118, z: 24, w: 16, d: 22, h: 13 },
    { id: 'campus_east_2', x: 124, z: -8, w: 14, d: 16, h: 10.5 },
  ];

  for (const b of buildings) {
    // Sidewalk base
    const swGeo = new THREE.BoxGeometry(b.w + 3.2, 0.16, b.d + 3.2);
    const sw = new THREE.Mesh(swGeo, sidewalkMat);
    sw.position.set(b.x, 0.08, b.z);
    sw.receiveShadow = true;
    group.add(sw);

    const bGeo = new THREE.BoxGeometry(b.w, b.h, b.d);
    const bMesh = new THREE.Mesh(bGeo, b.h > 11 ? wallMidMat : wallLightMat);
    bMesh.position.set(b.x, b.h * 0.5, b.z);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    group.add(bMesh);

    const capGeo = new THREE.BoxGeometry(b.w + 0.4, 0.45, b.d + 0.4);
    const cap = new THREE.Mesh(capGeo, roofMat);
    cap.position.set(b.x, b.h + 0.2, b.z);
    group.add(cap);

    // Glass floor strip bands
    const bandCount = Math.max(1, Math.floor(b.h / 3.8));
    const winGeo = new THREE.BoxGeometry(b.w + 0.12, 1.15, b.d + 0.12);
    for (let i = 0; i < bandCount; i++) {
      const win = new THREE.Mesh(winGeo, glassMat);
      win.position.set(b.x, 2.2 + i * 3.4, b.z);
      group.add(win);
    }

    registerBoxCollider(b.id, b.x, b.z, b.w, b.d, b.h, 'building');
    disposables.push(swGeo, bGeo, capGeo, winGeo);
  }

  // --- 7. INSTANCED SLALOM CONES ON SKIDPAD ---
  const conePositions: Array<[number, number]> = [];
  for (let i = 0; i < 6; i++) {
    conePositions.push([pad.centerX - 18, pad.centerZ - 20 + i * 8]);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    conePositions.push([
      pad.centerX + 4 + Math.cos(a) * 14,
      pad.centerZ + Math.sin(a) * 14,
    ]);
  }
  const coneGeo = new THREE.ConeGeometry(0.24, 0.68, 10);
  coneGeo.translate(0, 0.34, 0);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const cones = new THREE.InstancedMesh(coneGeo, coneMat, conePositions.length);
  cones.castShadow = true;
  const dummy = new THREE.Object3D();
  conePositions.forEach(([cx, cz], idx) => {
    dummy.position.set(cx, TRACK_CONFIG.roadElevationY, cz);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    cones.setMatrixAt(idx, dummy.matrix);
  });
  cones.instanceMatrix.needsUpdate = true;
  cones.computeBoundingSphere();
  group.add(cones);
  disposables.push(coneGeo, coneMat);

  // --- 8. INSTANCED TRACKSIDE BOLLARDS & LAMP POSTS ---
  const lampTransforms: Array<{ x: number; z: number; rotY: number }> = [];
  const bollardTransforms: Array<{ x: number; z: number; rotY: number }> = [];
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();
  const r = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < 24; i++) {
    const u = i / 24;
    track.getPointAt(u, p);
    track.getTangentAt(u, t);
    r.crossVectors(t, up).normalize();
    const lx = p.x - r.x * (halfRoad + 3.2);
    const lz = p.z - r.z * (halfRoad + 3.2);
    if (!track.isOnSkidpad(lx, lz)) {
      lampTransforms.push({ x: lx, z: lz, rotY: Math.atan2(r.x, r.z) });
    }
  }

  for (let i = 0; i < 84; i++) {
    const u = i / 84;
    track.getPointAt(u, p);
    track.getTangentAt(u, t);
    r.crossVectors(t, up).normalize();
    for (const side of [-1, 1]) {
      const bx = p.x + r.x * side * (halfRoad + 2.4);
      const bz = p.z + r.z * side * (halfRoad + 2.4);
      if (!track.isOnSkidpad(bx, bz)) {
        bollardTransforms.push({ x: bx, z: bz, rotY: Math.atan2(t.x, t.z) });
      }
    }
  }

  const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 6.8, 7);
  poleGeo.translate(0, 3.4, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4450, metalness: 0.72, roughness: 0.4 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampTransforms.length);
  poles.castShadow = true;

  const armGeo = new THREE.BoxGeometry(0.16, 0.14, 1.5);
  armGeo.translate(0, 6.75, 0.65);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, lampTransforms.length);

  lampTransforms.forEach((lt, idx) => {
    dummy.position.set(lt.x, 0, lt.z);
    dummy.rotation.set(0, lt.rotY, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    poles.setMatrixAt(idx, dummy.matrix);
    arms.setMatrixAt(idx, dummy.matrix);
  });
  poles.instanceMatrix.needsUpdate = true;
  arms.instanceMatrix.needsUpdate = true;
  poles.computeBoundingSphere();
  arms.computeBoundingSphere();
  group.add(poles, arms);
  disposables.push(poleGeo, armGeo, poleMat);

  const bolGeo = new THREE.BoxGeometry(0.18, 0.92, 0.12);
  bolGeo.translate(0, 0.46, 0);
  const bolMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 });
  const bollards = new THREE.InstancedMesh(bolGeo, bolMat, bollardTransforms.length);
  bollardTransforms.forEach((bt, idx) => {
    dummy.position.set(bt.x, 0, bt.z);
    dummy.rotation.set(0, bt.rotY, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bollards.setMatrixAt(idx, dummy.matrix);
  });
  bollards.instanceMatrix.needsUpdate = true;
  bollards.computeBoundingSphere();
  group.add(bollards);
  disposables.push(bolGeo, bolMat);

  // --- 9. INSTANCED TREES & ROCKS (with graphics quality LOD count control) ---
  const treeCoords: Array<{ x: number; y: number; z: number; s: number; tilt: number }> = [];
  const scratch = {
    distanceSq: 0,
    distance: 0,
    u: 0,
    point: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    lateralOffset: 0,
  };

  let attempts = 0;
  while (treeCoords.length < 220 && attempts < 2000) {
    attempts++;
    const angle = rand() * Math.PI * 2;
    const radius = 16 + Math.pow(rand(), 0.72) * 315;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;

    if (track.isOnSkidpad(tx, tz)) continue;
    let blockedByBuilding = false;
    for (const c of colliders) {
      if (tx >= c.minX - 6 && tx <= c.maxX + 6 && tz >= c.minZ - 6 && tz <= c.maxZ + 6) {
        blockedByBuilding = true;
        break;
      }
    }
    if (blockedByBuilding) continue;

    track.findClosest(tx, tz, scratch);
    if (scratch.distance < halfRoad + 11.5) continue;
    if (Math.abs(tx) < 12 && tz > -20 && tz < 65) continue;

    treeCoords.push({
      x: tx,
      y: getGroundHeight(tx, tz),
      z: tz,
      s: 0.78 + rand() * 0.65,
      tilt: (rand() - 0.5) * 0.08,
    });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.4, 7);
  trunkGeo.translate(0, 1.2, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x594230, roughness: 0.94 });

  const foliageLowGeo = new THREE.ConeGeometry(2.5, 5.2, 7);
  foliageLowGeo.translate(0, 4.1, 0);
  const foliageTopGeo = new THREE.ConeGeometry(1.75, 4.2, 7);
  foliageTopGeo.translate(0, 6.8, 0);
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.0,
  });

  const maxTreeCount = treeCoords.length;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTreeCount);
  const foliageLow = new THREE.InstancedMesh(foliageLowGeo, foliageMat, maxTreeCount);
  const foliageTop = new THREE.InstancedMesh(foliageTopGeo, foliageMat, maxTreeCount);
  trunks.castShadow = true;
  foliageLow.castShadow = true;
  foliageLow.receiveShadow = true;

  const greenPalette = [0x355e3b, 0x3f6a3c, 0x2f5335, 0x4b7440, 0x3a6345];
  const colorObj = new THREE.Color();

  treeCoords.forEach((tr, idx) => {
    dummy.position.set(tr.x, tr.y, tr.z);
    dummy.rotation.set(tr.tilt, rand() * Math.PI * 2, tr.tilt * 0.5);
    dummy.scale.set(tr.s, tr.s * (0.92 + rand() * 0.22), tr.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);
    foliageLow.setMatrixAt(idx, dummy.matrix);
    foliageTop.setMatrixAt(idx, dummy.matrix);

    colorObj.setHex(greenPalette[idx % greenPalette.length]);
    colorObj.offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.05);
    foliageLow.setColorAt(idx, colorObj);
    colorObj.offsetHSL(0, 0, 0.04);
    foliageTop.setColorAt(idx, colorObj);
  });

  trunks.instanceMatrix.needsUpdate = true;
  foliageLow.instanceMatrix.needsUpdate = true;
  foliageTop.instanceMatrix.needsUpdate = true;
  if (foliageLow.instanceColor) foliageLow.instanceColor.needsUpdate = true;
  if (foliageTop.instanceColor) foliageTop.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  foliageLow.computeBoundingSphere();
  foliageTop.computeBoundingSphere();
  group.add(trunks, foliageLow, foliageTop);
  disposables.push(trunkGeo, trunkMat, foliageLowGeo, foliageTopGeo, foliageMat);

  const rockGeo = new THREE.DodecahedronGeometry(1.4, 0);
  rockGeo.scale(1.25, 0.65, 1.0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
  const rockCount = 72;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.receiveShadow = true;

  let rIdx = 0;
  let rTries = 0;
  while (rIdx < rockCount && rTries < 600) {
    rTries++;
    const a = rand() * Math.PI * 2;
    const rad = 115 + rand() * 145;
    const rx = Math.cos(a) * rad;
    const rz = Math.sin(a) * rad;
    if (track.isOnSkidpad(rx, rz)) continue;
    track.findClosest(rx, rz, scratch);
    if (scratch.distance < halfRoad + 14) continue;

    dummy.position.set(rx, getGroundHeight(rx, rz) + 0.15, rz);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    dummy.scale.setScalar(0.8 + rand() * 2.2);
    dummy.updateMatrix();
    rocks.setMatrixAt(rIdx, dummy.matrix);

    colorObj.setHex(rand() > 0.5 ? 0x7d8285 : 0x8f8c84);
    colorObj.offsetHSL(0, 0, (rand() - 0.5) * 0.08);
    rocks.setColorAt(rIdx, colorObj);
    rIdx++;
  }
  rocks.count = rIdx;
  const maxRockCount = rIdx;
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  group.add(rocks);
  disposables.push(rockGeo, rockMat);

  // Graphics quality LOD scaling (reduces instance draw count & bollards on low-spec mobile)
  const applyQualityLOD = (quality: GraphicsQuality) => {
    const ratio = quality === 'low' ? 0.45 : quality === 'medium' ? 0.78 : 1.0;
    const count = Math.max(24, Math.floor(maxTreeCount * ratio));
    trunks.count = count;
    foliageLow.count = count;
    foliageTop.count = count;
    rocks.count = Math.max(18, Math.floor(maxRockCount * ratio));
    bollards.visible = quality !== 'low';
  };

  return {
    group,
    colliders,
    applyQualityLOD,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
