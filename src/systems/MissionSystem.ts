import * as THREE from 'three';
import type { DrivableVehicle } from '../traffic/DrivableVehicle';

export type MissionKind = 'auto_fare' | 'biryani_delivery' | 'pearl_courier' | 'street_sprint';

export interface ActiveMission {
  kind: MissionKind;
  title: string;
  targetName: string;
  destination: THREE.Vector3;
  reward: number;
  xpReward: number;
  timeLeft: number;
  wantedRisk: number;
}

interface MissionSpot {
  name: string;
  pos: THREE.Vector3;
}

const DESTINATIONS: MissionSpot[] = [
  { name: 'Mecca Masjid Gate', pos: new THREE.Vector3(-34, 0, 64) },
  { name: 'Gulzar Houz Fountain', pos: new THREE.Vector3(0, 0, -124) },
  { name: 'Laad Bazaar Market', pos: new THREE.Vector3(-88, 0, 0) },
  { name: 'Chowmahalla Palace Gate', pos: new THREE.Vector3(-164, 0, 0) },
  { name: 'Sardar Mahal Road', pos: new THREE.Vector3(78, 0, 0) },
  { name: 'Patthar Gatti Pearl Arcade', pos: new THREE.Vector3(0, 0, -52) },
  { name: 'Musi River Nayapul Bridge', pos: new THREE.Vector3(0, 0, -345) },
  { name: 'Tank Bund & Buddha View', pos: new THREE.Vector3(-258, 0, -935) },
  { name: 'Ameerpet Metro Hub', pos: new THREE.Vector3(-620, 0, -1280) },
  { name: 'Miyapur Metro Terminal', pos: new THREE.Vector3(-1400, 0, -2120) },
];

export class MissionSystem {
  public activeMission: ActiveMission | null = null;
  public readonly beaconGroup = new THREE.Group();
  private beaconRing: THREE.Mesh;
  private beaconDiamond: THREE.Mesh;
  private missionCursor = 0;

  private readonly missionStartPos = new THREE.Vector3(10.5, 0, 21.5);

  constructor(scene: THREE.Scene) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#4de39d',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    this.beaconRing = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.0, 24), ringMat);
    this.beaconRing.rotation.x = -Math.PI * 0.5;
    this.beaconRing.position.y = 0.08;

    const diamondMat = new THREE.MeshStandardMaterial({
      color: '#4de39d',
      emissive: '#22c97a',
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    this.beaconDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), diamondMat);
    this.beaconDiamond.position.y = 2.6;

    this.beaconGroup.add(this.beaconRing, this.beaconDiamond);
    this.beaconGroup.position.copy(this.missionStartPos);
    scene.add(this.beaconGroup);
  }

  public isNearStartBeacon(playerPos: THREE.Vector3): boolean {
    if (this.activeMission) return false;
    return Math.hypot(playerPos.x - this.missionStartPos.x, playerPos.z - this.missionStartPos.z) < 4.5;
  }

  public startMission(
    activeVehicle: DrivableVehicle | null,
    streakMultiplier = 1,
    forcedKind?: MissionKind
  ): ActiveMission {
    const dest = DESTINATIONS[Math.floor(Math.random() * DESTINATIONS.length)];

    let kind: MissionKind;
    if (forcedKind) {
      kind = forcedKind;
    } else if (activeVehicle?.model.kind === 'auto') {
      kind = 'auto_fare';
    } else {
      const cycle: MissionKind[] = ['biryani_delivery', 'street_sprint', 'pearl_courier'];
      kind = cycle[this.missionCursor % cycle.length];
      this.missionCursor++;
    }

    const defs: Record<
      MissionKind,
      { title: string; baseReward: number; xp: number; time: number; wantedRisk: number }
    > = {
      auto_fare: { title: 'Auto-Rickshaw Fare', baseReward: 150, xp: 120, time: 65, wantedRisk: 0 },
      biryani_delivery: { title: 'Hot Biryani Express', baseReward: 180, xp: 145, time: 55, wantedRisk: 0 },
      street_sprint: { title: 'Deccan Time Trial', baseReward: 220, xp: 180, time: 42, wantedRisk: 0 },
      pearl_courier: { title: 'Nizam Pearl Courier', baseReward: 260, xp: 220, time: 52, wantedRisk: 38 },
    };

    const spec = defs[kind];
    const distMeters = Math.hypot(dest.pos.x - 10.5, dest.pos.z - 21.5);
    const longHaulBonus = distMeters > 400 ? Math.round(distMeters * 0.22) : 0;
    const extraTime = distMeters > 400 ? Math.round(distMeters / 16) : 0;

    this.activeMission = {
      kind,
      title: spec.title,
      targetName: dest.name,
      destination: dest.pos.clone(),
      reward: Math.round((spec.baseReward + longHaulBonus) * streakMultiplier),
      xpReward: spec.xp + (longHaulBonus > 0 ? 120 : 0),
      timeLeft: spec.time + extraTime,
      wantedRisk: spec.wantedRisk,
    };

    this.setBeaconColor(kind === 'pearl_courier' ? '#ff6b57' : '#ffd15c');
    this.beaconGroup.position.copy(this.activeMission.destination);
    return this.activeMission;
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    onComplete: (mission: ActiveMission) => void,
    onFail: (mission: ActiveMission) => void
  ): void {
    this.beaconDiamond.rotation.y = elapsed * 2.2;
    this.beaconDiamond.position.y = 2.5 + Math.sin(elapsed * 3.5) * 0.28;
    const pulse = 1 + Math.sin(elapsed * 4.5) * 0.08;
    this.beaconRing.scale.setScalar(pulse);

    if (!this.activeMission) {
      this.setBeaconColor('#4de39d');
      this.beaconGroup.position.copy(this.missionStartPos);
      return;
    }

    this.activeMission.timeLeft -= dt;
    const dist = Math.hypot(
      playerPos.x - this.activeMission.destination.x,
      playerPos.z - this.activeMission.destination.z
    );

    if (dist <= 5.0) {
      const done = this.activeMission;
      this.activeMission = null;
      this.setBeaconColor('#4de39d');
      this.beaconGroup.position.copy(this.missionStartPos);
      onComplete(done);
      return;
    }

    if (this.activeMission.timeLeft <= 0) {
      const failed = this.activeMission;
      this.activeMission = null;
      this.setBeaconColor('#4de39d');
      this.beaconGroup.position.copy(this.missionStartPos);
      onFail(failed);
    }
  }

  private setBeaconColor(hex: string): void {
    (this.beaconRing.material as THREE.MeshBasicMaterial).color.set(hex);
    const dm = this.beaconDiamond.material as THREE.MeshStandardMaterial;
    dm.color.set(hex);
    dm.emissive.set(hex);
  }
}
