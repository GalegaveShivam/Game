import * as THREE from 'three';
import { Textures } from '../assets/ProceduralTextures';
import { CollisionSystem } from '../core/CollisionSystem';

export class RoadNetwork {
  public readonly group = new THREE.Group();
  public asphaltMat!: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene, collision: CollisionSystem) {
    this.build(collision);
    scene.add(this.group);
  }

  private build(collision: CollisionSystem): void {
    const earthMat = new THREE.MeshStandardMaterial({
      color: '#c8b89b',
      roughness: 0.95,
    });
    const earth = new THREE.Mesh(new THREE.PlaneGeometry(540, 500), earthMat);
    earth.rotation.x = -Math.PI * 0.5;
    earth.position.x = -25;
    earth.receiveShadow = true;
    this.group.add(earth);

    const asphaltTex = Textures.getAsphaltTexture();
    const asphaltMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.88,
    });
    this.asphaltMat = asphaltMat;

    const plazaTex = Textures.getCobbleTexture('#c2b29a', '#91816c');
    plazaTex.repeat.set(16, 16);
    const plazaMat = new THREE.MeshStandardMaterial({
      map: plazaTex,
      roughness: 0.85,
    });

    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: Textures.getCobbleTexture('#cfc3b0', '#9f9380'),
      roughness: 0.84,
    });

    // 1. Charminar Central Cobblestone Plaza (48m x 48m around (0,0))
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(52, 52), plazaMat);
    plaza.rotation.x = -Math.PI * 0.5;
    plaza.position.y = 0.015;
    plaza.receiveShadow = true;
    this.group.add(plaza);

    // 2. Main Roads radiating N, S, E, W from Charminar
    // North-South Road (Patthar Gatti to Shalibanda): x in [-8, 8], z in [-205, 205]
    const nsRoad = new THREE.Mesh(new THREE.PlaneGeometry(16, 410), asphaltMat);
    nsRoad.rotation.x = -Math.PI * 0.5;
    nsRoad.position.y = 0.01;
    nsRoad.receiveShadow = true;
    this.group.add(nsRoad);

    // East-West Road (Chowmahalla / Laad Bazaar West to Sardar Mahal East): z in [-8, 8], x in [-235, 205]
    const ewRoad = new THREE.Mesh(new THREE.PlaneGeometry(440, 16), asphaltMat);
    ewRoad.rotation.x = -Math.PI * 0.5;
    ewRoad.position.set(-15, 0.012, 0);
    ewRoad.receiveShadow = true;
    this.group.add(ewRoad);

    // 3. Gulzar Houz Roundabout Plaza Road (around (0, -138))
    const gulzarRing = new THREE.Mesh(new THREE.RingGeometry(15, 25, 24), asphaltMat);
    gulzarRing.rotation.x = -Math.PI * 0.5;
    gulzarRing.position.set(0, 0.014, -138);
    gulzarRing.receiveShadow = true;
    this.group.add(gulzarRing);

    // Cross-street at Gulzar Houz (Char Kaman E-W axis)
    const charKamanCross = new THREE.Mesh(new THREE.PlaneGeometry(140, 14), asphaltMat);
    charKamanCross.rotation.x = -Math.PI * 0.5;
    charKamanCross.position.set(0, 0.011, -138);
    charKamanCross.receiveShadow = true;
    this.group.add(charKamanCross);

    // 4. Mecca Masjid Approach Plaza (linking Shalibanda Road to Mecca Masjid Eastern Gate)
    const masjidApproach = new THREE.Mesh(new THREE.PlaneGeometry(32, 16), plazaMat);
    masjidApproach.rotation.x = -Math.PI * 0.5;
    masjidApproach.position.set(-23, 0.016, 64);
    masjidApproach.receiveShadow = true;
    this.group.add(masjidApproach);

    // 5. Road lane markings (dashed center lines outside central plaza)
    const lineMat = new THREE.MeshBasicMaterial({ color: '#e6c97a' });
    for (let z = -196; z <= 196; z += 9) {
      if (Math.abs(z) < 28 || (z > -162 && z < -114)) continue;
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 4.2), lineMat);
      dash.rotation.x = -Math.PI * 0.5;
      dash.position.set(0, 0.025, z);
      this.group.add(dash);
    }
    for (let x = 30; x <= 196; x += 9) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.24), lineMat);
      dash.rotation.x = -Math.PI * 0.5;
      dash.position.set(x, 0.025, 0);
      this.group.add(dash);
    }

    // Zebra Crosswalks at all 4 Charminar approaches
    const zebraMat = new THREE.MeshBasicMaterial({ color: '#edeae0' });
    for (const cz of [-29, 29]) {
      for (let sx = -6.5; sx <= 6.5; sx += 1.6) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.8), zebraMat);
        stripe.rotation.x = -Math.PI * 0.5;
        stripe.position.set(sx, 0.028, cz);
        this.group.add(stripe);
      }
    }
    for (const cx of [-29, 29]) {
      for (let sz = -6.5; sz <= 6.5; sz += 1.6) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.7), zebraMat);
        stripe.rotation.x = -Math.PI * 0.5;
        stripe.position.set(cx, 0.028, sz);
        this.group.add(stripe);
      }
    }

    // Stunt Jump Wooden Ramp on Sardar Mahal East Road (x = 64, z = 4.2)
    const rampGroup = new THREE.Group();
    rampGroup.position.set(64, 0, 4.2);
    const rampMat = new THREE.MeshStandardMaterial({ color: '#9c6631', roughness: 0.85 });
    const rampSlope = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.22, 3.6), rampMat);
    rampSlope.position.y = 0.65;
    rampSlope.rotation.z = 0.21;
    rampSlope.castShadow = true;
    rampSlope.receiveShadow = true;
    const rampSupport = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.3, 3.5), rampMat);
    rampSupport.position.set(3.0, 0.65, 0);
    rampGroup.add(rampSlope, rampSupport);
    this.group.add(rampGroup);
    collision.addGroundSurface(60.8, 63.0, 2.4, 6.0, 0.45);
    collision.addGroundSurface(63.0, 65.2, 2.4, 6.0, 0.9);
    collision.addGroundSurface(65.2, 67.3, 2.4, 6.0, 1.32);

    // Second Stunt Jump Ramp on Patthar Gatti North (x = -4.2, z = -48)
    const ramp2 = rampGroup.clone();
    ramp2.position.set(-4.2, 0, -48);
    ramp2.rotation.y = Math.PI * 0.5;
    this.group.add(ramp2);
    collision.addGroundSurface(-6.0, -2.4, -44.8, -47.0, 0.45);
    collision.addGroundSurface(-6.0, -2.4, -47.0, -49.2, 0.9);
    collision.addGroundSurface(-6.0, -2.4, -49.2, -51.3, 1.32);

    // 6. Raised Sidewalks along the four main avenues (elevation 0.18m)
    const sidewalkHeight = 0.18;
    const sidewalkSegments: Array<[number, number, number, number]> = [
      // [minX, maxX, minZ, maxZ]
      [-13, -8, 28, 195], // South-West sidewalk
      [8, 13, 28, 195], // South-East sidewalk
      [-13, -8, -112, -28], // North-West sidewalk (Charminar -> Gulzar Houz)
      [8, 13, -112, -28], // North-East sidewalk
      [-160, -28, -10.5, -7.2], // Laad Bazaar North sidewalk
      [-160, -28, 7.2, 10.5], // Laad Bazaar South sidewalk
      [28, 185, -12, -8], // Sardar Mahal North sidewalk
      [28, 185, 8, 12], // Sardar Mahal South sidewalk
    ];

    for (const [minX, maxX, minZ, maxZ] of sidewalkSegments) {
      const w = maxX - minX;
      const d = maxZ - minZ;
      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, sidewalkHeight, d), sidewalkMat);
      mesh.position.set(cx, sidewalkHeight * 0.5, cz);
      mesh.receiveShadow = true;
      this.group.add(mesh);

      collision.addGroundSurface(minX, maxX, minZ, maxZ, sidewalkHeight);
    }
  }
}
