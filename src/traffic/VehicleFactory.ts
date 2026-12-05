import * as THREE from 'three';

export type VehicleKind =
  | 'auto'
  | 'car'
  | 'cycle'
  | 'bike'
  | 'bus'
  | 'police'
  | 'supercar'
  | 'jeep'
  | 'sportbike'
  | 'truck';

export interface VehiclePhysicsSpec {
  mass: number;
  maxSpeed: number;
  reverseSpeed: number;
  accel: number;
  brakeDecel: number;
  coastDrag: number;
  turnRate: number;
  wheelBase: number;
  wheelRadius: number;
  collisionRadius: number;
  rollFactor: number;
  pitchFactor: number;
  leanIntoTurn: boolean;
  driverSeatOffset: THREE.Vector3;
}

export interface BuiltVehicle {
  kind: VehicleKind;
  displayName: string;
  root: THREE.Group;
  bodyTiltGroup: THREE.Group;
  frontSteerPivots: THREE.Group[];
  spinWheels: THREE.Object3D[];
  steeringWheel?: THREE.Object3D;
  pedalCrank?: THREE.Group;
  spec: VehiclePhysicsSpec;
}

function createCarWheel(radius: number, width: number): THREE.Group {
  const w = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1a1c1e', roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#cfd5dc', roughness: 0.3, metalness: 0.72 });
  const hubMat = new THREE.MeshStandardMaterial({ color: '#2b2e33', roughness: 0.5, metalness: 0.6 });

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 18), tireMat);
  tire.rotation.z = Math.PI * 0.5;
  tire.castShadow = true;

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 14), rimMat);
  rim.rotation.z = Math.PI * 0.5;

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.04, 10), hubMat);
  hub.rotation.z = Math.PI * 0.5;

  // 5 spoke bars so wheel spin is clearly visible
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(width + 0.03, radius * 1.1, 0.035), hubMat);
    spoke.rotation.x = (i * Math.PI) / 5;
    w.add(spoke);
  }

  w.add(tire, rim, hub);
  return w;
}

function createSpokedCycleWheel(radius: number): THREE.Group {
  const w = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1b1d1f', roughness: 0.85 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#d7dce2', roughness: 0.25, metalness: 0.85 });

  const tire = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.025, 0.028, 8, 24), tireMat);
  tire.rotation.y = Math.PI * 0.5;
  tire.castShadow = true;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.045, 0.014, 6, 24), chromeMat);
  rim.rotation.y = Math.PI * 0.5;

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.08, 10), chromeMat);
  hub.rotation.z = Math.PI * 0.5;

  for (let s = 0; s < 6; s++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, (radius - 0.05) * 2, 4), chromeMat);
    spoke.rotation.x = (s * Math.PI) / 6;
    w.add(spoke);
  }

  w.add(tire, rim, hub);
  return w;
}

function createPlateMesh(text: string, bg = '#f2c94c', textColor = '#111111'): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 40;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 160, 40);
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 156, 36);
  ctx.fillStyle = textColor;
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(text, 80, 26);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.14),
    new THREE.MeshBasicMaterial({ map: tex })
  );
}

