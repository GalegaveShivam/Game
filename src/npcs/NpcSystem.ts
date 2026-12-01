import * as THREE from 'three';
import { CollisionSystem } from '../core/CollisionSystem';
import type { DrivableVehicle } from '../traffic/DrivableVehicle';
import type { StallPoint } from '../world/StreetStalls';
import {
  createArticulatedHuman,
  KURTA_COLORS,
  SAREE_COLORS,
  SHIRT_COLORS,
  SKIN_TONES,
  VEST_COLORS,
  type ArticulatedHuman,
  type OutfitStyle,
} from './HumanMeshBuilder';

type NpcRole = 'vendor' | 'shopper' | 'commuter' | 'worshipper';
type NpcState =
  | 'walking'
  | 'browsing'
  | 'chatting'
  | 'startled'
  | 'dodging'
  | 'fleeing'
  | 'falling'
  | 'down'
  | 'getting_up';

export interface ScreenSpeechBubble {
  id: string;
  text: string;
  x: number;
  y: number;
}

interface NpcBrain {
  id: string;
  role: NpcRole;
  human: ArticulatedHuman;
  waypoints: THREE.Vector3[];
  currentWp: number;
  targetPos: THREE.Vector3;
  lookYaw: number;
  speed: number;
  phase: number;
  state: NpcState;
  stateTimer: number;
  vel: THREE.Vector3;
  fallPitch: number;
  fallTargetPitch: number;
  hitCooldown: number;
  speechText: string;
  speechTimer: number;
  vendorCallouts?: string[];
  homePos?: THREE.Vector3;
  homeYaw?: number;
}

const HORN_REACTIONS = [
  'Arre bhai, side derun!',
  'Kya horn bajare miya!',
  'Dekh ke chalo sahab!',
  'Rasta khali hai, niklo!',
  'Arey haan haan, hatt jaun!',
];

const PANIC_REACTIONS = [
  'Arre baap re!',
  'Bachao! Slow chalao!',
  'Kya karre bhai?!',
  'Oye sambhal ke!',
];

const BROWSE_REACTIONS = [
  'Kitne ka hai bhai?',
  'Mast quality hai!',
  'Thoda kam karo miya.',
  'Shahi cheez hai!',
];

export class NpcSystem {
  public readonly group = new THREE.Group();
  private npcs: NpcBrain[] = [];
  private stalls: StallPoint[] = [];
  private vTmp = new THREE.Vector2();
  private projTmp = new THREE.Vector3();

  constructor(scene: THREE.Scene, stalls: StallPoint[]) {
    this.stalls = stalls;
    this.spawnVendors();
    this.spawnCitizens();
    scene.add(this.group);
  }

  public getFallenCount(): number {
    let count = 0;
    for (const n of this.npcs) {
      if (n.state === 'falling' || n.state === 'down') count++;
    }
    return count;
  }

  public applyCombatHit(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    range: number,
    force: number
  ): boolean {
    let closestNpc: NpcBrain | null = null;
    let closestAlong = range;

    for (const npc of this.npcs) {
      if (npc.state === 'falling' || npc.state === 'down') continue;
      const toX = npc.human.root.position.x - origin.x;
      const toZ = npc.human.root.position.z - origin.z;
      const along = toX * dir.x + toZ * dir.z;
      if (along < 0 || along > closestAlong) continue;
      const perpSq = toX * toX + toZ * toZ - along * along;
      if (perpSq <= 0.65 * 0.65) {
        closestNpc = npc;
        closestAlong = along;
      }
    }

    if (!closestNpc) return false;

    closestNpc.vel.set(dir.x * force, Math.min(4.2, 2.2 + force * 0.2), dir.z * force);
    closestNpc.human.root.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI;
    closestNpc.fallTargetPitch = -Math.PI * 0.48;
    closestNpc.state = 'falling';
    closestNpc.stateTimer = 0;
    closestNpc.hitCooldown = 1.0;
    closestNpc.speechText = PANIC_REACTIONS[Math.floor(Math.random() * PANIC_REACTIONS.length)];
    closestNpc.speechTimer = 2.2;
    this.triggerNearbyPanic(closestNpc.human.root.position, closestNpc);
    return true;
  }

