import * as THREE from 'three';
import { Textures } from '../assets/ProceduralTextures';
import { CollisionSystem } from '../core/CollisionSystem';
import { createPointedArchWall } from './Charminar';

export class ChowmahallaPalace {
  public readonly group = new THREE.Group();

  constructor(scene: THREE.Scene, collision: CollisionSystem) {
    this.build(collision);
    scene.add(this.group);
  }

  private build(collision: CollisionSystem): void {
    // Positioned at the far western end of Laad Bazaar (x = -172 to -240, z = -34 to +34)
    const palaceYellowMat = new THREE.MeshStandardMaterial({
      map: Textures.getPlasterTexture('#ebd58e', '#d6bc6d'),
      roughness: 0.74,
    });
    const creamTrimMat = new THREE.MeshStandardMaterial({ color: '#f5eedc', roughness: 0.65 });
    const courtyardMat = new THREE.MeshStandardMaterial({
      map: Textures.getCobbleTexture('#cfc4b0', '#9f9482'),
      roughness: 0.85,
    });
    const grassMat = new THREE.MeshStandardMaterial({ color: '#4d7c42', roughness: 0.9 });
    const waterMat = new THREE.MeshStandardMaterial({ color: '#2e8da3', roughness: 0.16, metalness: 0.22 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#dfb14b', roughness: 0.3, metalness: 0.8 });

    // Walkable Palace Courtyard Platform (x: -232..-172, z: -32..32)
    const courtyard = new THREE.Mesh(new THREE.BoxGeometry(62, 0.24, 64), courtyardMat);
    courtyard.position.set(-202, 0.12, 0);
    courtyard.receiveShadow = true;
    this.group.add(courtyard);
    collision.addGroundSurface(-233, -171, -32, 32, 0.24);

    // Formal Mughal Garden Lawns & Central Fountain Pool
    for (const gz of [-14, 14]) {
      const lawn = new THREE.Mesh(new THREE.BoxGeometry(24, 0.08, 12), grassMat);
      lawn.position.set(-198, 0.27, gz);
      lawn.receiveShadow = true;
      this.group.add(lawn);
    }

    const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.5, 0.55, 16), creamTrimMat);
    poolRim.position.set(-198, 0.45, 0);
    poolRim.castShadow = true;
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.14, 16), waterMat);
    poolWater.position.set(-198, 0.68, 0);
    const fountainTop = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.75, 1.8, 10), creamTrimMat);
    fountainTop.position.set(-198, 1.3, 0);
    this.group.add(poolRim, poolWater, fountainTop);
    collision.addCylinder(-198, 0, 5.5, 0, 2.0, 'chowmahalla_fountain');

    // Eastern Gateway Arch connecting Laad Bazaar into Chowmahalla Courtyard
    const gateArch = createPointedArchWall(18, 11.2, 2.4, 9.6, 5.2, 9.2, palaceYellowMat);
    gateArch.position.set(-171, 0, 0);
    gateArch.rotation.y = Math.PI * 0.5;
    this.group.add(gateArch);
    for (const gz of [-6.8, 6.8]) {
      collision.addCenteredBox(-171, 5.5, gz, 2.6, 11.5, 4.2, 'chowmahalla_gate');
    }

    const gateSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 1.5),
      new THREE.MeshStandardMaterial({
        map: Textures.getSignTexture('CHOWMAHALLA PALACE', 'Seat of the Asaf Jahi Nizams', '#4d3012'),
      })
    );
    gateSign.position.set(-169.7, 9.9, 0);
    gateSign.rotation.y = Math.PI * 0.5;
    this.group.add(gateSign);

    // Grand Khilwat Mubarak Durbar Hall (Western edge facing East at x = -224)
    const hallX = -224;
    const hallBody = new THREE.Mesh(new THREE.BoxGeometry(14, 12.5, 46), palaceYellowMat);
    hallBody.position.set(hallX - 6, 6.45, 0);
    hallBody.castShadow = true;
    hallBody.receiveShadow = true;
    this.group.add(hallBody);
    collision.addCenteredBox(hallX - 5, 6.5, 0, 15, 13, 46, 'khilwat_mubarak');

    // 5 Neoclassical-Deccani Palace Arches along Khilwat Mubarak facade
    for (let i = -2; i <= 2; i++) {
      const arch = createPointedArchWall(8.8, 11.8, 1.8, 6.2, 5.2, 8.6, creamTrimMat);
      arch.position.set(hallX + 1.4, 0.24, i * 8.8);
      arch.rotation.y = Math.PI * 0.5;
      this.group.add(arch);
    }

    // Palace Pediment & Central Dome
    const pediment = new THREE.Mesh(new THREE.ConeGeometry(7.5, 3.2, 4), creamTrimMat);
    pediment.position.set(hallX + 0.5, 13.6, 0);
    pediment.rotation.y = Math.PI * 0.25;
    pediment.scale.set(0.7, 1, 1.8);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 12), creamTrimMat);
    dome.position.set(hallX - 3, 13.4, 0);
    dome.castShadow = true;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.6, 8), goldMat);
    finial.position.set(hallX - 3, 17.6, 0);
    this.group.add(pediment, dome, finial);

    // Iconic Khilwat Clock Tower (North-East corner of Palace courtyard at x = -184, z = -25)
    const tx = -184;
    const tz = -25;
    const towerBase = new THREE.Mesh(new THREE.BoxGeometry(5.6, 10, 5.6), palaceYellowMat);
    towerBase.position.set(tx, 5.2, tz);
    towerBase.castShadow = true;
    const towerMid = new THREE.Mesh(new THREE.BoxGeometry(4.4, 7.5, 4.4), creamTrimMat);
    towerMid.position.set(tx, 13.9, tz);
    towerMid.castShadow = true;
    const towerDome = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 10), palaceYellowMat);
    towerDome.position.set(tx, 18.6, tz);
    const towerPin = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.4, 8), goldMat);
    towerPin.position.set(tx, 21.1, tz);

    // Clock dials on South & East faces
    const clockFaceMat = new THREE.MeshStandardMaterial({ color: '#fbf7ee', roughness: 0.4 });
    const cSouth = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.2, 16), clockFaceMat);
    cSouth.rotation.x = Math.PI * 0.5;
    cSouth.position.set(tx, 14.5, tz + 2.25);
    const cEast = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.2, 16), clockFaceMat);
    cEast.rotation.z = Math.PI * 0.5;
    cEast.position.set(tx + 2.25, 14.5, tz);

    this.group.add(towerBase, towerMid, towerDome, towerPin, cSouth, cEast);
    collision.addCenteredBox(tx, 8, tz, 5.8, 18, 5.8, 'chowmahalla_clock_tower');
  }
}
