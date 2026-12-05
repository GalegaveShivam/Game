import * as THREE from 'three';
import { Textures } from '../assets/ProceduralTextures';
import { CollisionSystem } from '../core/CollisionSystem';

export interface BuildingOptions {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  rotationY?: number;
  wallColor?: string;
  trimColor?: string;
  signTitle?: string;
  signSubtitle?: string;
  signBg?: string;
  hasArcade?: boolean;
  awningColor?: string;
}

const AWNING_PALETTE = ['#a83228', '#1e6b52', '#c77c26', '#264d73', '#6e254d'];

export function createDeccaniBuilding(
  parent: THREE.Group,
  collision: CollisionSystem,
  opts: BuildingOptions
): void {
  const {
    x,
    z,
    width,
    depth,
    height,
    rotationY = 0,
    wallColor = '#e6d4b3',
    trimColor = '#c97b53',
    signTitle,
    signSubtitle = '',
    signBg = '#2c221a',
    hasArcade = true,
    awningColor,
  } = opts;

  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotationY;

  const wallMat = new THREE.MeshStandardMaterial({
    map: Textures.getPlasterTexture(wallColor, '#d5c19c'),
    roughness: 0.82,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.72 });
  const shutterMat = new THREE.MeshStandardMaterial({
    map: Textures.getShutterTexture('#445e53'),
    roughness: 0.62,
    metalness: 0.28,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: '#283642',
    roughness: 0.25,
    metalness: 0.35,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#24272b', roughness: 0.5, metalness: 0.6 });
  const tankMat = new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.65 });

  // Main volume
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.y = height * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Granite / stone plinth base strip
  const dado = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.16, 0.75, depth + 0.16),
    new THREE.MeshStandardMaterial({ color: '#786e62', roughness: 0.88 })
  );
  dado.position.y = 0.375;
  group.add(dado);

  // Roof parapet & chajja cornice
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(width + 0.55, 0.42, depth + 0.55), trimMat);
  cornice.position.y = height + 0.15;
  cornice.castShadow = true;
  group.add(cornice);

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, 0.75, depth + 0.22), wallMat);
  parapet.position.y = height + 0.62;
  group.add(parapet);

  // Rooftop Sintex Water Tank & TV Antenna (classic Hyderabad skyline detail)
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.35, 12), tankMat);
  tank.position.set(width * 0.25, height + 1.45, -depth * 0.2);
  tank.castShadow = true;
  const tankLid = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.12, 12), tankMat);
  tankLid.position.set(width * 0.25, height + 2.15, -depth * 0.2);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 2.8, 6), ironMat);
  antenna.position.set(-width * 0.28, height + 2.2, -depth * 0.15);
  group.add(tank, tankLid, antenna);

  // Front facade (+Z in local space) ground-floor shop shutters, pillars & upper balconies
  const frontZ = depth * 0.5 + 0.05;
  const bays = Math.max(2, Math.floor(width / 4.2));
  const bayStep = width / (bays + 0.35);

  for (let i = 0; i < bays; i++) {
    const bx = (i - (bays - 1) * 0.5) * bayStep;

    // Ground floor ribbed shop shutter or glass doorway
    const isDoor = i === Math.floor(bays / 2);
    const shutter = new THREE.Mesh(
      new THREE.BoxGeometry(bayStep * 0.7, 2.85, 0.16),
      isDoor ? windowMat : shutterMat
    );
    shutter.position.set(bx, 1.5, frontZ);
    group.add(shutter);

    // Side pilaster column between shop bays
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.32, height - 0.5, 0.22), trimMat);
    pilaster.position.set(bx - bayStep * 0.48, height * 0.5, frontZ + 0.02);
    group.add(pilaster);

    // Upper floor framed windows + AC box
    if (height >= 7) {
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(bayStep * 0.5, 1.75, 0.2), trimMat);
      winFrame.position.set(bx, 5.5, frontZ);
      const winPane = new THREE.Mesh(new THREE.BoxGeometry(bayStep * 0.38, 1.45, 0.24), windowMat);
      winPane.position.set(bx, 5.5, frontZ + 0.02);
      group.add(winFrame, winPane);

      if (i === 0) {
        const acUnit = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.45, 0.34),
          new THREE.MeshStandardMaterial({ color: '#d9d9d6', roughness: 0.6 })
        );
        acUnit.position.set(bx + bayStep * 0.32, 4.95, frontZ + 0.16);
        group.add(acUnit);
      }
    }

    if (height >= 10.5) {
      const win2Frame = new THREE.Mesh(new THREE.BoxGeometry(bayStep * 0.48, 1.55, 0.18), trimMat);
      win2Frame.position.set(bx, 8.7, frontZ);
      const win2 = new THREE.Mesh(new THREE.BoxGeometry(bayStep * 0.36, 1.28, 0.22), windowMat);
      win2.position.set(bx, 8.7, frontZ + 0.02);
      group.add(win2Frame, win2);
    }
  }

  // Projecting Deccani veranda / colorful awning & upper balcony railing
  if (hasArcade) {
    const chosenAwning = awningColor ?? AWNING_PALETTE[Math.abs(Math.round(x + z)) % AWNING_PALETTE.length];
    const awningMat = new THREE.MeshStandardMaterial({ color: chosenAwning, roughness: 0.8 });
    const awning = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.14, 1.65), awningMat);
    awning.position.set(0, 3.45, depth * 0.5 + 0.78);
    awning.rotation.x = 0.2;
    awning.castShadow = true;
    group.add(awning);

    if (height >= 7.5) {
      const balSlab = new THREE.Mesh(new THREE.BoxGeometry(width * 0.75, 0.18, 1.1), trimMat);
      balSlab.position.set(0, 4.65, depth * 0.5 + 0.52);
      const balRail = new THREE.Mesh(new THREE.BoxGeometry(width * 0.75, 0.68, 0.08), ironMat);
      balRail.position.set(0, 5.05, depth * 0.5 + 1.02);
      group.add(balSlab, balRail);
    }
  }

  // Heritage Signboard
  if (signTitle) {
    const sTex = Textures.getSignTexture(signTitle, signSubtitle, signBg);
    const signW = Math.min(width * 0.82, 7.6);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(signW, 1.35),
      new THREE.MeshStandardMaterial({ map: sTex, roughness: 0.45 })
    );
    sign.position.set(0, 4.05, depth * 0.5 + 0.2);
    group.add(sign);
  }

  parent.add(group);

  const rotNorm = Math.abs(Math.sin(rotationY));
  const worldW = rotNorm > 0.7 ? depth : width;
  const worldD = rotNorm > 0.7 ? width : depth;
  collision.addCenteredBox(x, height * 0.5, z, worldW, height, worldD, 'building');
}
