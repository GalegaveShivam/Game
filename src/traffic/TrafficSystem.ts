import * as THREE from 'three';
import { CollisionSystem } from '../core/CollisionSystem';
import {
  createArticulatedHuman,
  KURTA_COLORS,
  SHIRT_COLORS,
  SKIN_TONES,
  VEST_COLORS,
  type ArticulatedHuman,
} from '../npcs/HumanMeshBuilder';
import { DrivableVehicle } from './DrivableVehicle';
import type { TrafficSignals } from '../world/TrafficSignals';
import {
  createAutoRickshaw,
  createBicycle,
  createCityBus,
  createHeavyTruck,
  createMotorbike,
  createOffroadJeep,
  createSedanCar,
  createSportBike,
  createSupercar,
  type VehicleKind,
} from './VehicleFactory';

interface AiDriverState {
  vehicle: DrivableVehicle;
  driverHuman: ArticulatedHuman;
  waypoints: THREE.Vector3[];
  currentWp: number;
  baseSpeed: number;
  pedalPhase: number;
}

export class TrafficSystem {
  public readonly group = new THREE.Group();
  public readonly allVehicles: DrivableVehicle[] = [];
  private aiDrivers: AiDriverState[] = [];

  constructor(scene: THREE.Scene) {
    this.spawnParkedHeroVehicles();
    this.spawnAiTraffic();
    scene.add(this.group);
  }

  public getNearestEnterableVehicle(
    playerPos: THREE.Vector3,
    exclude?: DrivableVehicle | null,
    extraVehicles?: readonly DrivableVehicle[]
  ): DrivableVehicle | null {
    let best: DrivableVehicle | null = null;
    let bestDist = 4.6;

    const inspectList = (list: readonly DrivableVehicle[]) => {
      for (const v of list) {
        if (v === exclude || v.isOccupied) continue;
        const dist = Math.hypot(playerPos.x - v.position.x, playerPos.z - v.position.z);
        const reach = v.model.spec.collisionRadius + 2.0;
        if (dist <= reach && dist < bestDist) {
          best = v;
          bestDist = dist;
        }
      }
    };

    inspectList(this.allVehicles);
    if (extraVehicles) inspectList(extraVehicles);
    return best;
  }

  public claimVehicle(vehicle: DrivableVehicle): void {
    vehicle.isOccupied = true;
    vehicle.isAiControlled = false;
    const found = this.aiDrivers.find((ai) => ai.vehicle === vehicle);
    if (found) {
      found.driverHuman.root.visible = false;
    }
    this.aiDrivers = this.aiDrivers.filter((ai) => ai.vehicle !== vehicle);
  }

  public releaseVehicle(vehicle: DrivableVehicle): void {
    vehicle.isOccupied = false;
  }

