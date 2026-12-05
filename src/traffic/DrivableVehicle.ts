import * as THREE from 'three';
import { CollisionSystem } from '../core/CollisionSystem';
import { InputManager } from '../core/InputManager';
import type { BuiltVehicle } from './VehicleFactory';

export class DrivableVehicle {
  public readonly id: string;
  public readonly model: BuiltVehicle;
  public readonly position = new THREE.Vector3();
  public heading = 0; // 0 faces +Z
  public forwardSpeed = 0;
  public steerAngle = 0;
  public health = 100;
  public boostCharge = 100;
  public isBoosting = false;
  public isOccupied = false;
  public isAiControlled = false;

  // Residual knockback velocity when bumped by heavier vehicles
  private knockVel = new THREE.Vector2(0, 0);
  private verticalVel = 0;
  private isAirborne = false;
  private airTime = 0;
  private airStartPos = new THREE.Vector3();
  private rollAngle = 0;
  private pitchAngle = 0;
  private prevAccel = 0;

  constructor(id: string, model: BuiltVehicle, startPos: THREE.Vector3, startHeading = 0) {
    this.id = id;
    this.model = model;
    this.position.copy(startPos);
    this.heading = startHeading;
    this.syncTransform();
  }

  public getWorldVelocity(out: THREE.Vector2): THREE.Vector2 {
    out.set(
      Math.sin(this.heading) * this.forwardSpeed + this.knockVel.x,
      Math.cos(this.heading) * this.forwardSpeed + this.knockVel.y
    );
    return out;
  }

  public applyExternalImpulse(ix: number, iz: number, rollJolt = 0): void {
    this.knockVel.x += ix;
    this.knockVel.y += iz;
    this.rollAngle = Math.max(-0.4, Math.min(0.4, this.rollAngle + rollJolt));
  }

  public applySpeedBoostPad(minBoostSpeed: number): void {
    this.forwardSpeed = Math.max(this.forwardSpeed + 9, minBoostSpeed);
    this.boostCharge = 100;
  }

  public isPoliceSuperActive(): boolean {
    return this.model.kind === 'police' && this.isOccupied;
  }

