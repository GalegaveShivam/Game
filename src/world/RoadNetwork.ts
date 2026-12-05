import * as THREE from 'three';
import { Textures } from '../assets/ProceduralTextures';
import { CollisionSystem } from '../core/CollisionSystem';

export interface BoostPad {
  x: number;
  z: number;
  radius: number;
  minSpeed: number;
  cooldown: number;
}

export interface StuntRing {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  radius: number;
  collectedCooldown: number;
}

export interface ArmoryCrate {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  respawnTimer: number;
}

export class RoadNetwork {
  public readonly group = new THREE.Group();
  public asphaltMat!: THREE.MeshStandardMaterial;
  public boostPads: BoostPad[] = [];
  public stuntRings: StuntRing[] = [];
  public armoryCrates: ArmoryCrate[] = [];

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

    // 7. Expanded Old City Loop Roads (East Outer Ring, Gulzar East Link, South Loop, & Stunt Park)
    const eastExtension = new THREE.Mesh(new THREE.PlaneGeometry(75, 16), asphaltMat);
    eastExtension.rotation.x = -Math.PI * 0.5;
    eastExtension.position.set(222, 0.012, 0);
    eastExtension.receiveShadow = true;
    this.group.add(eastExtension);

    // East Outer Ring Boulevard (x = 185, z in [-146, 204])
    const eastRingRoad = new THREE.Mesh(new THREE.PlaneGeometry(16, 352), asphaltMat);
    eastRingRoad.rotation.x = -Math.PI * 0.5;
    eastRingRoad.position.set(185, 0.013, 29);
    eastRingRoad.receiveShadow = true;
    this.group.add(eastRingRoad);

    // Gulzar Houz East Connector (z = -138, x in [65, 193])
    const gulzarEastRoad = new THREE.Mesh(new THREE.PlaneGeometry(128, 14), asphaltMat);
    gulzarEastRoad.rotation.x = -Math.PI * 0.5;
    gulzarEastRoad.position.set(129, 0.012, -138);
    gulzarEastRoad.receiveShadow = true;
    this.group.add(gulzarEastRoad);

    // South Outer Loop Avenue (z = 196, x in [-110, 193])
    const southLoopRoad = new THREE.Mesh(new THREE.PlaneGeometry(303, 16), asphaltMat);
    southLoopRoad.rotation.x = -Math.PI * 0.5;
    southLoopRoad.position.set(41.5, 0.012, 196);
    southLoopRoad.receiveShadow = true;
    this.group.add(southLoopRoad);

