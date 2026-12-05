import * as THREE from 'three';
import type { CollisionSystem } from '../core/CollisionSystem';
import { createArticulatedHuman, type ArticulatedHuman } from '../npcs/HumanMeshBuilder';
import type { DrivableVehicle } from '../traffic/DrivableVehicle';
import type { ParticleSystem } from './ParticleSystem';

interface ZombieUnit {
  human: ArticulatedHuman;
  isBoss: boolean;
  hp: number;
  maxHp: number;
  speed: number;
  phase: number;
  alive: boolean;
  deadTimer: number;
  respawnCooldown: number;
  attackCooldown: number;
  knockVel: THREE.Vector3;
}

export interface ZombieHitResult {
  hit: boolean;
  killed: boolean;
  isBoss: boolean;
  hitPoint: THREE.Vector3;
}

const ZOMBIE_SKIN = ['#6b8e63', '#5c7856', '#7a946b', '#52694f'];
const ZOMBIE_CLOTHES = ['#2d312f', '#422020', '#2b3340', '#3d3326'];

export class ZombieSystem {
  public readonly group = new THREE.Group();
  public isActive = false;
  public wave = 1;
  public kills = 0;

  private zombies: ZombieUnit[] = [];
  private waveKills = 0;
  private initializedPool = false;

  constructor(scene: THREE.Scene) {
    this.group.visible = false;
    scene.add(this.group);
  }

  public toggle(playerPos: THREE.Vector3): boolean {
    this.setActive(!this.isActive, playerPos);
    return this.isActive;
  }

  public setActive(active: boolean, playerPos: THREE.Vector3): void {
    this.isActive = active;
    this.group.visible = active;

    if (active) {
      if (!this.initializedPool) {
        this.buildPool();
      }
      this.wave = 1;
      this.kills = 0;
      this.waveKills = 0;
      this.spawnAllNearPlayer(playerPos);
    } else {
      for (const z of this.zombies) {
        z.alive = false;
        z.human.root.visible = false;
      }
    }
  }

  private buildPool(): void {
    this.initializedPool = true;
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff2424' });
    const bossEyeMat = new THREE.MeshBasicMaterial({ color: '#ffae00' });
    const eyeGeo = new THREE.SphereGeometry(0.028, 6, 5);

    for (let i = 0; i < 20; i++) {
      const isBoss = i >= 18;
      const human = createArticulatedHuman({
        skinColor: ZOMBIE_SKIN[i % ZOMBIE_SKIN.length],
        topColor: isBoss ? '#4a1212' : ZOMBIE_CLOTHES[i % ZOMBIE_CLOTHES.length],
        bottomColor: '#1d1e21',
        vestColor: isBoss ? '#211313' : undefined,
        style: isBoss ? 'kurta_vest' : 'modern_shirt',
      });

      // Glowing undead eyes
      for (const ex of [-0.048, 0.048]) {
        const eye = new THREE.Mesh(eyeGeo, isBoss ? bossEyeMat : eyeMat);
        eye.position.set(ex, 0.06, -0.115);
        human.headGroup.add(eye);
      }

      if (isBoss) {
        human.root.scale.setScalar(1.36);
      }
      human.root.visible = false;
      this.group.add(human.root);

      this.zombies.push({
        human,
        isBoss,
        hp: isBoss ? 240 : 70,
        maxHp: isBoss ? 240 : 70,
        speed: isBoss ? 5.6 : 4.2 + (i % 4) * 0.65,
        phase: i * 1.1,
        alive: false,
        deadTimer: 0,
        respawnCooldown: 0,
        attackCooldown: 0,
        knockVel: new THREE.Vector3(),
      });
    }
  }

