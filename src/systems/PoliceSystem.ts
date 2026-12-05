import * as THREE from 'three';
import { CollisionSystem } from '../core/CollisionSystem';
import { createArticulatedHuman, type ArticulatedHuman } from '../npcs/HumanMeshBuilder';
import { DrivableVehicle } from '../traffic/DrivableVehicle';
import { createPolicePatrolCar } from '../traffic/VehicleFactory';

interface PoliceConstable {
  human: ArticulatedHuman;
  homePos: THREE.Vector3;
  phase: number;
  hp: number;
  maxHp: number;
  state: 'active' | 'stunned' | 'dead';
  stunTimer: number;
  deadTimer: number;
  respawnTimer: number;
  knockVel: THREE.Vector3;
  attackCooldown: number;
  minStarActive: number;
}

interface PoliceCarUnit {
  vehicle: DrivableVehicle;
  driver: ArticulatedHuman;
  driverAlive: boolean;
  driverHp: number;
  redBeacon: THREE.Mesh;
  blueBeacon: THREE.Mesh;
  homePos: THREE.Vector3;
  homeWp: number;
  wpIndex: number;
  minStarChase: number;
  isParkedPost: boolean;
  abandonedTimer: number;
}

export interface PoliceCombatResult {
  hit: boolean;
  killed: boolean;
  hitPoint: THREE.Vector3;
}

export class PoliceSystem {
  public readonly group = new THREE.Group();
  public wantedLevel = 0; // 0..7 stars
  public heat = 0; // 0..420
  public bustProgress = 0; // 0..1
  public isEvading = false;
  public forgetProgress = 0; // 0..1 when out of sight

  private constables: PoliceConstable[] = [];
  private pcrUnits: PoliceCarUnit[] = [];
  private lastKnownPos = new THREE.Vector3(0, 0, 32);
  private forgetTimer = 0;
  private maxForgetTime = 8.5;
  private timeSinceLastCrime = 0;
  private beaconTimer = 0;
  private empCooldown = 0;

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

  constructor(scene: THREE.Scene) {
    // 5 Khaki Hyderabad Police Constables unlocking by Star tier (1★..6★)
    const spots: Array<{ pos: THREE.Vector3; minStar: number }> = [
      { pos: new THREE.Vector3(-14, 0, 18), minStar: 1 },
      { pos: new THREE.Vector3(14, 0, -22), minStar: 1 },
      { pos: new THREE.Vector3(-34, 0, 0), minStar: 2 },
      { pos: new THREE.Vector3(4, 0, -68), minStar: 4 },
      { pos: new THREE.Vector3(120, 0, 18), minStar: 5 },
    ];

    spots.forEach(({ pos, minStar }) => {
      const human = this.createConstableMesh();
      human.root.position.copy(pos);
      this.group.add(human.root);
      this.constables.push({
        human,
        homePos: pos.clone(),
        phase: pos.x,
        hp: 65,
        maxHp: 65,
        state: 'active',
        stunTimer: 0,
        deadTimer: 0,
        respawnTimer: 0,
        knockVel: new THREE.Vector3(),
        attackCooldown: 0,
        minStarActive: minStar,
      });
    });

    // 4 Hyderabad Police PCR Patrol Cars (1 parked near Charminar/Ammu post + 3 active patrols)
    const carConfigs = [
      { pos: new THREE.Vector3(16.5, 0, -14), wp: 1, minStar: 2, parked: true },
      { pos: new THREE.Vector3(20.5, 0, -18), wp: 2, minStar: 1, parked: false },
      { pos: new THREE.Vector3(-4.2, 0, -85), wp: 10, minStar: 3, parked: false },
      { pos: new THREE.Vector3(4.2, 0, 95), wp: 5, minStar: 5, parked: false },
    ];

    carConfigs.forEach((cfg, idx) => {
      const built = createPolicePatrolCar();
      const vehicle = new DrivableVehicle(`police_pcr_${idx}`, built.vehicle, cfg.pos, cfg.parked ? Math.PI : 0);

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

      const hasLiveDriver = !cfg.parked;
      driver.root.visible = hasLiveDriver;

      this.group.add(vehicle.model.root);
      this.pcrUnits.push({
        vehicle,
        driver,
        driverAlive: hasLiveDriver,
        driverHp: 60,
        redBeacon: built.redBeacon,
        blueBeacon: built.blueBeacon,
        homePos: cfg.pos.clone(),
        homeWp: cfg.wp,
        wpIndex: cfg.wp,
        minStarChase: cfg.minStar,
        isParkedPost: cfg.parked,
        abandonedTimer: 0,
      });
    });

    scene.add(this.group);
  }

