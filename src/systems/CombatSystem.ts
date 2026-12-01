import * as THREE from 'three';
import type { NpcSystem } from '../npcs/NpcSystem';
import type { PlayerController } from '../player/PlayerController';
import type { DrivableVehicle } from '../traffic/DrivableVehicle';
import type { StreetStalls } from '../world/StreetStalls';
import type { AudioSystem } from './AudioSystem';
import type { ParticleSystem } from './ParticleSystem';
import type { PoliceSystem } from './PoliceSystem';

export type WeaponId = 'fists' | 'lathi' | 'pistol' | 'shotgun';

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

export class CombatSystem {
  public readonly group = new THREE.Group();
  public activeWeapon: WeaponId = 'fists';
  public readonly slots: Record<WeaponId, WeaponSlotState> = {
    fists: { id: 'fists', name: 'Fists', owned: true, mag: 0, magSize: 0, reserve: 0 },
    lathi: { id: 'lathi', name: 'Bamboo Lathi', owned: false, mag: 0, magSize: 0, reserve: 0 },
    pistol: { id: 'pistol', name: '9mm Pistol', owned: false, mag: 12, magSize: 12, reserve: 36 },
    shotgun: { id: 'shotgun', name: 'Pump Shotgun', owned: false, mag: 6, magSize: 6, reserve: 18 },
  };

  private cooldown = 0;
  private reloadTimer = 0;
  private tracers: Tracer[] = [];
  private muzzleFlash: THREE.Mesh;
  private flashTimer = 0;

  constructor(scene: THREE.Scene) {
    this.muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 6),
      new THREE.MeshBasicMaterial({ color: '#ffdf6b', transparent: true, opacity: 0.9 })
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
      slot.reserve += slot.magSize * 2;
    }
    this.activeWeapon = id;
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
    this.reloadTimer = 0.9;
    return true;
  }

  public update(dt: number): void {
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
        (t.line.material as THREE.LineBasicMaterial).opacity = t.life / 0.14;
      }
    }
  }

  public performAttack(
    player: PlayerController,
    cameraYaw: number,
    npcs: NpcSystem,
    police: PoliceSystem,
    vehicles: readonly DrivableVehicle[],
    stalls: StreetStalls,
    particles: ParticleSystem,
    audio: AudioSystem
  ): void {
    if (this.cooldown > 0 || this.reloadTimer > 0) return;

    const slot = this.slots[this.activeWeapon];

    // Aim along camera forward when shooting, or player facing when punching
    const dir = new THREE.Vector3(
      this.activeWeapon === 'pistol' || this.activeWeapon === 'shotgun'
        ? -Math.sin(cameraYaw)
        : -Math.sin(player.yaw),
      0,
      this.activeWeapon === 'pistol' || this.activeWeapon === 'shotgun'
        ? -Math.cos(cameraYaw)
        : -Math.cos(player.yaw)
    ).normalize();

    if (this.activeWeapon === 'pistol' || this.activeWeapon === 'shotgun') {
      if (slot.mag <= 0) {
        if (!this.startReload()) audio.playImpact(0.2);
        return;
      }
      slot.mag -= 1;
      player.yaw = cameraYaw;
      this.cooldown = this.activeWeapon === 'shotgun' ? 0.62 : 0.24;

      const isShotgun = this.activeWeapon === 'shotgun';
      audio.playGunshot(isShotgun);

      const muzzlePos = new THREE.Vector3(
        player.position.x + dir.x * 0.72,
        player.position.y + 1.38,
        player.position.z + dir.z * 0.72
      );
      this.muzzleFlash.position.copy(muzzlePos);
      this.muzzleFlash.scale.setScalar(isShotgun ? 1.7 : 1.0);
      this.muzzleFlash.visible = true;
      this.flashTimer = 0.06;

      const pellets = isShotgun ? 5 : 1;
      const range = isShotgun ? 24 : 44;
      const force = isShotgun ? 11.5 : 8.2;
      const vehDmg = isShotgun ? 22 : 12;

      for (let p = 0; p < pellets; p++) {
        const spread = isShotgun ? 0.095 : 0.015;
        const shotDir = dir.clone();
        shotDir.x += (Math.random() - 0.5) * spread;
        shotDir.z += (Math.random() - 0.5) * spread;
        shotDir.y += (Math.random() - 0.5) * spread * 0.35;
        shotDir.normalize();

        const endPos = muzzlePos.clone().addScaledVector(shotDir, range);
        this.spawnTracer(muzzlePos, endPos);

        const hitNpc = npcs.applyCombatHit(muzzlePos, shotDir, range, force);
        const hitCop = police.applyCombatHit(muzzlePos, shotDir, range, force);
        const hitProp = stalls.applyCombatHit(muzzlePos, shotDir, range, force);
        const hitVeh = this.hitVehicles(muzzlePos, shotDir, range, vehDmg, force, vehicles, particles);

        if (hitNpc || hitCop) {
          police.reportOffense(34);
          particles.spawn(muzzlePos.x + shotDir.x * 4, 1.2, muzzlePos.z + shotDir.z * 4, 0, 1.5, 0, '#ff8547', 0.35, 0.3, 1.0);
        } else if (hitVeh || hitProp) {
          police.reportOffense(12);
        }
      }

      if (slot.mag === 0 && slot.reserve > 0) {
        this.startReload();
      }
      return;
    }

    // Melee: Fists or Bamboo Lathi
    this.cooldown = this.activeWeapon === 'lathi' ? 0.42 : 0.3;
    player.triggerMeleeAttack();
    audio.playPunchWhoosh();

    const origin = new THREE.Vector3(player.position.x, player.position.y + 1.15, player.position.z);
    const range = this.activeWeapon === 'lathi' ? 2.85 : 2.15;
    const force = this.activeWeapon === 'lathi' ? 9.5 : 6.4;

    const hitNpc = npcs.applyCombatHit(origin, dir, range, force);
    const hitCop = police.applyCombatHit(origin, dir, range, force);
    const hitProp = stalls.applyCombatHit(origin, dir, range, force);
    const hitVeh = this.hitVehicles(origin, dir, range, 6, force * 0.5, vehicles, particles);

    if (hitNpc || hitCop || hitProp || hitVeh) {
      audio.playImpact(this.activeWeapon === 'lathi' ? 0.85 : 0.65);
    }
    if (hitNpc || hitCop) {
      police.reportOffense(30);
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
      const toX = v.position.x - origin.x;
      const toZ = v.position.z - origin.z;
      const along = toX * dir.x + toZ * dir.z;
      if (along < 0 || along > range) continue;
      const perpSq = toX * toX + toZ * toZ - along * along;
      const rad = v.model.spec.collisionRadius + 0.35;
      if (perpSq <= rad * rad) {
        hitAny = true;
        v.health = Math.max(10, v.health - damage);
        const impulseScale = (force / Math.max(90, v.model.spec.mass)) * 35;
        v.applyExternalImpulse(dir.x * impulseScale, dir.z * impulseScale, (Math.random() - 0.5) * 0.12);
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

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3): void {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({
      color: '#ffe07d',
      transparent: true,
      opacity: 0.9,
    });
    const line = new THREE.Line(geo, mat);
    this.group.add(line);
    this.tracers.push({ line, life: 0.14 });
  }
}