export function createAutoRickshaw(plateText = 'TS 09 UA'): BuiltVehicle {
  const root = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  root.add(bodyTiltGroup);

  const greenMat = new THREE.MeshStandardMaterial({ color: '#176138', roughness: 0.42, metalness: 0.12 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#f3b710', roughness: 0.38, metalness: 0.1 });
  const canvasMat = new THREE.MeshStandardMaterial({ color: '#1d2022', roughness: 0.88 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#d4d9df', roughness: 0.24, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#9ad1e8',
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.55,
  });
  const seatMat = new THREE.MeshStandardMaterial({ color: '#4a2b1d', roughness: 0.8 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: '#fff6d6',
    emissive: '#ffe08a',
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#d92b2b',
    emissive: '#a61212',
    emissiveIntensity: 0.35,
  });
  const amberMat = new THREE.MeshStandardMaterial({ color: '#f58b1f', emissive: '#b55606', emissiveIntensity: 0.25 });

  // Chassis floorboard & side sills
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.14, 2.3), new THREE.MeshStandardMaterial({ color: '#242629', roughness: 0.85 }));
  floor.position.set(0, 0.34, -0.05);
  floor.castShadow = true;
  bodyTiltGroup.add(floor);

  // Curved Front Cowl (sloped nose)
  const lowerNose = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.52, 0.72), greenMat);
  lowerNose.position.set(0, 0.62, 0.88);
  lowerNose.rotation.x = 0.16;
  lowerNose.castShadow = true;
  bodyTiltGroup.add(lowerNose);

  const upperNose = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.44, 0.42), yellowMat);
  upperNose.position.set(0, 0.96, 0.84);
  upperNose.rotation.x = -0.32;
  upperNose.castShadow = true;
  bodyTiltGroup.add(upperNose);

  // Front mudguard over single front wheel
  const mudguard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12, 1, false, -Math.PI * 0.35, Math.PI * 0.7),
    yellowMat
  );
  mudguard.rotation.z = Math.PI * 0.5;
  mudguard.position.set(0, 0.34, 1.05);
  bodyTiltGroup.add(mudguard);

  // Chrome headlamp + side amber indicators + front plate
  const headBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.14, 14), chromeMat);
  headBezel.rotation.x = Math.PI * 0.5;
  headBezel.position.set(0, 0.78, 1.24);
  const headLens = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 14), lampMat);
  headLens.rotation.x = Math.PI * 0.5;
  headLens.position.set(0, 0.78, 1.25);
  bodyTiltGroup.add(headBezel, headLens);

  for (const sx of [-0.44, 0.44]) {
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.08), amberMat);
    ind.position.set(sx, 0.78, 1.18);
    bodyTiltGroup.add(ind);
  }

  const frontPlate = createPlateMesh(plateText);
  frontPlate.position.set(0, 0.46, 1.25);
  bodyTiltGroup.add(frontPlate);

  // Driver interior dashboard, steerable handlebar, driver seat & passenger bench
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.26), new THREE.MeshStandardMaterial({ color: '#2b2d30' }));
  dash.position.set(0, 0.96, 0.64);
  const handlebarPivot = new THREE.Group();
  handlebarPivot.position.set(0, 1.04, 0.56);
  const stemPost = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.14, 8), chromeMat);
  stemPost.position.y = -0.02;
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.64, 8), chromeMat);
  handlebar.rotation.z = Math.PI * 0.5;
  handlebar.position.y = 0.05;
  for (const gx of [-0.28, 0.28]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.12, 8), canvasMat);
    grip.rotation.z = Math.PI * 0.5;
    grip.position.set(gx, 0.05, -0.01);
    handlebarPivot.add(grip);
  }
  handlebarPivot.add(stemPost, handlebar);
  const driverSeat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.38), seatMat);
  driverSeat.position.set(0, 0.62, 0.18);
  const driverBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.34, 0.1), seatMat);
  driverBack.position.set(0, 0.82, 0.02);
  const passBench = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.16, 0.48), seatMat);
  passBench.position.set(0, 0.64, -0.68);
  const passBack = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.46, 0.12), seatMat);
  passBack.position.set(0, 0.94, -0.94);
  bodyTiltGroup.add(dash, handlebarPivot, driverSeat, driverBack, passBench, passBack);

  // Rear side sheet-metal panels & wheel fenders
  for (const sx of [-0.63, 0.63]) {
    const sideLower = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 1.48), greenMat);
    sideLower.position.set(sx, 0.66, -0.42);
    sideLower.castShadow = true;
    const yellowStripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 1.46), yellowMat);
    yellowStripe.position.set(sx, 0.88, -0.42);
    bodyTiltGroup.add(sideLower, yellowStripe);

    // Side roll-cage frame & mirror
    const aPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.84, 8), chromeMat);
    aPillar.position.set(sx * 0.84, 1.42, 0.62);
    aPillar.rotation.x = -0.22;
    const bPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.84, 8), chromeMat);
    bPillar.position.set(sx * 0.96, 1.38, -0.15);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.04), chromeMat);
    mirror.position.set(sx * 0.98, 1.24, 0.72);
    bodyTiltGroup.add(aPillar, bPillar, mirror);
  }

  // Framed glass windshield + wiper
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.62, 0.04), glassMat);
  windshield.position.set(0, 1.38, 0.64);
  windshield.rotation.x = -0.22;
  const wsTopFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.08), yellowMat);
  wsTopFrame.position.set(0, 1.7, 0.56);
  bodyTiltGroup.add(windshield, wsTopFrame);

  // Rear engine panel, louvers, taillights & license plate
  const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.62, 0.14), greenMat);
  rearPanel.position.set(0, 0.68, -1.14);
  rearPanel.castShadow = true;
  const rearTrim = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.14, 0.15), yellowMat);
  rearTrim.position.set(0, 0.92, -1.14);
  const rearGrille = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.06), new THREE.MeshStandardMaterial({ color: '#1b1d1e' }));
  rearGrille.position.set(0, 0.54, -1.21);
  const rearPlate = createPlateMesh(plateText);
  rearPlate.rotation.y = Math.PI;
  rearPlate.position.set(0, 0.74, -1.22);
  bodyTiltGroup.add(rearPanel, rearTrim, rearGrille, rearPlate);

  for (const tx of [-0.5, 0.5]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.06), tailMat);
    tl.position.set(tx, 0.76, -1.22);
    bodyTiltGroup.add(tl);
  }

  // Pleated black canvas roof & rear curtain
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 1.85), canvasMat);
  roof.position.set(0, 1.78, -0.25);
  roof.castShadow = true;
  const rearCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.82, 0.62), canvasMat);
  rearCurtain.position.set(0, 1.36, -0.88);
  rearCurtain.castShadow = true;
  bodyTiltGroup.add(roof, rearCurtain);

  // 3 Wheels (front steerable + 2 rear)
  const frontSteerPivot = new THREE.Group();
  frontSteerPivot.position.set(0, 0.26, 1.05);
  const frontWheel = createCarWheel(0.26, 0.16);
  frontSteerPivot.add(frontWheel);
  root.add(frontSteerPivot);

  const rearLeft = createCarWheel(0.27, 0.18);
  rearLeft.position.set(-0.62, 0.27, -0.78);
  const rearRight = createCarWheel(0.27, 0.18);
  rearRight.position.set(0.62, 0.27, -0.78);
  root.add(rearLeft, rearRight);

  return {
    kind: 'auto',
    displayName: 'Hyderabad Auto-Rickshaw',
    root,
    bodyTiltGroup,
    frontSteerPivots: [frontSteerPivot],
    spinWheels: [frontWheel, rearLeft, rearRight],
    steeringWheel: handlebarPivot,
    spec: {
      mass: 450,
      maxSpeed: 16.5,
      reverseSpeed: 6.0,
      accel: 11.5,
      brakeDecel: 22.0,
      coastDrag: 4.2,
      turnRate: 2.35,
      wheelBase: 1.83,
      wheelRadius: 0.27,
      collisionRadius: 1.2,
      rollFactor: 0.11,
      pitchFactor: 0.05,
      leanIntoTurn: false,
      driverSeatOffset: new THREE.Vector3(0, 0.56, 0.22),
    },
  };
}