  public notifyHorn(origin: THREE.Vector3): void {
    for (const npc of this.npcs) {
      if (npc.state === 'falling' || npc.state === 'down' || npc.state === 'getting_up') continue;
      const dist = Math.hypot(npc.human.root.position.x - origin.x, npc.human.root.position.z - origin.z);
      if (dist <= 16) {
        npc.lookYaw = Math.atan2(
          origin.x - npc.human.root.position.x,
          origin.z - npc.human.root.position.z
        );
        if (npc.role !== 'vendor') {
          npc.state = 'startled';
          npc.stateTimer = 1.6;
        }
        if (npc.speechTimer <= 0 || Math.random() < 0.65) {
          npc.speechText = HORN_REACTIONS[Math.floor(Math.random() * HORN_REACTIONS.length)];
          npc.speechTimer = 2.4;
        }
      }
    }
  }

  public getScreenSpeechBubbles(
    camera: THREE.Camera,
    viewW: number,
    viewH: number
  ): ScreenSpeechBubble[] {
    const candidates: Array<{ dist: number; bubble: ScreenSpeechBubble }> = [];

    for (const npc of this.npcs) {
      if (npc.speechTimer <= 0 || !npc.speechText) continue;
      const dist = camera.position.distanceTo(npc.human.root.position);
      if (dist > 22) continue;

      this.projTmp.copy(npc.human.root.position);
      this.projTmp.y += 2.05;
      this.projTmp.project(camera);

      // Behind camera check
      if (this.projTmp.z > 1 || this.projTmp.z < -1) continue;

      const x = (this.projTmp.x * 0.5 + 0.5) * viewW;
      const y = (-this.projTmp.y * 0.5 + 0.5) * viewH;
      if (x < 40 || x > viewW - 40 || y < 30 || y > viewH - 30) continue;

      candidates.push({
        dist,
        bubble: { id: npc.id, text: npc.speechText, x, y },
      });
    }

    candidates.sort((a, b) => a.dist - b.dist);
    return candidates.slice(0, 3).map((c) => c.bubble);
  }

