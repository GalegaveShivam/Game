import * as THREE from 'three';
import { createDeccaniBuilding } from '../buildings/DeccaniBuilding';
import { CollisionSystem } from '../core/CollisionSystem';
import type { DistrictZone, Interactable, LandmarkInfo } from '../core/Types';
import { Charminar } from '../landmarks/Charminar';
import { ChowmahallaPalace } from '../landmarks/ChowmahallaPalace';
import { GulzarHouz } from '../landmarks/GulzarHouz';
import { LaadBazaar } from '../landmarks/LaadBazaar';
import { MeccaMasjid } from '../landmarks/MeccaMasjid';
import type { DrivableVehicle } from '../traffic/DrivableVehicle';
import { HyderabadCorridor } from './HyderabadCorridor';
import { RoadNetwork } from './RoadNetwork';
import { StreetProps } from './StreetProps';
import { StreetStalls } from './StreetStalls';
import { TrafficSignals } from './TrafficSignals';

export class OldHyderabadWorld {
  public readonly buildingsGroup = new THREE.Group();
  public readonly charminar: Charminar;
  public readonly meccaMasjid: MeccaMasjid;
  public readonly laadBazaar: LaadBazaar;
  public readonly gulzarHouz: GulzarHouz;
  public readonly chowmahalla: ChowmahallaPalace;
  public readonly roads: RoadNetwork;
  public readonly props: StreetProps;
  public readonly stalls: StreetStalls;
  public readonly signals: TrafficSignals;
  public readonly corridor: HyderabadCorridor;

  public readonly landmarks: LandmarkInfo[] = [];
  public readonly districts: DistrictZone[] = [];
  public readonly interactables: Interactable[] = [];

  constructor(
    scene: THREE.Scene,
    collision: CollisionSystem,
    onInspectLandmark: (landmark: LandmarkInfo) => void,
    onChaiInteract: () => void,
    onStallModal: (title: string, body: string) => void,
    onClimbBalcony: (up: boolean) => void,
    onOpenAmmuNation: () => void
  ) {
    this.roads = new RoadNetwork(scene, collision);
    this.charminar = new Charminar(scene, collision);
    this.meccaMasjid = new MeccaMasjid(scene, collision);
    this.laadBazaar = new LaadBazaar(scene, collision);
    this.gulzarHouz = new GulzarHouz(scene, collision);
    this.chowmahalla = new ChowmahallaPalace(scene, collision);
    this.props = new StreetProps(scene, collision);

    this.buildSurroundingBuildings(collision);
    this.buildAmmuNationMarker(scene);
    scene.add(this.buildingsGroup);

    this.setupDistrictsAndLandmarks(onInspectLandmark, onChaiInteract, onClimbBalcony, onOpenAmmuNation);
    this.stalls = new StreetStalls(scene, collision, this.interactables, onStallModal);
    this.signals = new TrafficSignals(scene);
    this.corridor = new HyderabadCorridor(
      scene,
      collision,
      this.roads.asphaltMat,
      this.landmarks,
      this.districts,
      this.interactables,
      onInspectLandmark
    );
  }

  private buildAmmuNationMarker(scene: THREE.Scene): void {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.3, 20),
      new THREE.MeshBasicMaterial({ color: '#ff5242', side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.set(35, 0.21, -12.2);
    scene.add(ring);
  }

  public update(
    dt: number,
    elapsed: number,
    collision: CollisionSystem,
    vehicles: readonly DrivableVehicle[],
    playerPos: THREE.Vector3
  ): void {
    this.gulzarHouz.update(elapsed);
    this.stalls.update(dt, collision, vehicles);
    this.signals.update(dt);
    this.corridor.update(dt, playerPos);
  }

  public getDistrictAt(x: number, z: number): string {
    let best: DistrictZone | null = null;
    for (const d of this.districts) {
      if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) {
        if (!best || d.priority > best.priority) {
          best = d;
        }
      }
    }
    if (best) return best.name;
    return z < -200 ? 'NH-65 Metro Corridor' : 'Old Hyderabad Streets';
  }