export function createSedanCar(bodyColor = '#d8dde3', plateText = 'TS 09 E'): BuiltVehicle {
  const root = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  root.add(bodyTiltGroup);

  const paintMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.28, metalness: 0.42 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#1f2226', roughness: 0.65 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#dde2e7', roughness: 0.22, metalness: 0.88 });
  const interiorMat = new THREE.MeshStandardMaterial({ color: '#2b241f', roughness: 0.82 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#6b9ab0',
    roughness: 0.12,
    metalness: 0.2,
    transparent: true,
    opacity: 0.36,
  });
  const headMat = new THREE.MeshStandardMaterial({ color: '#fff9e6', emissive: '#ffebb0', emissiveIntensity: 0.4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#d42424', emissive: '#941111', emissiveIntensity: 0.35 });

  // Lower main body tub (hollowed cabin look with interior seats & dashboard)
  const frontBody = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.56, 1.35), paintMat);
  frontBody.position.set(0, 0.62, 1.35);
  frontBody.castShadow = true;
  frontBody.receiveShadow = true;

  const rearBody = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.56, 1.1), paintMat);
  rearBody.position.set(0, 0.62, -1.48);
  rearBody.castShadow = true;
  rearBody.receiveShadow = true;

  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.14, 1.65), trimMat);
  cabinFloor.position.set(0, 0.39, -0.1);
  bodyTiltGroup.add(frontBody, rearBody, cabinFloor);

  // Side doors
  for (const sx of [-0.84, 0.84]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.54, 1.65), paintMat);
    door.position.set(sx, 0.63, -0.1);
    door.castShadow = true;
    bodyTiltGroup.add(door);
  }

  // Interior Dashboard, Front Seats, Rear Bench & Steering Wheel
  const dashboard = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.26, 0.32), trimMat);
  dashboard.position.set(0, 0.82, 0.58);
  const driverSeat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.46), interiorMat);
  driverSeat.position.set(-0.36, 0.52, -0.02);
  const driverBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.12), interiorMat);
  driverBack.position.set(-0.36, 0.82, -0.22);
  driverBack.rotation.x = -0.14;
  const passSeat = driverSeat.clone();
  passSeat.position.x = 0.36;
  const passBack = driverBack.clone();
  passBack.position.x = 0.36;
  const rearSeat = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.16, 0.46), interiorMat);
  rearSeat.position.set(0, 0.54, -0.68);
  bodyTiltGroup.add(dashboard, driverSeat, driverBack, passSeat, passBack, rearSeat);

  // Steerable Steering Wheel (right-hand or left-hand drive; driver at x = -0.36)
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.36, 0.94, 0.4);
  steeringWheel.rotation.x = -0.45;
  const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 18), trimMat);
  const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), chromeMat);
  swHub.rotation.x = Math.PI * 0.5;
  const swSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.024, 0.02), trimMat);
  steeringWheel.add(swRim, swHub, swSpoke);
  bodyTiltGroup.add(steeringWheel);

  // Sculpted sloped hood & trunk deck
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.14, 1.15), paintMat);
  hood.position.set(0, 0.9, 1.38);
  hood.rotation.x = 0.08;
  hood.castShadow = true;
  bodyTiltGroup.add(hood);

  // Front & rear bumpers
  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.24, 0.22), trimMat);
  fBumper.position.set(0, 0.44, 2.02);
  const rBumper = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.24, 0.22), trimMat);
  rBumper.position.set(0, 0.44, -2.02);
  bodyTiltGroup.add(fBumper, rBumper);

  // Chrome radiator grille + emblem + headlights
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 0.08), chromeMat);
  grille.position.set(0, 0.68, 2.04);
  const grilleInner = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.16, 0.1), trimMat);
  grilleInner.position.set(0, 0.68, 2.04);
  bodyTiltGroup.add(grille, grilleInner);

  for (const lx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), headMat);
    hl.position.set(lx, 0.72, 2.03);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), tailMat);
    tl.position.set(lx, 0.74, -2.03);
    bodyTiltGroup.add(hl, tl);
  }

  const fPlate = createPlateMesh(plateText, '#f5f5f5');
  fPlate.position.set(0, 0.45, 2.14);
  const rPlate = createPlateMesh(plateText, '#f5f5f5');
  rPlate.rotation.y = Math.PI;
  rPlate.position.set(0, 0.62, -2.05);
  bodyTiltGroup.add(fPlate, rPlate);

  // Cabin greenhouse: roof + raked windshield + rear glass + slim window pillars
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.09, 1.72), paintMat);
  roof.position.set(0, 1.44, -0.14);
  roof.castShadow = true;
  bodyTiltGroup.add(roof);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.66, 0.04), glassMat);
  windshield.position.set(0, 1.16, 0.84);
  windshield.rotation.x = -0.78;
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.62, 0.04), glassMat);
  rearGlass.position.set(0, 1.16, -1.14);
  rearGlass.rotation.x = 0.82;
  bodyTiltGroup.add(windshield, rearGlass);

  // Side window glass panes (thin so interior driver is clearly visible)
  for (const sx of [-0.77, 0.77]) {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.48, 1.62), glassMat);
    sideWin.position.set(sx, 1.16, -0.14);
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.66, 0.06), paintMat);
    aPillar.position.set(sx * 0.96, 1.16, 0.84);
    aPillar.rotation.x = -0.78;
    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.08), paintMat);
    cPillar.position.set(sx * 0.96, 1.16, -1.14);
    cPillar.rotation.x = 0.82;
    bodyTiltGroup.add(sideWin, aPillar, cPillar);
  }

  for (const sx of [-0.77, 0.77]) {
    // B-pillar & side mirrors & door handles
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.12), trimMat);
    bPillar.position.set(sx, 1.16, -0.1);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.12), paintMat);
    mirror.position.set(sx + Math.sign(sx) * 0.12, 0.96, 0.62);
    const handle1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.16), chromeMat);
    handle1.position.set(sx + Math.sign(sx) * 0.13, 0.78, 0.12);
    const handle2 = handle1.clone();
    handle2.position.z = -0.68;
    bodyTiltGroup.add(bPillar, mirror, handle1, handle2);
  }

  // Wheel arch trim flares
  for (const [wx, wz] of [
    [-0.86, 1.24],
    [0.86, 1.24],
    [-0.86, -1.24],
    [0.86, -1.24],
  ]) {
    const flare = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.72), trimMat);
    flare.position.set(wx, 0.62, wz);
    bodyTiltGroup.add(flare);
  }

  // Exhaust tip
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.24, 8), chromeMat);
  exhaust.rotation.x = Math.PI * 0.5;
  exhaust.position.set(-0.52, 0.28, -2.06);
  bodyTiltGroup.add(exhaust);

  // 4 Wheels (front pair steerable)
  const flPivot = new THREE.Group();
  flPivot.position.set(-0.84, 0.33, 1.24);
  const flWheel = createCarWheel(0.33, 0.22);
  flPivot.add(flWheel);

  const frPivot = new THREE.Group();
  frPivot.position.set(0.84, 0.33, 1.24);
  const frWheel = createCarWheel(0.33, 0.22);
  frPivot.add(frWheel);

  const rlWheel = createCarWheel(0.33, 0.22);
  rlWheel.position.set(-0.84, 0.33, -1.24);
  const rrWheel = createCarWheel(0.33, 0.22);
  rrWheel.position.set(0.84, 0.33, -1.24);

  root.add(flPivot, frPivot, rlWheel, rrWheel);

  return {
    kind: 'car',
    displayName: 'City Sedan',
    root,
    bodyTiltGroup,
    frontSteerPivots: [flPivot, frPivot],
    spinWheels: [flWheel, frWheel, rlWheel, rrWheel],
    steeringWheel,
    spec: {
      mass: 1250,
      maxSpeed: 23.0,
      reverseSpeed: 8.0,
      accel: 13.5,
      brakeDecel: 26.0,
      coastDrag: 3.4,
      turnRate: 1.85,
      wheelBase: 2.48,
      wheelRadius: 0.33,
      collisionRadius: 1.55,
      rollFactor: 0.065,
      pitchFactor: 0.04,
      leanIntoTurn: false,
      driverSeatOffset: new THREE.Vector3(-0.36, 0.56, -0.02),
    },
  };
}

