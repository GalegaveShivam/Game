import * as THREE from 'three';
import { CollisionSystem } from '../core/CollisionSystem';
import { InputManager } from '../core/InputManager';

export type CameraViewMode = 'third' | 'first';

export class ThirdPersonCamera {
  public yaw = 0; // Looking North (-Z)
  public pitch = 0.26;
  public distance = 6.8;
  public sensitivityScale = 1.0;
  public viewMode: CameraViewMode = 'third';

  private readonly minPitch = -0.35;
  private readonly maxPitch = 1.08;
  private readonly minDistance = 3.4;
  private readonly maxDistance = 13.5;

  private smoothedTarget = new THREE.Vector3();
  private currentPos = new THREE.Vector3();
  private initialized = false;
  private tempTarget = new THREE.Vector3();
  private desiredPos = new THREE.Vector3();

  public toggleViewMode(): CameraViewMode {
    this.viewMode = this.viewMode === 'third' ? 'first' : 'third';
    return this.viewMode;
  }

  public applyRecoil(pitchKick: number): void {
    this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch - pitchKick));
  }

  public update(
    dt: number,
    camera: THREE.PerspectiveCamera,
    targetSource: THREE.Vector3,
    input: InputManager,
    collision: CollisionSystem,
    drivingFollow?: { heading: number; speed: number; extraDist: number } | null
  ): void {
    const { dx, dy } = input.consumeMouseDelta();
    const wheel = input.consumeWheelDelta();

    const sensitivity = 0.0026 * this.sensitivityScale;
    this.yaw -= dx * sensitivity;
    this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch + dy * sensitivity));

    if (wheel !== 0 && this.viewMode === 'third') {
      this.distance = Math.max(
        this.minDistance,
        Math.min(this.maxDistance, this.distance + wheel * 0.012)
      );
    }

    // Gentle chase-camera alignment behind moving vehicle when user isn't dragging mouse
    if (drivingFollow && Math.abs(dx) < 0.5 && (this.viewMode === 'first' || Math.abs(drivingFollow.speed) > 1.2)) {
      const targetCamYaw = drivingFollow.heading + Math.PI;
      let diff = targetCamYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * (this.viewMode === 'first' ? 5.0 : 2.2));
    }

    this.tempTarget.copy(targetSource);
    if (!this.initialized || this.viewMode === 'first') {
      this.smoothedTarget.copy(this.tempTarget);
      this.initialized = true;
    } else {
      const followRate = Math.min(1, dt * 16);
      this.smoothedTarget.lerp(this.tempTarget, followRate);
    }

    if (this.viewMode === 'first') {
      // First-Person Eye / Windshield View (ahead of driver head)
      const eyeY = this.smoothedTarget.y + (drivingFollow ? -0.05 : 0.22);
      const fwdOffset = drivingFollow ? 0.95 : 0.18;
      camera.position.set(
        this.smoothedTarget.x - Math.sin(this.yaw) * fwdOffset,
        eyeY,
        this.smoothedTarget.z - Math.cos(this.yaw) * fwdOffset
      );
      camera.lookAt(
        camera.position.x - Math.sin(this.yaw) * Math.cos(this.pitch) * 10,
        camera.position.y - Math.sin(this.pitch) * 10,
        camera.position.z - Math.cos(this.yaw) * Math.cos(this.pitch) * 10
      );
      return;
    }

    const activeDist = this.distance + (drivingFollow ? drivingFollow.extraDist : 0);
    const horizDist = Math.cos(this.pitch) * activeDist;
    const vertDist = Math.sin(this.pitch) * activeDist;

    // Camera sits behind player relative to yaw
    this.desiredPos.set(
      this.smoothedTarget.x + Math.sin(this.yaw) * horizDist,
      this.smoothedTarget.y + vertDist,
      this.smoothedTarget.z + Math.cos(this.yaw) * horizDist
    );

    const safeDist = collision.getCameraDistance(this.smoothedTarget, this.desiredPos);
    if (safeDist < activeDist) {
      const ratio = safeDist / Math.max(0.001, activeDist);
      this.desiredPos.lerpVectors(this.smoothedTarget, this.desiredPos, ratio);
    }

    const camLerp = Math.min(1, dt * 16);
    if (this.currentPos.lengthSq() === 0) {
      this.currentPos.copy(this.desiredPos);
    } else {
      this.currentPos.lerp(this.desiredPos, camLerp);
    }

    camera.position.copy(this.currentPos);
    camera.lookAt(
      this.smoothedTarget.x,
      this.smoothedTarget.y + 0.25,
      this.smoothedTarget.z
    );
  }

  public setMenuOrbit(camera: THREE.PerspectiveCamera, elapsed: number): void {
    // Cinematic slow orbit around Charminar on the Main Menu
    const angle = elapsed * 0.14 + 0.4;
    const radius = 44;
    camera.position.set(Math.sin(angle) * radius, 17, Math.cos(angle) * radius);
    camera.lookAt(0, 14, 0);
  }

  public resetBehindPlayer(target: THREE.Vector3, yaw = 0): void {
    this.yaw = yaw;
    this.pitch = 0.24;
    this.smoothedTarget.copy(target);
    this.currentPos.set(
      target.x + Math.sin(this.yaw) * Math.cos(this.pitch) * this.distance,
      target.y + Math.sin(this.pitch) * this.distance,
      target.z + Math.cos(this.yaw) * Math.cos(this.pitch) * this.distance
    );
    this.initialized = true;
  }
}
