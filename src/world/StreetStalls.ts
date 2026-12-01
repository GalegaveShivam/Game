import * as THREE from 'three';
import { CollisionSystem } from '../core/CollisionSystem';
import type { Interactable } from '../core/Types';
import type { DrivableVehicle } from '../traffic/DrivableVehicle';

export interface StallPoint {
  id: string;
  title: string;
  position: THREE.Vector3;
  vendorPosition: THREE.Vector3;
  vendorFacingYaw: number;
  vendorCallouts: string[];
  browseSpot: THREE.Vector3;
}

interface DynamicProp {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotVel: number;
  tilt: number;
  radius: number;
  restY: number;
}

export class StreetStalls {
  public readonly group = new THREE.Group();
  public readonly stalls: StallPoint[] = [];
  private dynamicProps: DynamicProp[] = [];
  private vTmp = new THREE.Vector2();

  constructor(
    scene: THREE.Scene,
    collision: CollisionSystem,
    interactables: Interactable[],
    onStallModal: (title: string, body: string) => void
  ) {
    this.buildStalls(collision, interactables, onStallModal);
    this.spawnPushableStreetProps();
    scene.add(this.group);
  }

  public applyCombatHit(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    range: number,
    force: number
  ): boolean {
    let hitAny = false;
    for (const p of this.dynamicProps) {
      const toX = p.pos.x - origin.x;
      const toZ = p.pos.z - origin.z;
      const along = toX * dir.x + toZ * dir.z;
      if (along < 0 || along > range) continue;
      const perpSq = toX * toX + toZ * toZ - along * along;
      const r = p.radius + 0.35;
      if (perpSq <= r * r) {
        hitAny = true;
        p.vel.set(dir.x * force * 0.9, 2.2 + force * 0.15, dir.z * force * 0.9);
        p.rotVel = (Math.random() - 0.5) * 12;
      }
    }
    return hitAny;
  }

