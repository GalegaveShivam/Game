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
}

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
  } = opts;

  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotationY;

  const wallMat = new THREE.MeshStandardMaterial({
    map: Textures.getPlasterTexture(wallColor, '#d5c19c'),
    roughness: 0.82,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.72 });
  const shutterMat = new THREE.MeshStandardMaterial({ color: '#39574a', roughness: 0.75 });
  const windowMat = new THREE.MeshStandardMaterial({ color: '#2b241e', roughness: 0.45 });

  // Main volume
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.y = height * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Roof parapet & chajja cornice
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.42, depth + 0.5), trimMat);
  cornice.position.y = height + 0.15;
  cornice.castShadow = true;
  group.add(cornice);

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, 0.7, depth + 0.2), wallMat);
  parapet.position.y = height + 0.6;
  group.add(parapet);

  // Front facade (+Z in local space) ground-floor shop shutters & upper windows
  const frontZ = depth * 0.5 + 0.05;
  const bays = Math.max(2, Math.floor(width / 4.2));
  const bayStep = width / (bays + 0.4);

  for (let i = 0; i < bays; i++) {
    const bx = (i - (bays - 1) * 0.5) * bayStep;

    // Ground floor shop bay / shutter
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(bayStep * 0.68, 2.7, 0.16), shutterMat);
    shutter.position.set(bx, 1.45, frontZ);
    group.add(shutter);

    // Upper floor arched/framed windows
    if (height >= 7) {
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(bayStep * 0.48, 1.7, 0.18), trimMat);
      winFrame.position.set(bx, 5.4, frontZ);
      const winPane = new THREE.Mesh(new THREE.BoxGeometry(bayStep * 0.36, 1.4, 0.22), windowMat);
      winPane.position.set(bx, 5.4, frontZ + 0.02);
      group.add(winFrame, winPane);
    }

    if (height >= 10.5) {
      const win2 = new THREE.Mesh(new THREE.BoxGeometry(bayStep * 0.38, 1.45, 0.18), windowMat);
      win2.position.set(bx, 8.6, frontZ);
      group.add(win2);
    }
  }

  // Projecting Deccani veranda / chajja above ground shops
  if (hasArcade) {
    const chajja = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, 0.24, 1.5), trimMat);
    chajja.position.set(0, 3.65, depth * 0.5 + 0.72);
    chajja.castShadow = true;
    group.add(chajja);
  }

  // Heritage Signboard
  if (signTitle) {
    const sTex = Textures.getSignTexture(signTitle, signSubtitle, signBg);
    const signW = Math.min(width * 0.78, 6.8);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(signW, 1.25),
      new THREE.MeshStandardMaterial({ map: sTex, roughness: 0.5 })
    );
    sign.position.set(0, 4.15, depth * 0.5 + 0.14);
    group.add(sign);
  }

  parent.add(group);

  // Axis-aligned world collider adjusted for 90-deg rotations
  const rotNorm = Math.abs(Math.sin(rotationY));
  const worldW = rotNorm > 0.7 ? depth : width;
  const worldD = rotNorm > 0.7 ? width : depth;
  collision.addCenteredBox(x, height * 0.5, z, worldW, height, worldD, 'building');
}