  private buildSurroundingBuildings(collision: CollisionSystem): void {
    // 1. South-East Corner near Charminar: Iconic Nimrah Cafe & Bakery (real-world south-east of Charminar!)
    createDeccaniBuilding(this.buildingsGroup, collision, {
      x: 24,
      z: 40,
      width: 18,
      depth: 13,
      height: 8.2,
      rotationY: -Math.PI * 0.5,
      wallColor: '#ead9be',
      trimColor: '#8d3b2e',
      signTitle: 'NIMRAH CAFE & BAKERY',
      signSubtitle: 'Irani Chai & Osmania Biscuits',
      signBg: '#4c1d18',
    });

    // 2. Shalibanda Road (South +Z avenue, East & West buildings)
    const southEastShops = [
      { z: 64, title: 'DECCAN BIRYANI HOUSE', sub: 'Hyderabadi Dum Biryani', wall: '#e4cfac', bg: '#1e422e' },
      { z: 90, title: 'SHAH ALI BANDA SILKS', sub: 'Traditional Handloom', wall: '#d8c5a8', bg: '#4e2139' },
      { z: 118, title: 'CHARMINAR EMPORIUM', sub: 'Bidriware & Handicrafts', wall: '#dfd5c3', bg: '#2c2f48' },
      { z: 148, title: 'OLD CITY BOOK DEPOT', sub: 'Urdu & Deccan Heritage', wall: '#e8d7b6', bg: '#3e2c1d' },
    ];
    for (const s of southEastShops) {
      createDeccaniBuilding(this.buildingsGroup, collision, {
        x: 22,
        z: s.z,
        width: 21,
        depth: 12,
        height: 8.5 + (s.z % 3),
        rotationY: -Math.PI * 0.5,
        wallColor: s.wall,
        signTitle: s.title,
        signSubtitle: s.sub,
        signBg: s.bg,
      });
    }

    // Shalibanda Road West Side (South of Mecca Masjid)
    for (const [z, title, sub] of [
      [114, 'MECCA MASJID COMPLEX', 'Heritage Stone Arcade'],
      [142, 'SHALIBANDA PERFUMERS', 'Traditional Ittar & Loban'],
      [170, 'KHAWJA BAZAAR TRADERS', 'Spices & Dry Fruits'],
    ] as const) {
      createDeccaniBuilding(this.buildingsGroup, collision, {
        x: -22,
        z,
        width: 22,
        depth: 12,
        height: 9.2,
        rotationY: Math.PI * 0.5,
        wallColor: '#dfd1b9',
        signTitle: title,
        signSubtitle: sub,
        signBg: '#2b3342',
      });
    }

    // 3. Patthar Gatti Road (North -Z avenue between Charminar & Gulzar Houz)
    const northShops = [
      { x: -22, z: -42, rot: Math.PI * 0.5, title: 'PATTHAR GATTI PEARLS', sub: 'Moti Bazaar • Since 1924', bg: '#1b384e' },
      { x: 22, z: -42, rot: -Math.PI * 0.5, title: 'NIZAM JEWELLERS', sub: 'Kundan & Jadau Heritage', bg: '#4a1b2d' },
      { x: -22, z: -92, rot: Math.PI * 0.5, title: 'MADINA TEXTILES', sub: 'Zari, Brocade & Sherwani', bg: '#254434' },
      { x: 22, z: -92, rot: -Math.PI * 0.5, title: 'GULZAR SWEET HOUSE', sub: 'Qubani ka Meetha & Haleem', bg: '#5a2d14' },
    ];
    for (const n of northShops) {
      createDeccaniBuilding(this.buildingsGroup, collision, {
        x: n.x,
        z: n.z,
        width: 22,
        depth: 12,
        height: 9.8,
        rotationY: n.rot,
        wallColor: '#e8dac0',
        trimColor: '#c38452',
        signTitle: n.title,
        signSubtitle: n.sub,
        signBg: n.bg,
      });
    }

    // Buildings framing Gulzar Houz North perimeter (leaving North corridor road to Musi River open!)
    for (const gx of [-24, 24]) {
      createDeccaniBuilding(this.buildingsGroup, collision, {
        x: gx,
        z: -170,
        width: 18,
        depth: 12,
        height: 10.5,
        rotationY: 0,
        wallColor: '#e2d2b5',
        signTitle: gx === -24 ? 'GULZAR HOUZ ARCADE' : 'MADINA HERITAGE',
        signSubtitle: 'Gateway to Musi River & Miyapur',
        signBg: '#2e241b',
      });
    }

    // 4. Sardar Mahal Road (East +X avenue from Charminar) — featuring Ammu-Nation at x=35
    createDeccaniBuilding(this.buildingsGroup, collision, {
      x: 35,
      z: -20,
      width: 14,
      depth: 12,
      height: 8.6,
      rotationY: 0,
      wallColor: '#d9c8b4',
      trimColor: '#8c2822',
      signTitle: 'AMMU-NATION',
      signSubtitle: 'Deccan Arms, Lathi & Body Armor',
      signBg: '#4f1210',
    });

    const eastRoadBuildings = [
      { x: 56, z: -20, rot: 0, title: 'SARDAR MAHAL ARCHIVE', sub: 'Nizami European-Deccani Wing', bg: '#2d3748' },
      { x: 84, z: -20, rot: 0, title: 'KALI KAMAN HAVELI', sub: 'Old City Heritage Residence', bg: '#4b2d22' },
      { x: 112, z: -20, rot: 0, title: 'DECCAN HANDICRAFTS', sub: 'Kalamkari & Brassware', bg: '#1e423d' },
      { x: 48, z: 20, rot: Math.PI, title: 'HYDERABAD TEA HOUSE', sub: 'Zafrani Chai & Samosas', bg: '#57281c' },
      { x: 78, z: 20, rot: Math.PI, title: 'ASIFIA HERITAGE BLOCK', sub: 'Lime Plaster Colonnade', bg: '#382e24' },
      { x: 108, z: 20, rot: Math.PI, title: 'MINAR BAZAAR STORES', sub: 'Spices, Dates & Attar', bg: '#283d2e' },
    ];
    for (const eb of eastRoadBuildings) {
      createDeccaniBuilding(this.buildingsGroup, collision, {
        x: eb.x,
        z: eb.z,
        width: 22,
        depth: 13,
        height: 9.2,
        rotationY: eb.rot,
        wallColor: '#e6d8be',
        signTitle: eb.title,
        signSubtitle: eb.sub,
        signBg: eb.bg,
      });
    }
  }

