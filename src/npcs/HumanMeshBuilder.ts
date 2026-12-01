import * as THREE from 'three';

export type OutfitStyle =
  | 'kurta_vest'
  | 'kurta_topi'
  | 'modern_shirt'
  | 'saree_dupatta'
  | 'vendor_apron';

export interface HumanAppearance {
  skinColor?: string;
  topColor?: string;
  bottomColor?: string;
  vestColor?: string;
  hairColor?: string;
  style?: OutfitStyle;
  hasMustache?: boolean;
  hasBeard?: boolean;
  hasGlasses?: boolean;
  hasBackpack?: boolean;
  scale?: number;
}

export interface ArticulatedHuman {
  root: THREE.Group;
  rootBody: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
}

export const SKIN_TONES = ['#c58c64', '#b47b54', '#9e6642', '#875334', '#cfa07b'];
export const KURTA_COLORS = ['#f0e5d1', '#dce7ef', '#e8d7b4', '#d8e3d2', '#f3e1dc', '#d5c7df'];
export const VEST_COLORS = ['#7a2523', '#1e3c58', '#2f523a', '#4d3222', '#353942'];
export const SAREE_COLORS = ['#b52a48', '#1b7a78', '#d4822a', '#6b3278', '#2a5885', '#9c2c2c'];
export const SHIRT_COLORS = ['#3b6998', '#c95b42', '#3b7a57', '#d1a43b', '#555d6b', '#d9d9d9'];

