import * as THREE from 'three';
import { Textures } from '../assets/ProceduralTextures';
import { CollisionSystem } from '../core/CollisionSystem';
import { createPointedArchWall } from './Charminar';

export class GulzarHouz {
  public readonly group = new THREE.Group();
  private fountainWater!: THREE.Mesh;

  constructor(scene: THREE.Scene, collision: CollisionSystem) {
    this.build(collision);
    scene.add(this.group);
  }

  public update(elapsed: number): void {
    if (this.fountainWater) {
      this.fountainWater.position.y = 0.82 + Math.sin(elapsed * 2.4) * 0.02;
    }
  }

  private build(collision: CollisionSystem): void {
    const plasterMat = new THREE.MeshStandardMaterial({
      map: Textures.getPlasterTexture('#e9dcc2', '#cfbd9c'),
      roughness: 0.76,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: Textures.getCobbleTexture('#a29788', '#7c7163'),
      roughness: 0.85,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#d8a642',
      roughness: 0.35,
      metalness: 0.72,
    });
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#2e8da3',
      roughness: 0.16,
      metalness: 0.25,
    });

    // 1. Charminar Kaman (Historic Gateway Arch spanning the North Road at z = -66)
    const kamanArch = createPointedArchWall(22, 13.5, 3.0, 12.6, 5.8, 10.8, plasterMat);
    kamanArch.position.set(0, 0, -66);
    this.group.add(kamanArch);

    // Kaman side piers (leaving 12.6m road clear in center)
    for (const px of [-8.8, 8.8]) {
      collision.addCenteredBox(px, 6.5, -66, 4.6, 13.5, 3.2, 'char_kaman_pier');
    }

    const kamanSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.0, 1.5),
      new THREE.MeshStandardMaterial({
        map: Textures.getSignTexture('CHARMINAR KAMAN', 'Gateway to Gulzar Houz & Patthar Gatti', '#3b2514'),
      })
    );
    kamanSign.position.set(0, 12.1, -64.4);
    this.group.add(kamanSign);

    // 2. Gulzar Houz Octagonal Fountain Plaza at (0, -138)
    const fz = -138;

    // Octagonal stone plaza base (step-up 0.26m)
    const plazaPad = new THREE.Mesh(new THREE.CylinderGeometry(16, 16.4, 0.26, 8), stoneMat);
    plazaPad.position.set(0, 0.13, fz);
    plazaPad.receiveShadow = true;
    this.group.add(plazaPad);
    collision.addGroundSurface(-14, 14, fz - 14, fz + 14, 0.26);

    // Outer octagonal fountain basin wall
    const basinOuter = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.1, 1.05, 8), plasterMat);
    basinOuter.position.set(0, 0.52, fz);
    basinOuter.castShadow = true;
    basinOuter.receiveShadow = true;
    this.group.add(basinOuter);
    collision.addCylinder(0, fz, 7.1, 0, 2.2, 'gulzar_houz_basin');

    // Turquoise water surface
    this.fountainWater = new THREE.Mesh(new THREE.CylinderGeometry(6.1, 6.1, 0.14, 8), waterMat);
    this.fountainWater.position.set(0, 0.82, fz);
    this.group.add(this.fountainWater);

    // Central tiered fountain column
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 2.2, 8), stoneMat);
    ped.position.set(0, 1.6, fz);
    ped.castShadow = true;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 0.8, 0.65, 12), plasterMat);
    bowl.position.set(0, 2.75, fz);
    bowl.castShadow = true;
    const topSpire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6, 10), goldMat);
    topSpire.position.set(0, 3.85, fz);
    this.group.add(ped, bowl, topSpire);

    // 3. Char Kaman Peripheral Heritage Arches framing the Gulzar Houz square (East & West Kaman)
    for (const side of [-1, 1]) {
      const sideArch = createPointedArchWall(18, 12.2, 2.6, 9.6, 5.2, 9.4, plasterMat);
      sideArch.position.set(side * 28, 0, fz);
      sideArch.rotation.y = Math.PI * 0.5;
      this.group.add(sideArch);
      collision.addCenteredBox(side * 28, 6, fz - 6.8, 2.8, 12.5, 4.4, 'kaman_pier');
      collision.addCenteredBox(side * 28, 6, fz + 6.8, 2.8, 12.5, 4.4, 'kaman_pier');
    }
  }
}
