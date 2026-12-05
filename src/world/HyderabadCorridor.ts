import * as THREE from 'three';
import { Textures } from '../assets/ProceduralTextures';
import { CollisionSystem } from '../core/CollisionSystem';
import type { DistrictZone, Interactable, LandmarkInfo } from '../core/Types';
import { createPointedArchWall } from '../landmarks/Charminar';

interface StreamChunk {
  cx: number;
  cz: number;
  centerX: number;
  centerZ: number;
  group: THREE.Group;
}

interface MetroTrain {
  group: THREE.Group;
  t: number;
  dir: 1 | -1;
}

interface ShopCatalogEntry {
  title: string;
  sub: string;
  bg: string;
  awning: string;
}

const AFZALGUNJ_SHOPS: ShopCatalogEntry[] = [
  { title: 'AFZALGUNJ MEDICAL', sub: 'Wholesale Pharmacy • Since 1968', bg: '#18423a', awning: '#1f705b' },
  { title: 'OSMANIA DRY FRUITS', sub: 'Kashmiri Zafran, Badam & Kaju', bg: '#572a15', awning: '#c46f29' },
  { title: 'DECCAN HARDWARE', sub: 'Brass, Tools & Sanitaryware', bg: '#283342', awning: '#32527a' },
  { title: 'NAYAPUL IRANI CHAI', sub: 'Bun Maska & Osmania Biscuits', bg: '#5e1a1a', awning: '#b3342c' },
  { title: 'HIGH COURT BOOKS', sub: 'Law, Urdu & Heritage Texts', bg: '#382a1e', awning: '#8c5a2b' },
];

const ABIDS_TANKBUND_SHOPS: ShopCatalogEntry[] = [
  { title: 'FAMOUS ICE CREAM', sub: 'M.J. Market • Hand-Churned 1951', bg: '#5c1836', awning: '#c43967' },
  { title: 'KARACHI BAKERY • ABIDS', sub: 'Iconic Fruit Biscuits & Cakes', bg: '#751c1c', awning: '#d43b3b' },
  { title: 'ABIDS TEXTILES', sub: 'Suitings, Sherwani & Silk', bg: '#1e3554', awning: '#2d5785' },
  { title: 'BAWARCHI RESTAURANT', sub: 'Authentic Hyderabadi Dum Biryani', bg: '#1b472d', awning: '#297a49' },
  { title: 'PUNJAGUTTA JEWELLERS', sub: '22K Bridal Gold & Pearls', bg: '#4d2b12', awning: '#b87b28' },
  { title: 'HYDERABAD CENTRAL', sub: 'Lifestyle, Multiplex & Dining', bg: '#222b3d', awning: '#345480' },
];

const AMEERPET_SHOPS: ShopCatalogEntry[] = [
  { title: 'AMEERPET IT ACADEMY', sub: 'Java, Python, Cloud & AI Labs', bg: '#193357', awning: '#2a5a96' },
  { title: 'SATYAM TECH PLAZA', sub: 'Laptops, GPUs & IT Repairs', bg: '#262b33', awning: '#3e536b' },
  { title: 'PARADISE EXPRESS', sub: 'World Famous Hyderabadi Biryani', bg: '#591622', awning: '#a62639' },
  { title: 'UDUPI TIFFIN CENTRE', sub: 'Ghee Karam Dosa & Filter Coffee', bg: '#244a2a', awning: '#387a43' },
  { title: 'SRI SAI HOSTEL & PG', sub: 'Techies & Students Stay • Wi-Fi', bg: '#3d2c1e', awning: '#96653b' },
];

const KUKATPALLY_MIYAPUR_SHOPS: ShopCatalogEntry[] = [
  { title: 'PISTA HOUSE • KPHB', sub: 'Royal Haleem, Shawarma & Chai', bg: '#184a36', awning: '#267855' },
  { title: 'MEHFIL BIRYANI', sub: 'Charcoal Kebabs & Dum Handi', bg: '#5e1d16', awning: '#b8352a' },
  { title: 'KPHB FASHION BAZAAR', sub: 'Kanchipuram Silk & Bridal Wear', bg: '#4f1b47', awning: '#8c2d7e' },
  { title: 'FORUM SUJANA PLAZA', sub: 'IMAX Multiplex & Food Court', bg: '#1f2d45', awning: '#2f5282' },
  { title: 'RATNADEEP SUPER MARKET', sub: 'Fresh Groceries & Dairy 24x7', bg: '#1c4223', awning: '#2d7a3d' },
  { title: 'MIYAPUR ELECTRONICS', sub: 'Mobiles, Smart TVs & Service', bg: '#2b2f38', awning: '#3d5885' },
  { title: 'SHADAB EXPRESS', sub: 'Old City Taste in Miyapur', bg: '#4d2514', awning: '#a85128' },
];

export class HyderabadCorridor {
  public readonly group = new THREE.Group();
  private chunks: StreamChunk[] = [];
  private metroTrains: MetroTrain[] = [];
  private dynamicEarth: THREE.Mesh;

