import * as THREE from 'three';
import { MOTORCYCLE_CONFIG } from '../config';
import type { BikeSpec } from '../data/catalog';
import type { BikeCustomization, MotorcycleState } from '../types';

export interface MotorcycleRig {
  root: THREE.Group;
  contactShadow: THREE.Mesh;
  leanPivot: THREE.Group;
  pitchPivot: THREE.Group;
  steeringPivot: THREE.Group;
  forkSlideGroup: THREE.Group;
  frontWheelSpin: THREE.Group;
  rearWheelSpin: THREE.Group;
  riderLeanGroup: THREE.Group;
  cockpitMount: THREE.Object3D;
  applyState: (state: MotorcycleState) => void;
  applyBikeVisuals: (spec: BikeSpec, custom: BikeCustomization) => void;
  dispose: () => void;
}

function createSpokedWheel(
  outerRadius: number,
  tubeRadius: number,
  rimMat: THREE.Material,
  tireMat: THREE.Material,
  discMat: THREE.Material,
  hubMat: THREE.Material,
  accentMat: THREE.Material,
  isFront: boolean,
): THREE.Group {
  const wheel = new THREE.Group();
  const torusR = outerRadius - tubeRadius;

  const tireGeo = new THREE.TorusGeometry(torusR, tubeRadius, 14, 30);
  tireGeo.rotateY(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);

  const rimInnerR = torusR - tubeRadius * 0.62;
  const rimWidth = tubeRadius * 1.48;
  const rimGeo = new THREE.CylinderGeometry(rimInnerR, rimInnerR, rimWidth, 24, 1, true);
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheel.add(rim);

  for (const side of [-1, 1]) {
    const lipGeo = new THREE.TorusGeometry(rimInnerR - 0.004, 0.008, 6, 28);
    lipGeo.rotateY(Math.PI / 2);
    const lip = new THREE.Mesh(lipGeo, accentMat);
    lip.position.x = side * (rimWidth * 0.48);
    wheel.add(lip);
  }

  const spokeCount = 5;
  const spokeLen = rimInnerR - 0.04;
  const spokeGeo = new THREE.BoxGeometry(0.022, spokeLen, 0.022);
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    for (const offset of [-0.09, 0.09]) {
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      const midR = 0.04 + spokeLen * 0.5;
      spoke.position.set(0, Math.cos(a + offset) * midR, Math.sin(a + offset) * midR);
      spoke.rotation.x = -(a + offset);
      wheel.add(spoke);
    }
  }

  const hubGeo = new THREE.CylinderGeometry(0.055, 0.055, rimWidth + 0.055, 14);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, hubMat);
  wheel.add(hub);

  const discR = isFront ? rimInnerR * 0.84 : rimInnerR * 0.68;
  const discGeo = new THREE.RingGeometry(discR * 0.58, discR, 22);
  discGeo.rotateY(Math.PI / 2);
  const discSides = isFront ? [-1, 1] : [1];
  for (const s of discSides) {
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.x = s * (rimWidth * 0.5 + 0.015);
    wheel.add(disc);
  }

  if (!isFront) {
    const sprocketGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.014, 18);
    sprocketGeo.rotateZ(Math.PI / 2);
    const sprocket = new THREE.Mesh(sprocketGeo, hubMat);
    sprocket.position.x = -(rimWidth * 0.5 + 0.018);
    wheel.add(sprocket);
  }

  return wheel;
}

