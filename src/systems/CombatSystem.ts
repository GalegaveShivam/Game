import * as THREE from 'three';
import type { ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import type { CollisionSystem } from '../core/CollisionSystem';
import type { NpcSystem } from '../npcs/NpcSystem';
import type { PlayerController } from '../player/PlayerController';
import type { DrivableVehicle } from '../traffic/DrivableVehicle';
import type { StreetStalls } from '../world/StreetStalls';
import type { AudioSystem } from './AudioSystem';
import type { ParticleSystem } from './ParticleSystem';
import type { PoliceSystem } from './PoliceSystem';
import type { ZombieSystem } from './ZombieSystem';

export type WeaponId = 'fists' | 'lathi' | 'pistol' | 'shotgun' | 'ak47' | 'rpg';

export interface WeaponSlotState {
  id: WeaponId;
  name: string;
  owned: boolean;
  mag: number;
  magSize: number;
  reserve: number;
}

interface Tracer {
  line: THREE.Line;
  life: number;
}

interface RocketProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  smokeTimer: number;
}

interface ExplosionFlash {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export interface CombatCallbacks {
  onCopKilled?: (pos: THREE.Vector3) => void;
  onZombieKilled?: (isBoss: boolean, pos: THREE.Vector3) => void;
}

export class CombatSystem {
  public readonly group = new THREE.Group();
  public activeWeapon: WeaponId = 'fists';
  public readonly slots: Record<WeaponId, WeaponSlotState> = {
    fists: { id: 'fists', name: 'Power Fists', owned: true, mag: 0, magSize: 0, reserve: 0 },
    lathi: { id: 'lathi', name: 'Shock Lathi', owned: false, mag: 0, magSize: 0, reserve: 0 },
    pistol: { id: 'pistol', name: 'Heavy 9mm', owned: false, mag: 18, magSize: 18, reserve: 90 },
    shotgun: { id: 'shotgun', name: 'Combat Shotgun', owned: false, mag: 8, magSize: 8, reserve: 48 },
    ak47: { id: 'ak47', name: 'AK-47 Rifle', owned: false, mag: 32, magSize: 32, reserve: 192 },
    rpg: { id: 'rpg', name: 'RPG-7 Launcher', owned: false, mag: 1, magSize: 1, reserve: 10 },
  };

