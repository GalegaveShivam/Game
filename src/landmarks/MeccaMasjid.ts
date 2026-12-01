import * as THREE from 'three';
import { Textures } from '../assets/ProceduralTextures';
import { CollisionSystem } from '../core/CollisionSystem';
import { createPointedArchWall } from './Charminar';

export class MeccaMasjid {
  public readonly group = new THREE.Group();

  constructor(scene: THREE.Scene, collision: CollisionSystem) {
    this.build(collision);
    scene.add(this.group);
  }

  private build(collision: CollisionSystem): void {
    // Positioned South-West of Charminar: courtyard X [-118, -38], Z [36, 92]
    const graniteTex = Textures.getCobbleTexture('#7a736a', '#554f47');
    graniteTex.repeat.set(8, 6);
    const courtyardTex = Textures.getCobbleTexture('#cfc4b0', '#a69a86');
    courtyardTex.repeat.set(12, 10);

    const graniteMat = new THREE.MeshStandardMaterial({
      map: graniteTex,
      roughness: 0.85,
    });
    const courtyardMat = new THREE.MeshStandardMaterial({
      map: courtyardTex,
      roughness: 0.86,
    });
    const creamTrimMat = new THREE.MeshStandardMaterial({
      color: '#e6dbc5',
      roughness: 0.72,
    });
    const brickMat = new THREE.MeshStandardMaterial({
      color: '#a96249',
      roughness: 0.82,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#d9a441',
      roughness: 0.35,
      metalness: 0.75,
    });
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#2d7f8c',
      roughness: 0.18,
      metalness: 0.25,
    });

    const centerZ = 64;
    const courtyardElevation = 0.34;

    // Walkable Granite Courtyard (Sahn)
    const courtyard = new THREE.Mesh(new THREE.BoxGeometry(82, courtyardElevation, 58), courtyardMat);
    courtyard.position.set(-78, courtyardElevation * 0.5, centerZ);
    courtyard.receiveShadow = true;
    this.group.add(courtyard);
    collision.addGroundSurface(-119, -37, 35, 93, courtyardElevation);

    // Eastern Entrance Portal Gateway (facing Charminar / Shalibanda Road)
    const gateArch = createPointedArchWall(12, 10.5, 2.4, 6.2, 4.8, 8.6, graniteMat);
    gateArch.position.set(-38, courtyardElevation, centerZ);
    gateArch.rotation.y = Math.PI * 0.5;
    this.group.add(gateArch);

    // Portal flanking piers & domes
    for (const dz of [-4.6, 4.6]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 11.4, 3.2), graniteMat);
      pier.position.set(-38, 5.7 + courtyardElevation, centerZ + dz);
      pier.castShadow = true;
      pier.receiveShadow = true;
      this.group.add(pier);

      const chhatri = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 10), creamTrimMat);
      chhatri.position.set(-38, 12.1 + courtyardElevation, centerZ + dz);
      this.group.add(chhatri);
      collision.addCenteredBox(-38, 6, centerZ + dz, 3.2, 12, 3.2, 'mecca_gate_pier');
    }

    // Perimeter Courtyard Walls (North, South, East wings with gate opening)
    const wallH = 4.8;
    // North wall
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(80, wallH, 1.4), graniteMat);
    northWall.position.set(-78, wallH * 0.5 + courtyardElevation, 35.5);
    northWall.castShadow = true;
    northWall.receiveShadow = true;
    this.group.add(northWall);
    collision.addCenteredBox(-78, 2.5, 35.5, 80, 6, 1.6, 'mecca_north_wall');

    // South wall
    const southWall = new THREE.Mesh(new THREE.BoxGeometry(80, wallH, 1.4), graniteMat);
    southWall.position.set(-78, wallH * 0.5 + courtyardElevation, 92.5);
    southWall.castShadow = true;
    southWall.receiveShadow = true;
    this.group.add(southWall);
    collision.addCenteredBox(-78, 2.5, 92.5, 80, 6, 1.6, 'mecca_south_wall');

    // East wall North & South segments (leaving wide central gate open)
    for (const segZ of [47.5, 80.5]) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(1.4, wallH, 23), graniteMat);
      seg.position.set(-38, wallH * 0.5 + courtyardElevation, segZ);
      seg.castShadow = true;
      seg.receiveShadow = true;
      this.group.add(seg);
      collision.addCenteredBox(-38, 2.5, segZ, 1.6, 6, 23, 'mecca_east_wall');
    }

    // Central Ablution Pool (Hauz) in courtyard
    const poolRim = new THREE.Mesh(new THREE.BoxGeometry(14, 0.55, 11), creamTrimMat);
    poolRim.position.set(-70, courtyardElevation + 0.27, centerZ);
    poolRim.castShadow = true;
    poolRim.receiveShadow = true;
    const poolWater = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.12, 9.2), waterMat);
    poolWater.position.set(-70, courtyardElevation + 0.52, centerZ);
    this.group.add(poolRim, poolWater);
    collision.addCenteredBox(-70, 0.8, centerZ, 14, 1.8, 11, 'mecca_hauz');

    // Monumental Western Prayer Hall (Liwan) — 5 grand granite arches
    const hallX = -112;
    const hallDepth = 16;
    const hallWidth = 52;
    const hallHeight = 14.2;

    const hallBack = new THREE.Mesh(new THREE.BoxGeometry(hallDepth - 2, hallHeight, hallWidth), graniteMat);
    hallBack.position.set(hallX - hallDepth * 0.5, hallHeight * 0.5 + courtyardElevation, centerZ);
    hallBack.castShadow = true;
    hallBack.receiveShadow = true;
    this.group.add(hallBack);
    collision.addCenteredBox(
      hallX - hallDepth * 0.45,
      hallHeight * 0.5,
      centerZ,
      hallDepth,
      hallHeight,
      hallWidth,
      'mecca_prayer_hall'
    );

    // Five grand facade arches facing East (+X)
    for (let i = -2; i <= 2; i++) {
      const archW = i === 0 ? 11.2 : 9.6;
      const archApex = i === 0 ? 11.2 : 9.8;
      const arch = createPointedArchWall(
        archW,
        hallHeight,
        2.2,
        archW - 2.4,
        5.5,
        archApex,
        graniteMat
      );
      arch.position.set(hallX, courtyardElevation, centerZ + i * 9.8);
      arch.rotation.y = Math.PI * 0.5;
      this.group.add(arch);
    }

    // Roof cornice & parapet merlons along prayer hall
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.65, hallWidth + 1.2), creamTrimMat);
    cornice.position.set(hallX + 0.5, hallHeight + courtyardElevation + 0.2, centerZ);
    cornice.castShadow = true;
    this.group.add(cornice);

    // Twin Flanking Octagonal Minarets (Qutb Shahi brick & lime-plaster upper towers)
    for (const mz of [centerZ - 26, centerZ + 26]) {
      const minaret = this.createMasjidMinaret(graniteMat, brickMat, creamTrimMat, goldMat);
      minaret.position.set(hallX + 0.5, courtyardElevation, mz);
      this.group.add(minaret);
      collision.addCylinder(hallX + 0.5, mz, 2.2, 0, 22, 'mecca_minaret');
    }
  }

  private createMasjidMinaret(
    graniteMat: THREE.Material,
    brickMat: THREE.Material,
    trimMat: THREE.Material,
    goldMat: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();

    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 14.5, 8), graniteMat);
    base.position.y = 7.25;
    base.castShadow = true;
    g.add(base);

    const balcony = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.1, 0.85, 8), trimMat);
    balcony.position.y = 14.8;
    balcony.castShadow = true;
    g.add(balcony);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 7.5, 8), brickMat);
    shaft.position.y = 18.8;
    shaft.castShadow = true;
    g.add(shaft);

    const cupola = new THREE.Mesh(new THREE.SphereGeometry(1.8, 14, 10), trimMat);
    cupola.position.y = 23.4;
    cupola.scale.set(1, 1.15, 1);
    cupola.castShadow = true;
    g.add(cupola);

    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.5, 8), goldMat);
    finial.position.y = 25.8;
    g.add(finial);

    return g;
  }
}