  private createConstableMesh(): ArticulatedHuman {
    const human = createArticulatedHuman({
      skinColor: '#a86e4a',
      topColor: '#b39864',
      bottomColor: '#8d7548',
      vestColor: '#1f2b42',
      style: 'modern_shirt',
      hasMustache: true,
    });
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
    return human;
  }

  public getPoliceVehicles(): DrivableVehicle[] {
    return this.pcrUnits.map((u) => u.vehicle);
  }

  public getEnterableVehicles(): DrivableVehicle[] {
    return this.pcrUnits.filter((u) => !u.vehicle.isOccupied).map((u) => u.vehicle);
  }

  public claimPoliceVehicle(vehicle: DrivableVehicle): boolean {
    const unit = this.pcrUnits.find((u) => u.vehicle === vehicle);
    if (!unit) return false;
    vehicle.isOccupied = true;
    vehicle.isAiControlled = false;
    unit.abandonedTimer = 0;

    if (unit.driverAlive) {
      // Eject police driver out onto the road
      unit.driverAlive = false;
      unit.driver.root.visible = false;
      this.spawnEjectedConstableNear(vehicle.position);
    }
    return true;
  }

  public releasePoliceVehicle(vehicle: DrivableVehicle): boolean {
    const unit = this.pcrUnits.find((u) => u.vehicle === vehicle);
    if (!unit) return false;
    vehicle.isOccupied = false;
    unit.abandonedTimer = 0;
    return true;
  }

  private spawnEjectedConstableNear(pos: THREE.Vector3): void {
    const idleDead = this.constables.find((c) => c.state === 'dead');
    if (idleDead) {
      idleDead.state = 'stunned';
      idleDead.hp = 55;
      idleDead.stunTimer = 1.6;
      idleDead.human.root.visible = true;
      idleDead.human.root.position.set(pos.x + 2.1, pos.y, pos.z);
      idleDead.knockVel.set(2.4, 2.2, 1.2);
    }
  }

  public canUseEmp(): boolean {
    return this.empCooldown <= 0;
  }

  public consumeEmpCooldown(): void {
    this.empCooldown = 2.6;
  }

  public getPrimaryPolicePosition(): THREE.Vector3 {
    const active = this.pcrUnits.find((u) => !u.vehicle.isOccupied && u.driverAlive);
    return (active ?? this.pcrUnits[0]).vehicle.position;
  }