export function createBicycle(frameColor = '#9b2226'): BuiltVehicle {
  const root = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  root.add(bodyTiltGroup);

  const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.35, metalness: 0.45 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#d5dbe0', roughness: 0.22, metalness: 0.86 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.78 });
  const fenderMat = new THREE.MeshStandardMaterial({ color: '#1b1d1e', roughness: 0.65 });

  const addTube = (
    parent: THREE.Object3D,
    p1: [number, number, number],
    p2: [number, number, number],
    radius: number,
    mat: THREE.Material
  ) => {
    const a = new THREE.Vector3(...p1);
    const b = new THREE.Vector3(...p2);
    const len = a.distanceTo(b);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), mat);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    mesh.castShadow = true;
    parent.add(mesh);
  };

  // Classic Roadster Diamond Frame (rear axle at z=-0.56, y=0.36; front axle at z=0.56, y=0.36)
  // Bottom bracket at (0, 0.32, -0.06), seat cluster at (0, 0.84, -0.22), head tube at (0, 0.84..0.68, 0.42..0.46)
  addTube(bodyTiltGroup, [0, 0.32, -0.06], [0, 0.86, -0.22], 0.022, frameMat); // seat tube
  addTube(bodyTiltGroup, [0, 0.84, -0.21], [0, 0.84, 0.41], 0.02, frameMat); // top tube
  addTube(bodyTiltGroup, [0, 0.32, -0.06], [0, 0.72, 0.44], 0.022, frameMat); // down tube
  addTube(bodyTiltGroup, [0, 0.68, 0.45], [0, 0.88, 0.39], 0.025, frameMat); // head tube

  // Rear stays (left & right)
  for (const sx of [-0.05, 0.05]) {
    addTube(bodyTiltGroup, [0, 0.32, -0.06], [sx, 0.36, -0.56], 0.013, frameMat);
    addTube(bodyTiltGroup, [0, 0.82, -0.21], [sx, 0.36, -0.56], 0.012, frameMat);
  }

  // Leather saddle + post
  addTube(bodyTiltGroup, [0, 0.84, -0.22], [0, 0.96, -0.25], 0.015, chromeMat);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.26), leatherMat);
  saddle.position.set(0, 0.98, -0.26);
  saddle.castShadow = true;
  bodyTiltGroup.add(saddle);

  // Rear luggage rack
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.38), fenderMat);
  rack.position.set(0, 0.76, -0.52);
  addTube(bodyTiltGroup, [-0.07, 0.36, -0.56], [-0.07, 0.76, -0.64], 0.009, fenderMat);
  addTube(bodyTiltGroup, [0.07, 0.36, -0.56], [0.07, 0.76, -0.64], 0.009, fenderMat);
  bodyTiltGroup.add(rack);

  // Rear mudguard & rear wheel
  const rearFender = new THREE.Mesh(
    new THREE.TorusGeometry(0.39, 0.024, 6, 16, Math.PI * 0.9),
    fenderMat
  );
  rearFender.rotation.y = Math.PI * 0.5;
  rearFender.rotation.z = 0.2;
  rearFender.position.set(0, 0.36, -0.56);
  bodyTiltGroup.add(rearFender);

  const rearWheel = createSpokedCycleWheel(0.36);
  rearWheel.position.set(0, 0.36, -0.56);
  bodyTiltGroup.add(rearWheel);

  // Pedal crankset
  const pedalCrank = new THREE.Group();
  pedalCrank.position.set(0, 0.32, -0.06);
  const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.015, 16), chromeMat);
  chainring.rotation.z = Math.PI * 0.5;
  chainring.position.x = 0.05;
  pedalCrank.add(chainring);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.16, 0.025), chromeMat);
    arm.position.set(side * 0.075, side * 0.07, 0);
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.022, 0.06), fenderMat);
    pedal.position.set(side * 0.11, side * 0.15, 0);
    pedalCrank.add(arm, pedal);
  }
  bodyTiltGroup.add(pedalCrank);

  // Steerable Front Fork + Swept Handlebars + Bell + Headlamp + Front Wheel
  const frontSteerPivot = new THREE.Group();
  frontSteerPivot.position.set(0, 0.36, 0.56);

  // Fork blades relative to front axle (0,0,0) up to head tube (0, 0.48, -0.15)
  for (const sx of [-0.045, 0.045]) {
    addTube(frontSteerPivot, [sx, 0, 0], [0, 0.34, -0.11], 0.013, frameMat);
  }
  addTube(frontSteerPivot, [0, 0.34, -0.11], [0, 0.64, -0.18], 0.016, chromeMat); // stem

  // Swept handlebars + grips + bell + front lamp
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.54, 8), chromeMat);
  bar.rotation.z = Math.PI * 0.5;
  bar.position.set(0, 0.64, -0.18);
  frontSteerPivot.add(bar);

  for (const gx of [-0.25, 0.25]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), leatherMat);
    grip.rotation.z = Math.PI * 0.5;
    grip.position.set(gx, 0.64, -0.2);
    frontSteerPivot.add(grip);
  }
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), chromeMat);
  bell.position.set(0.14, 0.67, -0.17);
  const headlamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.045, 0.08, 10),
    new THREE.MeshStandardMaterial({ color: '#fff4cf', emissive: '#ffe07d', emissiveIntensity: 0.4 })
  );
  headlamp.rotation.x = Math.PI * 0.5;
  headlamp.position.set(0, 0.44, -0.05);
  frontSteerPivot.add(bell, headlamp);

  const frontWheel = createSpokedCycleWheel(0.36);
  frontSteerPivot.add(frontWheel);
  bodyTiltGroup.add(frontSteerPivot);

  return {
    kind: 'cycle',
    displayName: 'Classic Indian Bicycle',
    root,
    bodyTiltGroup,
    frontSteerPivots: [frontSteerPivot],
    spinWheels: [frontWheel, rearWheel],
    pedalCrank,
    spec: {
      mass: 95,
      maxSpeed: 11.2,
      reverseSpeed: 2.8,
      accel: 9.0,
      brakeDecel: 18.0,
      coastDrag: 2.2,
      turnRate: 2.7,
      wheelBase: 1.12,
      wheelRadius: 0.36,
      collisionRadius: 0.62,
      rollFactor: 0.24,
      pitchFactor: 0.03,
      leanIntoTurn: true,
      driverSeatOffset: new THREE.Vector3(0, 0.96, -0.24),
    },
  };
}