export function createMotorcycleRig(
  contactShadowMap: THREE.Texture,
  tireTreadMap: THREE.Texture,
): MotorcycleRig {
  const root = new THREE.Group();
  const R = MOTORCYCLE_CONFIG.wheelRadius;
  const halfWB = MOTORCYCLE_CONFIG.wheelbase * 0.5;

  // Named swappable materials for real-time garage customization
  const bodyPaintMat = new THREE.MeshPhysicalMaterial({
    color: 0xea6a0c,
    metalness: 0.55,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const rimAccentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.3,
    metalness: 0.45,
  });

  const bodyDarkMat = new THREE.MeshPhysicalMaterial({
    color: 0x181c22,
    metalness: 0.28,
    roughness: 0.36,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
  });

  const matteCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x1f242c,
    metalness: 0.15,
    roughness: 0.68,
  });

  const frameSteelMat = new THREE.MeshStandardMaterial({
    color: 0x3b424c,
    metalness: 0.78,
    roughness: 0.34,
  });

  const forkGoldMat = new THREE.MeshStandardMaterial({
    color: 0xd4a443,
    metalness: 0.92,
    roughness: 0.2,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.95,
    roughness: 0.14,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x1b2028,
    metalness: 0.72,
    roughness: 0.32,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tireTreadMap,
    roughness: 0.88,
    metalness: 0.04,
  });

  const discMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    metalness: 0.88,
    roughness: 0.28,
    side: THREE.DoubleSide,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    metalness: 0.45,
    roughness: 0.3,
  });

  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x181a1e,
    roughness: 0.92,
    metalness: 0.0,
  });

  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    metalness: 0.2,
    roughness: 0.08,
    transparent: true,
    opacity: 0.78,
    clearcoat: 1.0,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0xef4444,
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });

  const signalAmberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });

  const exhaustTipMat = new THREE.MeshStandardMaterial({
    color: 0x7c8594,
    metalness: 0.9,
    roughness: 0.22,
  });

  const riderSuitMat = new THREE.MeshStandardMaterial({
    color: 0x202630,
    roughness: 0.65,
    metalness: 0.08,
  });

  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    metalness: 0.18,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  // Ground contact shadow stays flat beneath the bike
  const shadowGeo = new THREE.PlaneGeometry(1.55, 2.55);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.042;
  root.add(contactShadow);

  // Lean pivot at ground contact line
  const leanPivot = new THREE.Group();
  root.add(leanPivot);

  // Pitch pivot at axle height center
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, R, 0);
  leanPivot.add(pitchPivot);

  // --- REAR WHEEL ---
  const rearWheelSpin = createSpokedWheel(
    R,
    0.095,
    rimMat,
    tireMat,
    discMat,
    frameSteelMat,
    rimAccentMat,
    false,
  );
  rearWheelSpin.position.set(0, 0, halfWB);
  pitchPivot.add(rearWheelSpin);

  const swingGeo = new THREE.BoxGeometry(0.055, 0.075, 0.62);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(swingGeo, frameSteelMat);
    arm.position.set(side * 0.135, 0.04, halfWB - 0.28);
    arm.rotation.x = 0.14;
    arm.castShadow = true;
    pitchPivot.add(arm);
  }

  const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.28, 10), caliperMat);
  shock.position.set(0, 0.22, 0.34);
  shock.rotation.x = 0.65;
  pitchPivot.add(shock);

  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.42), matteCarbonMat);
  engineBlock.position.set(0, 0.12, -0.02);
  engineBlock.castShadow = true;
  pitchPivot.add(engineBlock);

  const coverGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.045, 16);
  coverGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    const cover = new THREE.Mesh(coverGeo, frameSteelMat);
    cover.position.set(side * 0.175, 0.08, 0.02);
    pitchPivot.add(cover);
  }

  const bellyShape = new THREE.Shape();
  bellyShape.moveTo(-0.34, -0.08);
  bellyShape.lineTo(0.28, -0.08);
  bellyShape.lineTo(0.36, 0.04);
  bellyShape.lineTo(-0.26, 0.07);
  bellyShape.closePath();
  const bellyGeo = new THREE.ExtrudeGeometry(bellyShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  bellyGeo.translate(0, 0, -0.14);
  bellyGeo.rotateY(Math.PI / 2);
  const belly = new THREE.Mesh(bellyGeo, bodyDarkMat);
  belly.position.set(0, -0.03, -0.06);
  belly.castShadow = true;
  pitchPivot.add(belly);

  const radiator = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.05), frameSteelMat);
  radiator.position.set(0, 0.24, -0.34);
  radiator.rotation.x = 0.22;
  pitchPivot.add(radiator);

  const sparGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8);
  for (const side of [-1, 1]) {
    const upperSpar = new THREE.Mesh(sparGeo, frameSteelMat);
    upperSpar.position.set(side * 0.155, 0.37, -0.08);
    upperSpar.rotation.x = 1.24;
    pitchPivot.add(upperSpar);

    const lowerSpar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.44, 8),
      frameSteelMat,
    );
    lowerSpar.position.set(side * 0.16, 0.28, 0.18);
    lowerSpar.rotation.x = -0.62;
    pitchPivot.add(lowerSpar);
  }

  // Sculpted Fuel Tank
  const tankShape = new THREE.Shape();
  tankShape.moveTo(-0.34, 0.0);
  tankShape.quadraticCurveTo(-0.24, 0.24, 0.05, 0.25);
  tankShape.quadraticCurveTo(0.28, 0.24, 0.35, 0.06);
  tankShape.lineTo(0.32, -0.03);
  tankShape.lineTo(-0.3, -0.02);
  tankShape.closePath();
  const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
    depth: 0.27,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 3,
  });
  tankGeo.translate(0, 0, -0.135);
  tankGeo.rotateY(Math.PI / 2);
  const tank = new THREE.Mesh(tankGeo, bodyPaintMat);
  tank.position.set(0, 0.42, -0.12);
  tank.castShadow = true;
  tank.receiveShadow = true;
  pitchPivot.add(tank);

  for (const side of [-1, 1]) {
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.17, 0.36), bodyDarkMat);
    shroud.position.set(side * 0.18, 0.44, -0.26);
    shroud.rotation.x = 0.24;
    shroud.rotation.y = side * 0.12;
    shroud.castShadow = true;
    pitchPivot.add(shroud);
  }

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.015, 14), chromeMat);
  cap.position.set(0, 0.695, -0.16);
  cap.rotation.x = -0.12;
  pitchPivot.add(cap);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.065, 0.38), seatMat);
  saddle.position.set(0, 0.485, 0.28);
  saddle.rotation.x = -0.08;
  saddle.castShadow = true;
  pitchPivot.add(saddle);

  const tailShape = new THREE.Shape();
  tailShape.moveTo(0.0, 0.0);
  tailShape.lineTo(0.48, 0.16);
  tailShape.lineTo(0.56, 0.12);
  tailShape.lineTo(0.32, -0.04);
  tailShape.lineTo(0.0, -0.04);
  tailShape.closePath();
  const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  tailGeo.translate(0, 0, -0.1);
  tailGeo.rotateY(-Math.PI / 2);
  const tail = new THREE.Mesh(tailGeo, bodyPaintMat);
  tail.position.set(0, 0.51, 0.34);
  tail.castShadow = true;
  pitchPivot.add(tail);

  const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.04), brakeLightMat);
  taillight.position.set(0, 0.625, 0.875);
  taillight.rotation.x = -0.18;
  pitchPivot.add(taillight);

  const tidyArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.19, 0.02), matteCarbonMat);
  tidyArm.position.set(0, 0.49, 0.88);
  tidyArm.rotation.x = 0.58;
  pitchPivot.add(tidyArm);

  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.11, 0.012),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 }),
  );
  plate.position.set(0, 0.43, 0.94);
  plate.rotation.x = 0.32;
  pitchPivot.add(plate);

  for (const side of [-1, 1]) {
    const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.024, 0.024), signalAmberMat);
    blinker.position.set(side * 0.125, 0.51, 0.87);
    pitchPivot.add(blinker);
  }

  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.04, -0.22),
    new THREE.Vector3(0.17, -0.05, 0.08),
    new THREE.Vector3(0.2, 0.04, 0.38),
    new THREE.Vector3(0.21, 0.24, 0.72),
  ]);
  const pipeGeo = new THREE.TubeGeometry(pipeCurve, 18, 0.028, 8, false);
  const pipe = new THREE.Mesh(pipeGeo, chromeMat);
  pipe.castShadow = true;
  pitchPivot.add(pipe);

  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.42, 14), exhaustTipMat);
  muffler.position.set(0.215, 0.27, 0.74);
  muffler.rotation.x = 1.1;
  muffler.castShadow = true;
  pitchPivot.add(muffler);

  const mufflerCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.056, 0.055, 14),
    matteCarbonMat,
  );
  mufflerCap.position.set(0.215, 0.355, 0.92);
  mufflerCap.rotation.x = 1.1;
  pitchPivot.add(mufflerCap);

  for (const side of [-1, 1]) {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), chromeMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(side * 0.23, 0.16, 0.22);
    pitchPivot.add(peg);
  }

  // --- STEERING PIVOT (ground-anchored above front axle) ---
  const steeringPivot = new THREE.Group();
  steeringPivot.position.set(0, 0, -halfWB);
  pitchPivot.add(steeringPivot);

  const frontWheelSpin = createSpokedWheel(
    R,
    0.068,
    rimMat,
    tireMat,
    discMat,
    frameSteelMat,
    rimAccentMat,
    true,
  );
  steeringPivot.add(frontWheelSpin);

  for (const side of [-1, 1]) {
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.09, 0.065), caliperMat);
    caliper.position.set(side * 0.075, 0.05, 0.19);
    caliper.rotation.x = -0.35;
    steeringPivot.add(caliper);

    const forkLower = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.38, 10), chromeMat);
    forkLower.position.set(side * 0.11, 0.17, 0.065);
    forkLower.rotation.x = -0.37;
    steeringPivot.add(forkLower);
  }

  // Upper fork/triple-clamp/cockpit slides down visibly when front brake compresses suspension!
  const forkSlideGroup = new THREE.Group();
  steeringPivot.add(forkSlideGroup);

  for (const side of [-1, 1]) {
    const forkUpper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.025, 0.44, 12),
      forkGoldMat,
    );
    forkUpper.position.set(side * 0.11, 0.44, 0.17);
    forkUpper.rotation.x = -0.37;
    forkUpper.castShadow = true;
    forkSlideGroup.add(forkUpper);
  }

  for (const [y, z] of [
    [0.54, 0.21],
    [0.67, 0.26],
  ]) {
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.028, 0.09), bodyDarkMat);
    clamp.position.set(0, y, z);
    forkSlideGroup.add(clamp);
  }

  // Front mudguard fender arching over top of tire
  const fenderGeo = new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.145, 14, 1, true, -0.75, 1.5);
  fenderGeo.rotateZ(Math.PI / 2);
  fenderGeo.rotateX(-Math.PI * 0.5);
  const fender = new THREE.Mesh(fenderGeo, bodyPaintMat);
  fender.rotation.x = 0.12;
  steeringPivot.add(fender);

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.72, 10), matteCarbonMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.72, 0.27);
  forkSlideGroup.add(bar);

  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.125, 10), seatMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(side * 0.31, 0.72, 0.275);
    forkSlideGroup.add(grip);

    const mirrorStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.16, 6),
      matteCarbonMat,
    );
    mirrorStem.position.set(side * 0.26, 0.8, 0.26);
    mirrorStem.rotation.z = side * -0.45;
    forkSlideGroup.add(mirrorStem);

    const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.025), bodyDarkMat);
    mirrorHead.position.set(side * 0.32, 0.86, 0.255);
    mirrorHead.rotation.y = side * 0.22;
    forkSlideGroup.add(mirrorHead);
  }

  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.08, 0.02),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    }),
  );
  dash.position.set(0, 0.71, 0.17);
  dash.rotation.x = -0.65;
  forkSlideGroup.add(dash);

  const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.22), bodyDarkMat);
  cowl.position.set(0, 0.62, 0.07);
  cowl.rotation.x = 0.28;
  cowl.castShadow = true;
  forkSlideGroup.add(cowl);

  const cowlAccent = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 0.18), bodyPaintMat);
  cowlAccent.position.set(0, 0.72, 0.095);
  cowlAccent.rotation.x = 0.42;
  forkSlideGroup.add(cowlAccent);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.038, 0.02), headlightMat);
    eye.position.set(side * 0.068, 0.6, -0.045);
    eye.rotation.z = side * 0.18;
    eye.rotation.x = 0.24;
    forkSlideGroup.add(eye);
  }

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.2, 0.014), visorMat);
  visor.position.set(0, 0.8, 0.13);
  visor.rotation.x = 0.62;
  forkSlideGroup.add(visor);

  // Anchor point for 1st-person cockpit camera
  const cockpitMount = new THREE.Object3D();
  cockpitMount.position.set(0, 0.94, 0.28);
  pitchPivot.add(cockpitMount);

  // --- STYLIZED RIDER ---
  const riderLeanGroup = new THREE.Group();
  riderLeanGroup.position.set(0, 0.51, 0.22);
  pitchPivot.add(riderLeanGroup);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.22), riderSuitMat);
  pelvis.position.set(0, 0.05, 0.06);
  pelvis.castShadow = true;
  riderLeanGroup.add(pelvis);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.2), riderSuitMat);
  torso.position.set(0, 0.29, -0.07);
  torso.rotation.x = -0.58;
  torso.castShadow = true;
  riderLeanGroup.add(torso);

  const aeroHump = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.09), rimAccentMat);
  aeroHump.position.set(0, 0.36, 0.01);
  aeroHump.rotation.x = -0.58;
  riderLeanGroup.add(aeroHump);

  for (const side of [-1, 1]) {
    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.052, 0.26, 4, 8),
      riderSuitMat,
    );
    upperArm.position.set(side * 0.21, 0.35, -0.2);
    upperArm.rotation.x = 0.92;
    upperArm.rotation.z = side * 0.25;
    upperArm.castShadow = true;
    riderLeanGroup.add(upperArm);

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.042, 0.22, 4, 8),
      riderSuitMat,
    );
    forearm.position.set(side * 0.28, 0.26, -0.37);
    forearm.rotation.x = 1.4;
    forearm.rotation.z = side * -0.15;
    riderLeanGroup.add(forearm);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), rimAccentMat);
    glove.position.set(side * 0.3, 0.22, -0.46);
    riderLeanGroup.add(glove);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.28, 4, 8), riderSuitMat);
    thigh.position.set(side * 0.165, -0.05, -0.04);
    thigh.rotation.x = 1.15;
    thigh.castShadow = true;
    riderLeanGroup.add(thigh);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.26, 4, 8), riderSuitMat);
    shin.position.set(side * 0.19, -0.24, -0.06);
    shin.rotation.x = -0.35;
    riderLeanGroup.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.2), matteCarbonMat);
    boot.position.set(side * 0.215, -0.34, -0.02);
    riderLeanGroup.add(boot);
  }

  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.56, -0.25);
  helmetGroup.rotation.x = 0.25;
  riderLeanGroup.add(helmetGroup);

  const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.142, 16, 14), helmetMat);
  helmetShell.scale.set(0.95, 1.0, 1.12);
  helmetShell.castShadow = true;
  helmetGroup.add(helmetShell);

  const helmetStripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.19, 0.26), bodyPaintMat);
  helmetStripe.position.set(0, 0.055, 0.02);
  helmetStripe.rotation.x = -0.25;
  helmetGroup.add(helmetStripe);

  const helmetVisor = new THREE.Mesh(
    new THREE.SphereGeometry(0.138, 14, 10, -Math.PI * 0.5 - 0.92, 1.84, Math.PI * 0.3, Math.PI * 0.34),
    visorMat,
  );
  helmetVisor.position.set(0, 0.01, -0.02);
  helmetGroup.add(helmetVisor);

  const applyBikeVisuals = (spec: BikeSpec, custom: BikeCustomization) => {
    bodyPaintMat.color.set(custom.primaryColor);
    rimAccentMat.color.set(custom.rimAccentColor);
    forkGoldMat.color.setHex(spec.visual.forkColorHex);
    frameSteelMat.color.setHex(spec.visual.frameColorHex);
    tank.scale.set(1, spec.visual.tankScaleY, 1);
    leanPivot.scale.set(1, 1, spec.visual.bodyScaleZ);
  };

  const applyState = (state: MotorcycleState) => {
    root.position.set(state.x, state.y, state.z);
    root.rotation.y = state.heading;

    leanPivot.rotation.z = state.leanAngle;
    pitchPivot.rotation.x = state.pitchAngle;
    steeringPivot.rotation.y = state.steerAngle;

    // Front suspension fork compression plunge under front braking
    forkSlideGroup.position.y = -state.forkCompression;

    frontWheelSpin.rotation.x = state.wheelAngle;
    rearWheelSpin.rotation.x = state.wheelAngle;

    const speedRatio = Math.min(Math.abs(state.speed) / MOTORCYCLE_CONFIG.maxSpeedMs, 1);
    riderLeanGroup.rotation.z = state.leanAngle * 0.24;
    riderLeanGroup.rotation.x = -speedRatio * 0.12;

    contactShadow.position.x = -Math.sin(state.leanAngle) * 0.18;

    const anyBrake = state.frontBrakeLevel > 0.1 || state.rearBrakeLevel > 0.1;
    brakeLightMat.emissiveIntensity = anyBrake ? 4.2 : 0.95;
  };

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return {
    root,
    contactShadow,
    leanPivot,
    pitchPivot,
    steeringPivot,
    forkSlideGroup,
    frontWheelSpin,
    rearWheelSpin,
    riderLeanGroup,
    cockpitMount,
    applyState,
    applyBikeVisuals,
    dispose,
  };
}