  private setupDistrictsAndLandmarks(
    onInspectLandmark: (landmark: LandmarkInfo) => void,
    onChaiInteract: () => void,
    onClimbBalcony: (up: boolean) => void,
    onOpenAmmuNation: () => void
  ): void {
    this.districts.push(
      { id: 'charminar_plaza', name: 'Charminar Central Plaza', minX: -28, maxX: 28, minZ: -28, maxZ: 28, priority: 3 },
      { id: 'laad_bazaar', name: 'Laad Bazaar (Choodi Bazaar)', minX: -168, maxX: -28, minZ: -24, maxZ: 24, priority: 3 },
      { id: 'chowmahalla', name: 'Chowmahalla Palace Courtyard', minX: -245, maxX: -168, minZ: -35, maxZ: 35, priority: 4 },
      { id: 'mecca_masjid', name: 'Mecca Masjid Courtyard', minX: -135, maxX: -32, minZ: 32, maxZ: 98, priority: 3 },
      { id: 'gulzar_houz', name: 'Gulzar Houz & Char Kaman', minX: -36, maxX: 36, minZ: -175, maxZ: -110, priority: 3 },
      { id: 'patthar_gatti', name: 'Patthar Gatti Road', minX: -26, maxX: 26, minZ: -110, maxZ: -28, priority: 2 },
      { id: 'shalibanda', name: 'Shalibanda Road', minX: -26, maxX: 26, minZ: 28, maxZ: 190, priority: 2 },
      { id: 'sardar_mahal', name: 'Sardar Mahal Road', minX: 28, maxX: 250, minZ: -26, maxZ: 26, priority: 2 },
      { id: 'stunt_park', name: 'Charminar Stunt Park & Skyway', minX: 112, maxX: 198, minZ: 28, maxZ: 205, priority: 4 },
      { id: 'east_ring', name: 'Old City East Ring Boulevard', minX: 170, maxX: 202, minZ: -150, maxZ: 205, priority: 3 }
    );

    const landmarkDefs: LandmarkInfo[] = [
      {
        id: 'charminar',
        name: 'Charminar',
        subtitle: 'Built 1591 CE • Heart of Old Hyderabad',
        description: 'Four monumental Qutb Shahi arches and 48m octagonal minarets at the center of the Old City.',
        history:
          'Commissioned in 1591 CE by Muhammad Quli Qutb Shah to mark the founding of Hyderabad. Each of its four grand pointed arches faces a cardinal avenue—Patthar Gatti to the north, Laad Bazaar to the west, Shalibanda to the south, and Sardar Mahal Road to the east.',
        position: new THREE.Vector3(0, 0, 0),
        discoveryRadius: 22,
        interactRadius: 19,
        color: '#e6b85c',
        discovered: false,
      },
      {
        id: 'laad_bazaar',
        name: 'Laad Bazaar',
        subtitle: 'Historic Bangle & Pearl Market',
        description: 'Bustling heritage market extending west from Charminar, famed for lac bangles and pearls.',
        history:
          'Directly west of Charminar, Laad Bazaar ("Choodi Bazaar") has thrived since the Qutb Shahi and Asaf Jahi eras. Its arched shopfronts shimmer with handcrafted lac bangles, pearls, attar perfumes, and bridal zardozi textiles.',
        position: new THREE.Vector3(-56, 0, 0),
        discoveryRadius: 24,
        interactRadius: 18,
        color: '#e06b50',
        discovered: false,
      },
      {
        id: 'mecca_masjid',
        name: 'Mecca Masjid',
        subtitle: '17th-Century Granite Mosque • South-West of Charminar',
        description: 'Monumental Deccan granite prayer hall and serene courtyard southwest of Charminar.',
        history:
          'Begun under Muhammad Quli Qutb Shah in 1617 and completed in 1693 under Aurangzeb, Mecca Masjid sits immediately southwest of Charminar. Its central arch incorporates bricks made from soil brought from Mecca, and its vast granite courtyard surrounds a tranquil ablution hauz.',
        position: new THREE.Vector3(-68, 0, 64),
        discoveryRadius: 34,
        interactRadius: 26,
        color: '#63b3a6',
        discovered: false,
      },
      {
        id: 'gulzar_houz',
        name: 'Gulzar Houz & Char Kaman',
        subtitle: 'Historic Octagonal Fountain Square • North of Charminar',
        description: 'Ceremonial Kaman gateway arch leading north to the octagonal fountain plaza of Patthar Gatti.',
        history:
          'North of Charminar along Patthar Gatti stands the Char Kaman gateway leading to Gulzar Houz—an octagonal 16th-century fountain pool originally built to supply fresh water and cool the royal quarter.',
        position: new THREE.Vector3(0, 0, -138),
        discoveryRadius: 26,
        interactRadius: 16,
        color: '#5fa8d3',
        discovered: false,
      },
      {
        id: 'chowmahalla',
        name: 'Chowmahalla Palace',
        subtitle: 'Official Seat of the Nizams • West of Laad Bazaar',
        description: 'Grand Asaf Jahi courtyard palace with Khilwat Mubarak hall and historic clock tower.',
        history:
          'Situated at the western end of Laad Bazaar, Chowmahalla Palace served as the ceremonial seat of the Asaf Jahi Nizams of Hyderabad, celebrated for its Khilwat Mubarak durbar hall, formal fountains, and Khilwat Clock Tower.',
        position: new THREE.Vector3(-198, 0, 0),
        discoveryRadius: 32,
        interactRadius: 24,
        color: '#f2c94c',
        discovered: false,
      },
    ];

    this.landmarks.push(...landmarkDefs);

    for (const lm of this.landmarks) {
      this.interactables.push({
        id: `inspect_${lm.id}`,
        label: `Inspect ${lm.name}`,
        position: lm.position,
        radius: lm.interactRadius,
        onInteract: () => onInspectLandmark(lm),
      });
    }

    // Charminar Balcony Spiral Staircase (Climb up & Descend)
    this.interactables.push({
      id: 'charminar_climb_up',
      label: 'Climb to Charminar Upper Balcony',
      position: new THREE.Vector3(-4.3, 0.38, 7.6),
      radius: 2.6,
      onInteract: () => onClimbBalcony(true),
    });
    this.interactables.push({
      id: 'charminar_climb_down',
      label: 'Descend to Charminar Plaza',
      position: new THREE.Vector3(-4.3, 16.05, 11.1),
      radius: 2.6,
      onInteract: () => onClimbBalcony(false),
    });

    // Interactive Nimrah Cafe Irani Chai stop!
    this.interactables.push({
      id: 'nimrah_chai',
      label: 'Buy Irani Chai (₹20 • +Health & Stamina)',
      position: new THREE.Vector3(22, 0, 31),
      radius: 5.5,
      onInteract: onChaiInteract,
    });

    // Ammu-Nation Weapons & Gear Shop
    this.interactables.push({
      id: 'ammu_nation_shop',
      label: 'Enter Ammu-Nation (Weapons & Armor)',
      position: new THREE.Vector3(35, 0, -12.2),
      radius: 4.5,
      onInteract: onOpenAmmuNation,
    });
  }
}