  public update(
    dt: number,
    collision: CollisionSystem,
    vehicles: readonly DrivableVehicle[],
    playerPos: THREE.Vector3,
    playerIsRunning: boolean,
    onKnockdown?: (strength: number) => void
  ): void {
    // 1. Check vehicle-to-pedestrian collisions & knockdowns + danger awareness
    for (const v of vehicles) {
      v.getWorldVelocity(this.vTmp);
      const speed = this.vTmp.length();
      if (speed < 0.9) continue;

      const dirX = this.vTmp.x / speed;
      const dirZ = this.vTmp.y / speed;
      const hitRadius = v.model.spec.collisionRadius + 0.42;

      for (const npc of this.npcs) {
        const dx = npc.human.root.position.x - v.position.x;
        const dz = npc.human.root.position.z - v.position.z;
        const distSq = dx * dx + dz * dz;

        // Threat perception ("small brain"): dodge laterally if fast vehicle heads straight at NPC
        if (
          speed > 5.0 &&
          npc.role !== 'vendor' &&
          (npc.state === 'walking' || npc.state === 'browsing' || npc.state === 'chatting') &&
          distSq > hitRadius * hitRadius &&
          distSq < 64
        ) {
          const dist = Math.sqrt(distSq);
          const forwardProj = (dx * dirX + dz * dirZ) / dist;
          if (forwardProj > 0.78) {
            // Pick lateral side away from road centerline
            const sideSign = dx * -dirZ + dz * dirX >= 0 ? 1 : -1;
            npc.vel.set(-dirZ * sideSign * 4.4, 0, dirX * sideSign * 4.4);
            npc.state = 'dodging';
            npc.stateTimer = 0.85;
            npc.speechText = 'Hato hato!';
            npc.speechTimer = 1.6;
          }
        }

        if (npc.hitCooldown > 0) continue;
        if (distSq < hitRadius * hitRadius && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;

          npc.human.root.position.x = v.position.x + nx * (hitRadius + 0.12);
          npc.human.root.position.z = v.position.z + nz * (hitRadius + 0.12);

          const massFactor =
            v.model.kind === 'bus'
              ? 1.3
              : v.model.kind === 'car'
                ? 1.15
                : v.model.kind === 'auto'
                  ? 0.92
                  : 0.72;
          const launchHoriz = Math.min(12.0, speed * 0.74 * massFactor + 2.2);
          const launchUp = Math.min(4.8, 1.8 + speed * 0.16 * massFactor);

          const pushX = dirX * 0.65 + nx * 0.35;
          const pushZ = dirZ * 0.65 + nz * 0.35;
          const pushLen = Math.max(0.01, Math.hypot(pushX, pushZ));

          npc.vel.set((pushX / pushLen) * launchHoriz, launchUp, (pushZ / pushLen) * launchHoriz);
          // Human mesh faces -Z locally, so +PI faces push direction while falling forward onto ground
          npc.human.root.rotation.y = Math.atan2(pushX, pushZ) + Math.PI;
          npc.fallTargetPitch = -Math.PI * 0.48;
          npc.state = 'falling';
          npc.stateTimer = 0;
          npc.hitCooldown = 0.9;
          npc.speechText = PANIC_REACTIONS[Math.floor(Math.random() * PANIC_REACTIONS.length)];
          npc.speechTimer = 2.0;

          if (v.model.kind === 'cycle' || v.model.kind === 'bike') {
            v.forwardSpeed *= v.model.kind === 'cycle' ? 0.48 : 0.65;
            v.applyExternalImpulse(-nx * 1.4, -nz * 1.4, (Math.random() > 0.5 ? 1 : -1) * 0.24);
          } else if (v.model.kind === 'auto') {
            v.forwardSpeed *= 0.82;
            v.applyExternalImpulse(-nx * 0.5, -nz * 0.5, (Math.random() - 0.5) * 0.08);
          } else if (v.model.kind === 'car') {
            v.forwardSpeed *= 0.93;
          }

          this.triggerNearbyPanic(npc.human.root.position, npc);
          onKnockdown?.(Math.min(1, (speed / 12) * massFactor));
        }
      }
    }

    // 2. Player-on-foot separation & sprint bump
    for (const npc of this.npcs) {
      if (npc.hitCooldown > 0) npc.hitCooldown = Math.max(0, npc.hitCooldown - dt);
      if (npc.speechTimer > 0) npc.speechTimer = Math.max(0, npc.speechTimer - dt);

      if (npc.state === 'walking' || npc.state === 'browsing' || npc.state === 'chatting') {
        const dx = npc.human.root.position.x - playerPos.x;
        const dz = npc.human.root.position.z - playerPos.z;
        const distSq = dx * dx + dz * dz;
        const minDist = 0.72;
        if (distSq < minDist * minDist && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = minDist - dist;
          npc.human.root.position.x += nx * overlap * 0.6;
          npc.human.root.position.z += nz * overlap * 0.6;

          if (playerIsRunning && npc.hitCooldown <= 0 && npc.role !== 'vendor') {
            npc.vel.set(nx * 3.8, 1.5, nz * 3.8);
            npc.human.root.rotation.y = Math.atan2(nx, nz) + Math.PI;
            npc.fallTargetPitch = -Math.PI * 0.48;
            npc.state = 'falling';
            npc.stateTimer = 0;
            npc.hitCooldown = 1.0;
            npc.speechText = 'Arre dekh ke!';
            npc.speechTimer = 1.8;
            onKnockdown?.(0.35);
          }
        }
      }
    }

    // 3. Autonomous NPC brain simulation
    for (const npc of this.npcs) {
      this.stepNpcBrain(dt, npc, collision);
    }
  }

