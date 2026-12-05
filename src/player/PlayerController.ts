import * as THREE from 'three';
import { CollisionSystem } from '../core/CollisionSystem';
import { InputManager } from '../core/InputManager';
import { createArticulatedHuman } from '../npcs/HumanMeshBuilder';
import type { WeaponId } from '../systems/CombatSystem';
import type { DrivableVehicle } from '../traffic/DrivableVehicle';

export class PlayerController {
  public readonly group = new THREE.Group();
  public readonly position = new THREE.Vector3(0, 0, 32);
  public readonly velocity = new THREE.Vector3();
  public yaw = 0; // Facing North (-Z) initially toward Charminar
  public isGrounded = true;
  public isMoving = false;
  public isRunning = false;
  public health = 100;
  public stamina = 100;
  public armor = 0;

  private readonly radius = 0.42;
  private readonly height = 1.78;
  private readonly walkSpeed = 6.2;
  private readonly runSpeed = 10.6;
  private readonly jumpSpeed = 7.4;
  private readonly gravity = 20.5;

  private rootBody!: THREE.Group;
  private torsoGroup!: THREE.Group;
  private headGroup!: THREE.Group;
  private leftShoulder!: THREE.Group;
  private leftElbow!: THREE.Group;
  private rightShoulder!: THREE.Group;
  private rightElbow!: THREE.Group;
  private leftHip!: THREE.Group;
  private leftKnee!: THREE.Group;
  private rightHip!: THREE.Group;
  private rightKnee!: THREE.Group;

  private walkPhase = 0;
  private meleeTimer = 0;
  private meleeCombo = 0;
  private equippedWeapon: WeaponId = 'fists';
  private weaponMeshes: Partial<Record<WeaponId, THREE.Group>> = {};
  private seatTmp = new THREE.Vector3();

  constructor(scene: THREE.Scene, startPos?: THREE.Vector3) {
    if (startPos) {
      this.position.copy(startPos);
    }
    const human = createArticulatedHuman({
      skinColor: '#b47b54',
      topColor: '#efe3cd',
      vestColor: '#7a2523',
      bottomColor: '#272e3a',
      style: 'kurta_vest',
      hasMustache: true,
    });
    this.rootBody = human.rootBody;
    this.torsoGroup = human.torsoGroup;
    this.headGroup = human.headGroup;
    this.leftShoulder = human.leftShoulder;
    this.leftElbow = human.leftElbow;
    this.rightShoulder = human.rightShoulder;
    this.rightElbow = human.rightElbow;
    this.leftHip = human.leftHip;
    this.leftKnee = human.leftKnee;
    this.rightHip = human.rightHip;
    this.rightKnee = human.rightKnee;
    this.group.add(human.root);

    this.buildHandWeapons();
    this.group.position.copy(this.position);
    scene.add(this.group);
  }

  public setEquippedWeapon(weapon: WeaponId): void {
    this.equippedWeapon = weapon;
    for (const [id, mesh] of Object.entries(this.weaponMeshes)) {
      if (mesh) mesh.visible = id === weapon;
    }
  }

  public triggerMeleeAttack(): void {
    this.meleeTimer = 0.28;
    this.meleeCombo = (this.meleeCombo + 1) % 2;
    // Subtle forward step-in lunge into punch/lathi swing
    this.velocity.x += -Math.sin(this.yaw) * 2.2;
    this.velocity.z += -Math.cos(this.yaw) * 2.2;
  }