  public applyCombatHit(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    range: number,
    force: number,
    damage = 45
  ): PoliceCombatResult {
    // 1. Check foot constables
    for (const c of this.constables) {
      if (c.state === 'dead') continue;
      const toX = c.human.root.position.x - origin.x;
      const toZ = c.human.root.position.z - origin.z;
      const along = toX * dir.x + toZ * dir.z;
      if (along < 0 || along > range) continue;
      const perpSq = toX * toX + toZ * toZ - along * along;
      if (perpSq <= 0.72 * 0.72) {
        c.hp -= damage;
        c.knockVel.set(dir.x * force * 0.95, 2.6, dir.z * force * 0.95);
        c.human.root.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI;
        if (c.hp <= 0) {
          c.hp = 0;
          c.state = 'dead';
          c.deadTimer = 3.6;
          c.respawnTimer = 11.0;
          c.stunTimer = 0;
          return { hit: true, killed: true, hitPoint: c.human.root.position.clone() };
        }
        c.state = 'stunned';
        c.stunTimer = 1.5;
        return { hit: true, killed: false, hitPoint: c.human.root.position.clone() };
      }
    }

    // 2. Check live Police PCR drivers inside patrol cars
    for (const u of this.pcrUnits) {
      if (!u.driverAlive || u.vehicle.isOccupied) continue;
      const toX = u.vehicle.position.x - origin.x;
      const toZ = u.vehicle.position.z - origin.z;
      const along = toX * dir.x + toZ * dir.z;
      if (along < 0 || along > range) continue;
      const perpSq = toX * toX + toZ * toZ - along * along;
      if (perpSq <= 1.25 * 1.25) {
        u.driverHp -= damage;
        if (u.driverHp <= 0) {
          u.driverAlive = false;
          u.driver.root.visible = false;
          u.abandonedTimer = 0;
          u.vehicle.forwardSpeed *= 0.35;
          return { hit: true, killed: true, hitPoint: u.vehicle.position.clone() };
        }
        return { hit: true, killed: false, hitPoint: u.vehicle.position.clone() };
      }
    }

    return { hit: false, killed: false, hitPoint: new THREE.Vector3() };
  }