  private triggerNearbyPanic(impactPos: THREE.Vector3, knockedNpc: NpcBrain): void {
    for (const other of this.npcs) {
      if (other === knockedNpc || other.role === 'vendor') continue;
      if (other.state === 'falling' || other.state === 'down' || other.state === 'getting_up') continue;
      const dx = other.human.root.position.x - impactPos.x;
      const dz = other.human.root.position.z - impactPos.z;
      const d = Math.hypot(dx, dz);
      if (d < 8.5 && d > 0.05) {
        other.vel.set((dx / d) * 4.2, 0, (dz / d) * 4.2);
        other.state = 'fleeing';
        other.stateTimer = 2.0;
        other.speechText = PANIC_REACTIONS[Math.floor(Math.random() * PANIC_REACTIONS.length)];
        other.speechTimer = 2.2;
      }
    }
  }

  private stepNpcBrain(dt: number, npc: NpcBrain, collision: CollisionSystem): void {
    const h = npc.human;

    if (npc.state === 'falling') {
      npc.vel.y -= 20.5 * dt;
      h.root.position.x += npc.vel.x * dt;
      h.root.position.z += npc.vel.z * dt;
      h.root.position.y += npc.vel.y * dt;

      collision.resolveHorizontal(h.root.position, 0.38, 1.6, 0.45);
      const groundY = collision.getGroundHeight(h.root.position.x, h.root.position.z, h.root.position.y);

      npc.fallPitch += (npc.fallTargetPitch - npc.fallPitch) * Math.min(1, dt * 11);
      h.bodyPivot.rotation.x = npc.fallPitch;
      h.bodyPivot.position.y = 0.16;

      h.leftShoulder.rotation.x = 1.1;
      h.rightShoulder.rotation.x = 0.85;
      h.leftHip.rotation.x = 0.3;
      h.rightHip.rotation.x = -0.25;

      if (h.root.position.y <= groundY) {
        h.root.position.y = groundY;
        npc.vel.y = 0;
        npc.vel.x *= Math.max(0, 1 - dt * 7);
        npc.vel.z *= Math.max(0, 1 - dt * 7);

        if (
          Math.hypot(npc.vel.x, npc.vel.z) < 0.35 &&
          Math.abs(npc.fallPitch - npc.fallTargetPitch) < 0.12
        ) {
          npc.vel.set(0, 0, 0);
          npc.fallPitch = npc.fallTargetPitch;
          h.bodyPivot.rotation.x = npc.fallPitch;
          npc.state = 'down';
          npc.stateTimer = 2.2;
        }
      }
      return;
    }

    if (npc.state === 'down') {
      npc.stateTimer -= dt;
      if (npc.stateTimer <= 0) {
        npc.state = 'getting_up';
        npc.stateTimer = 0.75;
      }
      return;
    }

    if (npc.state === 'getting_up') {
      npc.stateTimer -= dt;
      const progress = 1 - Math.max(0, npc.stateTimer / 0.75);
      npc.fallPitch = npc.fallTargetPitch * (1 - progress);
      h.bodyPivot.rotation.x = npc.fallPitch;
      h.bodyPivot.position.y = 0;
      h.leftShoulder.rotation.x *= 1 - progress;
      h.rightShoulder.rotation.x *= 1 - progress;
      h.leftHip.rotation.x *= 1 - progress;
      h.rightHip.rotation.x *= 1 - progress;

      if (npc.stateTimer <= 0) {
        npc.fallPitch = 0;
        h.bodyPivot.rotation.x = 0;
        npc.state = 'walking';
      }
      return;
    }

    // Vendors stay at their stall, gesture & call out to passersby
    if (npc.role === 'vendor') {
      if (npc.homePos) {
        h.root.position.lerp(npc.homePos, Math.min(1, dt * 4));
      }
      const targetYaw = (npc.homeYaw ?? 0) + Math.PI;
      h.root.rotation.y = this.lerpAngle(h.root.rotation.y, targetYaw, Math.min(1, dt * 5));
      npc.phase += dt * 3.0;
      h.rightShoulder.rotation.set(0.45 + Math.sin(npc.phase) * 0.25, 0, -0.18);
      h.rightElbow.rotation.set(0.55 + Math.cos(npc.phase) * 0.2, 0, 0);
      h.leftShoulder.rotation.set(0.2, 0, 0.12);
      h.leftElbow.rotation.set(0.35, 0, 0);
      h.leftHip.rotation.x = 0;
      h.rightHip.rotation.x = 0;
      h.leftKnee.rotation.x = 0;
      h.rightKnee.rotation.x = 0;

      npc.stateTimer -= dt;
      if (npc.stateTimer <= 0 && npc.vendorCallouts && npc.vendorCallouts.length > 0) {
        npc.speechText = npc.vendorCallouts[Math.floor(Math.random() * npc.vendorCallouts.length)];
        npc.speechTimer = 3.2;
        npc.stateTimer = 7 + Math.random() * 8;
      }
      return;
    }

    if (npc.state === 'startled') {
      npc.stateTimer -= dt;
      h.root.rotation.y = this.lerpAngle(h.root.rotation.y, npc.lookYaw + Math.PI, Math.min(1, dt * 10));
      h.rightShoulder.rotation.set(1.2, 0, -0.3);
      h.rightElbow.rotation.set(0.7, 0, 0);
      h.leftHip.rotation.x *= 0.85;
      h.rightHip.rotation.x *= 0.85;
      if (npc.stateTimer <= 0) {
        npc.state = 'walking';
      }
      return;
    }

    if (npc.state === 'dodging' || npc.state === 'fleeing') {
      npc.stateTimer -= dt;
      h.root.position.x += npc.vel.x * dt;
      h.root.position.z += npc.vel.z * dt;
      collision.resolveHorizontal(h.root.position, 0.38, 1.7);
      h.root.position.y = collision.getGroundHeight(h.root.position.x, h.root.position.z, h.root.position.y);
      h.root.rotation.y = Math.atan2(npc.vel.x, npc.vel.z) + Math.PI;
      this.animateWalkCycle(dt, npc, 3.8);

      if (npc.stateTimer <= 0) {
        npc.state = 'walking';
      }
      return;
    }

    if (npc.state === 'browsing' || npc.state === 'chatting') {
      npc.stateTimer -= dt;
      h.root.rotation.y = this.lerpAngle(h.root.rotation.y, npc.lookYaw + Math.PI, Math.min(1, dt * 6));
      npc.phase += dt * 2.5;
      h.leftHip.rotation.x *= 0.85;
      h.rightHip.rotation.x *= 0.85;
      h.leftKnee.rotation.x *= 0.85;
      h.rightKnee.rotation.x *= 0.85;
      h.leftShoulder.rotation.set(0.25 + Math.sin(npc.phase) * 0.14, 0, 0.1);
      h.leftElbow.rotation.set(0.45, 0, 0);
      h.rightShoulder.rotation.set(0.35 + Math.cos(npc.phase) * 0.18, 0, -0.1);
      h.rightElbow.rotation.set(0.5, 0, 0);
      h.headGroup.rotation.y = Math.sin(npc.phase * 0.7) * 0.18;

      if (npc.stateTimer <= 0) {
        h.headGroup.rotation.y = 0;
        npc.state = 'walking';
        this.pickNextBrainGoal(npc);
      }
      return;
    }

    // Walking state
    const target = npc.targetPos;
    const dx = target.x - h.root.position.x;
    const dz = target.z - h.root.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.75) {
      // Arrived at waypoint or stall! Decide next brain action
      if (npc.role === 'shopper' && Math.random() < 0.55) {
        npc.state = 'browsing';
        npc.stateTimer = 2.6 + Math.random() * 2.8;
        npc.lookYaw = Math.atan2(dx, dz);
        if (Math.random() < 0.4) {
          npc.speechText = BROWSE_REACTIONS[Math.floor(Math.random() * BROWSE_REACTIONS.length)];
          npc.speechTimer = 2.2;
        }
        return;
      }
      this.pickNextBrainGoal(npc);
      return;
    }