  public takeDamage(amount: number): void {
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, amount);
      this.armor -= absorbed;
      const leftover = amount - absorbed;
      this.health = Math.max(0, this.health - leftover);
    } else {
      this.health = Math.max(0, this.health - amount);
    }
  }

  public getCameraTarget(out: THREE.Vector3): THREE.Vector3 {
    return out.set(this.position.x, this.position.y + 1.45, this.position.z);
  }

  public reset(pos: THREE.Vector3): void {
    this.position.copy(pos);
    this.velocity.set(0, 0, 0);
    this.isGrounded = true;
    this.health = 100;
    this.stamina = 100;
    this.group.visible = true;
    this.rootBody.position.set(0, 0, 0);
    this.resetJoints();
    this.group.position.copy(this.position);
  }

  public teleportTo(pos: THREE.Vector3): void {
    this.position.copy(pos);
    this.velocity.set(0, 0, 0);
    this.isGrounded = true;
    this.group.position.copy(this.position);
  }

  public applyImpactKnockback(vx: number, vz: number, damage: number): void {
    this.velocity.x += vx;
    this.velocity.z += vz;
    this.velocity.y = Math.max(this.velocity.y, 2.8);
    this.isGrounded = false;
    this.takeDamage(damage);
  }

  public syncMountedVehicle(dt: number, vehicle: DrivableVehicle): void {
    vehicle.getWorldSeatPosition(this.seatTmp);
    this.position.copy(vehicle.position);
    this.velocity.set(0, 0, 0);
    this.isMoving = Math.abs(vehicle.forwardSpeed) > 0.2;
    this.isRunning = false;
    this.isGrounded = true;

    this.group.visible = true;
    for (const mesh of Object.values(this.weaponMeshes)) {
      if (mesh) mesh.visible = false;
    }
    this.group.position.set(this.seatTmp.x, this.seatTmp.y, this.seatTmp.z);
    // Player mesh faces -Z locally while vehicles face +Z locally
    this.group.rotation.y = vehicle.heading + Math.PI;
    this.group.rotation.z = vehicle.model.bodyTiltGroup.rotation.z;

    const steer = vehicle.steerAngle;
    const speedRatio = Math.min(1, Math.abs(vehicle.forwardSpeed) / vehicle.model.spec.maxSpeed);

    if (vehicle.model.kind === 'cycle') {
      this.rootBody.position.set(0, -0.84, 0.02);
      this.torsoGroup.rotation.set(-0.36 - speedRatio * 0.08, 0, -steer * 0.08);
      this.headGroup.rotation.set(0.3, 0, 0);

      this.leftShoulder.rotation.set(0.84 + steer * 0.26, -steer * 0.28, 0.12);
      this.leftElbow.rotation.set(0.36 - steer * 0.15, 0, 0);
      this.rightShoulder.rotation.set(0.84 - steer * 0.26, -steer * 0.28, -0.12);
      this.rightElbow.rotation.set(0.36 + steer * 0.15, 0, 0);

      const crank = vehicle.model.pedalCrank ? vehicle.model.pedalCrank.rotation.x : 0;
      const lSin = Math.sin(crank);
      const rSin = -lSin;
      this.leftHip.rotation.set(0.95 + lSin * 0.34, 0, -0.05);
      this.leftKnee.rotation.set(-0.78 - Math.cos(crank) * 0.38, 0, 0);
      this.rightHip.rotation.set(0.95 + rSin * 0.34, 0, 0.05);
      this.rightKnee.rotation.set(-0.78 + Math.cos(crank) * 0.38, 0, 0);
      return;
    }

    if (vehicle.model.kind === 'bike' || vehicle.model.kind === 'sportbike') {
      this.rootBody.position.set(0, -0.82, 0.02);
      this.torsoGroup.rotation.set(-0.24 - speedRatio * 0.08, 0, -steer * 0.08);
      this.headGroup.rotation.set(0.22, -steer * 0.15, 0);

      this.leftShoulder.rotation.set(0.86 + steer * 0.28, -steer * 0.26, 0.16);
      this.leftElbow.rotation.set(0.32, 0, 0);
      this.rightShoulder.rotation.set(0.86 - steer * 0.28, -steer * 0.26, -0.16);
      this.rightElbow.rotation.set(0.32, 0, 0);

      // Straddle tank + feet on pegs (at speed) or poised near ground when stopped
      const pegFold = Math.min(1, Math.abs(vehicle.forwardSpeed) / 2.2);
      this.leftHip.rotation.set(0.65 + pegFold * 0.35, 0, -0.26);
      this.leftKnee.rotation.set(-0.55 - pegFold * 0.55, 0, 0);
      this.rightHip.rotation.set(0.65 + pegFold * 0.35, 0, 0.26);
      this.rightKnee.rotation.set(-0.55 - pegFold * 0.55, 0, 0);
      return;
    }

    if (vehicle.model.kind === 'auto') {
      this.rootBody.position.set(0, -0.78, 0.02);
      this.torsoGroup.rotation.set(-0.08, 0, -steer * 0.05);
      this.headGroup.rotation.set(0.06, -steer * 0.18, 0);

      this.leftShoulder.rotation.set(0.92 + steer * 0.34, -steer * 0.22, 0.1);
      this.leftElbow.rotation.set(0.45, 0, 0);
      this.rightShoulder.rotation.set(0.92 - steer * 0.34, -steer * 0.22, -0.1);
      this.rightElbow.rotation.set(0.45, 0, 0);

      this.leftHip.rotation.set(1.46, 0, -0.12);
      this.leftKnee.rotation.set(-1.38, 0, 0);
      this.rightHip.rotation.set(1.46, 0, 0.12);
      this.rightKnee.rotation.set(-1.38, 0, 0);
      return;
    }

    // Sedan Car or TSRTC Bus: seated cleanly inside driver cab
    this.rootBody.position.set(0, -0.88, 0.02);
    this.torsoGroup.rotation.set(0.18, 0, -steer * 0.04);
    this.headGroup.rotation.set(-0.12, -steer * 0.2, 0);

    this.leftShoulder.rotation.set(0.96 - steer * 0.38, -0.1, 0.12);
    this.leftElbow.rotation.set(0.56, 0, 0);
    this.rightShoulder.rotation.set(0.96 + steer * 0.38, 0.1, -0.12);
    this.rightElbow.rotation.set(0.56, 0, 0);

    this.leftHip.rotation.set(1.5, 0, -0.08);
    this.leftKnee.rotation.set(-0.82, 0, 0);
    this.rightHip.rotation.set(1.5, 0, 0.08);
    this.rightKnee.rotation.set(-0.82, 0, 0);
    void dt;
  }

  public exitVehicleAt(pos: THREE.Vector3, heading: number): void {
    this.group.visible = true;
    this.setEquippedWeapon(this.equippedWeapon);
    this.group.rotation.z = 0;
    this.rootBody.position.set(0, 0, 0);
    this.resetJoints();
    this.position.copy(pos);
    this.yaw = heading + Math.PI;
    this.velocity.set(0, 0, 0);
    this.isGrounded = true;
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;
  }

  public update(
    dt: number,
    input: InputManager,
    cameraYaw: number,
    collision: CollisionSystem
  ): void {
    let forwardInput = 0;
    let rightInput = 0;

    if (input.isKeyDown('KeyW') || input.isKeyDown('ArrowUp')) forwardInput += 1;
    if (input.isKeyDown('KeyS') || input.isKeyDown('ArrowDown')) forwardInput -= 1;
    if (input.isKeyDown('KeyD') || input.isKeyDown('ArrowRight')) rightInput += 1;
    if (input.isKeyDown('KeyA') || input.isKeyDown('ArrowLeft')) rightInput -= 1;

    const wantsRun = input.isKeyDown('ShiftLeft') || input.isKeyDown('ShiftRight');

    const forwardX = -Math.sin(cameraYaw);
    const forwardZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);

    let moveX = forwardX * forwardInput + rightX * rightInput;
    let moveZ = forwardZ * forwardInput + rightZ * rightInput;
    const moveLen = Math.hypot(moveX, moveZ);

    this.isMoving = moveLen > 0.01;
    this.isRunning = wantsRun && this.isMoving && this.stamina > 2;
    if (this.isRunning) {
      this.stamina = Math.max(0, this.stamina - dt * 22);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * (this.isMoving ? 10 : 18));
    }

    if (this.isMoving) {
      moveX /= moveLen;
      moveZ /= moveLen;
      const speed = this.isRunning ? this.runSpeed : this.walkSpeed;
      this.velocity.x = moveX * speed;
      this.velocity.z = moveZ * speed;

      const targetYaw = Math.atan2(-moveX, -moveZ);
      this.yaw = this.lerpAngle(this.yaw, targetYaw, Math.min(1, dt * 12));
    } else {
      const damping = Math.max(0, 1 - dt * 14);
      this.velocity.x *= damping;
      this.velocity.z *= damping;
    }

    if (this.isGrounded && input.consumeJustPressed('Space')) {
      this.velocity.y = this.jumpSpeed;
      this.isGrounded = false;
    }

    this.velocity.y -= this.gravity * dt;

    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    collision.resolveHorizontal(this.position, this.radius, this.height);

    this.position.y += this.velocity.y * dt;
    const groundY = collision.getGroundHeight(this.position.x, this.position.z, this.position.y);

    if (this.position.y <= groundY) {
      this.position.y = groundY;
      if (this.velocity.y < 0) this.velocity.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    this.group.visible = true;
    this.setEquippedWeapon(this.equippedWeapon);
    this.group.rotation.z = 0;
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;

    if (this.meleeTimer > 0) {
      this.meleeTimer = Math.max(0, this.meleeTimer - dt);
    }

    this.animateOnFoot(dt);
  }

  private animateOnFoot(dt: number): void {
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (!this.isGrounded) {
      this.rootBody.position.y = 0;
      this.torsoGroup.rotation.set(-0.08, 0, 0);
      this.headGroup.rotation.set(0.05, 0, 0);
      this.leftHip.rotation.set(0.55, 0, 0);
      this.leftKnee.rotation.set(-0.75, 0, 0);
      this.rightHip.rotation.set(-0.25, 0, 0);
      this.rightKnee.rotation.set(-0.35, 0, 0);
      this.leftShoulder.rotation.set(0.45, 0, 0.18);
      this.leftElbow.rotation.set(0.5, 0, 0);
      this.rightShoulder.rotation.set(-0.35, 0, -0.18);
      this.rightElbow.rotation.set(0.45, 0, 0);
      return;
    }

    if (horizSpeed > 0.35) {
      const freq = this.isRunning ? 12.5 : 8.2;
      this.walkPhase += dt * freq;
      const swing = this.isRunning ? 0.68 : 0.45;
      const s = Math.sin(this.walkPhase);

      this.leftHip.rotation.set(s * swing, 0, 0);
      this.leftKnee.rotation.set(-Math.max(0.08, -s * 0.65 + (this.isRunning ? 0.35 : 0.12)), 0, 0);
      this.rightHip.rotation.set(-s * swing, 0, 0);
      this.rightKnee.rotation.set(-Math.max(0.08, s * 0.65 + (this.isRunning ? 0.35 : 0.12)), 0, 0);

      this.leftShoulder.rotation.set(-s * swing * 0.78, 0, 0.08);
      this.leftElbow.rotation.set(0.28 + Math.max(0, -s) * 0.42, 0, 0);
      this.rightShoulder.rotation.set(s * swing * 0.78, 0, -0.08);
      this.rightElbow.rotation.set(0.28 + Math.max(0, s) * 0.42, 0, 0);

      this.rootBody.position.y = Math.abs(Math.cos(this.walkPhase)) * (this.isRunning ? 0.055 : 0.028);
      this.torsoGroup.rotation.set(this.isRunning ? -0.16 : -0.04, s * 0.04, 0);
      this.headGroup.rotation.set(this.isRunning ? 0.1 : 0.02, -s * 0.03, 0);
    } else {
      const settle = Math.min(1, dt * 10);
      this.rootBody.position.y *= 1 - settle;
      this.torsoGroup.rotation.x *= 1 - settle;
      this.torsoGroup.rotation.y *= 1 - settle;
      this.torsoGroup.rotation.z *= 1 - settle;
      this.headGroup.rotation.x *= 1 - settle;
      this.headGroup.rotation.y *= 1 - settle;
      this.leftHip.rotation.x *= 1 - settle;
      this.rightHip.rotation.x *= 1 - settle;
      this.leftKnee.rotation.x *= 1 - settle;
      this.rightKnee.rotation.x *= 1 - settle;
      this.leftShoulder.rotation.x *= 1 - settle;
      this.rightShoulder.rotation.x *= 1 - settle;
      this.leftElbow.rotation.x += (0.14 - this.leftElbow.rotation.x) * settle;
      this.rightElbow.rotation.x += (0.14 - this.rightElbow.rotation.x) * settle;
      this.leftShoulder.rotation.z += (0.07 - this.leftShoulder.rotation.z) * settle;
      this.rightShoulder.rotation.z += (-0.07 - this.rightShoulder.rotation.z) * settle;
    }

    // Gun aiming or punch / lathi swing pose override
    if (
      this.equippedWeapon === 'pistol' ||
      this.equippedWeapon === 'shotgun' ||
      this.equippedWeapon === 'ak47' ||
      this.equippedWeapon === 'rpg'
    ) {
      this.rightShoulder.rotation.set(1.34, 0.06, -0.06);
      this.rightElbow.rotation.set(0.22, 0, 0);
      if (this.equippedWeapon !== 'pistol') {
        this.leftShoulder.rotation.set(1.18, -0.24, 0.14);
        this.leftElbow.rotation.set(0.48, 0, 0);
      }
    } else if (this.meleeTimer > 0) {
      const t = Math.sin((this.meleeTimer / 0.28) * Math.PI);
      if (this.equippedWeapon === 'lathi' || this.meleeCombo === 0) {
        this.torsoGroup.rotation.y = 0.45 * t;
        this.rightShoulder.rotation.set(1.38 * t + 0.2, 0, -0.15);
        this.rightElbow.rotation.set(0.18, 0, 0);
      } else {
        this.torsoGroup.rotation.y = -0.45 * t;
        this.leftShoulder.rotation.set(1.38 * t + 0.2, 0, 0.15);
        this.leftElbow.rotation.set(0.18, 0, 0);
      }
    }
  }

  private buildHandWeapons(): void {
    const woodMat = new THREE.MeshStandardMaterial({ color: '#9c6d3b', roughness: 0.72 });
    const metalMat = new THREE.MeshStandardMaterial({ color: '#272a2e', roughness: 0.35, metalness: 0.75 });
    const gripMat = new THREE.MeshStandardMaterial({ color: '#452b1a', roughness: 0.8 });

    // Electrified Shock Lathi
    const lathi = new THREE.Group();
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.027, 1.42, 8), woodMat);
    staff.rotation.x = Math.PI * 0.5;
    staff.position.set(0, -0.25, -0.48);
    const shockTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.24, 8),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 1.4 })
    );
    shockTip.rotation.x = Math.PI * 0.5;
    shockTip.position.set(0, -0.25, -1.08);
    lathi.add(staff, shockTip);
    lathi.visible = false;
    this.rightElbow.add(lathi);
    this.weaponMeshes.lathi = lathi;

    // 9mm Pistol
    const pistol = new THREE.Group();
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, 0.24), metalMat);
    slide.position.set(0, -0.25, -0.11);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.055), gripMat);
    grip.position.set(0, -0.31, -0.02);
    grip.rotation.x = 0.22;
    pistol.add(slide, grip);
    pistol.visible = false;
    this.rightElbow.add(pistol);
    this.weaponMeshes.pistol = pistol;

    // Combat Riot Shotgun
    const shotgun = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.72, 8), metalMat);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, -0.24, -0.34);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.28), gripMat);
    stock.position.set(0, -0.27, 0.02);
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.2, 8), gripMat);
    pump.rotation.x = Math.PI * 0.5;
    pump.position.set(0, -0.26, -0.36);
    shotgun.add(barrel, stock, pump);
    shotgun.visible = false;
    this.rightElbow.add(shotgun);
    this.weaponMeshes.shotgun = shotgun;

    // AK-47 Assault Rifle
    const ak47 = new THREE.Group();
    const akRec = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.085, 0.34), metalMat);
    akRec.position.set(0, -0.24, -0.16);
    const akBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.44, 8), metalMat);
    akBarrel.rotation.x = Math.PI * 0.5;
    akBarrel.position.set(0, -0.23, -0.52);
    const akHandguard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.065, 0.24), woodMat);
    akHandguard.position.set(0, -0.24, -0.4);
    const akStock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.28), woodMat);
    akStock.position.set(0, -0.26, 0.12);
    const akMag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.075), metalMat);
    akMag.position.set(0, -0.36, -0.24);
    akMag.rotation.x = -0.32;
    ak47.add(akRec, akBarrel, akHandguard, akStock, akMag);
    ak47.visible = false;
    this.rightElbow.add(ak47);
    this.weaponMeshes.ak47 = ak47;

    // RPG-7 Rocket Launcher
    const rpg = new THREE.Group();
    const oliveMat = new THREE.MeshStandardMaterial({ color: '#394f34', roughness: 0.6, metalness: 0.35 });
    const warheadMat = new THREE.MeshStandardMaterial({ color: '#7a2c22', roughness: 0.4, metalness: 0.4 });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 1.05, 10), oliveMat);
    tube.rotation.x = Math.PI * 0.5;
    tube.position.set(0, -0.18, -0.28);
    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.28, 10), warheadMat);
    warhead.rotation.x = -Math.PI * 0.5;
    warhead.position.set(0, -0.18, -0.92);
    const tailBell = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.2, 10), metalMat);
    tailBell.rotation.x = Math.PI * 0.5;
    tailBell.position.set(0, -0.18, 0.28);
    rpg.add(tube, warhead, tailBell);
    rpg.visible = false;
    this.rightElbow.add(rpg);
    this.weaponMeshes.rpg = rpg;
  }

  private resetJoints(): void {
    this.torsoGroup.rotation.set(0, 0, 0);
    this.headGroup.rotation.set(0, 0, 0);
    this.leftShoulder.rotation.set(0, 0, 0.07);
    this.rightShoulder.rotation.set(0, 0, -0.07);
    this.leftElbow.rotation.set(0.14, 0, 0);
    this.rightElbow.rotation.set(0.14, 0, 0);
    this.leftHip.rotation.set(0, 0, 0);
    this.rightHip.rotation.set(0, 0, 0);
    this.leftKnee.rotation.set(0, 0, 0);
    this.rightKnee.rotation.set(0, 0, 0);
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }
}