  private readonly nwStart = new THREE.Vector3(0, 0, -610);
  private readonly nwEnd = new THREE.Vector3(-1400, 0, -2120);
  private readonly nwAngle = Math.atan2(-1400, -1510);
  private readonly nwLength = Math.hypot(1400, 1510);

  constructor(
    scene: THREE.Scene,
    collision: CollisionSystem,
    asphaltMat: THREE.MeshStandardMaterial,
    landmarks: LandmarkInfo[],
    districts: DistrictZone[],
    interactables: Interactable[],
    onInspectLandmark: (lm: LandmarkInfo) => void
  ) {
    this.dynamicEarth = new THREE.Mesh(
      new THREE.PlaneGeometry(1600, 1600),
      new THREE.MeshStandardMaterial({ color: '#c4b497', roughness: 0.96 })
    );
    this.dynamicEarth.rotation.x = -Math.PI * 0.5;
    this.dynamicEarth.position.y = -0.02;
    this.dynamicEarth.receiveShadow = true;
    this.group.add(this.dynamicEarth);

    this.buildNorthCorridorAndMusi(collision, asphaltMat);
    this.buildDiagonalMetroHighway(collision, asphaltMat);
    this.buildHussainSagarAndBuddha(collision);
    this.buildCorridorStations(collision);
    this.buildHighwayGantriesAndBusStops(collision);
    this.buildMetroTrains();
    this.buildStreamedCityBlocks(collision);

    this.registerCorridorLandmarksAndDistricts(
      landmarks,
      districts,
      interactables,
      onInspectLandmark
    );

    scene.add(this.group);
  }

  public update(dt: number, playerPos: THREE.Vector3): void {
    this.dynamicEarth.position.x = Math.round(playerPos.x / 120) * 120;
    this.dynamicEarth.position.z = Math.round(playerPos.z / 120) * 120;

    for (let i = 0; i < this.chunks.length; i++) {
      const ch = this.chunks[i];
      const dx = ch.centerX - playerPos.x;
      const dz = ch.centerZ - playerPos.z;
      ch.group.visible = dx * dx + dz * dz <= 540 * 540;
    }

    for (const m of this.metroTrains) {
      m.t += m.dir * dt * 0.016;
      if (m.t >= 0.98) {
        m.t = 0.98;
        m.dir = -1;
      } else if (m.t <= 0.04) {
        m.t = 0.04;
        m.dir = 1;
      }
      m.group.position.lerpVectors(this.nwStart, this.nwEnd, m.t);
      m.group.position.y = 9.45;
      m.group.rotation.y = this.nwAngle + (m.dir === -1 ? Math.PI : 0);
    }
  }

  private buildNorthCorridorAndMusi(
    collision: CollisionSystem,
    asphaltMat: THREE.MeshStandardMaterial
  ): void {
    const roadLen = 450;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(18, roadLen), asphaltMat);
    road.rotation.x = -Math.PI * 0.5;
    road.position.set(0, 0.012, -398);
    road.receiveShadow = true;
    this.group.add(road);