  private spawnAllNearPlayer(playerPos: THREE.Vector3): void {
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.isBoss && i > 18 && this.wave < 2) {
        z.alive = false;
        z.human.root.visible = false;
        continue;
      }
      this.respawnUnit(z, playerPos, (i / this.zombies.length) * Math.PI * 2);
    }
  }

  private respawnUnit(z: ZombieUnit, playerPos: THREE.Vector3, angleHint?: number): void {
    const angle = angleHint ?? Math.random() * Math.PI * 2;
    const dist = 18 + Math.random() * 24;
    z.human.root.position.set(
      playerPos.x + Math.cos(angle) * dist,
      0,
      playerPos.z + Math.sin(angle) * dist
    );
    z.human.bodyPivot.rotation.set(0.14, 0, 0);
    z.maxHp = (z.isBoss ? 240 : 70) + (this.wave - 1) * (z.isBoss ? 60 : 15);
    z.hp = z.maxHp;
    z.alive = true;
    z.deadTimer = 0;
    z.respawnCooldown = 0;
    z.knockVel.set(0, 0, 0);
    z.human.root.visible = true;
  }

  public applyCombatHit(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    range: number,
    force: number,
    damage: number
  ): ZombieHitResult {
    if (!this.isActive) {
      return { hit: false, killed: false, isBoss: false, hitPoint: new THREE.Vector3() };
    }

    let closest: ZombieUnit | null = null;
    let closestAlong = range;

    for (const z of this.zombies) {
      if (!z.alive) continue;
      const toX = z.human.root.position.x - origin.x;
      const toZ = z.human.root.position.z - origin.z;
      const along = toX * dir.x + toZ * dir.z;
      if (along < 0 || along > closestAlong) continue;
      const hitRad = z.isBoss ? 0.95 : 0.68;
      const perpSq = toX * toX + toZ * toZ - along * along;
      if (perpSq <= hitRad * hitRad) {
        closest = z;
        closestAlong = along;
      }
    }

    if (!closest) {
      return { hit: false, killed: false, isBoss: false, hitPoint: new THREE.Vector3() };
    }

    closest.hp -= damage;
    closest.knockVel.set(dir.x * force * 0.9, 2.5, dir.z * force * 0.9);
    closest.human.root.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI;

    const hitPt = closest.human.root.position.clone();
    hitPt.y += 1.1;

    if (closest.hp <= 0) {
      this.killZombie(closest);
      return { hit: true, killed: true, isBoss: closest.isBoss, hitPoint: hitPt };
    }
    return { hit: true, killed: false, isBoss: closest.isBoss, hitPoint: hitPt };
  }

  public applyExplosion(center: THREE.Vector3, radius: number, damage: number): number {
    if (!this.isActive) return 0;
    let kills = 0;
    for (const z of this.zombies) {
      if (!z.alive) continue;
      const dx = z.human.root.position.x - center.x;
      const dz = z.human.root.position.z - center.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= radius) {
        const falloff = 1 - dist / radius;
        const nx = dist > 0.05 ? dx / dist : 1;
        const nz = dist > 0.05 ? dz / dist : 0;
        z.knockVel.set(nx * 18 * falloff, 7.5 * falloff, nz * 18 * falloff);
        z.hp -= damage * (0.45 + 0.55 * falloff);
        if (z.hp <= 0) {
          this.killZombie(z);
          kills++;
        }
      }
    }
    return kills;
  }

  private killZombie(z: ZombieUnit): void {
    z.alive = false;
    z.hp = 0;
    z.deadTimer = 2.6;
    z.respawnCooldown = 3.2;
    this.kills += 1;
    this.waveKills += 1;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    activeVehicle: DrivableVehicle | null,
    allVehicles: readonly DrivableVehicle[],
    collision: CollisionSystem,
    particles: ParticleSystem,
    onPlayerDamaged: (dmg: number) => void,
    onZombieKilled: (isBoss: boolean, waveUp: number | null) => void
  ): void {
    if (!this.isActive) return;

    let pendingWaveUp: number | null = null;
    if (this.waveKills >= 10 + this.wave * 4) {
      this.wave += 1;
      this.waveKills = 0;
      pendingWaveUp = this.wave;
    }

    for (const z of this.zombies) {
      const h = z.human;
      if (z.attackCooldown > 0) z.attackCooldown -= dt;

      if (!z.alive) {
        if (z.deadTimer > 0) {
          z.deadTimer -= dt;
          z.knockVel.y -= 20 * dt;
          h.root.position.addScaledVector(z.knockVel, dt);
          const gy = collision.getGroundHeight(h.root.position.x, h.root.position.z, h.root.position.y);
          if (h.root.position.y <= gy) {
            h.root.position.y = gy;
            z.knockVel.y = 0;
            z.knockVel.x *= Math.max(0, 1 - dt * 7);
            z.knockVel.z *= Math.max(0, 1 - dt * 7);
          }
          h.bodyPivot.rotation.x += (-Math.PI * 0.48 - h.bodyPivot.rotation.x) * Math.min(1, dt * 11);
          if (z.deadTimer <= 0) {
            h.root.visible = false;
          }
        } else {
          z.respawnCooldown -= dt;
          if (z.respawnCooldown <= 0) {
            if (!z.isBoss || this.wave >= 2) {
              this.respawnUnit(z, playerPos);
            }
          }
        }
        continue;
      }

      // Relocate far-away zombies ahead of fast-moving player
      const dx = playerPos.x - h.root.position.x;
      const dz = playerPos.z - h.root.position.z;
      const distSq = dx * dx + dz * dz;
      if (distSq > 70 * 70) {
        this.respawnUnit(z, playerPos);
        continue;
      }

      // Vehicle ramming collision check
      let rammedDead = false;
      for (const v of allVehicles) {
        const spd = Math.abs(v.forwardSpeed);
        if (spd < 3.0) continue;
        const vx = h.root.position.x - v.position.x;
        const vz = h.root.position.z - v.position.z;
        const rad = v.model.spec.collisionRadius + (z.isBoss ? 0.72 : 0.48);
        if (vx * vx + vz * vz < rad * rad) {
          const d = Math.max(0.05, Math.hypot(vx, vz));
          const nx = vx / d;
          const nz = vz / d;
          const force = Math.min(20, spd * 1.3);
          z.knockVel.set(nx * force, Math.min(6.5, 2.5 + spd * 0.25), nz * force);
          z.hp -= spd * (v.isPoliceSuperActive() ? 22 : 11);
          particles.spawn(
            h.root.position.x,
            1.1,
            h.root.position.z,
            nx * 3,
            2.4,
            nz * 3,
            '#63d471',
            0.45,
            0.35,
            1.2
          );
          if (z.hp <= 0) {
            this.killZombie(z);
            onZombieKilled(z.isBoss, pendingWaveUp);
            pendingWaveUp = null;
            rammedDead = true;
            break;
          }
        }
      }
      if (rammedDead) continue;

      // Apply decaying knockback while staggered
      if (z.knockVel.lengthSq() > 0.08) {
        h.root.position.x += z.knockVel.x * dt;
        h.root.position.z += z.knockVel.z * dt;
        z.knockVel.multiplyScalar(Math.max(0, 1 - dt * 6));
      }

      const dist = Math.sqrt(distSq);
      if (dist > 1.25) {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        const stepSpeed = z.speed + Math.min(2.6, (this.wave - 1) * 0.35);
        h.root.position.x += dirX * stepSpeed * dt;
        h.root.position.z += dirZ * stepSpeed * dt;
        collision.resolveHorizontal(h.root.position, z.isBoss ? 0.52 : 0.38, 1.8);
        h.root.position.y = collision.getGroundHeight(
          h.root.position.x,
          h.root.position.z,
          h.root.position.y
        );
        h.root.rotation.y = Math.atan2(dirX, dirZ) + Math.PI;

        // Creepy shambling gait with outstretched zombie arms!
        z.phase += dt * stepSpeed * 2.2;
        const s = Math.sin(z.phase) * 0.55;
        h.bodyPivot.rotation.set(0.16, 0, Math.cos(z.phase) * 0.06);
        h.leftHip.rotation.x = s;
        h.rightHip.rotation.x = -s;
        h.leftKnee.rotation.x = -Math.max(0.1, -s * 0.5);
        h.rightKnee.rotation.x = -Math.max(0.1, s * 0.5);
        h.leftShoulder.rotation.set(1.32 + Math.sin(z.phase * 0.5) * 0.14, 0, 0.1);
        h.rightShoulder.rotation.set(1.32 - Math.sin(z.phase * 0.5) * 0.14, 0, -0.1);
      }

      // Zombie claw attack on player
      if (dist < 1.85 && z.attackCooldown <= 0) {
        z.attackCooldown = 1.15;
        if (activeVehicle) {
          if (!activeVehicle.isPoliceSuperActive()) {
            activeVehicle.health = Math.max(15, activeVehicle.health - (z.isBoss ? 8 : 3.5));
          }
        } else {
          onPlayerDamaged(z.isBoss ? 14 : 7);
        }
      }
    }
  }
}