  public applyExplosion(center: THREE.Vector3, radius: number, damage: number): number {
    let killed = 0;
    for (const c of this.constables) {
      if (c.state === 'dead') continue;
      const dx = c.human.root.position.x - center.x;
      const dz = c.human.root.position.z - center.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= radius) {
        const falloff = 1 - dist / radius;
        c.hp -= damage * (0.4 + 0.6 * falloff);
        const nx = dist > 0.05 ? dx / dist : 1;
        const nz = dist > 0.05 ? dz / dist : 0;
        c.knockVel.set(nx * 16 * falloff, 6.5 * falloff, nz * 16 * falloff);
        if (c.hp <= 0) {
          c.hp = 0;
          c.state = 'dead';
          c.deadTimer = 3.6;
          c.respawnTimer = 11.0;
          killed++;
        } else {
          c.state = 'stunned';
          c.stunTimer = 2.0;
        }
      }
    }
    for (const u of this.pcrUnits) {
      if (u.vehicle.isOccupied) continue;
      const dx = u.vehicle.position.x - center.x;
      const dz = u.vehicle.position.z - center.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= radius) {
        const falloff = 1 - dist / radius;
        const nx = dist > 0.05 ? dx / dist : 1;
        const nz = dist > 0.05 ? dz / dist : 0;
        u.vehicle.applyExternalImpulse(nx * 18 * falloff, nz * 18 * falloff, 0.25);
        if (u.driverAlive) {
          u.driverHp -= damage * (0.4 + 0.6 * falloff);
          if (u.driverHp <= 0) {
            u.driverAlive = false;
            u.driver.root.visible = false;
            killed++;
          }
        }
      }
    }
    return killed;
  }

  public reportOffense(amount: number, playerPos?: THREE.Vector3): boolean {
    const prevStars = this.wantedLevel;
    this.heat = Math.min(420, this.heat + amount);
    this.updateStarsFromHeat();
    if (playerPos) {
      this.lastKnownPos.copy(playerPos);
    }
    this.maxForgetTime = Math.min(10.5, 7.2 + this.wantedLevel * 0.45);
    this.forgetTimer = this.maxForgetTime;
    this.timeSinceLastCrime = 0;
    this.isEvading = false;
    this.forgetProgress = 0;
    return this.wantedLevel > prevStars;
  }

  public clearWanted(): void {
    this.heat = 0;
    this.wantedLevel = 0;
    this.bustProgress = 0;
    this.isEvading = false;
    this.forgetTimer = 0;
    this.forgetProgress = 0;
    this.timeSinceLastCrime = 0;
  }

  public resetUnitsToPatrol(): void {
    this.clearWanted();
    for (const c of this.constables) {
      c.state = 'active';
      c.hp = c.maxHp;
      c.stunTimer = 0;
      c.deadTimer = 0;
      c.respawnTimer = 0;
      c.knockVel.set(0, 0, 0);
      c.human.root.visible = true;
      c.human.bodyPivot.rotation.x = 0;
      c.human.root.position.copy(c.homePos);
    }
    for (const u of this.pcrUnits) {
      if (!u.vehicle.isOccupied) {
        u.vehicle.position.copy(u.homePos);
        u.vehicle.forwardSpeed = 0;
        u.vehicle.health = 100;
        u.driverHp = 60;
        u.driverAlive = !u.isParkedPost;
        u.driver.root.visible = u.driverAlive;
        u.wpIndex = u.homeWp;
        u.abandonedTimer = 0;
        u.vehicle.syncTransform();
      }
    }
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    activeVehicle: DrivableVehicle | null,
    allVehicles: readonly DrivableVehicle[],
    collision: CollisionSystem,
    onBusted: () => void,
    onPlayerDamaged?: (amount: number) => void,
    onEscaped?: (prevStars: number) => void,
    onCopKilled?: () => void
  ): void {
    if (this.empCooldown > 0) this.empCooldown = Math.max(0, this.empCooldown - dt);

    // 1. Determine real Line-of-Sight from living active Police units
    let spottedByPolice = false;
    if (this.wantedLevel > 0) {
      this.timeSinceLastCrime += dt;

      for (const c of this.constables) {
        if (c.state !== 'active' || this.wantedLevel < c.minStarActive) continue;
        const dist = Math.hypot(
          c.human.root.position.x - playerPos.x,
          c.human.root.position.z - playerPos.z
        );
        if (dist < 23 && collision.hasLineOfSight(c.human.root.position, playerPos)) {
          spottedByPolice = true;
          break;
        }
      }
      if (!spottedByPolice) {
        for (const u of this.pcrUnits) {
          if (!u.driverAlive || u.vehicle.isOccupied || this.wantedLevel < u.minStarChase) continue;
          const dist = Math.hypot(
            u.vehicle.position.x - playerPos.x,
            u.vehicle.position.z - playerPos.z
          );
          if (dist < 28 && collision.hasLineOfSight(u.vehicle.position, playerPos)) {
            spottedByPolice = true;
            break;
          }
        }
      }

      if (spottedByPolice && this.timeSinceLastCrime < 16) {
        this.isEvading = false;
        this.forgetTimer = this.maxForgetTime;
        this.forgetProgress = 0;
        this.lastKnownPos.copy(playerPos);
      } else {
        // Out of sight OR cool-down grace period elapsed: forget ALL wanted stars cleanly at once!
        this.isEvading = true;
        const decayRate = this.timeSinceLastCrime >= 16 ? 1.65 : 1.0;
        this.forgetTimer -= dt * decayRate;
        this.forgetProgress = Math.min(1, Math.max(0, 1 - this.forgetTimer / this.maxForgetTime));
        if (this.forgetTimer <= 0) {
          const prevStars = this.wantedLevel;
          this.clearWanted();
          onEscaped?.(prevStars);
        }
      }
    }

    // 2. Flash Police PCR beacons (also flash whenever player drives a Police Super Car!)
    this.beaconTimer += dt * 11;
    const toggle = Math.sin(this.beaconTimer) > 0;
    for (const u of this.pcrUnits) {
      const redMat = u.redBeacon.material as THREE.MeshStandardMaterial;
      const blueMat = u.blueBeacon.material as THREE.MeshStandardMaterial;
      const lightsActive = u.vehicle.isOccupied || (u.driverAlive && this.wantedLevel >= u.minStarChase);
      if (lightsActive) {
        redMat.emissiveIntensity = toggle ? 2.8 : 0.15;
        blueMat.emissiveIntensity = toggle ? 0.15 : 2.8;
      } else {
        redMat.emissiveIntensity = 0.25;
        blueMat.emissiveIntensity = 0.25;
      }
    }

    // 3. Update Constables (active chase, stun, death, and respawn!)
    let officerClose = false;
    for (const c of this.constables) {
      const h = c.human;
      if (c.attackCooldown > 0) c.attackCooldown -= dt;

      if (c.state === 'dead') {
        if (c.deadTimer > 0) {
          c.deadTimer -= dt;
          c.knockVel.y -= 20 * dt;
          h.root.position.addScaledVector(c.knockVel, dt);
          collision.resolveHorizontal(h.root.position, 0.4, 1.75);
          const gy = collision.getGroundHeight(h.root.position.x, h.root.position.z, h.root.position.y);
          if (h.root.position.y <= gy) {
            h.root.position.y = gy;
            c.knockVel.y = 0;
            c.knockVel.x *= Math.max(0, 1 - dt * 8);
            c.knockVel.z *= Math.max(0, 1 - dt * 8);
          }
          h.bodyPivot.rotation.x += (-Math.PI * 0.48 - h.bodyPivot.rotation.x) * Math.min(1, dt * 12);
          if (c.deadTimer <= 0) {
            h.root.visible = false;
          }
        } else {
          c.respawnTimer -= dt;
          if (c.respawnTimer <= 0) {
            // Respawn fresh constable at home post or reinforced patrol spot
            c.state = 'active';
            c.hp = c.maxHp;
            c.knockVel.set(0, 0, 0);
            h.bodyPivot.rotation.x = 0;
            h.root.position.copy(c.homePos);
            h.root.visible = true;
          }
        }
        continue;
      }

      // Vehicle ramming check against living constables!
      for (const v of allVehicles) {
        const speed = Math.abs(v.forwardSpeed);
        if (speed < 4.0) continue;
        const dxV = h.root.position.x - v.position.x;
        const dzV = h.root.position.z - v.position.z;
        const hitR = v.model.spec.collisionRadius + 0.52;
        if (dxV * dxV + dzV * dzV < hitR * hitR) {
          const dist = Math.max(0.05, Math.hypot(dxV, dzV));
          const nx = dxV / dist;
          const nz = dzV / dist;
          const ramForce = Math.min(18, speed * 1.15);
          c.knockVel.set(nx * ramForce, Math.min(5.5, 2.5 + speed * 0.2), nz * ramForce);
          c.hp -= speed * (v.isPoliceSuperActive() ? 10 : 5.5);
          if (c.hp <= 0) {
            c.hp = 0;
            c.state = 'dead';
            c.deadTimer = 3.6;
            c.respawnTimer = 11.0;
            onCopKilled?.();
          } else {
            c.state = 'stunned';
            c.stunTimer = 2.0;
          }
          break;
        }
      }
      if (c.state === 'dead') continue;

      if (c.state === 'stunned') {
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
        h.bodyPivot.rotation.x =
          c.stunTimer > 0.4 ? -Math.PI * 0.45 : -Math.PI * 0.45 * (c.stunTimer / 0.4);
        if (c.stunTimer <= 0) {
          c.state = 'active';
          h.bodyPivot.rotation.x = 0;
        }
        continue;
      }
      h.bodyPivot.rotation.x = 0;

      const activeChase = this.wantedLevel >= c.minStarActive;
      const target = activeChase ? this.lastKnownPos : c.homePos;
      const dx = target.x - h.root.position.x;
      const dz = target.z - h.root.position.z;
      const dist = Math.hypot(dx, dz);

      const sprintSpeed = 6.2 + this.wantedLevel * 0.42;
      const moveSpeed = activeChase ? sprintSpeed : dist > 1.2 ? 1.8 : 0;

      if (moveSpeed > 0 && dist > 1.35) {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        h.root.position.x += dirX * moveSpeed * dt;
        h.root.position.z += dirZ * moveSpeed * dt;
        collision.resolveHorizontal(h.root.position, 0.4, 1.75);
        h.root.position.y = collision.getGroundHeight(
          h.root.position.x,
          h.root.position.z,
          h.root.position.y
        );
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

      const distToPlayer = Math.hypot(
        playerPos.x - h.root.position.x,
        playerPos.z - h.root.position.z
      );
      if (activeChase && distToPlayer < 2.6) {
        officerClose = true;
        if (!activeVehicle && c.attackCooldown <= 0) {
          onPlayerDamaged?.(6 + this.wantedLevel * 1.4);
          c.attackCooldown = 1.5;
        }
      }
    }

    // 4. Update Police PCR Cars (skip occupied/hijacked cars — those are driven by player!)
    for (const u of this.pcrUnits) {
      const pcr = u.vehicle;
      if (pcr.isOccupied) continue;

      // Driver dead / parked post car sits parked or coasts until respawn timer restores patrol
      if (!u.driverAlive) {
        pcr.updateParked(dt, collision);
        if (!u.isParkedPost) {
          const dPlayer = Math.hypot(playerPos.x - pcr.position.x, playerPos.z - pcr.position.z);
          if (dPlayer > 35) {
            u.abandonedTimer += dt;
            if (u.abandonedTimer >= 16) {
              // Respawn this patrol cruiser with a fresh officer at its post
              u.abandonedTimer = 0;
              u.driverAlive = true;
              u.driverHp = 60;
              u.driver.root.visible = true;
              pcr.position.copy(u.homePos);
              pcr.forwardSpeed = 0;
              pcr.health = 100;
              u.wpIndex = u.homeWp;
              pcr.syncTransform();
            }
          }
        }
        continue;
      }

      const isChasing = this.wantedLevel >= u.minStarChase;
      let pcrTarget: THREE.Vector3;
      let desiredSpeed: number;

      if (isChasing) {
        pcrTarget = this.lastKnownPos;
        desiredSpeed = 13.0 + this.wantedLevel * 1.1;
      } else {
        pcrTarget = this.pcrWaypoints[u.wpIndex];
        if (Math.hypot(pcrTarget.x - pcr.position.x, pcrTarget.z - pcr.position.z) < 2.5) {
          u.wpIndex = (u.wpIndex + 1) % this.pcrWaypoints.length;
          pcrTarget = this.pcrWaypoints[u.wpIndex];
        }
        desiredSpeed = 7.6;
      }

      const pdx = pcrTarget.x - pcr.position.x;
      const pdz = pcrTarget.z - pcr.position.z;
      const pDist = Math.hypot(pdx, pdz);
      const distPlayer = Math.hypot(playerPos.x - pcr.position.x, playerPos.z - pcr.position.z);

      if (isChasing && distPlayer < 3.6) {
        desiredSpeed = 0;
        officerClose = true;
      } else if (isChasing && pDist < 3.2) {
        desiredSpeed = 0;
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
    }

    // 5. Bust timer if pinned & stopped near Police (never busted while driving Police Super Car!)
    const playerSpeed = activeVehicle ? Math.abs(activeVehicle.forwardSpeed) : 0;
    const isDrivingSuperPolice = Boolean(activeVehicle?.isPoliceSuperActive());
    if (this.wantedLevel >= 1 && officerClose && playerSpeed < 2.6 && !isDrivingSuperPolice) {
      this.bustProgress = Math.min(1, this.bustProgress + dt * 0.45);
      if (this.bustProgress >= 1) {
        this.clearWanted();
        onBusted();
      }
    } else {
      this.bustProgress = Math.max(0, this.bustProgress - dt * 0.65);
    }
  }

  private updateStarsFromHeat(): void {
    if (this.heat >= 360) this.wantedLevel = 7;
    else if (this.heat >= 285) this.wantedLevel = 6;
    else if (this.heat >= 215) this.wantedLevel = 5;
    else if (this.heat >= 155) this.wantedLevel = 4;
    else if (this.heat >= 105) this.wantedLevel = 3;
    else if (this.heat >= 60) this.wantedLevel = 2;
    else if (this.heat >= 25) this.wantedLevel = 1;
    else this.wantedLevel = 0;
  }
}