export function createMotorbike(tankColor = '#8f1d22', plateText = 'TS 09 BK'): BuiltVehicle {
  const root = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  root.add(bodyTiltGroup);

  const paintMat = new THREE.MeshStandardMaterial({ color: tankColor, roughness: 0.3, metalness: 0.48 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#212428', roughness: 0.65, metalness: 0.4 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#d7dce2', roughness: 0.22, metalness: 0.85 });
  const seatMat = new THREE.MeshStandardMaterial({ color: '#262220', roughness: 0.8 });
  const headMat = new THREE.MeshStandardMaterial({ color: '#fff8de', emissive: '#ffdf88', emissiveIntensity: 0.45 });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#d92626', emissive: '#941212', emissiveIntensity: 0.4 });

  // Engine block & frame cradle
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.44), frameMat);
  engine.position.set(0, 0.42, 0.04);
  engine.castShadow = true;
  const crankcase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.32, 12), chromeMat);
  crankcase.rotation.z = Math.PI * 0.5;
  crankcase.position.set(0, 0.35, 0.0);
  bodyTiltGroup.add(engine, crankcase);

  // Sculpted fuel tank & long leather seat
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.54), paintMat);
  tank.position.set(0, 0.8, 0.22);
  tank.rotation.x = 0.12;
  tank.castShadow = true;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.72), seatMat);
  seat.position.set(0, 0.74, -0.32);
  seat.castShadow = true;
  const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.32), paintMat);
  tailCowl.position.set(0, 0.78, -0.74);
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.06), tailMat);
  tailLight.position.set(0, 0.76, -0.92);
  const rearPlate = createPlateMesh(plateText, '#f5f5f5');
  rearPlate.rotation.y = Math.PI;
  rearPlate.scale.setScalar(0.65);
  rearPlate.position.set(0, 0.62, -0.92);
  bodyTiltGroup.add(tank, seat, tailCowl, tailLight, rearPlate);

  // Chrome exhaust pipe along right side
  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.92, 10), chromeMat);
  muffler.rotation.x = Math.PI * 0.5;
  muffler.position.set(0.2, 0.34, -0.32);
  bodyTiltGroup.add(muffler);

  // Rear wheel
  const rearWheel = createCarWheel(0.31, 0.14);
  rearWheel.position.set(0, 0.31, -0.68);
  bodyTiltGroup.add(rearWheel);

  // Steerable Front Fork, Cowl, Headlamp, Mirrors & Front Wheel
  const frontSteerPivot = new THREE.Group();
  frontSteerPivot.position.set(0, 0.31, 0.68);

  for (const fx of [-0.09, 0.09]) {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.68, 8), chromeMat);
    fork.position.set(fx, 0.32, -0.09);
    fork.rotation.x = 0.28;
    frontSteerPivot.add(fork);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), chromeMat);
  bar.rotation.z = Math.PI * 0.5;
  bar.position.set(0, 0.68, -0.16);
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.22), paintMat);
  cowl.position.set(0, 0.54, -0.02);
  const headlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.08, 12), headMat);
  headlamp.rotation.x = Math.PI * 0.5;
  headlamp.position.set(0, 0.54, 0.09);
  const fender = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 0.16, 12, 1, false, -Math.PI * 0.35, Math.PI * 0.7),
    paintMat
  );
  fender.rotation.z = Math.PI * 0.5;
  fender.position.set(0, 0.02, 0);

  const frontWheel = createCarWheel(0.31, 0.12);
  frontSteerPivot.add(bar, cowl, headlamp, fender, frontWheel);
  bodyTiltGroup.add(frontSteerPivot);

  return {
    kind: 'bike',
    displayName: 'Hyderabadi Motorbike',
    root,
    bodyTiltGroup,
    frontSteerPivots: [frontSteerPivot],
    spinWheels: [frontWheel, rearWheel],
    spec: {
      mass: 165,
      maxSpeed: 21.5,
      reverseSpeed: 3.5,
      accel: 14.5,
      brakeDecel: 24.0,
      coastDrag: 2.8,
      turnRate: 2.55,
      wheelBase: 1.36,
      wheelRadius: 0.31,
      collisionRadius: 0.85,
      rollFactor: 0.28,
      pitchFactor: 0.045,
      leanIntoTurn: true,
      driverSeatOffset: new THREE.Vector3(0, 0.76, -0.24),
    },
  };
}