  public getWorldSeatPosition(out: THREE.Vector3): THREE.Vector3 {
    out.copy(this.model.spec.driverSeatOffset);
    out.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.heading);
    out.add(this.position);
    return out;
  }

  public getExitPosition(collision: CollisionSystem): THREE.Vector3 {
    const sideOffset = new THREE.Vector3(-this.model.spec.collisionRadius - 0.85, 0, 0);
    sideOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.heading);
    const candidate = this.position.clone().add(sideOffset);
    collision.resolveHorizontal(candidate, 0.45, 1.8);
    candidate.y = collision.getGroundHeight(candidate.x, candidate.z, this.position.y);
    return candidate;
  }

  public updatePlayerDriven(
    dt: number,
    input: InputManager,
    collision: CollisionSystem,
    otherVehicles: readonly DrivableVehicle[],
    onCollisionImpact?: (strength: number) => void,
    onStuntLanded?: (distanceMeters: number, airTime: number) => void
  ): void {
    const spec = this.model.spec;

    const throttle =
      (input.isKeyDown('KeyW') || input.isKeyDown('ArrowUp') ? 1 : 0) -
      (input.isKeyDown('KeyS') || input.isKeyDown('ArrowDown') ? 1 : 0);
    const steerInput =
      (input.isKeyDown('KeyA') || input.isKeyDown('ArrowLeft') ? 1 : 0) -
      (input.isKeyDown('KeyD') || input.isKeyDown('ArrowRight') ? 1 : 0);
    const handbrake = input.isKeyDown('Space');
    const wantsBoost =
      (input.isKeyDown('ShiftLeft') || input.isKeyDown('ShiftRight')) &&
      this.model.kind !== 'cycle' &&
      throttle > 0;
    this.isBoosting = wantsBoost && this.boostCharge > 4 && this.health > 20;
    const isPoliceSuper = this.isPoliceSuperActive();
    if (isPoliceSuper) {
      // Police Superpower: auto-healing chassis + turbo recharging Nitro
      this.health = Math.min(100, this.health + dt * 20);
      this.boostCharge = this.isBoosting
        ? Math.max(0, this.boostCharge - dt * 8)
        : Math.min(100, this.boostCharge + dt * 45);
    } else if (this.isBoosting) {
      this.boostCharge = Math.max(0, this.boostCharge - dt * 32);
    } else {
      this.boostCharge = Math.min(100, this.boostCharge + dt * 14);
    }

    const damagePenalty = this.health <= 20 && !isPoliceSuper ? 0.52 : 1.0;
    const boostMult = isPoliceSuper ? 1.46 : 1.32;
    const activeMaxSpeed = (this.isBoosting ? spec.maxSpeed * boostMult : spec.maxSpeed) * damagePenalty;
    const activeAccel = (this.isBoosting ? spec.accel * (isPoliceSuper ? 1.85 : 1.55) : spec.accel) * damagePenalty;

    const prevSpeed = this.forwardSpeed;
    if (handbrake) {
      const decel = spec.brakeDecel * 1.25 * dt;
      if (Math.abs(this.forwardSpeed) <= decel) this.forwardSpeed = 0;
      else this.forwardSpeed -= Math.sign(this.forwardSpeed) * decel;
    } else if (throttle > 0) {
      if (this.forwardSpeed < 0) {
        this.forwardSpeed = Math.min(0, this.forwardSpeed + spec.brakeDecel * dt);
      } else {
        this.forwardSpeed = Math.min(activeMaxSpeed, this.forwardSpeed + activeAccel * dt);
      }
    } else if (throttle < 0) {
      if (this.forwardSpeed > 0.25) {
        this.forwardSpeed = Math.max(0, this.forwardSpeed - spec.brakeDecel * dt);
      } else {
        this.forwardSpeed = Math.max(-spec.reverseSpeed, this.forwardSpeed - spec.accel * 0.65 * dt);
      }
    } else {
      const drag = spec.coastDrag * dt;
      if (Math.abs(this.forwardSpeed) <= drag) this.forwardSpeed = 0;
      else this.forwardSpeed -= Math.sign(this.forwardSpeed) * drag;
    }

    const instantAccel = (this.forwardSpeed - prevSpeed) / Math.max(0.001, dt);
    this.prevAccel += (instantAccel - this.prevAccel) * Math.min(1, dt * 8);

    const maxSteer = this.model.kind === 'cycle' ? 0.58 : 0.48;
    const targetSteer = steerInput * maxSteer;
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, dt * 10);

    const speedFactor = Math.min(1, Math.abs(this.forwardSpeed) / 3.0);
    const highSpeedDamp = 1 / (1 + Math.abs(this.forwardSpeed) * 0.04);
    const turnDir = this.forwardSpeed >= 0 ? 1 : -1;
    const angularVel =
      (this.forwardSpeed / spec.wheelBase) *
      Math.tan(this.steerAngle) *
      turnDir *
      speedFactor *
      highSpeedDamp *
      (spec.turnRate / 1.8);

    this.heading += angularVel * (this.forwardSpeed >= 0 ? 1 : -1) * dt;

    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);

    // Move forward + apply decaying knockback velocity
    const attemptedX = this.position.x + (fx * this.forwardSpeed + this.knockVel.x) * dt;
    const attemptedZ = this.position.z + (fz * this.forwardSpeed + this.knockVel.y) * dt;
    this.position.x = attemptedX;
    this.position.z = attemptedZ;

    this.knockVel.multiplyScalar(Math.max(0, 1 - dt * 6));

    // Resolve static world collision with tangential wall sliding
    collision.resolveHorizontal(this.position, spec.collisionRadius, 2.1, 0.55);

    const pushX = this.position.x - attemptedX;
    const pushZ = this.position.z - attemptedZ;
    const pushLen = Math.hypot(pushX, pushZ);
    if (pushLen > 0.004) {
      const nx = pushX / pushLen;
      const nz = pushZ / pushLen;
      const moveDirX = this.forwardSpeed >= 0 ? fx : -fx;
      const moveDirZ = this.forwardSpeed >= 0 ? fz : -fz;
      // alignment < 0 means driving into the wall; alignment ~ 0 means grazing sideways
      const alignment = moveDirX * nx + moveDirZ * nz;
      if (alignment < -0.15) {
        const impact = Math.min(1, -alignment);
        if (Math.abs(this.forwardSpeed) > 3.5) {
          if (!isPoliceSuper) {
            this.health = Math.max(15, this.health - Math.abs(this.forwardSpeed) * impact * 0.9);
          }
          onCollisionImpact?.(Math.min(1, (Math.abs(this.forwardSpeed) / spec.maxSpeed) * impact));
        }
        // Only cancel speed proportional to head-on component; shallow scrapes glide smoothly!
        const keepRatio = Math.max(0, 1 - impact * (isPoliceSuper ? 0.55 : 1.15));
        this.forwardSpeed *= keepRatio;
        if (impact > 0.65 && Math.abs(prevSpeed) > 4.5) {
          // Subtle elastic bounce-back off solid masonry
          this.knockVel.x += nx * Math.min(3.5, Math.abs(prevSpeed) * 0.25);
          this.knockVel.y += nz * Math.min(3.5, Math.abs(prevSpeed) * 0.25);
        }
      }
    }

    // Mass-weighted momentum exchange vs other vehicles
    for (const other of otherVehicles) {
      if (other === this) continue;
      const dx = this.position.x - other.position.x;
      const dz = this.position.z - other.position.z;
      const minDist = spec.collisionRadius + other.model.spec.collisionRadius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 1e-5) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;

        const m1 = isPoliceSuper ? 8500 : spec.mass;
        const m2 = other.model.spec.mass;
        const totalM = m1 + m2;
        const share1 = m2 / totalM;
        const share2 = m1 / totalM;

        this.position.x += nx * overlap * share1;
        this.position.z += nz * overlap * share1;
        other.position.x -= nx * overlap * share2;
        other.position.z -= nz * overlap * share2;

        // Relative impact speed along collision normal
        const v1x = fx * this.forwardSpeed + this.knockVel.x;
        const v1z = fz * this.forwardSpeed + this.knockVel.y;
        const oFx = Math.sin(other.heading);
        const oFz = Math.cos(other.heading);
        const v2x = oFx * other.forwardSpeed + other.knockVel.x;
        const v2z = oFz * other.forwardSpeed + other.knockVel.y;

        const relVn = (v1x - v2x) * nx + (v1z - v2z) * nz;
        if (relVn < -0.3) {
          const restitution = isPoliceSuper ? 2.1 : 1.25;
          const j = (-(1 + restitution) * relVn) / (1 / m1 + 1 / m2);
          if (!isPoliceSuper) {
            this.knockVel.x += (j / m1) * nx * 0.35;
            this.knockVel.y += (j / m1) * nz * 0.35;
          }
          const ramMult = isPoliceSuper ? 1.55 : 0.85;
          other.applyExternalImpulse(-(j / m2) * nx * ramMult, -(j / m2) * nz * ramMult, (Math.random() - 0.5) * 0.3);

          // Heavy vehicle / Police Super Car retains momentum while target gets blasted!
          if (!isPoliceSuper) {
            this.health = Math.max(15, this.health - Math.abs(relVn) * share1 * 1.4);
          }
          other.health = Math.max(10, other.health - Math.abs(relVn) * share2 * (isPoliceSuper ? 3.2 : 1.4));
          this.forwardSpeed *= isPoliceSuper ? 0.94 : Math.max(0.35, 1 - share1 * 0.65);
          other.forwardSpeed *= Math.max(0.2, 1 - share2 * 0.5);
          onCollisionImpact?.(Math.min(1, Math.abs(relVn) / 14));
        }
      }
    }

    // Parabolic ground & stunt-jump tracking
    const prevY = this.position.y;
    const groundY = collision.getGroundHeight(this.position.x, this.position.z, this.position.y, 0.55);

    if (groundY > prevY + 0.04 && Math.abs(this.forwardSpeed) > 6) {
      // Climbing ramp -> impart upward launch velocity!
      this.verticalVel = Math.max(this.verticalVel, Math.abs(this.forwardSpeed) * 0.24);
      this.position.y = groundY;
    } else if (this.position.y > groundY + 0.08 || this.verticalVel > 0.1) {
      if (!this.isAirborne) {
        this.isAirborne = true;
        this.airTime = 0;
        this.airStartPos.copy(this.position);
      }
      this.airTime += dt;
      this.verticalVel -= 19.5 * dt;
      this.position.y += this.verticalVel * dt;

      if (this.position.y <= groundY) {
        this.position.y = groundY;
        this.verticalVel = 0;
        if (this.isAirborne) {
          const dist = Math.hypot(
            this.position.x - this.airStartPos.x,
            this.position.z - this.airStartPos.z
          );
          if (this.airTime >= 0.42 && dist >= 5.5) {
            onStuntLanded?.(dist, this.airTime);
          }
          this.isAirborne = false;
          this.airTime = 0;
        }
      }
    } else {
      this.position.y += (groundY - this.position.y) * Math.min(1, dt * 18);
      this.verticalVel = 0;
      this.isAirborne = false;
      this.airTime = 0;
    }

    // Suspension pitch & body roll / cycle lean
    const speedRatio = Math.min(1, Math.abs(this.forwardSpeed) / spec.maxSpeed);
    const leanSign = (spec.leanIntoTurn ? -1 : 1) * (this.forwardSpeed >= 0 ? 1 : -1);
    const targetRoll = leanSign * this.steerAngle * speedRatio * spec.rollFactor * 2.2;
    const targetPitch = Math.max(-0.07, Math.min(0.07, -this.prevAccel * 0.004 * spec.pitchFactor * 20));

    this.rollAngle += (targetRoll - this.rollAngle) * Math.min(1, dt * 9);
    this.pitchAngle += (targetPitch - this.pitchAngle) * Math.min(1, dt * 9);

    this.animateParts(dt);
    this.syncTransform();
  }

  public updateParked(dt: number, collision: CollisionSystem): void {
    // Coast gently to a halt & resolve knockback from being bumped!
    const hasKnock = this.knockVel.lengthSq() > 0.01;
    if (Math.abs(this.forwardSpeed) > 0.05 || hasKnock) {
      const decel = this.model.spec.coastDrag * 2.2 * dt;
      if (Math.abs(this.forwardSpeed) <= decel) this.forwardSpeed = 0;
      else this.forwardSpeed -= Math.sign(this.forwardSpeed) * decel;

      this.position.x += (Math.sin(this.heading) * this.forwardSpeed + this.knockVel.x) * dt;
      this.position.z += (Math.cos(this.heading) * this.forwardSpeed + this.knockVel.y) * dt;
      this.knockVel.multiplyScalar(Math.max(0, 1 - dt * 4.5));

      collision.resolveHorizontal(this.position, this.model.spec.collisionRadius, 2.1, 0.55);
      const groundY = collision.getGroundHeight(this.position.x, this.position.z, this.position.y, 0.55);
      this.position.y += (groundY - this.position.y) * Math.min(1, dt * 15);
      this.animateParts(dt);
    }

    this.rollAngle *= Math.max(0, 1 - dt * 8);
    this.pitchAngle *= Math.max(0, 1 - dt * 8);
    this.steerAngle *= Math.max(0, 1 - dt * 6);
    this.syncTransform();
  }

  public animateParts(dt: number, aiSpeedOverride?: number): void {
    const speed = aiSpeedOverride !== undefined ? aiSpeedOverride : this.forwardSpeed;
    const wheelDelta = (speed * dt) / Math.max(0.15, this.model.spec.wheelRadius);

    for (const w of this.model.spinWheels) {
      w.rotation.x += wheelDelta;
    }
    for (const p of this.model.frontSteerPivots) {
      p.rotation.y = this.steerAngle;
    }
    if (this.model.steeringWheel) {
      const k = this.model.kind;
      if (k === 'car' || k === 'police' || k === 'supercar' || k === 'jeep') {
        this.model.steeringWheel.rotation.z = -this.steerAngle * 2.5;
      } else {
        this.model.steeringWheel.rotation.y = this.steerAngle;
      }
    }
    if (this.model.pedalCrank) {
      this.model.pedalCrank.rotation.x += wheelDelta * 0.65;
    }
  }

  public syncTransform(): void {
    this.model.root.position.copy(this.position);
    this.model.root.rotation.y = this.heading;
    this.model.bodyTiltGroup.rotation.z = this.rollAngle;
    this.model.bodyTiltGroup.rotation.x = this.pitchAngle;
  }
}
