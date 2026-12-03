import * as THREE from 'three';
import { CollisionSystem } from '../core/CollisionSystem';
import { createArticulatedHuman, type ArticulatedHuman } from '../npcs/HumanMeshBuilder';
import { DrivableVehicle } from '../traffic/DrivableVehicle';
import { createPolicePatrolCar } from '../traffic/VehicleFactory';

interface PoliceConstable {
  human: ArticulatedHuman;
  homePos: THREE.Vector3;
  phase: number;
  stunTimer: number;
  knockVel: THREE.Vector3;
  attackCooldown: number;
}

export class PoliceSystem {
  public readonly group = new THREE.Group();
  public wantedLevel = 0; // 0..3 stars
  public heat = 0; // 0..100
  public bustProgress = 0; // 0..1

  private constables: PoliceConstable[] = [];
  private pcrVehicle: DrivableVehicle;
  private redBeacon: THREE.Mesh;
  private blueBeacon: THREE.Mesh;
  private pcrWaypoints = [
    new THREE.Vector3(4.2, 0, -95),
    new THREE.Vector3(4.2, 0, -30),
    new THREE.Vector3(20.5, 0, -20.5),
    new THREE.Vector3(20.5, 0, 20.5),
    new THREE.Vector3(4.2, 0, 30),
    new THREE.Vector3(4.2, 0, 110),
    new THREE.Vector3(-4.2, 0, 110),
    new THREE.Vector3(-4.2, 0, 30),
    new THREE.Vector3(-20.5, 0, 20.5),
    new THREE.Vector3(-20.5, 0, -20.5),
    new THREE.Vector3(-4.2, 0, -30),
    new THREE.Vector3(-4.2, 0, -95),
  ];
  private pcrWp = 2;
  private decayPauseTimer = 0;
  private beaconTimer = 0;