    // Raised sidewalks along Afzalgunj North Road (avoiding Musi River span)
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: Textures.getCobbleTexture('#cfc3b0', '#9f9380'),
      roughness: 0.84,
    });
    for (const [zMin, zMax] of [
      [-304, -180],
      [-605, -386],
    ]) {
      const d = zMax - zMin;
      const cz = (zMin + zMax) * 0.5;
      for (const sx of [-11.5, 11.5]) {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(5, 0.18, d), sidewalkMat);
        sw.position.set(sx, 0.09, cz);
        sw.receiveShadow = true;
        this.group.add(sw);
        collision.addGroundSurface(sx - 2.5, sx + 2.5, zMin, zMax, 0.18);
      }
    }

    const lineMat = new THREE.MeshBasicMaterial({ color: '#e6c97a' });
    for (let z = -182; z >= -608; z -= 10) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 4.4), lineMat);
      dash.rotation.x = -Math.PI * 0.5;
      dash.position.set(0, 0.025, z);
      this.group.add(dash);
    }

    // Musi River
    const riverMat = new THREE.MeshStandardMaterial({
      color: '#2c6f73',
      roughness: 0.2,
      metalness: 0.25,
    });
    const river = new THREE.Mesh(new THREE.PlaneGeometry(760, 68), riverMat);
    river.rotation.x = -Math.PI * 0.5;
    river.position.set(0, 0.004, -345);
    this.group.add(river);

    // Nayapul Heritage Stone Bridge
    const stoneMat = new THREE.MeshStandardMaterial({
      map: Textures.getCobbleTexture('#a29788', '#756b5e'),
      roughness: 0.85,
    });
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(22, 0.36, 80), stoneMat);
    bridgeDeck.position.set(0, 0.18, -345);
    bridgeDeck.receiveShadow = true;
    this.group.add(bridgeDeck);
    collision.addGroundSurface(-11, 11, -385, -305, 0.36);

    for (const px of [-10.5, 10.5]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.15, 80), stoneMat);
      rail.position.set(px, 0.9, -345);
      rail.castShadow = true;
      this.group.add(rail);
      collision.addCenteredBox(px, 1.0, -345, 0.9, 2.0, 80, 'nayapul_rail');
    }

    // High Court / Osmania heritage hall on Musi South Bank
    const plasterMat = new THREE.MeshStandardMaterial({
      map: Textures.getPlasterTexture('#e6d5b8', '#cbb48e'),
      roughness: 0.78,
    });
    const courtHall = new THREE.Mesh(new THREE.BoxGeometry(44, 14, 22), plasterMat);
    courtHall.position.set(-48, 7, -295);
    courtHall.castShadow = true;
    const courtDome = new THREE.Mesh(
      new THREE.SphereGeometry(6.5, 14, 10),
      new THREE.MeshStandardMaterial({ color: '#c45a41', roughness: 0.65 })
    );
    courtDome.position.set(-48, 15.5, -295);
    const hcSign = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 2.1),
      new THREE.MeshStandardMaterial({
        map: Textures.getSignTexture('TELANGANA HIGH COURT', 'Heritage Red-Stone Dome • Musi Bank', '#4a1b19'),
      })
    );
    hcSign.position.set(-48, 6.2, -283.8);
    this.group.add(courtHall, courtDome, hcSign);
    collision.addCenteredBox(-48, 7, -295, 44, 16, 22, 'high_court');

    // Mozamjahi Market (M.J. Market) Clock Tower Landmark
    const mjMat = new THREE.MeshStandardMaterial({
      map: Textures.getCobbleTexture('#a59784', '#7b6f5e'),
      roughness: 0.84,
    });
    const mjBase = new THREE.Mesh(new THREE.BoxGeometry(22, 9, 22), mjMat);
    mjBase.position.set(28, 4.5, -560);
    mjBase.castShadow = true;
    const mjTower = new THREE.Mesh(new THREE.BoxGeometry(7.5, 16, 7.5), mjMat);
    mjTower.position.set(28, 13, -560);
    mjTower.castShadow = true;
    const mjDome = new THREE.Mesh(new THREE.SphereGeometry(3.8, 12, 10), plasterMat);
    mjDome.position.set(28, 22.2, -560);
    const mjSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.8, 1.7),
      new THREE.MeshStandardMaterial({
        map: Textures.getSignTexture('MOZAMJAHI MARKET', 'Historic Stone Clock Tower • 1935', '#362b21'),
      })
    );
    mjSign.position.set(16.9, 6.5, -560);
    mjSign.rotation.y = -Math.PI * 0.5;
    this.group.add(mjBase, mjTower, mjDome, mjSign);
    collision.addCenteredBox(28, 8, -560, 22, 18, 22, 'mj_market');
  }

  private buildDiagonalMetroHighway(
    collision: CollisionSystem,
    asphaltMat: THREE.MeshStandardMaterial
  ): void {
    const mid = new THREE.Vector3().lerpVectors(this.nwStart, this.nwEnd, 0.5);

    const hwy = new THREE.Mesh(new THREE.PlaneGeometry(26, this.nwLength + 30), asphaltMat);
    hwy.rotation.x = -Math.PI * 0.5;
    hwy.rotation.z = -this.nwAngle;
    hwy.position.set(mid.x, 0.014, mid.z);
    hwy.receiveShadow = true;
    this.group.add(hwy);

    const concreteMat = new THREE.MeshStandardMaterial({ color: '#c4c2bc', roughness: 0.82 });
    const redStripeMat = new THREE.MeshStandardMaterial({ color: '#b5282c', roughness: 0.55 });

    const viaduct = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.2, this.nwLength), concreteMat);
    viaduct.position.set(mid.x, 8.2, mid.z);
    viaduct.rotation.y = this.nwAngle;
    viaduct.castShadow = true;
    this.group.add(viaduct);

    const pillarCount = Math.floor(this.nwLength / 52);
    const pPos = new THREE.Vector3();
    for (let i = 1; i < pillarCount; i++) {
      const t = i / pillarCount;
      pPos.lerpVectors(this.nwStart, this.nwEnd, t);

      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 8.0, 10), concreteMat);
      pier.position.set(pPos.x, 4.0, pPos.z);
      pier.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.7, 1.8), redStripeMat);
      cap.position.set(pPos.x, 7.6, pPos.z);
      cap.rotation.y = this.nwAngle;
      this.group.add(pier, cap);

      collision.addCylinder(pPos.x, pPos.z, 1.15, 0, 8.5, 'metro_pillar');
    }

    const dashMat = new THREE.MeshBasicMaterial({ color: '#f0cf70' });
    for (let i = 0; i < Math.floor(this.nwLength / 14); i++) {
      const t = i / (this.nwLength / 14);
      pPos.lerpVectors(this.nwStart, this.nwEnd, t);
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 5.2), dashMat);
      dash.rotation.x = -Math.PI * 0.5;
      dash.rotation.z = -this.nwAngle;
      dash.position.set(pPos.x, 0.024, pPos.z);
      this.group.add(dash);
    }
  }

  private buildHussainSagarAndBuddha(collision: CollisionSystem): void {
    const lakeX = -105;
    const lakeZ = -935;
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#25798c',
      roughness: 0.16,
      metalness: 0.28,
    });
    const lake = new THREE.Mesh(new THREE.CircleGeometry(148, 28), waterMat);
    lake.rotation.x = -Math.PI * 0.5;
    lake.scale.set(1.25, 1.0, 0.95);
    lake.position.set(lakeX, 0.006, lakeZ);
    this.group.add(lake);

    const stoneMat = new THREE.MeshStandardMaterial({
      map: Textures.getCobbleTexture('#cfc4b0', '#948977'),
      roughness: 0.84,
    });
    const prom = new THREE.Mesh(new THREE.BoxGeometry(16, 0.35, 165), stoneMat);
    prom.position.set(-258, 0.175, lakeZ);
    prom.rotation.y = 0.25;
    prom.receiveShadow = true;
    this.group.add(prom);
    collision.addGroundSurface(-276, -240, lakeZ - 85, lakeZ + 85, 0.35);

    const tankSign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 1.8),
      new THREE.MeshStandardMaterial({
        map: Textures.getSignTexture('TANK BUND • NECKLACE RD', 'Hussain Sagar Lakefront Promenade', '#184054'),
      })
    );
    tankSign.position.set(-258, 3.2, lakeZ + 42);
    tankSign.rotation.y = -Math.PI * 0.35;
    this.group.add(tankSign);

    const rock = new THREE.Mesh(
      new THREE.CylinderGeometry(12, 16, 3.4, 12),
      new THREE.MeshStandardMaterial({ color: '#6b655c', roughness: 0.92 })
    );
    rock.position.set(lakeX, 1.7, lakeZ);

    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f4f2eb', roughness: 0.55 });
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5.2, 4.2, 12), whiteMat);
    pedestal.position.set(lakeX, 5.2, lakeZ);
    const buddhaTorso = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.8, 11.5, 12), whiteMat);
    buddhaTorso.position.set(lakeX, 12.8, lakeZ);
    buddhaTorso.castShadow = true;
    const buddhaHead = new THREE.Mesh(new THREE.SphereGeometry(1.75, 12, 10), whiteMat);
    buddhaHead.position.set(lakeX, 20.1, lakeZ);
    const ushnisha = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 8), whiteMat);
    ushnisha.position.set(lakeX, 21.8, lakeZ);

    // Hussain Sagar Waterfront Necklace Spur Loop & Lake Launch Ramp
    const neckMat = new THREE.MeshStandardMaterial({ color: '#3b3d42', roughness: 0.85 });
    const lakePier = new THREE.Mesh(new THREE.BoxGeometry(10, 0.32, 34), neckMat);
    lakePier.position.set(-224, 0.16, lakeZ);
    lakePier.rotation.y = Math.PI * 0.5;
    lakePier.receiveShadow = true;
    const rampSlope = new THREE.Mesh(
      new THREE.BoxGeometry(8, 0.25, 11),
      new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.65 })
    );
    rampSlope.position.set(-206, 1.4, lakeZ);
    rampSlope.rotation.y = Math.PI * 0.5;
    rampSlope.rotation.x = -0.24;
    this.group.add(lakePier, rampSlope);
    collision.addGroundSurface(-242, -214, lakeZ - 5, lakeZ + 5, 0.32);
    collision.addGroundSurface(-214, -208, lakeZ - 4.2, lakeZ + 4.2, 1.1);
    collision.addGroundSurface(-208, -201, lakeZ - 4.2, lakeZ + 4.2, 2.35);

    this.group.add(rock, pedestal, buddhaTorso, buddhaHead, ushnisha);
  }

  private buildCorridorStations(collision: CollisionSystem): void {
    this.addMetroStation(
      -620,
      -1280,
      'AMEERPET METRO',
      'Red & Blue Line Interchange',
      '#1e3554',
      collision
    );

    this.addMetroStation(
      -1020,
      -1710,
      'KUKATPALLY • KPHB',
      'NH-65 Metro Hub & Commercial Strip',
      '#4a1f28',
      collision
    );

    this.addMetroStation(
      -1400,
      -2120,
      'MIYAPUR TERMINAL',
      'North-West Gateway of Hyderabad Metro',
      '#1d4b3a',
      collision
    );

    const plazaMat = new THREE.MeshStandardMaterial({
      map: Textures.getCobbleTexture('#bdb2a0', '#8f8474'),
      roughness: 0.85,
    });
    const miyapurPlaza = new THREE.Mesh(new THREE.CircleGeometry(36, 24), plazaMat);
    miyapurPlaza.rotation.x = -Math.PI * 0.5;
    miyapurPlaza.position.set(-1400, 0.02, -2120);
    miyapurPlaza.receiveShadow = true;
    this.group.add(miyapurPlaza);

    // Miyapur Mega Sky Ramp facing SE back down the highway
    const miyRamp = new THREE.Mesh(
      new THREE.BoxGeometry(9, 0.3, 13),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.22, roughness: 0.55 })
    );
    miyRamp.position.set(-1384, 1.65, -2102);
    miyRamp.rotation.y = this.nwAngle + Math.PI;
    miyRamp.rotation.x = 0.26;
    this.group.add(miyRamp);
    collision.addGroundSurface(-1392, -1382, -2112, -2102, 1.25);
    collision.addGroundSurface(-1382, -1374, -2102, -2094, 2.65);

    const archMat = new THREE.MeshStandardMaterial({
      map: Textures.getPlasterTexture('#e6d9bf', '#c9b694'),
      roughness: 0.76,
    });
    const miyapurArch = createPointedArchWall(24, 13.5, 2.8, 14, 5.5, 11, archMat);
    miyapurArch.position.set(-1380, 0, -2098);
    miyapurArch.rotation.y = this.nwAngle;
    this.group.add(miyapurArch);
  }

  private buildHighwayGantriesAndBusStops(collision: CollisionSystem): void {
    const steelMat = new THREE.MeshStandardMaterial({ color: '#454a52', roughness: 0.45, metalness: 0.6 });
    const redMat = new THREE.MeshStandardMaterial({ color: '#b5282c', roughness: 0.55 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#78b4cf', transparent: true, opacity: 0.45 });

    // Overhead Green Highway Directional Gantries
    const gantries: Array<{ x: number; z: number; rotY: number; l1: string; l2: string }> = [
      { x: 0, z: -265, rotY: 0, l1: 'NAYAPUL • MUSI RIVER ↑', l2: 'M.J. MARKET 300M  |  TANK BUND 1.2KM' },
      { x: -120, z: -740, rotY: this.nwAngle, l1: '← TANK BUND & BUDDHA', l2: 'AMEERPET ↑  |  MIYAPUR NH-65 ↑' },
      { x: -820, z: -1495, rotY: this.nwAngle, l1: 'KUKATPALLY • KPHB ↑', l2: 'JNTU 1KM  |  MIYAPUR TERMINAL 2KM' },
    ];

    for (const gDef of gantries) {
      const g = new THREE.Group();
      g.position.set(gDef.x, 0, gDef.z);
      g.rotation.y = gDef.rotY;

      for (const sx of [-11.5, 11.5]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 7.2, 8), steelMat);
        post.position.set(sx, 3.6, 0);
        g.add(post);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(23.5, 0.28, 0.28), steelMat);
      beam.position.set(0, 6.9, 0);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(11.5, 2.3, 0.16),
        new THREE.MeshStandardMaterial({
          map: Textures.getHighwaySignTexture(gDef.l1, gDef.l2),
        })
      );
      board.position.set(0, 6.4, 0.2);
      g.add(beam, board);
      this.group.add(g);
    }

    // TSRTC Glass Bus Shelters with Stop Name Signs
    const stops: Array<{ x: number; z: number; rotY: number; name: string }> = [
      { x: -13.2, z: -535, rotY: Math.PI * 0.5, name: 'M.J. MARKET STOP' },
      { x: -420, z: -1085, rotY: this.nwAngle + Math.PI * 0.5, name: 'PUNJAGUTTA STOP' },
      { x: -645, z: -1298, rotY: this.nwAngle + Math.PI * 0.5, name: 'AMEERPET BUS BAY' },
      { x: -1045, z: -1728, rotY: this.nwAngle + Math.PI * 0.5, name: 'KPHB COLONY STOP' },
      { x: -1372, z: -2105, rotY: this.nwAngle - Math.PI * 0.5, name: 'MIYAPUR BUS BAY' },
    ];

    for (const st of stops) {
      const sg = new THREE.Group();
      sg.position.set(st.x, 0, st.z);
      sg.rotation.y = st.rotY;

      const back = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.4, 0.12), glassMat);
      back.position.set(0, 1.3, -0.7);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 1.8), redMat);
      roof.position.set(0, 2.65, 0);
      roof.castShadow = true;
      const bench = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 0.5), steelMat);
      bench.position.set(0, 0.52, -0.35);
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(4.6, 0.75),
        new THREE.MeshStandardMaterial({
          map: Textures.getSignTexture(st.name, 'TSRTC City Bus • Route 219 / 113', '#8c191d'),
        })
      );
      sign.position.set(0, 2.95, 0.85);
      sg.add(back, roof, bench, sign);
      this.group.add(sg);
      collision.addCenteredBox(st.x, 1.2, st.z, 2.4, 2.6, 2.4, 'bus_shelter');
    }
  }

  private addMetroStation(
    x: number,
    z: number,
    title: string,
    sub: string,
    bgColor: string,
    collision: CollisionSystem
  ): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = this.nwAngle;

    const steelMat = new THREE.MeshStandardMaterial({ color: '#dce2e8', roughness: 0.35, metalness: 0.65 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#4e8ca8',
      roughness: 0.15,
      transparent: true,
      opacity: 0.7,
    });
    const redMat = new THREE.MeshStandardMaterial({ color: '#bf262c', roughness: 0.45 });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(16, 4.2, 46), steelMat);
    deck.position.y = 9.8;
    deck.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.6, 48), redMat);
    roof.position.y = 13.2;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(16.2, 2.2, 42), glassMat);
    sideGlass.position.y = 11.4;
    g.add(deck, roof, sideGlass);

    for (const sx of [-15.5, 15.5]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(5.5, 11, 10), steelMat);
      tower.position.set(sx, 5.5, 0);
      tower.castShadow = true;
      g.add(tower);
      const wx = x + Math.cos(this.nwAngle) * sx;
      const wz = z - Math.sin(this.nwAngle) * sx;
      collision.addCenteredBox(wx, 5.5, wz, 7, 11, 9, 'metro_stair_tower');
    }

    const signTex = Textures.getSignTexture(title, sub, bgColor);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 2.4),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(0, 7.6, 23.2);
    g.add(sign);

    this.group.add(g);
  }

  private buildMetroTrains(): void {
    const trainMat = new THREE.MeshStandardMaterial({ color: '#e6eaee', roughness: 0.3, metalness: 0.45 });
    const redMat = new THREE.MeshStandardMaterial({ color: '#c9262c', roughness: 0.4 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#223344', roughness: 0.2 });

    [0.18, 0.72].forEach((startT, idx) => {
      const tg = new THREE.Group();
      for (let c = -1; c <= 1; c++) {
        const car = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 12.5), trainMat);
        car.position.z = c * 13.2;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.45, 12.55), redMat);
        stripe.position.set(0, -0.5, c * 13.2);
        const win = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.85, 11.2), glassMat);
        win.position.set(0, 0.35, c * 13.2);
        tg.add(car, stripe, win);
      }
      this.group.add(tg);
      this.metroTrains.push({
        group: tg,
        t: startT,
        dir: idx === 0 ? 1 : -1,
      });
    });
  }

  private buildStreamedCityBlocks(collision: CollisionSystem): void {
    const chunkMap = new Map<string, StreamChunk>();
    const getChunk = (wx: number, wz: number): StreamChunk => {
      const cx = Math.floor(wx / 160);
      const cz = Math.floor(wz / 160);
      const key = `${cx},${cz}`;
      let ch = chunkMap.get(key);
      if (!ch) {
        ch = {
          cx,
          cz,
          centerX: (cx + 0.5) * 160,
          centerZ: (cz + 0.5) * 160,
          group: new THREE.Group(),
        };
        this.group.add(ch.group);
        chunkMap.set(key, ch);
        this.chunks.push(ch);
      }
      return ch;
    };

    const wallColors = ['#e5d6bd', '#d4dce3', '#e0cab0', '#cfd8d3', '#e4d0ba', '#c8d1db'];
    const trimMat = new THREE.MeshStandardMaterial({ color: '#b5aa98', roughness: 0.75 });
    const shutterMat = new THREE.MeshStandardMaterial({
      map: Textures.getShutterTexture('#445b5e'),
      roughness: 0.6,
      metalness: 0.3,
    });
    const glassShopMat = new THREE.MeshStandardMaterial({
      color: '#223645',
      roughness: 0.2,
      metalness: 0.35,
    });
    const winGridMat = new THREE.MeshStandardMaterial({
      map: Textures.getWindowGridTexture('#2a3642', '#5c87a3'),
      roughness: 0.25,
      metalness: 0.3,
    });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#24272b', roughness: 0.5, metalness: 0.6 });
    const tankMat = new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.65 });
    const globeMat = new THREE.MeshStandardMaterial({
      color: '#fff4d2',
      emissive: '#ffd584',
      emissiveIntensity: 0.5,
    });
    const treeTrunkMat = new THREE.MeshStandardMaterial({ color: '#5c432c', roughness: 0.9 });
    const treeLeafMat = new THREE.MeshStandardMaterial({ color: '#45763a', roughness: 0.85 });

    const pickShop = (wz: number, seed: number): ShopCatalogEntry => {
      if (wz > -530) return AFZALGUNJ_SHOPS[seed % AFZALGUNJ_SHOPS.length];
      if (wz > -1140) return ABIDS_TANKBUND_SHOPS[seed % ABIDS_TANKBUND_SHOPS.length];
      if (wz > -1540) return AMEERPET_SHOPS[seed % AMEERPET_SHOPS.length];
      return KUKATPALLY_MIYAPUR_SHOPS[seed % KUKATPALLY_MIYAPUR_SHOPS.length];
    };

    const addDetailedCorridorBuilding = (
      wx: number,
      wz: number,
      w: number,
      d: number,
      h: number,
      rotY: number,
      faceLocalAngle: number,
      seed: number,
      isFrontRow: boolean
    ) => {
      if (Math.hypot(wx + 105, wz + 935) < 168) return;
      if (wz > -385 && wz < -305) return;

      const ch = getChunk(wx, wz);
      const col = wallColors[seed % wallColors.length];
      const mat = new THREE.MeshStandardMaterial({
        map: Textures.getPlasterTexture(col, '#b8b0a2'),
        roughness: 0.78,
      });

      const bg = new THREE.Group();
      bg.position.set(wx, 0, wz);
      bg.rotation.y = rotY;

      // Main structure
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      body.position.y = h * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      bg.add(body);

      // Floor cornice ledges & roof parapet + Sintex water tank
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.36, d + 0.5), trimMat);
      cornice.position.y = h + 0.14;
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.65, d + 0.2), mat);
      parapet.position.y = h + 0.55;
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.3, 10), tankMat);
      tank.position.set(w * 0.22, h + 1.3, 0);
      bg.add(cornice, parapet, tank);

      if (isFrontRow) {
        // Orient storefront details directly toward the street (+X or -X in local block space)
        const shop = pickShop(wz, seed);
        const facadeGroup = new THREE.Group();
        facadeGroup.rotation.y = faceLocalAngle;
        const frontZ = d * 0.5 + 0.06;

        // Ground-floor retail bays (shutters + glass doorway)
        const bays = 3;
        const bayStep = (w - 1.4) / bays;
        for (let b = 0; b < bays; b++) {
          const bx = (b - 1) * bayStep;
          const bay = new THREE.Mesh(
            new THREE.BoxGeometry(bayStep * 0.78, 3.0, 0.14),
            b === 1 ? glassShopMat : shutterMat
          );
          bay.position.set(bx, 1.55, frontZ);
          facadeGroup.add(bay);
        }

        // Colorful Shop Awning
        const awningMat = new THREE.MeshStandardMaterial({ color: shop.awning, roughness: 0.8 });
        const awning = new THREE.Mesh(new THREE.BoxGeometry(w - 0.8, 0.14, 1.75), awningMat);
        awning.position.set(0, 3.45, frontZ + 0.8);
        awning.rotation.x = 0.22;
        awning.castShadow = true;
        facadeGroup.add(awning);

        // Bold Illuminated Shop Name Signboard
        const signTex = Textures.getSignTexture(shop.title, shop.sub, shop.bg);
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(Math.min(w - 1.2, 8.6), 1.6),
          new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })
        );
        sign.position.set(0, 4.35, frontZ + 0.18);
        facadeGroup.add(sign);

        // Upper-story window grid & balcony railings
        if (h >= 8.5) {
          const upperH = h - 5.2;
          const winPanel = new THREE.Mesh(new THREE.PlaneGeometry(w - 1.6, upperH), winGridMat);
          winPanel.position.set(0, 5.2 + upperH * 0.5, frontZ + 0.04);
          facadeGroup.add(winPanel);

          const balSlab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.18, 1.05), trimMat);
          balSlab.position.set(0, 5.15, frontZ + 0.48);
          const balRail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.65, 0.08), ironMat);
          balRail.position.set(0, 5.55, frontZ + 0.96);
          facadeGroup.add(balSlab, balRail);
        }

        bg.add(facadeGroup);

        // Roadside Streetlamp beside front-row block
        if (seed % 2 === 0) {
          const lx = wx + Math.cos(rotY) * (faceLocalAngle > 0 ? w * 0.5 + 3.2 : -(w * 0.5 + 3.2));
          const lz = wz - Math.sin(rotY) * (faceLocalAngle > 0 ? w * 0.5 + 3.2 : -(w * 0.5 + 3.2));
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 4.6, 6), ironMat);
          pole.position.set(lx, 2.3, lz);
          const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), globeMat);
          globe.position.set(lx, 4.75, lz);
          ch.group.add(pole, globe);
        }
      } else if (h >= 12) {
        const winBox = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, h * 0.65, d + 0.2), winGridMat);
        winBox.position.y = h * 0.54;
        bg.add(winBox);
      }

      ch.group.add(bg);

      const span = Math.max(w, d) * 0.88;
      collision.addCenteredBox(wx, h * 0.5, wz, span, h, span, 'corridor_bldg');

      if (isFrontRow && seed % 2 === 1) {
        const tx = wx + Math.cos(rotY) * (faceLocalAngle > 0 ? w * 0.5 + 3.0 : -(w * 0.5 + 3.0));
        const tz = wz - Math.sin(rotY) * (faceLocalAngle > 0 ? w * 0.5 + 3.0 : -(w * 0.5 + 3.0));
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 2.8, 6), treeTrunkMat);
        trunk.position.set(tx, 1.4, tz);
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.85, 0), treeLeafMat);
        crown.position.set(tx, 3.6, tz);
        ch.group.add(trunk, crown);
      }
    };

    // North-South Afzalgunj Avenue blocks (z = -200 to -580)
    let seed = 1;
    for (let z = -215; z >= -585; z -= 34) {
      for (const side of [-1, 1]) {
        if (side === 1 && Math.abs(z + 560) < 30) continue;
        const bx = side * 26;
        const h = 9 + (seed % 4) * 3.5;
        // Side -1 faces +X (rot local +PI/2), Side +1 faces -X (rot local -PI/2)
        addDetailedCorridorBuilding(bx, z, 20, 18, h, 0, side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5, seed++, true);
      }
    }

    // Diagonal NH-65 Corridor blocks from (-610) to Miyapur (-2120)
    const perpX = Math.cos(this.nwAngle);
    const perpZ = -Math.sin(this.nwAngle);
    const p = new THREE.Vector3();
    const steps = 62;

    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      p.lerpVectors(this.nwStart, this.nwEnd, t);

      for (const side of [-1, 1]) {
        const offset = 27 + (seed % 3) * 1.5;
        const bx = p.x + perpX * side * offset;
        const bz = p.z + perpZ * side * offset;
        const baseH = t > 0.35 ? 13 : 9.5;
        const h = baseH + (seed % 5) * 3.8;
        addDetailedCorridorBuilding(
          bx,
          bz,
          20,
          18,
          h,
          this.nwAngle,
          side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5,
          seed++,
          true
        );

        if (i % 2 === 0) {
          const bx2 = p.x + perpX * side * (offset + 28);
          const bz2 = p.z + perpZ * side * (offset + 28);
          addDetailedCorridorBuilding(bx2, bz2, 24, 24, h + 8, this.nwAngle, 0, seed + 11, false);
        }
      }
    }
  }

  private registerCorridorLandmarksAndDistricts(
    landmarks: LandmarkInfo[],
    districts: DistrictZone[],
    interactables: Interactable[],
    onInspectLandmark: (lm: LandmarkInfo) => void
  ): void {
    districts.push(
      { id: 'musi_nayapul', name: 'Musi River & Nayapul Bridge', minX: -120, maxX: 120, minZ: -410, maxZ: -260, priority: 3 },
      { id: 'mj_abids', name: 'Mozamjahi Market & Abids', minX: -90, maxX: 90, minZ: -630, maxZ: -460, priority: 3 },
      { id: 'tank_bund', name: 'Tank Bund & Hussain Sagar', minX: -420, maxX: -40, minZ: -1120, maxZ: -740, priority: 3 },
      { id: 'ameerpet', name: 'Ameerpet Metro Interchange', minX: -780, maxX: -460, minZ: -1460, maxZ: -1160, priority: 4 },
      { id: 'kukatpally', name: 'Kukatpally & KPHB Hub', minX: -1180, maxX: -860, minZ: -1880, maxZ: -1580, priority: 4 },
      { id: 'miyapur', name: 'Miyapur Metro Terminal', minX: -1580, maxX: -1220, minZ: -2280, maxZ: -1960, priority: 4 }
    );

    const extraLandmarks: LandmarkInfo[] = [
      {
        id: 'musi_bridge',
        name: 'Musi River & Nayapul',
        subtitle: 'Historic River Crossing • North of Old City',
        description: 'Stone bridge spanning the Musi River between High Court and Afzalgunj.',
        history:
          'Built in the 19th century across the Musi River, Nayapul connects the historic walled core of Charminar and High Court with Mozamjahi Market, Abids, and New Hyderabad.',
        position: new THREE.Vector3(0, 0, -345),
        discoveryRadius: 38,
        interactRadius: 28,
        color: '#4ea8b8',
        discovered: false,
      },
      {
        id: 'mj_market',
        name: 'Mozamjahi Market',
        subtitle: '1935 Deccani Granite Clock Tower',
        description: 'Iconic triangular stone market and clock tower on the road to Abids.',
        history:
          'Constructed in 1935 during the reign of Mir Osman Ali Khan, Mozamjahi Market is famed for its granite arches, central clock tower, attar stalls, and Famous Ice Cream.',
        position: new THREE.Vector3(16, 0, -560),
        discoveryRadius: 36,
        interactRadius: 26,
        color: '#d89b56',
        discovered: false,
      },
      {
        id: 'hussain_sagar',
        name: 'Hussain Sagar & Buddha',
        subtitle: 'Tank Bund Lakefront • Heart of Twin Cities',
        description: 'Expansive lake and monolithic white Buddha Statue on Gibraltar Rock.',
        history:
          'Excavated in 1563 CE by Ibrahim Quli Qutb Shah, Hussain Sagar links Hyderabad and Secunderabad along Tank Bund promenade, crowned by the monolithic white Buddha Statue.',
        position: new THREE.Vector3(-258, 0, -935),
        discoveryRadius: 55,
        interactRadius: 42,
        color: '#5ec9db',
        discovered: false,
      },
      {
        id: 'ameerpet_metro',
        name: 'Ameerpet Metro Hub',
        subtitle: 'Red & Blue Line Interchange',
        description: 'Bustling elevated Metro junction and IT training hub along NH-65.',
        history:
          'Ameerpet is Hyderabad Metro Rail’s busiest elevated interchange, linking the Miyapur–LB Nagar Red Line with the Nagole–Raidurg Blue Line.',
        position: new THREE.Vector3(-620, 0, -1280),
        discoveryRadius: 48,
        interactRadius: 34,
        color: '#e66465',
        discovered: false,
      },
      {
        id: 'miyapur_terminal',
        name: 'Miyapur Metro Terminal',
        subtitle: 'North-West Terminus of Hyderabad',
        description: 'Gateway plaza and terminating Red Line station in Miyapur.',
        history:
          'Marking the north-western terminus of Hyderabad’s Red Line Metro corridor along NH-65, Miyapur anchors the fast-growing residential and transit belt beyond Kukatpally.',
        position: new THREE.Vector3(-1400, 0, -2120),
        discoveryRadius: 55,
        interactRadius: 40,
        color: '#6be09a',
        discovered: false,
      },
    ];

    landmarks.push(...extraLandmarks);
    for (const lm of extraLandmarks) {
      interactables.push({
        id: `inspect_${lm.id}`,
        label: `Inspect ${lm.name}`,
        position: lm.position,
        radius: lm.interactRadius,
        onInteract: () => onInspectLandmark(lm),
      });
    }
  }
}