  private cooldown = 0;
  private reloadTimer = 0;
  private tracers: Tracer[] = [];
  private rockets: RocketProjectile[] = [];
  private explosions: ExplosionFlash[] = [];
  private muzzleFlash: THREE.Mesh;
  private flashTimer = 0;
  private camDir = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshBasicMaterial({ color: '#ffdf6b', transparent: true, opacity: 0.92 })
    );
    this.muzzleFlash.visible = false;
    this.group.add(this.muzzleFlash);
    scene.add(this.group);
  }

  public grantWeapon(id: WeaponId): void {
    const slot = this.slots[id];
    if (!slot.owned) {
      slot.owned = true;
      slot.mag = slot.magSize;
    } else if (slot.magSize > 0) {
      slot.reserve += slot.magSize * 3;
    }
    this.activeWeapon = id;
  }

  public grantAllSuperiorArsenal(): void {
    (['lathi', 'pistol', 'shotgun', 'ak47', 'rpg'] as const).forEach((id) => {
      const slot = this.slots[id];
      slot.owned = true;
      slot.mag = slot.magSize;
      slot.reserve = Math.max(slot.reserve, slot.magSize * 4);
    });
    this.activeWeapon = 'ak47';
  }

  public selectSlot(id: WeaponId): boolean {
    if (!this.slots[id].owned) return false;
    this.activeWeapon = id;
    this.reloadTimer = 0;
    return true;
  }

  public startReload(): boolean {
    const slot = this.slots[this.activeWeapon];
    if (slot.magSize === 0 || slot.mag >= slot.magSize || slot.reserve <= 0 || this.reloadTimer > 0) {
      return false;
    }
    this.reloadTimer = this.activeWeapon === 'rpg' ? 0.95 : 0.72;
    return true;
  }

  public isFullAutoWeapon(): boolean {
    return this.activeWeapon === 'ak47';
  }

  public update(
    dt: number,
    collision?: CollisionSystem,
    police?: PoliceSystem,
    zombies?: ZombieSystem,
    vehicles?: readonly DrivableVehicle[],
    particles?: ParticleSystem,
    audio?: AudioSystem,
    camController?: ThirdPersonCamera,
    callbacks?: CombatCallbacks
  ): void {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);

    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const slot = this.slots[this.activeWeapon];
        const needed = slot.magSize - slot.mag;
        const take = Math.min(needed, slot.reserve);
        slot.mag += take;
        slot.reserve -= take;
      }
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.muzzleFlash.visible = false;
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.group.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      } else {
        (t.line.material as THREE.LineBasicMaterial).opacity = t.life / 0.16;
      }
    }

    // Step flying RPG rockets
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.life -= dt;
      const stepDist = r.vel.length() * dt;
      const dir = r.vel.clone().normalize();
      let exploded = r.life <= 0;

      if (!exploded && collision) {
        const hit = collision.raycastDistance(r.pos, dir, stepDist + 0.45);
        if (hit.hitWorld || hit.hitPoint.y <= 0.15) {
          r.pos.copy(hit.hitPoint);
          exploded = true;
        }
      }

      if (!exploded && vehicles) {
        for (const v of vehicles) {
          if (v.isOccupied) continue;
          const d = Math.hypot(v.position.x - r.pos.x, v.position.z - r.pos.z);
          if (d <= v.model.spec.collisionRadius + 0.5 && Math.abs(r.pos.y - (v.position.y + 0.9)) < 1.8) {
            exploded = true;
            break;
          }
        }
      }

      if (!exploded && zombies && zombies.isActive) {
        const zHit = zombies.applyCombatHit(r.pos, dir, stepDist + 0.8, 10, 40);
        if (zHit.hit) exploded = true;
      }

      if (!exploded) {
        r.pos.addScaledVector(r.vel, dt);
        r.mesh.position.copy(r.pos);
        r.smokeTimer -= dt;
        if (r.smokeTimer <= 0 && particles) {
          r.smokeTimer = 0.025;
          particles.spawn(r.pos.x, r.pos.y, r.pos.z, 0, 0.8, 0, '#d8d2c7', 0.45, 0.25, 0.95);
        }
      } else {
        this.detonateExplosion(
          r.pos,
          11.0,
          280,
          police,
          zombies,
          vehicles,
          particles,
          audio,
          camController,
          callbacks
        );
        this.group.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.rockets.splice(i, 1);
      }
    }

    // Step explosion shockwave spheres
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.life -= dt;
      if (ex.life <= 0) {
        this.group.remove(ex.mesh);
        ex.mesh.geometry.dispose();
        (ex.mesh.material as THREE.Material).dispose();
        this.explosions.splice(i, 1);
      } else {
        const p = 1 - ex.life / ex.maxLife;
        ex.mesh.scale.setScalar(1 + p * 8.5);
        (ex.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - p);
      }
    }
  }

  public detonateExplosion(
    center: THREE.Vector3,
    radius: number,
    damage: number,
    police?: PoliceSystem,
    zombies?: ZombieSystem,
    vehicles?: readonly DrivableVehicle[],
    particles?: ParticleSystem,
    audio?: AudioSystem,
    camController?: ThirdPersonCamera,
    callbacks?: CombatCallbacks
  ): void {
    audio?.playExplosion();
    camController?.applyRecoil(0.085);

    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 14, 10),
      new THREE.MeshBasicMaterial({ color: '#ff8a24', transparent: true, opacity: 0.88 })
    );
    flash.position.copy(center);
    this.group.add(flash);
    this.explosions.push({ mesh: flash, life: 0.36, maxLife: 0.36 });

    if (particles) {
      for (let i = 0; i < 20; i++) {
        const ang = (i / 20) * Math.PI * 2;
        const spd = 4 + Math.random() * 7;
        particles.spawn(
          center.x,
          Math.max(0.5, center.y),
          center.z,
          Math.cos(ang) * spd,
          3 + Math.random() * 5,
          Math.sin(ang) * spd,
          i % 2 === 0 ? '#ff6b1a' : '#ffcf48',
          0.65,
          0.55,
          2.1
        );
      }
    }

    if (vehicles) {
      for (const v of vehicles) {
        if (v.isOccupied) continue;
        const dx = v.position.x - center.x;
        const dz = v.position.z - center.z;
        const d = Math.hypot(dx, dz);
        if (d <= radius) {
          const falloff = 1 - d / radius;
          const nx = d > 0.05 ? dx / d : 1;
          const nz = d > 0.05 ? dz / d : 0;
          const impulse = (18 * falloff * 1200) / Math.max(200, v.model.spec.mass);
          v.applyExternalImpulse(nx * impulse, nz * impulse, (Math.random() - 0.5) * 0.35);
          v.health = Math.max(10, v.health - damage * 0.35 * falloff);
        }
      }
    }

    if (police) {
      const copKills = police.applyExplosion(center, radius, damage);
      for (let k = 0; k < copKills; k++) {
        callbacks?.onCopKilled?.(center);
      }
      police.reportOffense(70, center);
    }

    if (zombies && zombies.isActive) {
      const zKills = zombies.applyExplosion(center, radius, damage);
      for (let k = 0; k < zKills; k++) {
        callbacks?.onZombieKilled?.(false, center);
      }
    }
  }

  public performAttack(
    player: PlayerController,
    camera: THREE.Camera,
    camController: ThirdPersonCamera,
    collision: CollisionSystem,
    npcs: NpcSystem,
    police: PoliceSystem,
    zombies: ZombieSystem,
    vehicles: readonly DrivableVehicle[],
    stalls: StreetStalls,
    particles: ParticleSystem,
    audio: AudioSystem,
    callbacks?: CombatCallbacks
  ): void {
    if (this.cooldown > 0 || this.reloadTimer > 0) return;

    const slot = this.slots[this.activeWeapon];

    if (this.activeWeapon === 'rpg') {
      if (slot.mag <= 0) {
        if (!this.startReload()) audio.playImpact(0.2);
        return;
      }
      slot.mag -= 1;
      player.yaw = camController.yaw;
      this.cooldown = 0.85;
      audio.playRpgLaunch();
      camController.applyRecoil(0.055);

      camera.getWorldDirection(this.camDir).normalize();
      const muzzlePos = new THREE.Vector3(
        player.position.x - Math.sin(camController.yaw) * 0.85,
        player.position.y + 1.44,
        player.position.z - Math.cos(camController.yaw) * 0.85
      );
      const rocketMesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.45, 8),
        new THREE.MeshBasicMaterial({ color: '#ffae33' })
      );
      rocketMesh.position.copy(muzzlePos);
      rocketMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.camDir);
      this.group.add(rocketMesh);
      this.rockets.push({
        mesh: rocketMesh,
        pos: muzzlePos.clone(),
        vel: this.camDir.clone().multiplyScalar(48),
        life: 2.5,
        smokeTimer: 0,
      });

      if (slot.mag === 0 && slot.reserve > 0) {
        this.startReload();
      }
      return;
    }

    if (
      this.activeWeapon === 'pistol' ||
      this.activeWeapon === 'shotgun' ||
      this.activeWeapon === 'ak47'
    ) {
      if (slot.mag <= 0) {
        if (!this.startReload()) audio.playImpact(0.2);
        return;
      }
      slot.mag -= 1;
      player.yaw = camController.yaw;
      const isShotgun = this.activeWeapon === 'shotgun';
      const isAk = this.activeWeapon === 'ak47';
      this.cooldown = isShotgun ? 0.44 : isAk ? 0.085 : 0.16;

      audio.playGunshot(isShotgun || isAk);
      camController.applyRecoil(isShotgun ? 0.048 : isAk ? 0.015 : 0.012);

      camera.getWorldDirection(this.camDir).normalize();
      const muzzlePos = new THREE.Vector3(
        player.position.x - Math.sin(camController.yaw) * 0.72,
        player.position.y + 1.38,
        player.position.z - Math.cos(camController.yaw) * 0.72
      );

      this.muzzleFlash.position.copy(muzzlePos);
      this.muzzleFlash.scale.setScalar(isShotgun ? 1.9 : isAk ? 1.45 : 1.15);
      this.muzzleFlash.visible = true;
      this.flashTimer = 0.055;

      const pellets = isShotgun ? 8 : 1;
      const maxRange = isShotgun ? 30 : isAk ? 85 : 64;
      const force = isShotgun ? 14.5 : isAk ? 11.5 : 9.8;
      const damage = isShotgun ? 28 : isAk ? 45 : 46;
      const vehDmg = isShotgun ? 18 : isAk ? 16 : 14;

      for (let p = 0; p < pellets; p++) {
        const spread = isShotgun ? 0.095 : isAk ? 0.018 : 0.01;
        const shotDir = this.camDir.clone();
        shotDir.x += (Math.random() - 0.5) * spread;
        shotDir.y += (Math.random() - 0.5) * spread * 0.6;
        shotDir.z += (Math.random() - 0.5) * spread;
        shotDir.normalize();

        const worldHit = collision.raycastDistance(muzzlePos, shotDir, maxRange);
        const effRange = worldHit.distance;

        const hitNpc = npcs.applyCombatHit(muzzlePos, shotDir, effRange, force);
        const copRes = police.applyCombatHit(muzzlePos, shotDir, effRange, force, damage);
        const zRes = zombies.applyCombatHit(muzzlePos, shotDir, effRange, force, damage);
        const hitProp = stalls.applyCombatHit(muzzlePos, shotDir, effRange, force);
        const hitVeh = this.hitVehicles(muzzlePos, shotDir, effRange, vehDmg, force, vehicles, particles);

        this.spawnTracer(muzzlePos, worldHit.hitPoint, isAk ? '#ffae38' : '#ffe07d');

        if (copRes.killed) {
          callbacks?.onCopKilled?.(copRes.hitPoint);
        }
        if (zRes.killed) {
          callbacks?.onZombieKilled?.(zRes.isBoss, zRes.hitPoint);
        }

        if (hitNpc || copRes.hit) {
          police.reportOffense(copRes.hit ? 42 : 30, player.position);
          particles.spawn(
            muzzlePos.x + shotDir.x * Math.min(effRange, 6),
            1.2,
            muzzlePos.z + shotDir.z * Math.min(effRange, 6),
            0,
            1.5,
            0,
            '#ff5238',
            0.35,
            0.32,
            1.05
          );
        } else if (zRes.hit) {
          particles.spawn(
            zRes.hitPoint.x,
            zRes.hitPoint.y,
            zRes.hitPoint.z,
            (Math.random() - 0.5) * 2.2,
            1.8,
            (Math.random() - 0.5) * 2.2,
            '#63d471',
            0.38,
            0.32,
            1.15
          );
        } else if (hitVeh) {
          police.reportOffense(16, player.position);
        } else if (worldHit.hitWorld && !hitProp) {
          particles.spawn(
            worldHit.hitPoint.x - shotDir.x * 0.15,
            worldHit.hitPoint.y,
            worldHit.hitPoint.z - shotDir.z * 0.15,
            (Math.random() - 0.5) * 1.4,
            1.2,
            (Math.random() - 0.5) * 1.4,
            '#e3d8c3',
            0.32,
            0.22,
            0.75
          );
        }
      }

      if (slot.mag === 0 && slot.reserve > 0) {
        this.startReload();
      }
      return;
    }

    // Superior Melee: Power Fists or Electrified Shock Lathi
    const isLathi = this.activeWeapon === 'lathi';
    this.cooldown = isLathi ? 0.34 : 0.22;
    player.triggerMeleeAttack();
    audio.playPunchWhoosh();

    const dir = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)).normalize();
    const origin = new THREE.Vector3(player.position.x, player.position.y + 1.15, player.position.z);
    const range = isLathi ? 3.45 : 2.55;
    const force = isLathi ? 14.5 : 10.5;
    const dmg = isLathi ? 58 : 38;

    const hitNpc = npcs.applyCombatHit(origin, dir, range, force);
    const copRes = police.applyCombatHit(origin, dir, range, force, dmg);
    const zRes = zombies.applyCombatHit(origin, dir, range, force, dmg);
    const hitProp = stalls.applyCombatHit(origin, dir, range, force);
    const hitVeh = this.hitVehicles(origin, dir, range, 14, force * 0.75, vehicles, particles);

    if (copRes.killed) callbacks?.onCopKilled?.(copRes.hitPoint);
    if (zRes.killed) callbacks?.onZombieKilled?.(zRes.isBoss, zRes.hitPoint);

    if (hitNpc || copRes.hit || zRes.hit || hitProp || hitVeh) {
      audio.playImpact(isLathi ? 0.92 : 0.78);
      if (isLathi) {
        particles.spawn(
          origin.x + dir.x * 1.4,
          1.2,
          origin.z + dir.z * 1.4,
          (Math.random() - 0.5) * 2.5,
          2.2,
          (Math.random() - 0.5) * 2.5,
          '#38bdf8',
          0.35,
          0.3,
          1.1
        );
      }
    }
    if (hitNpc || copRes.hit) {
      police.reportOffense(copRes.hit ? 40 : 28, player.position);
    }
  }

  private hitVehicles(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    range: number,
    damage: number,
    force: number,
    vehicles: readonly DrivableVehicle[],
    particles: ParticleSystem
  ): boolean {
    let hitAny = false;
    for (const v of vehicles) {
      if (v.isOccupied) continue;
      const toX = v.position.x - origin.x;
      const toZ = v.position.z - origin.z;
      const along = toX * dir.x + toZ * dir.z;
      if (along < 0 || along > range) continue;
      const perpSq = toX * toX + toZ * toZ - along * along;
      const rad = v.model.spec.collisionRadius + 0.38;
      if (perpSq <= rad * rad) {
        hitAny = true;
        v.health = Math.max(10, v.health - damage);
        const impulseScale = (force / Math.max(90, v.model.spec.mass)) * 55;
        v.applyExternalImpulse(dir.x * impulseScale, dir.z * impulseScale, (Math.random() - 0.5) * 0.18);
        particles.spawn(
          origin.x + dir.x * along,
          1.0,
          origin.z + dir.z * along,
          (Math.random() - 0.5) * 2.5,
          2.2,
          (Math.random() - 0.5) * 2.5,
          '#ffd15c',
          0.35,
          0.25,
          0.9
        );
      }
    }
    return hitAny;
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, color = '#ffe07d'): void {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.94,
    });
    const line = new THREE.Line(geo, mat);
    this.group.add(line);
    this.tracers.push({ line, life: 0.16 });
  }
}