  constructor(scene: THREE.Scene) {
    // 2 Khaki Hyderabad Police Constables patrolling Charminar & Gulzar Houz
    const spots = [new THREE.Vector3(-14, 0, 18), new THREE.Vector3(14, 0, -22)];
    spots.forEach((pos) => {
      const human = createArticulatedHuman({
        skinColor: '#a86e4a',
        topColor: '#b39864',
        bottomColor: '#8d7548',
        vestColor: '#1f2b42',
        style: 'modern_shirt',
        hasMustache: true,
      });
      // Khaki police peaked cap
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.115, 0.12, 0.07, 12),
        new THREE.MeshStandardMaterial({ color: '#8f7748', roughness: 0.7 })
      );
      cap.position.set(0, 0.2, 0);
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.02, 0.1),
        new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.4 })
      );
      visor.position.set(0, 0.17, -0.11);
      human.headGroup.add(cap, visor);

      human.root.position.copy(pos);
      this.group.add(human.root);
      this.constables.push({
        human,
        homePos: pos.clone(),
        phase: pos.x,
        stunTimer: 0,
        knockVel: new THREE.Vector3(),
        attackCooldown: 0,
      });
    });

    // Hyderabad Police PCR Patrol Car
    const built = createPolicePatrolCar();
    this.redBeacon = built.redBeacon;
    this.blueBeacon = built.blueBeacon;
    this.pcrVehicle = new DrivableVehicle(
      'police_pcr',
      built.vehicle,
      new THREE.Vector3(20.5, 0, -18),
      0
    );
    const driver = createArticulatedHuman({
      skinColor: '#9e6642',
      topColor: '#b39864',
      bottomColor: '#8d7548',
      style: 'modern_shirt',
      hasMustache: true,
    });
    driver.root.position.copy(built.vehicle.spec.driverSeatOffset);
    driver.root.rotation.y = Math.PI;
    driver.rootBody.position.set(0, -0.84, 0.02);
    driver.leftShoulder.rotation.set(0.95, 0, 0.12);
    driver.rightShoulder.rotation.set(0.95, 0, -0.12);
    driver.leftElbow.rotation.set(0.5, 0, 0);
    driver.rightElbow.rotation.set(0.5, 0, 0);
    built.vehicle.bodyTiltGroup.add(driver.root);

    this.group.add(this.pcrVehicle.model.root);
    scene.add(this.group);
  }

  public getPoliceVehicle(): DrivableVehicle {
    return this.pcrVehicle;
  }

  public applyCombatHit(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    range: number,
    force: number
  ): boolean {
    for (const c of this.constables) {
      const toX = c.human.root.position.x - origin.x;
      const toZ = c.human.root.position.z - origin.z;
      const along = toX * dir.x + toZ * dir.z;
      if (along < 0 || along > range) continue;
      const perpSq = toX * toX + toZ * toZ - along * along;
      if (perpSq <= 0.68 * 0.68) {
        c.stunTimer = 2.4;
        c.knockVel.set(dir.x * force * 0.85, 2.2, dir.z * force * 0.85);
        c.human.root.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI;
        return true;
      }
    }
    return false;
  }

  public reportOffense(amount: number): boolean {
    const prevStars = this.wantedLevel;
    this.heat = Math.min(100, this.heat + amount);
    this.decayPauseTimer = 7.5;
    this.updateStarsFromHeat();
    return this.wantedLevel > prevStars;
  }

  public clearWanted(): void {
    this.heat = 0;
    this.wantedLevel = 0;
    this.bustProgress = 0;
    this.decayPauseTimer = 0;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    activeVehicle: DrivableVehicle | null,
    collision: CollisionSystem,
    onBusted: () => void,
    onPlayerDamaged?: (amount: number) => void,
    onEscaped?: (prevStars: number) => void
  ): void {
    // 1. Decay heat if evading without new offenses
    if (this.wantedLevel > 0) {
      const prevStars = this.wantedLevel;
      if (this.decayPauseTimer > 0) {
        this.decayPauseTimer -= dt;
      } else {
        this.heat = Math.max(0, this.heat - dt * 6.5);
        this.updateStarsFromHeat();
        if (this.wantedLevel === 0 && prevStars > 0) {
          onEscaped?.(prevStars);
        }
      }
    }

    // 2. Flash Police PCR beacons when active
    this.beaconTimer += dt * 10;
    const redMat = this.redBeacon.material as THREE.MeshStandardMaterial;
    const blueMat = this.blueBeacon.material as THREE.MeshStandardMaterial;
    if (this.wantedLevel > 0) {
      const toggle = Math.sin(this.beaconTimer) > 0;
      redMat.emissiveIntensity = toggle ? 2.4 : 0.15;
      blueMat.emissiveIntensity = toggle ? 0.15 : 2.4;
    } else {
      redMat.emissiveIntensity = 0.25;
      blueMat.emissiveIntensity = 0.25;
    }

    // 3. Update Constables (patrol when calm, sprint-chase when wanted >= 1)
    let officerClose = false;
    for (const c of this.constables) {
      const h = c.human;
      if (c.attackCooldown > 0) c.attackCooldown -= dt;

      if (c.stunTimer > 0) {
        c.stunTimer -= dt;
        c.knockVel.y -= 20 * dt;
        h.root.position.addScaledVector(c.knockVel, dt);
        collision.resolveHorizontal(h.root.position, 0.4, 1.75);
        const gy = collision.getGroundHeight(h.root.position.x, h.root.position.z, h.root.position.y);
        if (h.root.position.y <= gy) {
          h.root.position.y = gy;
          c.knockVel.y = 0;
          c.knockVel.x *= Math.max(0, 1 - dt * 7);
          c.knockVel.z *= Math.max(0, 1 - dt * 7);
        }
        h.bodyPivot.rotation.x = c.stunTimer > 0.5 ? -Math.PI * 0.45 : -Math.PI * 0.45 * (c.stunTimer / 0.5);
        continue;
      }
      h.bodyPivot.rotation.x = 0;

      const target = this.wantedLevel >= 1 ? playerPos : c.homePos;
      const dx = target.x - h.root.position.x;
      const dz = target.z - h.root.position.z;
      const dist = Math.hypot(dx, dz);

      const moveSpeed = this.wantedLevel >= 1 ? 7.2 : dist > 1.2 ? 1.8 : 0;
      if (moveSpeed > 0 && dist > 1.35) {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        h.root.position.x += dirX * moveSpeed * dt;
        h.root.position.z += dirZ * moveSpeed * dt;
        collision.resolveHorizontal(h.root.position, 0.4, 1.75);
        h.root.position.y = collision.getGroundHeight(h.root.position.x, h.root.position.z, h.root.position.y);
        h.root.rotation.y = Math.atan2(dirX, dirZ) + Math.PI;

        c.phase += dt * moveSpeed * 2.1;
        const s = Math.sin(c.phase) * 0.55;
        h.leftHip.rotation.x = s;
        h.rightHip.rotation.x = -s;
        h.leftKnee.rotation.x = -Math.max(0.1, -s * 0.6);
        h.rightKnee.rotation.x = -Math.max(0.1, s * 0.6);
        h.leftShoulder.rotation.x = -s * 0.8;
        h.rightShoulder.rotation.x = s * 0.8;
      } else {
        h.leftHip.rotation.x *= 0.85;
        h.rightHip.rotation.x *= 0.85;
        h.leftShoulder.rotation.x *= 0.85;
        h.rightShoulder.rotation.x *= 0.85;
      }

      if (this.wantedLevel >= 1 && dist < 2.6) {
        officerClose = true;
        if (!activeVehicle && c.attackCooldown <= 0) {
          onPlayerDamaged?.(this.wantedLevel >= 2 ? 10 : 6);
          c.attackCooldown = 1.6;
        }
      }
    }

    // 4. Update Police PCR Car (cruises route at 0-1★, pursues player at 2-3★)
    const pcr = this.pcrVehicle;
    let pcrTarget: THREE.Vector3;
    let desiredSpeed: number;
    if (this.wantedLevel >= 2) {
      pcrTarget = playerPos;
      desiredSpeed = this.wantedLevel >= 3 ? 16.5 : 13.5;
    } else {
      pcrTarget = this.pcrWaypoints[this.pcrWp];
      if (Math.hypot(pcrTarget.x - pcr.position.x, pcrTarget.z - pcr.position.z) < 2.5) {
        this.pcrWp = (this.pcrWp + 1) % this.pcrWaypoints.length;
        pcrTarget = this.pcrWaypoints[this.pcrWp];
      }
      desiredSpeed = 7.8;
    }

    const pdx = pcrTarget.x - pcr.position.x;
    const pdz = pcrTarget.z - pcr.position.z;
    const pDist = Math.hypot(pdx, pdz);
    if (this.wantedLevel >= 2 && pDist < 3.6) {
      desiredSpeed = 0;
      officerClose = true;
    }

    pcr.forwardSpeed += (desiredSpeed - pcr.forwardSpeed) * Math.min(1, dt * 4.5);
    if (pDist > 0.2 && pcr.forwardSpeed > 0.1) {
      const targetHeading = Math.atan2(pdx, pdz);
      let diff = targetHeading - pcr.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      pcr.steerAngle = Math.max(-0.45, Math.min(0.45, diff * 1.4));
      pcr.heading += diff * Math.min(1, dt * 3.8);

      pcr.position.x += Math.sin(pcr.heading) * pcr.forwardSpeed * dt;
      pcr.position.z += Math.cos(pcr.heading) * pcr.forwardSpeed * dt;
      collision.resolveHorizontal(pcr.position, pcr.model.spec.collisionRadius, 2.0, 0.55);
      pcr.position.y = collision.getGroundHeight(pcr.position.x, pcr.position.z, pcr.position.y);
      pcr.animateParts(dt, pcr.forwardSpeed);
    }
    pcr.syncTransform();

    // 5. Bust timer if pinned & stopped near Police
    const playerSpeed = activeVehicle ? Math.abs(activeVehicle.forwardSpeed) : 0;
    if (this.wantedLevel >= 1 && officerClose && playerSpeed < 2.6) {
      this.bustProgress = Math.min(1, this.bustProgress + dt * 0.48);
      if (this.bustProgress >= 1) {
        this.clearWanted();
        onBusted();
      }
    } else {
      this.bustProgress = Math.max(0, this.bustProgress - dt * 0.6);
    }
  }

  private updateStarsFromHeat(): void {
    if (this.heat >= 82) this.wantedLevel = 3;
    else if (this.heat >= 52) this.wantedLevel = 2;
    else if (this.heat >= 24) this.wantedLevel = 1;
    else this.wantedLevel = 0;
  }
}