export function createArticulatedHuman(opts: HumanAppearance = {}): ArticulatedHuman {
  const style = opts.style ?? 'kurta_vest';
  const skinMat = new THREE.MeshStandardMaterial({ color: opts.skinColor ?? '#b47b54', roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairColor ?? '#1b1715', roughness: 0.85 });
  const topMat = new THREE.MeshStandardMaterial({ color: opts.topColor ?? '#efe3cd', roughness: 0.78 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: opts.bottomColor ?? '#272e3a', roughness: 0.82 });
  const vestMat = new THREE.MeshStandardMaterial({ color: opts.vestColor ?? '#7a2523', roughness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#d8b263', roughness: 0.45 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#2b1e16', roughness: 0.74 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#1b1817', roughness: 0.2 });

  const root = new THREE.Group();
  if (opts.scale) {
    root.scale.setScalar(opts.scale);
  }

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const rootBody = new THREE.Group();
  bodyPivot.add(rootBody);

  // Pelvis
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155, 0.165, 0.18, 12),
    style === 'saree_dupatta' ? topMat : bottomMat
  );
  pelvis.position.y = 0.88;
  pelvis.scale.set(1.14, 1, 0.75);
  pelvis.castShadow = true;
  rootBody.add(pelvis);

  // Torso pivot
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.94, 0);
  rootBody.add(torsoGroup);

  const torsoMat = style === 'kurta_vest' ? vestMat : topMat;
  const chestTopR = style === 'saree_dupatta' ? 0.175 : 0.195;
  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(chestTopR, 0.155, 0.46, 14),
    torsoMat
  );
  chest.position.y = 0.24;
  chest.scale.set(1.14, 1, 0.68);
  chest.castShadow = true;
  torsoGroup.add(chest);

  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.102, 0.28, 6, 10), torsoMat);
  shoulders.rotation.z = Math.PI * 0.5;
  shoulders.position.y = 0.44;
  shoulders.scale.set(1, 1, 0.82);
  shoulders.castShadow = true;
  torsoGroup.add(shoulders);

  // Outfit-specific realistic details
  if (style === 'kurta_vest') {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.08, 12), topMat);
    collar.position.y = 0.51;
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.34, 0.02), trimMat);
    placket.position.set(0, 0.28, -0.14);
    const pocketSq = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.02), trimMat);
    pocketSq.position.set(-0.09, 0.36, -0.138);
    const kurtaSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.205, 0.28, 14), topMat);
    kurtaSkirt.position.y = -0.06;
    kurtaSkirt.scale.set(1.1, 1, 0.74);
    kurtaSkirt.castShadow = true;
    torsoGroup.add(collar, placket, pocketSq, kurtaSkirt);
  } else if (style === 'kurta_topi') {
    const kurtaSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.32, 14), topMat);
    kurtaSkirt.position.y = -0.08;
    kurtaSkirt.scale.set(1.1, 1, 0.75);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.07, 12), topMat);
    collar.position.y = 0.5;
    torsoGroup.add(kurtaSkirt, collar);
  } else if (style === 'saree_dupatta') {
    // Draped saree skirt & diagonal pallu sash
    const sareeSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.22, 0.86, 14), topMat);
    sareeSkirt.position.y = -0.38;
    sareeSkirt.scale.set(1.08, 1, 0.78);
    sareeSkirt.castShadow = true;
    const pallu = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.54, 0.24), vestMat);
    pallu.position.set(-0.04, 0.25, 0);
    pallu.rotation.z = -0.42;
    torsoGroup.add(sareeSkirt, pallu);
  } else if (style === 'vendor_apron') {
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, 0.04), vestMat);
    apron.position.set(0, 0.14, -0.135);
    torsoGroup.add(apron);
  } else if (opts.hasBackpack) {
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.36, 0.15),
      new THREE.MeshStandardMaterial({ color: '#2b323b', roughness: 0.82 })
    );
    pack.position.set(0, 0.24, 0.17);
    pack.castShadow = true;
    torsoGroup.add(pack);
  }

  // Neck & Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.064, 0.11, 10), skinMat);
  neck.position.y = 0.55;
  torsoGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.6, 0);
  torsoGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.116, 14, 12), skinMat);
  cranium.position.y = 0.11;
  cranium.scale.set(0.92, 1.08, 0.98);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.086, 12, 10), skinMat);
  jaw.position.set(0, 0.055, -0.022);
  jaw.scale.set(0.86, 0.9, 0.9);
  headGroup.add(jaw);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.04, 6), skinMat);
  nose.rotation.x = -Math.PI * 0.48;
  nose.position.set(0, 0.095, -0.116);
  headGroup.add(nose);

  for (const ex of [-0.038, 0.038]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), eyeMat);
    eye.position.set(ex, 0.12, -0.104);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.012), hairMat);
    brow.position.set(ex, 0.141, -0.105);
    headGroup.add(eye, brow);
  }

  for (const earX of [-0.105, 0.105]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 6), skinMat);
    ear.scale.set(0.45, 1.0, 0.7);
    ear.position.set(earX, 0.105, 0);
    headGroup.add(ear);
  }

  if (opts.hasMustache) {
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.014, 0.016), hairMat);
    stache.position.set(0, 0.072, -0.108);
    headGroup.add(stache);
  }

  if (opts.hasBeard) {
    const beard = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
      hairMat
    );
    beard.position.set(0, 0.065, -0.02);
    beard.scale.set(0.88, 1.05, 0.92);
    headGroup.add(beard);
  }

  if (opts.hasGlasses) {
    const frameMat = new THREE.MeshStandardMaterial({ color: '#1b1b1b', metalness: 0.6, roughness: 0.3 });
    for (const gx of [-0.038, 0.038]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 12), frameMat);
      rim.position.set(gx, 0.12, -0.112);
      headGroup.add(rim);
    }
  }

  // Hair or Hyderabadi Topi / Saree head drape
  if (style === 'kurta_topi') {
    const topi = new THREE.Mesh(
      new THREE.CylinderGeometry(0.112, 0.118, 0.075, 14),
      new THREE.MeshStandardMaterial({ color: '#f7f3ea', roughness: 0.7 })
    );
    topi.position.set(0, 0.195, 0.005);
    headGroup.add(topi);
  } else {
    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.121, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hairTop.position.set(0, 0.124, 0.006);
    hairTop.rotation.x = 0.24;
    hairTop.scale.set(0.95, 1.05, 1.02);
    headGroup.add(hairTop);

    if (style === 'saree_dupatta') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), hairMat);
      bun.position.set(0, 0.11, 0.115);
      headGroup.add(bun);
    }
  }

  // Arms
  const sleeveMat = style === 'kurta_vest' || style === 'kurta_topi' || style === 'modern_shirt' || style === 'vendor_apron'
    ? topMat
    : vestMat;
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.225, 0.44, 0);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.2, 5, 8), sleeveMat);
    upperArm.position.y = -0.13;
    upperArm.castShadow = true;

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.27, 0);

    const forearmMat = style === 'modern_shirt' ? skinMat : sleeveMat;
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.039, 0.19, 5, 8), forearmMat);
    forearm.position.y = -0.12;
    forearm.castShadow = true;

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), skinMat);
    hand.scale.set(0.85, 1.15, 0.72);
    hand.position.y = -0.25;

    elbow.add(forearm, hand);
    shoulder.add(upperArm, elbow);
    torsoGroup.add(shoulder);
    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Legs
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.1, 0.86, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.28, 5, 8), bottomMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;

    const knee = new THREE.Group();
    knee.position.set(0, -0.41, 0);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.28, 5, 8), bottomMat);
    shin.position.y = -0.19;
    shin.castShadow = true;

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.41, -0.03);
    const shoeBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.12, 5, 8), shoeMat);
    shoeBody.rotation.x = Math.PI * 0.5;
    shoeBody.scale.set(1.05, 1, 0.72);
    shoeBody.castShadow = true;
    shoeGroup.add(shoeBody);

    knee.add(shin, shoeGroup);
    hip.add(thigh, knee);
    rootBody.add(hip);
    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  return {
    root,
    rootBody,
    bodyPivot,
    torsoGroup,
    headGroup,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
  };
}