    // Dashed yellow center lines on new East Loop & South Loop roads
    for (let z = -130; z <= 190; z += 10) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 4.4), lineMat);
      d.rotation.x = -Math.PI * 0.5;
      d.position.set(185, 0.025, z);
      this.group.add(d);
    }
    for (let x = 14; x <= 178; x += 10) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.24), lineMat);
      d.rotation.x = -Math.PI * 0.5;
      d.position.set(x, 0.025, 196);
      this.group.add(d);
    }

    // 8. Charminar East Stunt Park & Elevated Flyover Arena (x: 118..176, z: 32..192)
    const stuntApron = new THREE.Mesh(new THREE.PlaneGeometry(60, 166), asphaltMat);
    stuntApron.rotation.x = -Math.PI * 0.5;
    stuntApron.position.set(146, 0.013, 108);
    stuntApron.receiveShadow = true;
    this.group.add(stuntApron);

    // Feeder street connecting Sardar Mahal Road (z=8) into Stunt Park
    const stuntFeeder = new THREE.Mesh(new THREE.PlaneGeometry(24, 34), asphaltMat);
    stuntFeeder.rotation.x = -Math.PI * 0.5;
    stuntFeeder.position.set(146, 0.013, 18);
    stuntFeeder.receiveShadow = true;
    this.group.add(stuntFeeder);

    // Stepped Stunt Ramps + Elevated Skyway Overpass
    this.buildMegaRamp(collision, 132, 82, 0, 8.2, 13.5, 3.3, '#eab308');
    this.buildMegaRamp(collision, 160, 56, Math.PI, 8.2, 13.5, 3.3, '#f97316');
    this.buildMegaRamp(collision, 4.2, -198, Math.PI, 7.6, 11.5, 2.5, '#eab308');
    this.buildMegaRamp(collision, -4.2, 148, 0, 7.6, 11.5, 2.5, '#eab308');
    this.buildMegaRamp(collision, 185, -45, Math.PI, 7.6, 11.5, 2.6, '#f97316');

    // Elevated Skyway Overpass Deck in Stunt Park (x = 146, z: 108..146, height: 3.4m)
    const deckMat = new THREE.MeshStandardMaterial({ color: '#474c54', roughness: 0.78 });
    const railMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.45 });
    const skyDeck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.5, 36), deckMat);
    skyDeck.position.set(146, 3.15, 127);
    skyDeck.castShadow = true;
    skyDeck.receiveShadow = true;
    this.group.add(skyDeck);
    collision.addGroundSurface(140.7, 151.3, 109, 145, 3.4);
    for (const rx of [140.9, 151.1]) {
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.75, 36), railMat);
      guard.position.set(rx, 3.75, 127);
      this.group.add(guard);
    }
    // North climb ramp up to Skyway + South launch ramp off Skyway
    this.buildMegaRamp(collision, 146, 102, 0, 10.2, 14, 3.4, '#38bdf8');
    this.buildMegaRamp(collision, 146, 152, Math.PI, 10.2, 14, 3.4, '#38bdf8');

    // 9. Neon Speed Boost Pads
    this.addBoostPad(50, 4.2, Math.PI * 0.5, 30);
    this.addBoostPad(146, 40, 0, 34);
    this.addBoostPad(146, 174, Math.PI, 36);
    this.addBoostPad(4.2, -230, Math.PI, 34);
    this.addBoostPad(185, -18, Math.PI, 32);

    // 10. Floating Golden Stunt Rings (fly through in vehicles off ramps!)
    this.addStuntRing(132, 5.2, 66);
    this.addStuntRing(160, 5.2, 72);
    this.addStuntRing(146, 5.8, 127);
    this.addStuntRing(146, 5.5, 168);
    this.addStuntRing(76, 3.8, 4.2);
    this.addStuntRing(-4.2, 3.8, -58);

    // 11. Free Golden Superior Weapon Armory Crates
    this.addArmoryCrate(18, 45);
    this.addArmoryCrate(132, 24);
    this.addArmoryCrate(146, 3.85, 127);
  }

  private buildMegaRamp(
    collision: CollisionSystem,
    x: number,
    z: number,
    facingYaw: number, // 0 climbs going toward -Z; Math.PI climbs going toward +Z; Math.PI*0.5 climbs toward +X
    width: number,
    length: number,
    height: number,
    stripeColor: string
  ): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facingYaw;

    const slopeLen = Math.hypot(length, height);
    const pitch = Math.atan2(height, length);
    const rampMat = new THREE.MeshStandardMaterial({ color: '#3b3f46', roughness: 0.78 });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: stripeColor,
      emissive: stripeColor,
      emissiveIntensity: 0.25,
      roughness: 0.45,
    });

    const board = new THREE.Mesh(new THREE.BoxGeometry(width, 0.28, slopeLen), rampMat);
    board.position.set(0, height * 0.5, 0);
    board.rotation.x = pitch;
    board.castShadow = true;
    board.receiveShadow = true;

    const chevron = new THREE.Mesh(new THREE.BoxGeometry(width * 0.75, 0.3, slopeLen * 0.85), stripeMat);
    chevron.position.set(0, height * 0.5 + 0.02, 0);
    chevron.rotation.x = pitch;

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.45), rampMat);
    backWall.position.set(0, height * 0.5, -length * 0.5 + 0.22);
    g.add(board, chevron, backWall);
    this.group.add(g);

    // Register 5 stepped GroundSurfaces along the ramp axis so any vehicle climbs cleanly!
    const steps = 5;
    const stepLen = length / steps;
    for (let i = 0; i < steps; i++) {
      const localZ = length * 0.5 - (i + 0.5) * stepLen;
      const elev = ((i + 1) / steps) * height;
      if (Math.abs(facingYaw) < 0.1) {
        collision.addGroundSurface(
          x - width * 0.5,
          x + width * 0.5,
          z + localZ - stepLen * 0.55,
          z + localZ + stepLen * 0.55,
          elev
        );
      } else if (Math.abs(Math.abs(facingYaw) - Math.PI) < 0.1) {
        collision.addGroundSurface(
          x - width * 0.5,
          x + width * 0.5,
          z - localZ - stepLen * 0.55,
          z - localZ + stepLen * 0.55,
          elev
        );
      } else {
        collision.addGroundSurface(
          x - stepLen * 0.55,
          x + stepLen * 0.55,
          z - width * 0.5,
          z + width * 0.5,
          elev
        );
      }
    }
  }

  private addBoostPad(x: number, z: number, yaw: number, minSpeed: number): void {
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 7.5),
      new THREE.MeshBasicMaterial({ color: '#06b6d4', transparent: true, opacity: 0.78 })
    );
    pad.rotation.x = -Math.PI * 0.5;
    pad.rotation.z = yaw;
    pad.position.set(x, 0.035, z);
    this.group.add(pad);
    this.boostPads.push({ x, z, radius: 3.4, minSpeed, cooldown: 0 });
  }

  private addStuntRing(x: number, y: number, z: number): void {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.24, 10, 24),
      new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#f59e0b',
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
    );
    ring.position.set(x, y, z);
    this.group.add(ring);
    this.stuntRings.push({
      mesh: ring,
      pos: new THREE.Vector3(x, y, z),
      radius: 4.0,
      collectedCooldown: 0,
    });
  }

  private addArmoryCrate(x: number, yOrZ: number, zMaybe?: number): void {
    const y = zMaybe !== undefined ? yOrZ : 0.65;
    const z = zMaybe !== undefined ? zMaybe : yOrZ;
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.85, 0.95),
      new THREE.MeshStandardMaterial({
        color: '#f59e0b',
        emissive: '#d97706',
        emissiveIntensity: 0.7,
        roughness: 0.3,
        metalness: 0.45,
      })
    );
    crate.position.set(x, y, z);
    this.group.add(crate);
    this.armoryCrates.push({ mesh: crate, pos: new THREE.Vector3(x, y, z), respawnTimer: 0 });
  }

  public updateInteractiveFeatures(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    activeVehicle: { position: THREE.Vector3; applySpeedBoostPad: (s: number) => void } | null,
    onBoostTriggered: () => void,
    onStuntRingCollected: () => void,
    onArmoryCrateCollected: () => void
  ): void {
    for (const b of this.boostPads) {
      if (b.cooldown > 0) b.cooldown -= dt;
      if (activeVehicle && b.cooldown <= 0) {
        const d = Math.hypot(activeVehicle.position.x - b.x, activeVehicle.position.z - b.z);
        if (d < b.radius && activeVehicle.position.y < 1.0) {
          b.cooldown = 1.4;
          activeVehicle.applySpeedBoostPad(b.minSpeed);
          onBoostTriggered();
        }
      }
    }

    for (const r of this.stuntRings) {
      r.mesh.rotation.y = elapsed * 1.4;
      if (r.collectedCooldown > 0) {
        r.collectedCooldown -= dt;
        r.mesh.visible = r.collectedCooldown <= 0;
        continue;
      }
      const d = playerPos.distanceTo(r.pos);
      if (d <= r.radius) {
        r.collectedCooldown = 18;
        r.mesh.visible = false;
        onStuntRingCollected();
      }
    }

    for (const c of this.armoryCrates) {
      if (c.respawnTimer > 0) {
        c.respawnTimer -= dt;
        c.mesh.visible = c.respawnTimer <= 0;
        continue;
      }
      c.mesh.rotation.y = elapsed * 2.0;
      c.mesh.position.y = c.pos.y + Math.sin(elapsed * 3.0) * 0.16;
      if (playerPos.distanceTo(c.pos) < 2.3) {
        c.respawnTimer = 25;
        c.mesh.visible = false;
        onArmoryCrateCollected();
      }
    }
  }
}