  public resolvePlayerVsVehicles(
    playerPos: THREE.Vector3,
    playerRadius: number,
    activeVehicle: DrivableVehicle | null,
    onPlayerHitByAi?: (vx: number, vz: number, speed: number) => void
  ): void {
    for (const v of this.allVehicles) {
      if (v === activeVehicle) continue;
      const dx = playerPos.x - v.position.x;
      const dz = playerPos.z - v.position.z;
      const minDist = playerRadius + v.model.spec.collisionRadius * 0.88;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;
        playerPos.x += nx * overlap;
        playerPos.z += nz * overlap;

        if (v.isAiControlled && Math.abs(v.forwardSpeed) > 3.6) {
          onPlayerHitByAi?.(nx * 5.2, nz * 5.2, Math.abs(v.forwardSpeed));
          v.forwardSpeed *= 0.4;
        }
      }
    }
  }

  public summonRideNear(
    pos: THREE.Vector3,
    kind: 'auto' | 'bike' | 'supercar' | 'jeep' | 'sportbike'
  ): DrivableVehicle {
    const spawnPos = new THREE.Vector3(pos.x + 2.8, pos.y, pos.z + 2.8);
    const model =
      kind === 'auto'
        ? createAutoRickshaw('TS 09 VIP')
        : kind === 'supercar'
          ? createSupercar('#ff551a', 'TS 09 GT')
          : kind === 'jeep'
            ? createOffroadJeep('#244732', 'TS 09 4X4')
            : kind === 'sportbike'
              ? createSportBike('#00a86b', 'TS 09 RR')
              : createMotorbike('#c92a2a', 'TS 09 SP');
    const v = new DrivableVehicle(`summon_${Date.now()}`, model, spawnPos, Math.PI);
    this.group.add(v.model.root);
    this.allVehicles.push(v);
    return v;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    collision: CollisionSystem,
    activeVehicle: DrivableVehicle | null,
    signals?: TrafficSignals
  ): void {
    for (const ai of this.aiDrivers) {
      const v = ai.vehicle;
      const target = ai.waypoints[ai.currentWp];
      const dx = target.x - v.position.x;
      const dz = target.z - v.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 1.6) {
        ai.currentWp = (ai.currentWp + 1) % ai.waypoints.length;
        continue;
      }

      const vFwdX = Math.sin(v.heading);
      const vFwdZ = Math.cos(v.heading);

      // Check player ahead in lane
      const toPlayerX = playerPos.x - v.position.x;
      const toPlayerZ = playerPos.z - v.position.z;
      const distToPlayer = Math.hypot(toPlayerX, toPlayerZ);
      const aheadPlayerDot =
        distToPlayer > 0.01 ? (toPlayerX * vFwdX + toPlayerZ * vFwdZ) / distToPlayer : 0;

      let yieldFactor = 1.0;
      const stopClearance = v.model.spec.collisionRadius + 1.8;
      if (aheadPlayerDot > 0.65 && distToPlayer < stopClearance + 2.8) {
        yieldFactor = distToPlayer < stopClearance ? 0 : 0.35;
      }

      // Check other vehicles directly ahead so AI doesn't stack inside traffic
      for (const other of this.allVehicles) {
        if (other === v) continue;
        const ox = other.position.x - v.position.x;
        const oz = other.position.z - v.position.z;
        const od = Math.hypot(ox, oz);
        const safeGap = v.model.spec.collisionRadius + other.model.spec.collisionRadius + 2.2;
        if (od > 0.01 && od < safeGap + 3.2) {
          const dot = (ox * vFwdX + oz * vFwdZ) / od;
          if (dot > 0.72) {
            yieldFactor = Math.min(yieldFactor, od < safeGap ? 0 : 0.3);
          }
        }
      }

      // Obey Charminar intersection traffic signals
      if (signals && signals.shouldAiStop(v.position, v.heading)) {
        yieldFactor = 0;
      }

      const targetSpeed = ai.baseSpeed * yieldFactor;
      v.forwardSpeed += (targetSpeed - v.forwardSpeed) * Math.min(1, dt * 5.5);

      if (v.forwardSpeed > 0.05) {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        v.position.x += dirX * v.forwardSpeed * dt;
        v.position.z += dirZ * v.forwardSpeed * dt;

        const targetHeading = Math.atan2(dirX, dirZ);
        const diff = this.wrapAngle(targetHeading - v.heading);
        v.steerAngle = Math.max(-0.4, Math.min(0.4, diff * 1.4));
        v.heading = this.lerpAngle(v.heading, targetHeading, Math.min(1, dt * 7));
        v.animateParts(dt, v.forwardSpeed);
      } else {
        v.steerAngle *= Math.max(0, 1 - dt * 6);
      }

      this.poseAiDriver(dt, ai);
      v.syncTransform();
    }

    for (const v of this.allVehicles) {
      if (v === activeVehicle || v.isAiControlled) continue;
      v.updateParked(dt, collision);
    }
  }

  private poseAiDriver(dt: number, ai: AiDriverState): void {
    const v = ai.vehicle;
    const h = ai.driverHuman;
    const seat = v.model.spec.driverSeatOffset;
    const steer = v.steerAngle;

    h.root.position.set(seat.x, seat.y, seat.z);
    h.root.rotation.y = Math.PI; // Vehicle faces +Z, human faces -Z

    if (v.model.kind === 'cycle') {
      h.rootBody.position.set(0, -0.84, 0.02);
      h.torsoGroup.rotation.set(-0.34, 0, 0);
      h.headGroup.rotation.set(0.28, 0, 0);
      h.leftShoulder.rotation.set(0.84 + steer * 0.2, 0, 0.12);
      h.leftElbow.rotation.set(0.36, 0, 0);
      h.rightShoulder.rotation.set(0.84 - steer * 0.2, 0, -0.12);
      h.rightElbow.rotation.set(0.36, 0, 0);
      ai.pedalPhase += dt * v.forwardSpeed * 2.1;
      const s = Math.sin(ai.pedalPhase);
      h.leftHip.rotation.set(0.95 + s * 0.34, 0, -0.05);
      h.leftKnee.rotation.set(-0.78 - Math.cos(ai.pedalPhase) * 0.38, 0, 0);
      h.rightHip.rotation.set(0.95 - s * 0.34, 0, 0.05);
      h.rightKnee.rotation.set(-0.78 + Math.cos(ai.pedalPhase) * 0.38, 0, 0);
    } else if (v.model.kind === 'bike' || v.model.kind === 'sportbike') {
      h.rootBody.position.set(0, -0.82, 0.02);
      h.torsoGroup.rotation.set(-0.22, 0, 0);
      h.headGroup.rotation.set(0.2, 0, 0);
      h.leftShoulder.rotation.set(0.86, 0, 0.16);
      h.leftElbow.rotation.set(0.32, 0, 0);
      h.rightShoulder.rotation.set(0.86, 0, -0.16);
      h.rightElbow.rotation.set(0.32, 0, 0);
      h.leftHip.rotation.set(0.92, 0, -0.25);
      h.leftKnee.rotation.set(-1.05, 0, 0);
      h.rightHip.rotation.set(0.92, 0, 0.25);
      h.rightKnee.rotation.set(-1.05, 0, 0);
    } else {
      h.rootBody.position.set(0, -0.84, 0.02);
      h.torsoGroup.rotation.set(0.06, 0, 0);
      h.headGroup.rotation.set(-0.04, 0, 0);
      h.leftShoulder.rotation.set(0.92, 0, 0.12);
      h.leftElbow.rotation.set(0.48, 0, 0);
      h.rightShoulder.rotation.set(0.92, 0, -0.12);
      h.rightElbow.rotation.set(0.48, 0, 0);
      h.leftHip.rotation.set(1.44, 0, -0.1);
      h.leftKnee.rotation.set(-1.15, 0, 0);
      h.rightHip.rotation.set(1.44, 0, 0.1);
      h.rightKnee.rotation.set(-1.15, 0, 0);
    }
  }

  private spawnParkedHeroVehicles(): void {
    const parked: DrivableVehicle[] = [
      new DrivableVehicle('hero_auto', createAutoRickshaw('TS 09 HYD'), new THREE.Vector3(6.2, 0, 27), Math.PI),
      new DrivableVehicle('hero_car', createSedanCar('#f0efe9', 'TS 09 CM'), new THREE.Vector3(-6.2, 0, 28), Math.PI),
      new DrivableVehicle('hero_cycle', createBicycle('#a82024'), new THREE.Vector3(3.4, 0.02, 31.5), Math.PI * 0.88),
      new DrivableVehicle('hero_bike', createMotorbike('#8f1d22', 'TS 09 BK'), new THREE.Vector3(-3.2, 0, 31.2), Math.PI * 1.08),
      // New Supercars, Off-road 4x4, Ninja Superbike & Heavy Truck right in playable zones
      new DrivableVehicle('hero_supercar', createSupercar('#ff551a', 'TS 09 GT'), new THREE.Vector3(9.5, 0, 38), Math.PI),
      new DrivableVehicle('hero_jeep', createOffroadJeep('#244732', 'TS 09 4X4'), new THREE.Vector3(-9.5, 0, 38), Math.PI),
      new DrivableVehicle('hero_sportbike', createSportBike('#00a86b', 'TS 09 RR'), new THREE.Vector3(12.2, 0, 14), -Math.PI * 0.5),
      new DrivableVehicle('parked_truck_east', createHeavyTruck('TS 09 TR'), new THREE.Vector3(96, 0, 5.5), Math.PI * 0.5),
      new DrivableVehicle('stunt_supercar_2', createSupercar('#1e6bff', 'TS 09 S2'), new THREE.Vector3(124, 0, 36), 0),
      new DrivableVehicle('stunt_sportbike_2', createSportBike('#e02424', 'TS 09 NX'), new THREE.Vector3(132, 0, 36), 0),
      // Extra street-parked vehicles around the Old City & Corridor
      new DrivableVehicle('parked_auto_2', createAutoRickshaw('TS 09 88'), new THREE.Vector3(16.5, 0, 34), -Math.PI * 0.25),
      new DrivableVehicle('parked_bike_2', createMotorbike('#1f4c73', 'TS 09 42'), new THREE.Vector3(-18.5, 0, 21), Math.PI * 0.5),
      new DrivableVehicle('parked_car_2', createSedanCar('#2e475c', 'TS 09 71'), new THREE.Vector3(-30, 0, 44), Math.PI),
      new DrivableVehicle('parked_cycle_2', createBicycle('#1b5e43'), new THREE.Vector3(15.2, 0, -121), -Math.PI * 0.5),
      new DrivableVehicle('corridor_supercar', createSupercar('#f2b705', 'TS 09 TB'), new THREE.Vector3(-254, 0, -918), this.wrapAngle(-0.75)),
      new DrivableVehicle('corridor_jeep', createOffroadJeep('#3b3d42', 'TS 09 AM'), new THREE.Vector3(-612, 0, -1272), this.wrapAngle(-0.75)),
      new DrivableVehicle('corridor_truck', createHeavyTruck('TS 09 MY'), new THREE.Vector3(-1385, 0, -2105), this.wrapAngle(-0.75)),
    ];

    for (const v of parked) {
      this.group.add(v.model.root);
      this.allVehicles.push(v);
    }
  }

  private spawnAiTraffic(): void {
    const nsLoop = [
      new THREE.Vector3(-4.2, 0, -108),
      new THREE.Vector3(-4.2, 0, -30),
      new THREE.Vector3(-20.5, 0, -20.5),
      new THREE.Vector3(-20.5, 0, 20.5),
      new THREE.Vector3(-4.2, 0, 30),
      new THREE.Vector3(-4.2, 0, 165),
      new THREE.Vector3(4.2, 0, 165),
      new THREE.Vector3(4.2, 0, 30),
      new THREE.Vector3(20.5, 0, 20.5),
      new THREE.Vector3(20.5, 0, -20.5),
      new THREE.Vector3(4.2, 0, -30),
      new THREE.Vector3(4.2, 0, -108),
    ];

    const eastLoop = [
      new THREE.Vector3(160, 0, -4.2),
      new THREE.Vector3(30, 0, -4.2),
      new THREE.Vector3(20.5, 0, -20.5),
      new THREE.Vector3(20.5, 0, 20.5),
      new THREE.Vector3(30, 0, 4.2),
      new THREE.Vector3(160, 0, 4.2),
    ];

    const laadCycleLoop = [
      new THREE.Vector3(-34, 0, -4.5),
      new THREE.Vector3(-135, 0, -4.5),
      new THREE.Vector3(-135, 0, 4.5),
      new THREE.Vector3(-34, 0, 4.5),
    ];

    const plazaRingLoop = [
      new THREE.Vector3(-18.5, 0, -18.5),
      new THREE.Vector3(-18.5, 0, 18.5),
      new THREE.Vector3(18.5, 0, 18.5),
      new THREE.Vector3(18.5, 0, -18.5),
    ];

    // Highway Traffic cruising between Musi Bridge, Tank Bund, Ameerpet, Kukatpally & Miyapur
    const corridorLoop = [
      new THREE.Vector3(5, 0, -240),
      new THREE.Vector3(5, 0, -605),
      new THREE.Vector3(-255, 0, -900),
      new THREE.Vector3(-615, 0, -1285),
      new THREE.Vector3(-1015, 0, -1715),
      new THREE.Vector3(-1395, 0, -2115),
      new THREE.Vector3(-1405, 0, -2125),
      new THREE.Vector3(-1025, 0, -1725),
      new THREE.Vector3(-625, 0, -1295),
      new THREE.Vector3(-265, 0, -910),
      new THREE.Vector3(-5, 0, -615),
      new THREE.Vector3(-5, 0, -240),
    ];

    // East Ring Loop Road (Sardar Mahal -> East Outer Ring -> Shalibanda -> Gulzar Houz East)
    const outerEastRingLoop = [
      new THREE.Vector3(181, 0, -134),
      new THREE.Vector3(181, 0, 144),
      new THREE.Vector3(4.2, 0, 144),
      new THREE.Vector3(4.2, 0, -134),
    ];

    const specs: Array<{
      kind: VehicleKind;
      route: THREE.Vector3[];
      wp: number;
      speed: number;
      color?: string;
    }> = [
      { kind: 'auto', route: nsLoop, wp: 0, speed: 7.4 },
      { kind: 'auto', route: nsLoop, wp: 3, speed: 6.9 },
      { kind: 'auto', route: nsLoop, wp: 6, speed: 7.2 },
      { kind: 'bus', route: nsLoop, wp: 9, speed: 6.4 },
      { kind: 'car', route: nsLoop, wp: 1, speed: 8.8, color: '#2b5d7a' },
      { kind: 'car', route: nsLoop, wp: 5, speed: 8.4, color: '#d0d5db' },
      { kind: 'bike', route: nsLoop, wp: 7, speed: 9.2, color: '#1b1d1f' },
      { kind: 'auto', route: eastLoop, wp: 0, speed: 7.1 },
      { kind: 'bus', route: eastLoop, wp: 2, speed: 6.2 },
      { kind: 'car', route: eastLoop, wp: 3, speed: 8.6, color: '#8f2f2b' },
      { kind: 'bike', route: eastLoop, wp: 4, speed: 9.4, color: '#2b4570' },
      { kind: 'supercar', route: outerEastRingLoop, wp: 0, speed: 15.5, color: '#e6492d' },
      { kind: 'jeep', route: outerEastRingLoop, wp: 1, speed: 11.2, color: '#244732' },
      { kind: 'sportbike', route: outerEastRingLoop, wp: 2, speed: 14.5, color: '#00a86b' },
      { kind: 'truck', route: outerEastRingLoop, wp: 3, speed: 9.2 },
      { kind: 'auto', route: plazaRingLoop, wp: 0, speed: 6.6 },
      { kind: 'bike', route: plazaRingLoop, wp: 2, speed: 7.8, color: '#8f1d22' },
      { kind: 'cycle', route: laadCycleLoop, wp: 0, speed: 4.5, color: '#1d5b49' },
      { kind: 'cycle', route: laadCycleLoop, wp: 2, speed: 4.2, color: '#2b4570' },
      { kind: 'cycle', route: plazaRingLoop, wp: 1, speed: 4.4, color: '#6b3228' },
      { kind: 'bus', route: corridorLoop, wp: 1, speed: 10.5 },
      { kind: 'car', route: corridorLoop, wp: 3, speed: 13.5, color: '#d8dde3' },
      { kind: 'supercar', route: corridorLoop, wp: 4, speed: 17.5, color: '#1e6bff' },
      { kind: 'auto', route: corridorLoop, wp: 5, speed: 9.5 },
      { kind: 'truck', route: corridorLoop, wp: 7, speed: 10.5 },
      { kind: 'car', route: corridorLoop, wp: 8, speed: 14.0, color: '#2b5d7a' },
      { kind: 'jeep', route: corridorLoop, wp: 9, speed: 13.0, color: '#42464a' },
      { kind: 'bike', route: corridorLoop, wp: 10, speed: 12.5, color: '#8f1d22' },
    ];

    specs.forEach((s, idx) => {
      const model =
        s.kind === 'auto'
          ? createAutoRickshaw(`TS 09 ${10 + idx}`)
          : s.kind === 'car'
            ? createSedanCar(s.color ?? '#d0d5db', `TS 09 ${40 + idx}`)
            : s.kind === 'bus'
              ? createCityBus(`TS 09 Z${idx}`)
              : s.kind === 'bike'
                ? createMotorbike(s.color ?? '#8f1d22', `TS 09 B${idx}`)
                : s.kind === 'supercar'
                  ? createSupercar(s.color ?? '#f05a1a', `TS 09 G${idx}`)
                  : s.kind === 'jeep'
                    ? createOffroadJeep(s.color ?? '#244732', `TS 09 J${idx}`)
                    : s.kind === 'sportbike'
                      ? createSportBike(s.color ?? '#00a86b', `TS 09 R${idx}`)
                      : s.kind === 'truck'
                        ? createHeavyTruck(`TS 09 T${idx}`)
                        : createBicycle(s.color ?? '#224466');

      const start = s.route[s.wp];
      const next = s.route[(s.wp + 1) % s.route.length];
      const initialHeading = Math.atan2(next.x - start.x, next.z - start.z);

      const vehicle = new DrivableVehicle(`ai_${s.kind}_${idx}`, model, start, initialHeading);
      vehicle.isAiControlled = true;

      const driverHuman = createArticulatedHuman({
        skinColor: SKIN_TONES[idx % SKIN_TONES.length],
        topColor: s.kind === 'bus' ? '#708496' : idx % 2 === 0 ? SHIRT_COLORS[idx % SHIRT_COLORS.length] : KURTA_COLORS[idx % KURTA_COLORS.length],
        vestColor: VEST_COLORS[idx % VEST_COLORS.length],
        style: s.kind === 'auto' ? 'kurta_topi' : 'modern_shirt',
        hasMustache: idx % 2 === 0,
      });
      vehicle.model.bodyTiltGroup.add(driverHuman.root);

      const aiState: AiDriverState = {
        vehicle,
        driverHuman,
        waypoints: s.route,
        currentWp: (s.wp + 1) % s.route.length,
        baseSpeed: s.speed,
        pedalPhase: idx * 1.3,
      };
      this.poseAiDriver(0.016, aiState);

      this.group.add(vehicle.model.root);
      this.allVehicles.push(vehicle);
      this.aiDrivers.push(aiState);
    });
  }

  private wrapAngle(a: number): number {
    let diff = a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  private lerpAngle(a: number, b: number, t: number): number {
    return a + this.wrapAngle(b - a) * t;
  }
}