export function createCityBus(plateText = 'TS 09 Z'): BuiltVehicle {
  const root = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  root.add(bodyTiltGroup);

  const redMat = new THREE.MeshStandardMaterial({ color: '#b8292f', roughness: 0.38, metalness: 0.18 });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#f1e7d2', roughness: 0.45 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#22252a', roughness: 0.75 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#4e798f',
    roughness: 0.14,
    transparent: true,
    opacity: 0.42,
  });
  const headMat = new THREE.MeshStandardMaterial({ color: '#fff8df', emissive: '#ffdf91', emissiveIntensity: 0.45 });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#d42424', emissive: '#961212', emissiveIntensity: 0.35 });

  // Lower skirt (TSRTC Red) + Upper Window Deck (Cream)
  const lowerSkirt = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.05, 7.6), redMat);
  lowerSkirt.position.set(0, 0.94, 0);
  lowerSkirt.castShadow = true;
  lowerSkirt.receiveShadow = true;

  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(2.32, 1.18, 7.45), creamMat);
  upperDeck.position.set(0, 2.05, 0);
  upperDeck.castShadow = true;

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.18, 7.55), creamMat);
  roof.position.set(0, 2.7, 0);
  roof.castShadow = true;

  // Front & Rear windshields + side window strips
  const fGlass = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.96, 0.08), glassMat);
  fGlass.position.set(0, 2.0, 3.74);
  const rGlass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 0.08), glassMat);
  rGlass.position.set(0, 2.0, -3.74);
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.82, 6.4), glassMat);
  sideGlass.position.set(0, 2.04, -0.1);

  // Destination LED Board ("CHARMINAR - KOTI")
  const board = createPlateMesh('CHARMINAR-KOTI', '#141517', '#ffaa2b');
  board.scale.set(3.2, 1.7, 1);
  board.position.set(0, 2.54, 3.78);
  // Make text readable on dark background by adding subtle border strip
  const fPlate = createPlateMesh(plateText, '#f2c94c');
  fPlate.position.set(0, 0.62, 3.82);
  const rPlate = createPlateMesh(plateText, '#f2c94c');
  rPlate.rotation.y = Math.PI;
  rPlate.position.set(0, 0.68, -3.82);

  // Bumpers & lights
  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 0.24), trimMat);
  fBumper.position.set(0, 0.48, 3.82);
  const rBumper = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 0.24), trimMat);
  rBumper.position.set(0, 0.48, -3.82);

  for (const lx of [-0.88, 0.88]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), headMat);
    hl.position.set(lx, 0.78, 3.81);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), tailMat);
    tl.position.set(lx, 0.84, -3.81);
    bodyTiltGroup.add(hl, tl);
  }

  bodyTiltGroup.add(lowerSkirt, upperDeck, roof, fGlass, rGlass, sideGlass, board, fPlate, rPlate, fBumper, rBumper);

  // 4 Heavy Bus Wheels
  const flPivot = new THREE.Group();
  flPivot.position.set(-1.08, 0.46, 2.35);
  const fl = createCarWheel(0.46, 0.28);
  flPivot.add(fl);

  const frPivot = new THREE.Group();
  frPivot.position.set(1.08, 0.46, 2.35);
  const fr = createCarWheel(0.46, 0.28);
  frPivot.add(fr);

  const rl = createCarWheel(0.46, 0.32);
  rl.position.set(-1.08, 0.46, -2.25);
  const rr = createCarWheel(0.46, 0.32);
  rr.position.set(1.08, 0.46, -2.25);

  root.add(flPivot, frPivot, rl, rr);

  return {
    kind: 'bus',
    displayName: 'TSRTC City Bus',
    root,
    bodyTiltGroup,
    frontSteerPivots: [flPivot, frPivot],
    spinWheels: [fl, fr, rl, rr],
    spec: {
      mass: 5200,
      maxSpeed: 15.5,
      reverseSpeed: 5.0,
      accel: 7.5,
      brakeDecel: 18.0,
      coastDrag: 2.8,
      turnRate: 1.45,
      wheelBase: 4.6,
      wheelRadius: 0.46,
      collisionRadius: 2.35,
      rollFactor: 0.05,
      pitchFactor: 0.03,
      leanIntoTurn: false,
      driverSeatOffset: new THREE.Vector3(-0.72, 1.15, 2.85),
    },
  };
}

export function createPolicePatrolCar(): {
  vehicle: BuiltVehicle;
  redBeacon: THREE.Mesh;
  blueBeacon: THREE.Mesh;
} {
  const vehicle = createSedanCar('#f2f4f7', 'HYD POLICE');
  const blueStripeMat = new THREE.MeshStandardMaterial({ color: '#1b3f7a', roughness: 0.35 });
  const bullbarMat = new THREE.MeshStandardMaterial({ color: '#1c1f24', roughness: 0.4, metalness: 0.75 });
  const redMat = new THREE.MeshStandardMaterial({
    color: '#ff2b2b',
    emissive: '#ff1a1a',
    emissiveIntensity: 1.4,
  });
  const blueMat = new THREE.MeshStandardMaterial({
    color: '#2b7bff',
    emissive: '#1a6aff',
    emissiveIntensity: 0.2,
  });

  // Police side stripe, cyan aura strip & armored front bullbar
  for (const sx of [-0.9, 0.9]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 3.6), blueStripeMat);
    stripe.position.set(sx, 0.66, 0);
    vehicle.bodyTiltGroup.add(stripe);
  }
  const bullbar = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.34, 0.16), bullbarMat);
  bullbar.position.set(0, 0.56, 2.08);
  const roofBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.08, 0.22),
    new THREE.MeshStandardMaterial({ color: '#222428' })
  );
  roofBar.position.set(0, 1.52, -0.1);
  const redBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.2), redMat);
  redBeacon.position.set(-0.26, 1.58, -0.1);
  const blueBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.2), blueMat);
  blueBeacon.position.set(0.26, 1.58, -0.1);
  vehicle.bodyTiltGroup.add(bullbar, roofBar, redBeacon, blueBeacon);

  vehicle.kind = 'police';
  vehicle.displayName = 'Hyderabad Police Interceptor';
  vehicle.spec.mass = 3200;
  vehicle.spec.maxSpeed = 34.0;
  vehicle.spec.accel = 18.0;
  vehicle.spec.brakeDecel = 28.0;
  vehicle.spec.turnRate = 2.35;

  return { vehicle, redBeacon, blueBeacon };
}