  public update(dt: number, collision: CollisionSystem, vehicles: readonly DrivableVehicle[]): void {
    for (const p of this.dynamicProps) {
      // Check vehicle impacts
      for (const v of vehicles) {
        v.getWorldVelocity(this.vTmp);
        const speed = this.vTmp.length();
        if (speed < 0.8) continue;

        const dx = p.pos.x - v.position.x;
        const dz = p.pos.z - v.position.z;
        const minDist = v.model.spec.collisionRadius + p.radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          p.pos.x = v.position.x + nx * (minDist + 0.05);
          p.pos.z = v.position.z + nz * (minDist + 0.05);
          const launch = Math.min(13, speed * 0.85 + 2.5);
          p.vel.set(nx * launch + this.vTmp.x * 0.35, 2.2 + speed * 0.16, nz * launch + this.vTmp.y * 0.35);
          p.rotVel = (Math.random() - 0.5) * 10;
        }
      }

      if (p.vel.lengthSq() > 0.01 || p.pos.y > p.restY + 0.01) {
        p.vel.y -= 20 * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.mesh.rotation.y += p.rotVel * dt;
        p.tilt = Math.min(Math.PI * 0.48, p.tilt + Math.abs(p.rotVel) * dt * 0.35);
        p.mesh.rotation.x = p.tilt;

        const groundY = collision.getGroundHeight(p.pos.x, p.pos.z, p.pos.y) + p.restY;
        if (p.pos.y <= groundY) {
          p.pos.y = groundY;
          p.vel.y = 0;
          p.vel.x *= Math.max(0, 1 - dt * 6.5);
          p.vel.z *= Math.max(0, 1 - dt * 6.5);
          p.rotVel *= Math.max(0, 1 - dt * 5);
        }
        p.mesh.position.copy(p.pos);
      }
    }
  }

  private buildStalls(
    collision: CollisionSystem,
    interactables: Interactable[],
    onStallModal: (title: string, body: string) => void
  ): void {
    // 1. Hyderabadi Biryani & Haleem Copper Deg Stall (South-East near Shalibanda)
    this.addBiryaniDegStall(14.5, 42, -Math.PI * 0.5, collision);
    this.stalls.push({
      id: 'biryani_stall',
      title: 'Shahi Haleem & Dum Biryani Deg',
      position: new THREE.Vector3(14.5, 0, 42),
      vendorPosition: new THREE.Vector3(15.7, 0.18, 42),
      vendorFacingYaw: -Math.PI * 0.5,
      vendorCallouts: ['Garama garam Haleem!', 'Asli Hyderabadi Dum Biryani!', 'Aao sahab, taste karo!'],
      browseSpot: new THREE.Vector3(12.2, 0.18, 42),
    });
    interactables.push({
      id: 'interact_biryani',
      label: 'Try Hyderabadi Haleem & Biryani',
      position: new THREE.Vector3(13.5, 0, 42),
      radius: 4.5,
      onInteract: () =>
        onStallModal(
          'Shahi Haleem & Dum Biryani Deg',
          'Steam rises from a copper deg wrapped in red cloth—slow-cooked saffron basmati rice, tender haleem topped with crisp birista onions, ghee, and lemon.'
        ),
    });

    // 2. Fresh Mango & Pomegranate Thela Pushcart (West plaza corner toward Laad Bazaar)
    this.addFruitPushcart(-23, -14, 0.3, collision);
    this.stalls.push({
      id: 'fruit_cart',
      title: 'Deccan Mango & Pomegranate Thela',
      position: new THREE.Vector3(-23, 0, -14),
      vendorPosition: new THREE.Vector3(-23, 0, -15.4),
      vendorFacingYaw: 0,
      vendorCallouts: ['Meethe Banganapalli Aam!', 'Taaza Anar 100 rupaye!', 'Fresh fruit lelo bhai!'],
      browseSpot: new THREE.Vector3(-23, 0, -11.8),
    });
    interactables.push({
      id: 'interact_fruit',
      label: 'Browse Banganapalli Mango Cart',
      position: new THREE.Vector3(-23, 0, -14),
      radius: 4.5,
      onInteract: () =>
        onStallModal(
          'Banganapalli Mango & Pomegranate Thela',
          'A wooden street pushcart piled high with golden Hyderabadi Banganapalli mangoes, ruby pomegranates, and sweet limes cooled by wet gunny cloth.'
        ),
    });

    // 3. Flower & Attar Garland Stall outside Mecca Masjid approach (-32, 54)
    this.addFlowerStall(-32.5, 54, Math.PI * 0.5, collision);
    this.stalls.push({
      id: 'flower_stall',
      title: 'Mecca Masjid Phool & Attar Stall',
      position: new THREE.Vector3(-32.5, 0, 54),
      vendorPosition: new THREE.Vector3(-33.8, 0, 54),
      vendorFacingYaw: Math.PI * 0.5,
      vendorCallouts: ['Taaza Mogra & Genda!', 'Pure Jannatul Firdaus Attar!', 'Phool lelo!'],
      browseSpot: new THREE.Vector3(-30.2, 0, 54),
    });
    interactables.push({
      id: 'interact_flower',
      label: 'Inspect Phool & Attar Stall',
      position: new THREE.Vector3(-32.5, 0, 54),
      radius: 4.5,
      onInteract: () =>
        onStallModal(
          'Mecca Masjid Phool & Attar Stall',
          'Fragrant marigold and jasmine garlands hang beneath the canopy alongside cut-glass decanters of rose, sandalwood, and oud attar.'
        ),
    });

    // 4. Irani Chai & Samovar Stall near Charminar South-East Plaza (20, 26)
    this.addChaiSamovarStall(20.5, 25.5, -Math.PI * 0.75, collision);
    this.stalls.push({
      id: 'chai_stall',
      title: 'Nimrah Irani Chai Counter',
      position: new THREE.Vector3(20.5, 0, 25.5),
      vendorPosition: new THREE.Vector3(21.6, 0, 26.6),
      vendorFacingYaw: -Math.PI * 0.75,
      vendorCallouts: ['Irani Chai ready!', 'Garama garam Osmania Biscuit!', 'Ek cutting chai!'],
      browseSpot: new THREE.Vector3(18.5, 0, 23.8),
    });

    // 5. Laad Bazaar Bangle & Pearl Stalls along the bazaar corridor
    this.addBangleCart(-48, -6.4, 0, collision);
    this.stalls.push({
      id: 'laad_cart_1',
      title: 'Laad Bazaar Lac Bangle Cart',
      position: new THREE.Vector3(-48, 0, -6.4),
      vendorPosition: new THREE.Vector3(-48, 0.18, -7.8),
      vendorFacingYaw: 0,
      vendorCallouts: ['Asli Laad Bazaar Choodiyan!', 'Nizami Kundan Bangles!', 'Aao baji, dekho!'],
      browseSpot: new THREE.Vector3(-48, 0, -4.4),
    });

    this.addBangleCart(-78, 6.4, Math.PI, collision);
    this.stalls.push({
      id: 'laad_cart_2',
      title: 'Hyderabad Pearl & Moti Cart',
      position: new THREE.Vector3(-78, 0, 6.4),
      vendorPosition: new THREE.Vector3(-78, 0.18, 7.8),
      vendorFacingYaw: Math.PI,
      vendorCallouts: ['Original Hyderabad Moti!', 'Pearl necklace special price!', 'Sacha moti dekho!'],
      browseSpot: new THREE.Vector3(-78, 0, 4.4),
    });

    // 6. Gulzar Houz Sugarcane / Sherbet Stall (North plaza)
    this.addFruitPushcart(12.5, -124, -Math.PI * 0.65, collision);
    this.stalls.push({
      id: 'gulzar_cart',
      title: 'Gulzar Houz Sherbet & Fruit Cart',
      position: new THREE.Vector3(12.5, 0, -124),
      vendorPosition: new THREE.Vector3(13.6, 0.26, -124.8),
      vendorFacingYaw: -Math.PI * 0.65,
      vendorCallouts: ['Thanda Badam Milk!', 'Rose Falooda & Fresh Fruit!'],
      browseSpot: new THREE.Vector3(10.8, 0.26, -122.8),
    });
  }

  private addBiryaniDegStall(x: number, z: number, rotY: number, collision: CollisionSystem): void {
    const g = new THREE.Group();
    g.position.set(x, 0.18, z);
    g.rotation.y = rotY;

    const woodMat = new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.85 });
    const copperMat = new THREE.MeshStandardMaterial({ color: '#c87236', roughness: 0.28, metalness: 0.78 });
    const clothMat = new THREE.MeshStandardMaterial({ color: '#a82222', roughness: 0.85 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#d9532f', roughness: 0.82 });

    const table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 1.3), woodMat);
    table.position.y = 0.45;
    table.castShadow = true;
    g.add(table);

    // Copper Biryani/Haleem Deg wrapped in red cloth
    const degBody = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), copperMat);
    degBody.scale.set(1, 0.78, 1);
    degBody.position.set(-0.35, 1.15, 0);
    degBody.castShadow = true;
    const degCloth = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.47, 0.28, 14), clothMat);
    degCloth.position.set(-0.35, 1.04, 0);
    const degLid = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.08, 14), copperMat);
    degLid.position.set(-0.35, 1.48, 0);
    g.add(degBody, degCloth, degLid);

    // Stacked steel plates & bowl
    const steelMat = new THREE.MeshStandardMaterial({ color: '#cfd6dc', metalness: 0.75, roughness: 0.25 });
    const plates = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.22, 12), steelMat);
    plates.position.set(0.55, 1.01, 0.15);
    g.add(plates);

    // Canopy poles + striped roof
    for (const px of [-1.15, 1.15]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.35, 6), woodMat);
      pole.position.set(px, 1.2, -0.5);
      g.add(pole);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 1.9), canopyMat);
    roof.position.set(0, 2.42, 0.05);
    roof.rotation.x = 0.12;
    roof.castShadow = true;
    g.add(roof);

    this.group.add(g);
    collision.addCenteredBox(x, 1.0, z, 1.8, 2.2, 2.4, 'stall');
  }

  private addFruitPushcart(x: number, z: number, rotY: number, collision: CollisionSystem): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const woodMat = new THREE.MeshStandardMaterial({ color: '#7a4d2a', roughness: 0.86 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: '#2b241d', roughness: 0.85 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#26734d', roughness: 0.85 });

    // Cart bed & handles
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 1.35), woodMat);
    bed.position.y = 0.82;
    bed.castShadow = true;
    g.add(bed);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.16, 1.42), woodMat);
    rail.position.y = 0.96;
    g.add(rail);

    // 4 Cart Wheels
    for (const [wx, wz] of [
      [-0.85, 0.68],
      [0.85, 0.68],
      [-0.85, -0.68],
      [0.85, -0.68],
    ]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 14), wheelMat);
      w.rotation.x = Math.PI * 0.5;
      w.position.set(wx, 0.36, wz);
      w.castShadow = true;
      g.add(w);
    }

    // Piles of Golden Mangoes, Ruby Pomegranates & Green Limes
    const mangoMat = new THREE.MeshStandardMaterial({ color: '#f4b41a', roughness: 0.45 });
    const pomMat = new THREE.MeshStandardMaterial({ color: '#b52334', roughness: 0.5 });
    const limeMat = new THREE.MeshStandardMaterial({ color: '#58a832', roughness: 0.5 });

    for (let i = 0; i < 10; i++) {
      const mango = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mangoMat);
      mango.scale.set(1.25, 0.9, 0.95);
      mango.position.set(-0.7 + (i % 4) * 0.18, 1.06 + Math.floor(i / 4) * 0.12, -0.25 + (i % 2) * 0.25);
      g.add(mango);
    }
    for (let i = 0; i < 8; i++) {
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), pomMat);
      pom.position.set(0.1 + (i % 3) * 0.18, 1.05 + Math.floor(i / 3) * 0.11, -0.2 + (i % 2) * 0.22);
      g.add(pom);
    }
    for (let i = 0; i < 6; i++) {
      const lime = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 6), limeMat);
      lime.position.set(0.75 + (i % 2) * 0.15, 1.04 + Math.floor(i / 2) * 0.08, -0.15 + (i % 3) * 0.14);
      g.add(lime);
    }

    // Shade Umbrella
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 6), woodMat);
    pole.position.set(0, 1.9, 0);
    const umb = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.48, 8), canopyMat);
    umb.position.set(0, 2.85, 0);
    umb.castShadow = true;
    g.add(pole, umb);

    this.group.add(g);
    collision.addCylinder(x, z, 1.25, 0, 2.2, 'fruit_cart');
  }

  private addFlowerStall(x: number, z: number, rotY: number, collision: CollisionSystem): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const woodMat = new THREE.MeshStandardMaterial({ color: '#694426', roughness: 0.85 });
    const marigoldMat = new THREE.MeshStandardMaterial({ color: '#f5821f', roughness: 0.7 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: '#f7c825', roughness: 0.7 });
    const jasmineMat = new THREE.MeshStandardMaterial({ color: '#f7f5ed', roughness: 0.6 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#1b6b58', roughness: 0.82 });

    const table = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.88, 1.1), woodMat);
    table.position.y = 0.44;
    table.castShadow = true;
    g.add(table);

    for (const px of [-1.05, 1.05]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 6), woodMat);
      pole.position.set(px, 1.2, 0);
      g.add(pole);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 6), woodMat);
    bar.rotation.z = Math.PI * 0.5;
    bar.position.set(0, 2.25, 0.42);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.6), canopyMat);
    roof.position.set(0, 2.4, 0);
    roof.castShadow = true;
    g.add(bar, roof);

    // Hanging marigold & jasmine garlands
    for (let i = -4; i <= 4; i++) {
      const mat = i % 3 === 0 ? jasmineMat : i % 2 === 0 ? marigoldMat : yellowMat;
      const garland = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.95, 8), mat);
      garland.position.set(i * 0.22, 1.75, 0.42);
      g.add(garland);
    }

    this.group.add(g);
    collision.addCenteredBox(x, 1.0, z, 1.4, 2.2, 2.4, 'flower_stall');
  }

  private addChaiSamovarStall(x: number, z: number, rotY: number, collision: CollisionSystem): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const woodMat = new THREE.MeshStandardMaterial({ color: '#5c3920', roughness: 0.84 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#dfb14b', roughness: 0.28, metalness: 0.82 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#d8eef2', transparent: true, opacity: 0.65 });

    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.92, 1.0), woodMat);
    counter.position.y = 0.46;
    counter.castShadow = true;
    g.add(counter);

    // Brass Irani Chai Samovar Urn
    const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.62, 14), brassMat);
    urn.position.set(-0.45, 1.24, 0);
    urn.castShadow = true;
    const urnDome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), brassMat);
    urnDome.position.set(-0.45, 1.56, 0);

    // Osmania Biscuit Glass Jar
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 12), glassMat);
    jar.position.set(0.35, 1.1, 0.1);
    const biscuitStack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.24, 10),
      new THREE.MeshStandardMaterial({ color: '#d69c52', roughness: 0.8 })
    );
    biscuitStack.position.set(0.35, 1.06, 0.1);
    g.add(urn, urnDome, jar, biscuitStack);

    this.group.add(g);
    collision.addCylinder(x, z, 1.1, 0, 1.8, 'chai_stall');
  }

  private addBangleCart(x: number, z: number, rotY: number, collision: CollisionSystem): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const woodMat = new THREE.MeshStandardMaterial({ color: '#6b3e22', roughness: 0.85 });
    const colors = ['#e63946', '#ffb703', '#2a9d8f', '#9b5de5', '#00bbf9'];

    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.92, 1.05), woodMat);
    counter.position.y = 0.46;
    counter.castShadow = true;
    g.add(counter);

    for (let i = 0; i < 5; i++) {
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(0.14, 0.045, 6, 14),
        new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.3, metalness: 0.35 })
      );
      torus.position.set(-0.85 + i * 0.42, 1.08, 0.15);
      torus.rotation.y = Math.PI * 0.5;
      g.add(torus);
    }

    this.group.add(g);
    collision.addCenteredBox(x, 0.8, z, 2.6, 1.6, 1.1, 'bangle_cart');
  }

  private spawnPushableStreetProps(): void {
    const crateMat = new THREE.MeshStandardMaterial({ color: '#9c6e3d', roughness: 0.85 });
    const coneMat = new THREE.MeshStandardMaterial({ color: '#eb5e28', roughness: 0.55 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#f5f5f5', roughness: 0.5 });
    const stoolMat = new THREE.MeshStandardMaterial({ color: '#2b6cb0', roughness: 0.6 });

    // Wooden crates & chai stools near stalls
    const crateCoords: Array<[number, number]> = [
      [-21.2, -13.2],
      [-24.6, -13.5],
      [14.2, 39.8],
      [18.8, 27.5],
      [-31.2, 56.2],
      [11.4, -125.6],
    ];
    for (const [cx, cz] of crateCoords) {
      const m = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.52, 0.58), crateMat);
      box.castShadow = true;
      m.add(box);
      m.position.set(cx, 0.26, cz);
      this.group.add(m);
      this.dynamicProps.push({
        mesh: m,
        pos: m.position.clone(),
        vel: new THREE.Vector3(),
        rotVel: 0,
        tilt: 0,
        radius: 0.38,
        restY: 0.26,
      });
    }

    // Plastic chai stools outside Nimrah Cafe
    for (const [sx, sz] of [
      [19.2, 29.2],
      [22.4, 30.8],
      [25.6, 30.2],
    ]) {
      const m = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.44, 10), stoolMat);
      seat.castShadow = true;
      m.add(seat);
      m.position.set(sx, 0.22, sz);
      this.group.add(m);
      this.dynamicProps.push({
        mesh: m,
        pos: m.position.clone(),
        vel: new THREE.Vector3(),
        rotVel: 0,
        tilt: 0,
        radius: 0.28,
        restY: 0.22,
      });
    }

    // Hyderabad Traffic Cones along Charminar Plaza corners
    const coneCoords: Array<[number, number]> = [
      [-10.5, 25],
      [10.5, 25],
      [-10.5, -25],
      [10.5, -25],
      [25, -9.5],
      [25, 9.5],
    ];
    for (const [kx, kz] of coneCoords) {
      const m = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), coneMat);
      base.position.y = -0.26;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 10), coneMat);
      cone.castShadow = true;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.12, 10), stripeMat);
      band.position.y = 0.04;
      m.add(base, cone, band);
      m.position.set(kx, 0.3, kz);
      this.group.add(m);
      this.dynamicProps.push({
        mesh: m,
        pos: m.position.clone(),
        vel: new THREE.Vector3(),
        rotVel: 0,
        tilt: 0,
        radius: 0.26,
        restY: 0.3,
      });
    }
  }
}