    const dirX = dx / dist;
    const dirZ = dz / dist;
    h.root.position.x += dirX * npc.speed * dt;
    h.root.position.z += dirZ * npc.speed * dt;
    collision.resolveHorizontal(h.root.position, 0.35, 1.7);
    h.root.position.y = collision.getGroundHeight(
      h.root.position.x,
      h.root.position.z,
      h.root.position.y
    );

    const desiredYaw = Math.atan2(dirX, dirZ) + Math.PI;
    h.root.rotation.y = this.lerpAngle(h.root.rotation.y, desiredYaw, Math.min(1, dt * 8));
    this.animateWalkCycle(dt, npc, npc.speed);
  }

  private pickNextBrainGoal(npc: NpcBrain): void {
    if (npc.role === 'shopper' && this.stalls.length > 0 && Math.random() < 0.45) {
      const stall = this.stalls[Math.floor(Math.random() * this.stalls.length)];
      npc.targetPos.copy(stall.browseSpot);
      return;
    }
    npc.currentWp = (npc.currentWp + 1) % npc.waypoints.length;
    npc.targetPos.copy(npc.waypoints[npc.currentWp]);
  }

  private animateWalkCycle(dt: number, npc: NpcBrain, speed: number): void {
    const h = npc.human;
    npc.phase += dt * speed * 4.4;
    const s = Math.sin(npc.phase);
    const swing = 0.44;

    h.leftHip.rotation.set(s * swing, 0, 0);
    h.leftKnee.rotation.set(-Math.max(0.06, -s * 0.52 + 0.1), 0, 0);
    h.rightHip.rotation.set(-s * swing, 0, 0);
    h.rightKnee.rotation.set(-Math.max(0.06, s * 0.52 + 0.1), 0, 0);

    h.leftShoulder.rotation.set(-s * swing * 0.72, 0, 0.08);
    h.leftElbow.rotation.set(0.24 + Math.max(0, -s) * 0.35, 0, 0);
    h.rightShoulder.rotation.set(s * swing * 0.72, 0, -0.08);
    h.rightElbow.rotation.set(0.24 + Math.max(0, s) * 0.35, 0, 0);
  }

  private spawnVendors(): void {
    this.stalls.forEach((stall, idx) => {
      const human = createArticulatedHuman({
        skinColor: SKIN_TONES[idx % SKIN_TONES.length],
        topColor: KURTA_COLORS[idx % KURTA_COLORS.length],
        vestColor: VEST_COLORS[idx % VEST_COLORS.length],
        style: idx % 2 === 0 ? 'vendor_apron' : 'kurta_topi',
        hasMustache: true,
        hasBeard: idx % 3 === 0,
      });
      human.root.position.copy(stall.vendorPosition);
      human.root.rotation.y = stall.vendorFacingYaw + Math.PI;
      this.group.add(human.root);

      this.npcs.push({
        id: `vendor_${stall.id}`,
        role: 'vendor',
        human,
        waypoints: [stall.vendorPosition.clone()],
        currentWp: 0,
        targetPos: stall.vendorPosition.clone(),
        lookYaw: stall.vendorFacingYaw,
        speed: 0,
        phase: idx * 1.4,
        state: 'walking',
        stateTimer: 2 + idx * 1.5,
        vel: new THREE.Vector3(),
        fallPitch: 0,
        fallTargetPitch: 0,
        hitCooldown: 0,
        speechText: '',
        speechTimer: 0,
        vendorCallouts: stall.vendorCallouts,
        homePos: stall.vendorPosition.clone(),
        homeYaw: stall.vendorFacingYaw,
      });
    });
  }

  private spawnCitizens(): void {
    const routes: Array<{ role: NpcRole; pts: THREE.Vector3[] }> = [
      {
        role: 'commuter',
        pts: [
          new THREE.Vector3(-15, 0, -15),
          new THREE.Vector3(15, 0, -15),
          new THREE.Vector3(15, 0, 15),
          new THREE.Vector3(-15, 0, 15),
        ],
      },
      {
        role: 'commuter',
        pts: [
          new THREE.Vector3(2.2, 0, -24),
          new THREE.Vector3(2.2, 0, 24),
          new THREE.Vector3(-2.2, 0, 24),
          new THREE.Vector3(-2.2, 0, -24),
        ],
      },
      {
        role: 'shopper',
        pts: [
          new THREE.Vector3(-36, 0.18, -8.5),
          new THREE.Vector3(-125, 0.18, -8.5),
          new THREE.Vector3(-125, 0.18, 8.5),
          new THREE.Vector3(-36, 0.18, 8.5),
        ],
      },
      {
        role: 'shopper',
        pts: [
          new THREE.Vector3(-115, 0.18, 8.8),
          new THREE.Vector3(-42, 0.18, 8.8),
          new THREE.Vector3(-42, 0.18, -8.8),
          new THREE.Vector3(-115, 0.18, -8.8),
        ],
      },
      {
        role: 'worshipper',
        pts: [
          new THREE.Vector3(-46, 0.34, 54),
          new THREE.Vector3(-92, 0.34, 54),
          new THREE.Vector3(-92, 0.34, 74),
          new THREE.Vector3(-46, 0.34, 74),
        ],
      },
      {
        role: 'shopper',
        pts: [
          new THREE.Vector3(-11, 0.26, -128),
          new THREE.Vector3(11, 0.26, -128),
          new THREE.Vector3(11, 0.26, -148),
          new THREE.Vector3(-11, 0.26, -148),
        ],
      },
      {
        role: 'commuter',
        pts: [new THREE.Vector3(10.2, 0.18, 30), new THREE.Vector3(10.2, 0.18, 105)],
      },
      {
        role: 'commuter',
        pts: [new THREE.Vector3(-10.2, 0.18, -32), new THREE.Vector3(-10.2, 0.18, -104)],
      },
      {
        role: 'shopper',
        pts: [
          new THREE.Vector3(18, 0, 23),
          new THREE.Vector3(13, 0.18, 42),
          new THREE.Vector3(-22, 0, -12),
          new THREE.Vector3(0, 0.38, 12),
        ],
      },
    ];

    const styles: OutfitStyle[] = [
      'kurta_vest',
      'saree_dupatta',
      'modern_shirt',
      'kurta_topi',
      'saree_dupatta',
      'modern_shirt',
    ];

    routes.forEach((routeDef, idx) => {
      const copies = 3;
      for (let copy = 0; copy < copies; copy++) {
        const seed = idx * copies + copy;
        const style = styles[seed % styles.length];
        const human = createArticulatedHuman({
          skinColor: SKIN_TONES[seed % SKIN_TONES.length],
          topColor:
            style === 'saree_dupatta'
              ? SAREE_COLORS[seed % SAREE_COLORS.length]
              : style === 'modern_shirt'
                ? SHIRT_COLORS[seed % SHIRT_COLORS.length]
                : KURTA_COLORS[seed % KURTA_COLORS.length],
          vestColor:
            style === 'saree_dupatta'
              ? SAREE_COLORS[(seed + 2) % SAREE_COLORS.length]
              : VEST_COLORS[seed % VEST_COLORS.length],
          style,
          hasMustache: style !== 'saree_dupatta' && seed % 2 === 0,
          hasBeard: style === 'kurta_topi' && seed % 3 === 0,
          hasGlasses: seed % 5 === 0,
          hasBackpack: style === 'modern_shirt' && seed % 2 === 1,
          scale: style === 'saree_dupatta' ? 0.94 : 0.96 + (seed % 3) * 0.03,
        });

        const startWp = copy % routeDef.pts.length;
        const nextWp = (startWp + 1) % routeDef.pts.length;
        human.root.position.copy(routeDef.pts[startWp]);
        this.group.add(human.root);

        this.npcs.push({
          id: `npc_${idx}_${copy}`,
          role: routeDef.role,
          human,
          waypoints: routeDef.pts,
          currentWp: nextWp,
          targetPos: routeDef.pts[nextWp].clone(),
          lookYaw: 0,
          speed: 1.45 + (seed % 4) * 0.2,
          phase: copy * 1.9,
          state: 'walking',
          stateTimer: 0,
          vel: new THREE.Vector3(),
          fallPitch: 0,
          fallTargetPitch: 0,
          hitCooldown: 0,
          speechText: '',
          speechTimer: 0,
        });
      }
    });
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }
}