export function createSupercar(color = '#f05a1a', plateText = 'TS 09 GT'): BuiltVehicle {
  const root = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  root.add(bodyTiltGroup);

  const paintMat = new THREE.MeshStandardMaterial({ color, roughness: 0.18, metalness: 0.55 });
  const carbonMat = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.45, metalness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#192a38',
    roughness: 0.1,
    metalness: 0.35,
    transparent: true,
    opacity: 0.72,
  });
  const headMat = new THREE.MeshStandardMaterial({ color: '#eef9ff', emissive: '#9ee6ff', emissiveIntensity: 0.85 });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#ff2424', emissive: '#d11212', emissiveIntensity: 0.75 });

  // Wide low-slung wedge body
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.46, 4.25), paintMat);
  chassis.position.set(0, 0.48, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;

  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.08, 0.45), carbonMat);
  frontSplitter.position.set(0, 0.26, 2.02);

  // Twin racing stripes
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 4.18), carbonMat);
  stripe.position.set(0, 0.49, 0.01);

  // Teardrop canopy cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.42, 1.85), glassMat);
  cabin.position.set(0, 0.86, -0.18);
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 1.45), paintMat);
  roofCap.position.set(0, 1.09, -0.22);

  // Rear GT Wing Spoiler & pylons
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.06, 0.36), carbonMat);
  wing.position.set(0, 1.04, -1.92);
  for (const px of [-0.55, 0.55]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.22), carbonMat);
    pylon.position.set(px, 0.86, -1.9);
    bodyTiltGroup.add(pylon);
  }

  for (const lx of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.08), headMat);
    hl.position.set(lx, 0.5, 2.13);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.08), tailMat);
    tl.position.set(lx, 0.54, -2.13);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 8), carbonMat);
    exhaust.rotation.x = Math.PI * 0.5;
    exhaust.position.set(lx * 0.5, 0.3, -2.14);
    bodyTiltGroup.add(hl, tl, exhaust);
  }

  const fPlate = createPlateMesh(plateText, '#ffffff', '#111');
  fPlate.position.set(0, 0.36, 2.15);
  const rPlate = createPlateMesh(plateText, '#ffffff', '#111');
  rPlate.rotation.y = Math.PI;
  rPlate.position.set(0, 0.42, -2.15);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 14), carbonMat);
  steeringWheel.position.set(-0.34, 0.72, 0.42);
  steeringWheel.rotation.x = 0.35;

  bodyTiltGroup.add(chassis, frontSplitter, stripe, cabin, roofCap, wing, fPlate, rPlate, steeringWheel);

  const flPivot = new THREE.Group();
  flPivot.position.set(-0.92, 0.33, 1.32);
  const fl = createCarWheel(0.33, 0.26);
  flPivot.add(fl);

  const frPivot = new THREE.Group();
  frPivot.position.set(0.92, 0.33, 1.32);
  const fr = createCarWheel(0.33, 0.26);
  frPivot.add(fr);

  const rl = createCarWheel(0.34, 0.28);
  rl.position.set(-0.92, 0.34, -1.32);
  const rr = createCarWheel(0.34, 0.28);
  rr.position.set(0.92, 0.34, -1.32);

  root.add(flPivot, frPivot, rl, rr);

  return {
    kind: 'supercar',
    displayName: 'Deccan GT Supercar',
    root,
    bodyTiltGroup,
    frontSteerPivots: [flPivot, frPivot],
    spinWheels: [fl, fr, rl, rr],
    steeringWheel,
    spec: {
      mass: 1380,
      maxSpeed: 37.5,
      reverseSpeed: 9.0,
      accel: 19.5,
      brakeDecel: 28.0,
      coastDrag: 2.2,
      turnRate: 2.35,
      wheelBase: 2.64,
      wheelRadius: 0.33,
      collisionRadius: 1.5,
      rollFactor: 0.08,
      pitchFactor: 0.035,
      leanIntoTurn: false,
      driverSeatOffset: new THREE.Vector3(-0.34, 0.52, -0.1),
    },
  };
}

export function createOffroadJeep(color = '#244732', plateText = 'TS 09 4X4'): BuiltVehicle {
  const root = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  root.add(bodyTiltGroup);

  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.18 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.8 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#7ea2b8', roughness: 0.15, transparent: true, opacity: 0.5 });
  const headMat = new THREE.MeshStandardMaterial({ color: '#fff7dd', emissive: '#ffdf88', emissiveIntensity: 0.65 });

  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.72, 3.85), bodyMat);
  lowerBody.position.set(0, 0.84, 0);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.68, 2.25), trimMat);
  cabin.position.set(0, 1.5, -0.45);
  cabin.castShadow = true;

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.56, 0.08), glassMat);
  windshield.position.set(0, 1.48, 0.68);
  windshield.rotation.x = -0.12;

  const bullbar = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.35, 0.18), trimMat);
  bullbar.position.set(0, 0.72, 1.98);

  // Spare tire on rear door
  const spare = createCarWheel(0.39, 0.24);
  spare.rotation.y = Math.PI * 0.5;
  spare.position.set(0, 0.96, -2.02);

  // Roof light bar
  const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.8), trimMat);
  roofRack.position.set(0, 1.88, -0.45);
  for (const lx of [-0.55, 0, 0.55]) {
    const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 10), headMat);
    fog.rotation.x = Math.PI * 0.5;
    fog.position.set(lx, 1.96, 0.44);
    bodyTiltGroup.add(fog);
  }
  for (const lx of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10), headMat);
    hl.rotation.x = Math.PI * 0.5;
    hl.position.set(lx, 0.88, 1.94);
    bodyTiltGroup.add(hl);
  }

  const fPlate = createPlateMesh(plateText, '#f2c94c');
  fPlate.position.set(0, 0.52, 2.02);
  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 6, 14), trimMat);
  steeringWheel.position.set(-0.42, 1.18, 0.45);
  steeringWheel.rotation.x = 0.4;

  bodyTiltGroup.add(lowerBody, cabin, windshield, bullbar, spare, roofRack, fPlate, steeringWheel);

  const flPivot = new THREE.Group();
  flPivot.position.set(-0.92, 0.42, 1.3);
  const fl = createCarWheel(0.42, 0.28);
  flPivot.add(fl);

  const frPivot = new THREE.Group();
  frPivot.position.set(0.92, 0.42, 1.3);
  const fr = createCarWheel(0.42, 0.28);
  frPivot.add(fr);

  const rl = createCarWheel(0.42, 0.28);
  rl.position.set(-0.92, 0.42, -1.25);
  const rr = createCarWheel(0.42, 0.28);
  rr.position.set(0.92, 0.42, -1.25);

  root.add(flPivot, frPivot, rl, rr);

  return {
    kind: 'jeep',
    displayName: 'Nizam 4x4 Thar SUV',
    root,
    bodyTiltGroup,
    frontSteerPivots: [flPivot, frPivot],
    spinWheels: [fl, fr, rl, rr],
    steeringWheel,
    spec: {
      mass: 2450,
      maxSpeed: 26.5,
      reverseSpeed: 7.5,
      accel: 14.5,
      brakeDecel: 22.0,
      coastDrag: 2.5,
      turnRate: 2.1,
      wheelBase: 2.55,
      wheelRadius: 0.42,
      collisionRadius: 1.55,
      rollFactor: 0.14,
      pitchFactor: 0.055,
      leanIntoTurn: false,
      driverSeatOffset: new THREE.Vector3(-0.42, 0.96, 0.02),
    },
  };
}

