import * as THREE from 'three';
import { Textures } from '../assets/ProceduralTextures';
import { CollisionSystem } from '../core/CollisionSystem';

export function createPointedArchWall(
  width: number,
  height: number,
  depth: number,
  archWidth: number,
  archSpringY: number,
  archApexY: number,
  material: THREE.Material
): THREE.Mesh {
  const halfW = width * 0.5;
  const halfA = archWidth * 0.5;

  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(halfW, 0);
  shape.lineTo(halfW, height);
  shape.lineTo(-halfW, height);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-halfA, 0);
  hole.lineTo(-halfA, archSpringY);
  hole.bezierCurveTo(
    -halfA,
    archSpringY + (archApexY - archSpringY) * 0.55,
    -halfA * 0.35,
    archApexY - 0.35,
    0,
    archApexY
  );
  hole.bezierCurveTo(
    halfA * 0.35,
    archApexY - 0.35,
    halfA,
    archSpringY + (archApexY - archSpringY) * 0.55,
    halfA,
    archSpringY
  );
  hole.lineTo(halfA, 0);
  hole.closePath();

  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 18,
  });
  geo.translate(0, 0, -depth * 0.5);

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export class Charminar {
  public readonly group = new THREE.Group();
  public readonly lanternMat = new THREE.MeshStandardMaterial({
    color: '#ffe4a8',
    emissive: '#ffb84d',
    emissiveIntensity: 0.4,
    roughness: 0.25,
  });

  constructor(scene: THREE.Scene, collision: CollisionSystem) {
    this.build(collision);
    scene.add(this.group);
  }

  private build(collision: CollisionSystem): void {
    const limeTex = Textures.getPlasterTexture('#ebe0c9', '#d4c19f');
    limeTex.repeat.set(3, 3);
    const stoneTex = Textures.getCobbleTexture('#968b7b', '#6d6356');
    stoneTex.repeat.set(5, 5);

    const plasterMat = new THREE.MeshStandardMaterial({
      map: limeTex,
      roughness: 0.76,
      metalness: 0.04,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#dccaa8',
      roughness: 0.68,
    });
    const stuccoMat = new THREE.MeshStandardMaterial({
      color: '#f4ebd8',
      roughness: 0.62,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.88,
    });
    const recessMat = new THREE.MeshStandardMaterial({
      color: '#9e8e76',
      roughness: 0.88,
    });
    const jaliMat = new THREE.MeshStandardMaterial({
      color: '#d8c5a2',
      roughness: 0.75,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#dfb04c',
      roughness: 0.28,
      metalness: 0.82,
    });
    const clockHandMat = new THREE.MeshStandardMaterial({
      color: '#1e1b18',
      roughness: 0.4,
    });

    // 1. Stepped Granite Podium Plinth (walkable & drivable)
    const lowerStep = new THREE.Mesh(new THREE.BoxGeometry(28.4, 0.19, 28.4), darkStoneMat);
    lowerStep.position.y = 0.095;
    lowerStep.receiveShadow = true;
    this.group.add(lowerStep);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(27, 0.38, 27), darkStoneMat);
    plinth.position.y = 0.19;
    plinth.receiveShadow = true;
    this.group.add(plinth);
    collision.addGroundSurface(-14.2, 14.2, -14.2, 14.2, 0.38);

    // Subtle floor inlaid stone compass medallion at the exact center (0, 0.385, 0)
    const centerRing = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.3, 16),
      stuccoMat
    );
    centerRing.rotation.x = -Math.PI * 0.5;
    centerRing.position.y = 0.385;
    this.group.add(centerRing);

    // 2. Four Massive Corner Piers with Dado Panels, Moldings & Niche Reliefs
    const pierOffset = 7.9;
    const pierSize = 6.2;
    const lowerHeight = 14.5;

    const pierCoords: Array<[number, number]> = [
      [-pierOffset, -pierOffset],
      [pierOffset, -pierOffset],
      [-pierOffset, pierOffset],
      [pierOffset, pierOffset],
    ];

    for (const [px, pz] of pierCoords) {
      const pier = new THREE.Mesh(
        new THREE.BoxGeometry(pierSize, lowerHeight, pierSize),
        plasterMat
      );
      pier.position.set(px, lowerHeight * 0.5 + 0.38, pz);
      pier.castShadow = true;
      pier.receiveShadow = true;
      this.group.add(pier);

      // Granite base dado
      const baseBand = new THREE.Mesh(
        new THREE.BoxGeometry(pierSize + 0.45, 1.5, pierSize + 0.45),
        darkStoneMat
      );
      baseBand.position.set(px, 1.12, pz);
      baseBand.castShadow = true;
      baseBand.receiveShadow = true;
      this.group.add(baseBand);

      // Mid-level ornamental molding belt
      const midBand = new THREE.Mesh(
        new THREE.BoxGeometry(pierSize + 0.34, 0.42, pierSize + 0.34),
        trimMat
      );
      midBand.position.set(px, 7.6, pz);
      this.group.add(midBand);

      // Upper pier cornice collar
      const topBand = new THREE.Mesh(
        new THREE.BoxGeometry(pierSize + 0.42, 0.52, pierSize + 0.42),
        stuccoMat
      );
      topBand.position.set(px, 14.2, pz);
      this.group.add(topBand);

      // Decorative recessed blind-arch niches on outer pier faces
      const pierGroup = new THREE.Group();
      pierGroup.position.set(px, 0.38, pz);
      for (let side = 0; side < 4; side++) {
        const faceGroup = new THREE.Group();
        faceGroup.rotation.y = (side * Math.PI) * 0.5;
        // Lower & upper blind arch frames
        for (const ny of [2.1, 8.3]) {
          const blindArch = createPointedArchWall(3.2, 4.4, 0.25, 1.9, 2.1, 3.6, trimMat);
          blindArch.position.set(0, ny, pierSize * 0.5 + 0.08);
          const backing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.9, 0.14), recessMat);
          backing.position.set(0, ny + 2.0, pierSize * 0.5 + 0.01);
          faceGroup.add(blindArch, backing);
        }
        pierGroup.add(faceGroup);
      }
      this.group.add(pierGroup);

      collision.addCenteredBox(px, 7.5, pz, pierSize + 0.35, 16, pierSize + 0.35, 'charminar_pier');
    }

    // 3. Four Grand Double-Recessed Pointed Arches + Spandrel Rosettes + 1889 Clocks
    const spanWidth = 9.6;
    const archWallDepth = 2.6;
    const facadeDist = 9.65;

    const archConfigs = [
      { pos: [0, 0.38, -facadeDist], rotY: 0 },
      { pos: [0, 0.38, facadeDist], rotY: Math.PI },
      { pos: [facadeDist, 0.38, 0], rotY: -Math.PI * 0.5 },
      { pos: [-facadeDist, 0.38, 0], rotY: Math.PI * 0.5 },
    ];

    for (const cfg of archConfigs) {
      const facade = new THREE.Group();
      facade.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      facade.rotation.y = cfg.rotY;

      // Primary deep Qutb Shahi pointed arch
      const mainArch = createPointedArchWall(
        spanWidth,
        lowerHeight,
        archWallDepth,
        8.6,
        6.4,
        12.4,
        plasterMat
      );
      facade.add(mainArch);

      // Stepped outer frame & recessed inner archivolt border
      const outerArchRim = createPointedArchWall(
        spanWidth + 0.3,
        lowerHeight + 0.15,
        0.35,
        8.9,
        6.5,
        12.7,
        stuccoMat
      );
      outerArchRim.position.z = archWallDepth * 0.5 + 0.14;
      facade.add(outerArchRim);

      // Ornate stucco floral medallions in left/right spandrels above the arch
      for (const sx of [-3.5, 3.5]) {
        const medallion = new THREE.Mesh(
          new THREE.CylinderGeometry(0.68, 0.68, 0.18, 12),
          stuccoMat
        );
        medallion.rotation.x = Math.PI * 0.5;
        medallion.position.set(sx, 11.9, archWallDepth * 0.5 + 0.28);

        const medallionBoss = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 10, 8),
          goldMat
        );
        medallionBoss.position.set(sx, 11.9, archWallDepth * 0.5 + 0.36);
        facade.add(medallion, medallionBoss);
      }

      // Historic 1889 Clock Dial with ornate circular frame, ticks & hands
      const clockGroup = new THREE.Group();
      clockGroup.position.set(0, 13.45, archWallDepth * 0.5 + 0.22);

      const clockBezel = new THREE.Mesh(
        new THREE.CylinderGeometry(1.06, 1.06, 0.2, 24),
        goldMat
      );
      clockBezel.rotation.x = Math.PI * 0.5;
      const clockFace = new THREE.Mesh(
        new THREE.CylinderGeometry(0.88, 0.88, 0.24, 24),
        new THREE.MeshStandardMaterial({ color: '#fbf7ee', roughness: 0.4 })
      );
      clockFace.rotation.x = Math.PI * 0.5;
      clockFace.position.z = 0.02;

      // Clock hands (hour + minute)
      const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.05), clockHandMat);
      hourHand.position.set(0.12, 0.14, 0.15);
      hourHand.rotation.z = -0.65;

      const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.64, 0.05), clockHandMat);
      minHand.position.set(-0.16, 0.22, 0.16);
      minHand.rotation.z = 0.55;

      // Hour ticks
      for (let h = 0; h < 12; h++) {
        const angle = (h / 12) * Math.PI * 2;
        const tick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.03), clockHandMat);
        tick.position.set(Math.sin(angle) * 0.72, Math.cos(angle) * 0.72, 0.14);
        tick.rotation.z = -angle;
        clockGroup.add(tick);
      }

      clockGroup.add(clockBezel, clockFace, hourHand, minHand);
      facade.add(clockGroup);

      // Hanging Brass Lantern inside each grand arch
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 6), goldMat);
      chain.position.set(0, 10.6, 0);
      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), this.lanternMat);
      lantern.position.set(0, 9.55, 0);
      facade.add(chain, lantern);

      this.group.add(facade);
    }

    // 4. Central Vaulted Chamber Ceiling with Ribbed Dome & Lotus Medallion
    const vaultRoof = new THREE.Mesh(new THREE.BoxGeometry(22.2, 1.4, 22.2), plasterMat);
    vaultRoof.position.y = 14.8;
    vaultRoof.castShadow = true;
    vaultRoof.receiveShadow = true;
    this.group.add(vaultRoof);

    const interiorDome = new THREE.Mesh(
      new THREE.SphereGeometry(5.8, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
      recessMat
    );
    interiorDome.position.y = 13.85;
    interiorDome.scale.set(1, 0.55, 1);
    this.group.add(interiorDome);

    // Radiating vault ribs inside the central dome
    for (let r = 0; r < 8; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(5.65, 0.12, 6, 20, Math.PI), stuccoMat);
      rib.position.y = 13.85;
      rib.scale.set(1, 0.55, 1);
      rib.rotation.y = (r * Math.PI) / 8;
      this.group.add(rib);
    }

    const lotusBoss = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.75, 12), goldMat);
    lotusBoss.position.y = 16.45;
    lotusBoss.rotation.x = Math.PI;
    this.group.add(lotusBoss);

    // 5. Projecting Chajja (Eaves) with Carved Corbel Brackets + Second Story Arcade Gallery
    const chajja = new THREE.Mesh(new THREE.BoxGeometry(24.4, 0.42, 24.4), trimMat);
    chajja.position.y = 15.65;
    chajja.castShadow = true;
    this.group.add(chajja);

    const upperBlock = new THREE.Mesh(new THREE.BoxGeometry(20.6, 5.2, 20.6), plasterMat);
    upperBlock.position.y = 18.4;
    upperBlock.castShadow = true;
    upperBlock.receiveShadow = true;
    this.group.add(upperBlock);

    for (let side = 0; side < 4; side++) {
      const sideGroup = new THREE.Group();
      sideGroup.rotation.y = (side * Math.PI) / 2;

      // Corbel brackets supporting the projecting chajja
      for (let b = -8; b <= 8; b += 2) {
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 1.05), trimMat);
        bracket.position.set(b * 1.1, 15.15, 11.45);
        sideGroup.add(bracket);
      }

      // Second-story colonnaded arcade (5 arched bays per facade)
      for (let i = -2; i <= 2; i++) {
        const niche = createPointedArchWall(2.7, 3.85, 0.65, 1.75, 1.85, 3.15, stuccoMat);
        niche.position.set(i * 3.15, 16.1, 10.62);
        const darkBacking = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.2, 0.2), recessMat);
        darkBacking.position.set(i * 3.15, 17.7, 10.32);
        sideGroup.add(niche, darkBacking);
      }

      // Continuous perforated jali-style upper balcony railing
      const balconyLedge = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.26, 1.4), trimMat);
      balconyLedge.position.set(0, 16.05, 11.2);
      sideGroup.add(balconyLedge);

      for (let j = -7; j <= 7; j++) {
        const baluster = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.18), jaliMat);
        baluster.position.set(j * 1.05, 16.52, 11.78);
        sideGroup.add(baluster);
      }

      // Upper roof cornice & ornate Qutb Shahi merlons (crenellations)
      const upperChajja = new THREE.Mesh(new THREE.BoxGeometry(23.0, 0.36, 1.5), trimMat);
      upperChajja.position.set(0, 21.15, 10.75);
      upperChajja.castShadow = true;
      sideGroup.add(upperChajja);

      for (let m = -8; m <= 8; m += 2) {
        const merlonBase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.6, 0.25), stuccoMat);
        merlonBase.position.set(m * 1.1, 21.65, 10.8);
        const merlonTip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 4), stuccoMat);
        merlonTip.position.set(m * 1.1, 22.35, 10.8);
        merlonTip.rotation.y = Math.PI * 0.25;
        sideGroup.add(merlonBase, merlonTip);
      }

      // Small central rooftop arched kiosk / guldasta turret
      const guldasta = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 2.2, 8), stuccoMat);
      guldasta.position.set(0, 22.2, 10.75);
      const guldastaDome = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), stuccoMat);
      guldastaDome.position.set(0, 23.45, 10.75);
      const guldastaPin = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.7, 6), goldMat);
      guldastaPin.position.set(0, 24.15, 10.75);
      sideGroup.add(guldasta, guldastaDome, guldastaPin);

      this.group.add(sideGroup);
    }

    // Central rooftop mosque pavilion dome (on the western roof side, subtle silhouette from plaza)
    const roofDome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 12), plasterMat);
    roofDome.position.set(-4.5, 21.5, 0);
    roofDome.scale.set(1, 0.9, 1);
    const roofFinial = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.4, 8), goldMat);
    roofFinial.position.set(-4.5, 24.8, 0);
    this.group.add(roofDome, roofFinial);

    // Walkable 2nd-Story Charminar Balcony Ring (y = 16.05m) with outer parapet colliders!
    collision.addGroundSurface(-11.8, 11.8, 10.4, 11.8, 16.05); // South gallery
    collision.addGroundSurface(-11.8, 11.8, -11.8, -10.4, 16.05); // North gallery
    collision.addGroundSurface(10.4, 11.8, -11.8, 11.8, 16.05); // East gallery
    collision.addGroundSurface(-11.8, -10.4, -11.8, 11.8, 16.05); // West gallery

    // Upper balcony guardrails (prevent falling off upper story while admiring the view)
    collision.addBox(-12.2, 12.2, 15.8, 18.2, 11.7, 12.3, 'charminar_balcony_rail');
    collision.addBox(-12.2, 12.2, 15.8, 18.2, -12.3, -11.7, 'charminar_balcony_rail');
    collision.addBox(11.7, 12.3, 15.8, 18.2, -12.2, 12.2, 'charminar_balcony_rail');
    collision.addBox(-12.3, -11.7, 15.8, 18.2, -12.2, 12.2, 'charminar_balcony_rail');
    // Inner upper-wall block collider
    collision.addCenteredBox(0, 18.2, 0, 20.5, 5.4, 20.5, 'charminar_upper_wall');

    // Staircase Arch Doorway Marker at South-West pier base
    const stairMarker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.6, 0.14, 14),
      goldMat
    );
    stairMarker.position.set(-4.3, 0.44, 7.6);
    this.group.add(stairMarker);

    const upperStairMarker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.6, 0.14, 14),
      goldMat
    );
    upperStairMarker.position.set(-4.3, 16.12, 11.1);
    this.group.add(upperStairMarker);

    // 6. Four Iconic Ornate Octagonal Minarets (rising to ~48.5m)
    const minaretOffset = 9.45;
    const minaretPositions: Array<[number, number]> = [
      [-minaretOffset, -minaretOffset],
      [minaretOffset, -minaretOffset],
      [-minaretOffset, minaretOffset],
      [minaretOffset, minaretOffset],
    ];

    for (const [mx, mz] of minaretPositions) {
      const minaret = this.createMinaret(plasterMat, trimMat, stuccoMat, goldMat);
      minaret.position.set(mx, 0.38, mz);
      this.group.add(minaret);
      collision.addCylinder(mx, mz, 2.55, 0, 24, 'charminar_minaret');
    }
  }

  private createMinaret(
    plasterMat: THREE.Material,
    trimMat: THREE.Material,
    stuccoMat: THREE.Material,
    goldMat: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();

    // Base plinth octagon + vertical corner ribs
    const baseOct = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.55, 15.2, 8), plasterMat);
    baseOct.position.y = 7.6;
    baseOct.castShadow = true;
    baseOct.receiveShadow = true;
    g.add(baseOct);

    // Tier 1 (y = 15.2..24.5)
    this.addOrnamentalBalcony(g, 15.3, 3.05, trimMat, stuccoMat);
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(1.98, 2.18, 9.2, 8), plasterMat);
    tier1.position.y = 20.0;
    tier1.castShadow = true;
    g.add(tier1);
    this.addShaftRibs(g, 20.0, 2.08, 8.6, stuccoMat);

    // Tier 2 (y = 24.6..33.2)
    this.addOrnamentalBalcony(g, 24.7, 2.75, trimMat, stuccoMat);
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(1.66, 1.86, 8.4, 8), plasterMat);
    tier2.position.y = 29.0;
    tier2.castShadow = true;
    g.add(tier2);
    this.addShaftRibs(g, 29.0, 1.76, 7.8, stuccoMat);

    // Tier 3 (y = 33.3..40.5)
    this.addOrnamentalBalcony(g, 33.4, 2.42, trimMat, stuccoMat);
    const tier3 = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.56, 7.0, 8), plasterMat);
    tier3.position.y = 37.0;
    tier3.castShadow = true;
    g.add(tier3);
    this.addShaftRibs(g, 37.0, 1.49, 6.4, stuccoMat);

    // Top Pavilion Gallery & Bulbous Lotus Dome (y = 40.5..48.5)
    this.addOrnamentalBalcony(g, 40.6, 2.22, trimMat, stuccoMat);

    // Sculpted lotus-petal collar ring
    const lotusBase = new THREE.Mesh(new THREE.CylinderGeometry(1.82, 1.28, 1.15, 16), stuccoMat);
    lotusBase.position.y = 41.45;
    g.add(lotusBase);

    for (let p = 0; p < 12; p++) {
      const ang = (p / 12) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 5), trimMat);
      petal.position.set(Math.sin(ang) * 1.52, 41.8, Math.cos(ang) * 1.52);
      petal.rotation.z = -Math.sin(ang) * 0.25;
      petal.rotation.x = Math.cos(ang) * 0.25;
      g.add(petal);
    }

    // Bulbous Qutb Shahi Onion Dome
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.88, 18, 14), plasterMat);
    dome.position.y = 43.35;
    dome.scale.set(1, 1.25, 1);
    dome.castShadow = true;
    g.add(dome);

    // Brass / Golden Kalash Finial
    const finialBase = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.72, 10), goldMat);
    finialBase.position.y = 45.8;
    const finialOrb1 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), goldMat);
    finialOrb1.position.y = 46.35;
    const finialOrb2 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), goldMat);
    finialOrb2.position.y = 46.82;
    const finialSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.11, 1.8, 8), goldMat);
    finialSpire.position.y = 47.45;
    g.add(finialBase, finialOrb1, finialOrb2, finialSpire);

    return g;
  }

  private addShaftRibs(
    parent: THREE.Group,
    centerY: number,
    radius: number,
    height: number,
    mat: THREE.Material
  ): void {
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2 + Math.PI / 8;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, height, 0.16), mat);
      rib.position.set(Math.sin(ang) * radius, centerY, Math.cos(ang) * radius);
      rib.rotation.y = ang;
      parent.add(rib);
    }
  }

  private addOrnamentalBalcony(
    parent: THREE.Group,
    y: number,
    radius: number,
    trimMat: THREE.Material,
    stuccoMat: THREE.Material
  ): void {
    // Stepped muqarnas-inspired corbel brackets underneath balcony
    const corbel = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 0.68, 0.95, 8),
      trimMat
    );
    corbel.position.y = y;
    corbel.castShadow = true;

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.14, radius + 0.14, 0.2, 8), stuccoMat);
    rim.position.y = y + 0.52;

    // Perforated balcony balusters around octagonal perimeter
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.56, 0.68, 0.16), stuccoMat);
      post.position.set(Math.sin(ang) * (radius - 0.05), y + 0.95, Math.cos(ang) * (radius - 0.05));
      post.rotation.y = ang;
      parent.add(post);
    }

    parent.add(corbel, rim);
  }
}