export function createSportBike(color = '#00a86b', plateText = 'TS 09 RR'): BuiltVehicle {
  const bike = createMotorbike(color, plateText);
  const aeroMat = new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.45 });
  const visorMat = new THREE.MeshStandardMaterial({ color: '#11161c', roughness: 0.15, transparent: true, opacity: 0.8 });
  const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.62), aeroMat);
  fairing.position.set(0, 0.72, 0.46);
  fairing.rotation.x = 0.22;
  const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.06), visorMat);
  windscreen.position.set(0, 0.96, 0.56);
  windscreen.rotation.x = -0.55;
  bike.bodyTiltGroup.add(fairing, windscreen);

  bike.kind = 'sportbike';
  bike.displayName = 'Hi-Tech Ninja Superbike';
  bike.spec.maxSpeed = 33.5;
  bike.spec.accel = 18.5;
  bike.spec.turnRate = 2.75;
  bike.spec.rollFactor = 0.36;
  return bike;
}

export function createHeavyTruck(plateText = 'TS 09 TR'): BuiltVehicle {
  const root = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  root.add(bodyTiltGroup);

  const cabMat = new THREE.MeshStandardMaterial({ color: '#d97b1e', roughness: 0.42, metalness: 0.15 });
  const bedMat = new THREE.MeshStandardMaterial({ color: '#2b4d70', roughness: 0.65 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#784824', roughness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#202226', roughness: 0.75 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#7098ad', roughness: 0.18, transparent: true, opacity: 0.52 });
  const headMat = new THREE.MeshStandardMaterial({ color: '#fff8de', emissive: '#ffde8a', emissiveIntensity: 0.55 });

  // Heavy chassis frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 7.2), trimMat);
  frame.position.set(0, 0.58, 0);
  frame.castShadow = true;

  // Decorated Cab
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.24, 1.68, 2.15), cabMat);
  cab.position.set(0, 1.56, 2.38);
  cab.castShadow = true;
  const cabWindshield = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.72, 0.08), glassMat);
  cabWindshield.position.set(0, 1.78, 3.46);
  const cabCrown = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.28, 0.35), bedMat);
  cabCrown.position.set(0, 2.52, 3.18);

  // Cargo flatbed & side walls
  const cargoBed = new THREE.Mesh(new THREE.BoxGeometry(2.34, 1.35, 4.7), bedMat);
  cargoBed.position.set(0, 1.4, -1.18);
  cargoBed.castShadow = true;
  const tarpTop = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.35, 4.6), woodMat);
  tarpTop.position.set(0, 2.2, -1.18);

  const banner = createPlateMesh('HORN OK PLEASE', '#f7cf3e', '#a81212');
  banner.scale.set(3.2, 2.1, 1);
  banner.rotation.y = Math.PI;
  banner.position.set(0, 1.25, -3.55);

  const fPlate = createPlateMesh(plateText, '#f2c94c');
  fPlate.position.set(0, 0.62, 3.56);
  for (const lx of [-0.82, 0.82]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), headMat);
    hl.position.set(lx, 0.92, 3.48);
    bodyTiltGroup.add(hl);
  }
  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.28, 0.22), trimMat);
  fBumper.position.set(0, 0.56, 3.5);

  bodyTiltGroup.add(frame, cab, cabWindshield, cabCrown, cargoBed, tarpTop, banner, fPlate, fBumper);

  const flPivot = new THREE.Group();
  flPivot.position.set(-1.05, 0.48, 2.35);
  const fl = createCarWheel(0.48, 0.3);
  flPivot.add(fl);

  const frPivot = new THREE.Group();
  frPivot.position.set(1.05, 0.48, 2.35);
  const fr = createCarWheel(0.48, 0.3);
  frPivot.add(fr);

  const rl = createCarWheel(0.48, 0.34);
  rl.position.set(-1.05, 0.48, -1.85);
  const rr = createCarWheel(0.48, 0.34);
  rr.position.set(1.05, 0.48, -1.85);

  root.add(flPivot, frPivot, rl, rr);

  return {
    kind: 'truck',
    displayName: 'Deccan Highway Truck',
    root,
    bodyTiltGroup,
    frontSteerPivots: [flPivot, frPivot],
    spinWheels: [fl, fr, rl, rr],
    spec: {
      mass: 6800,
      maxSpeed: 21.0,
      reverseSpeed: 5.5,
      accel: 9.0,
      brakeDecel: 18.0,
      coastDrag: 2.5,
      turnRate: 1.5,
      wheelBase: 4.2,
      wheelRadius: 0.48,
      collisionRadius: 2.35,
      rollFactor: 0.06,
      pitchFactor: 0.035,
      leanIntoTurn: false,
      driverSeatOffset: new THREE.Vector3(-0.58, 1.28, 2.35),
    },
  };
}
