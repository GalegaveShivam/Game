import * as THREE from 'three';
import type { DrivableVehicle } from '../traffic/DrivableVehicle';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

export class ParticleSystem {
  public readonly group = new THREE.Group();
  private pool: Particle[] = [];
  private active: Particle[] = [];
  private geo = new THREE.SphereGeometry(0.18, 6, 5);
  private emitTimer = 0;

  constructor(scene: THREE.Scene) {
    // Pre-allocate 120 lightweight particles for zero GC stutter on Mac
    for (let i = 0; i < 120; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.pool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        startScale: 0.4,
        endScale: 1.5,
      });
    }
    scene.add(this.group);
  }

  public spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: string,
    maxLife = 1.0,
    startScale = 0.4,
    endScale = 1.6
  ): void {
    const p = this.pool.pop();
    if (!p) return;

    p.mesh.position.set(x, y, z);
    p.vel.set(vx, vy, vz);
    p.life = maxLife;
    p.maxLife = maxLife;
    p.startScale = startScale;
    p.endScale = endScale;
    const mat = p.mesh.material as THREE.MeshBasicMaterial;
    mat.color.set(color);
    mat.opacity = 0.55;
    p.mesh.scale.setScalar(startScale);
    p.mesh.visible = true;
    this.active.push(p);
  }

  public update(
    dt: number,
    vehicles: readonly DrivableVehicle[],
    activeVehicle: DrivableVehicle | null,
    isBraking: boolean,
    isBoosting = false
  ): void {
    this.emitTimer += dt;
    if (this.emitTimer >= 0.1) {
      this.emitTimer = 0;

      // 1. Gulzar Houz fountain water mist
      this.spawn(
        (Math.random() - 0.5) * 1.4,
        3.4,
        -138 + (Math.random() - 0.5) * 1.4,
        (Math.random() - 0.5) * 1.6,
        2.6 + Math.random() * 1.2,
        (Math.random() - 0.5) * 1.6,
        '#aee4f5',
        0.75,
        0.35,
        0.95
      );

      // 2. Steam rising from Shahi Biryani Deg & Nimrah Chai Samovar
      this.spawn(
        14.15 + (Math.random() - 0.5) * 0.3,
        1.65,
        42 + (Math.random() - 0.5) * 0.3,
        (Math.random() - 0.5) * 0.25,
        1.15,
        (Math.random() - 0.5) * 0.25,
        '#f2efe9',
        1.1,
        0.35,
        1.4
      );
      this.spawn(
        20.2 + (Math.random() - 0.5) * 0.25,
        1.75,
        25.3 + (Math.random() - 0.5) * 0.25,
        (Math.random() - 0.5) * 0.2,
        1.05,
        (Math.random() - 0.5) * 0.2,
        '#f7f5f0',
        0.95,
        0.28,
        1.1
      );

      // 3. Exhaust / Engine damage smoke & brake dust
      for (const v of vehicles) {
        if (v.model.kind === 'cycle') continue;
        const speed = Math.abs(v.forwardSpeed);
        if (v.health < 45) {
          const fx = Math.sin(v.heading);
          const fz = Math.cos(v.heading);
          this.spawn(
            v.position.x + fx * 1.1,
            v.position.y + 1.0,
            v.position.z + fz * 1.1,
            (Math.random() - 0.5) * 0.5,
            1.6,
            (Math.random() - 0.5) * 0.5,
            '#3a3a3d',
            1.2,
            0.55,
            2.2
          );
        } else if (v === activeVehicle && speed > 1.5) {
          const fx = Math.sin(v.heading);
          const fz = Math.cos(v.heading);
          this.spawn(
            v.position.x - fx * 1.3,
            v.position.y + 0.32,
            v.position.z - fz * 1.3,
            -fx * (isBoosting ? 4.2 : 1.2) + (Math.random() - 0.5) * 0.4,
            0.5,
            -fz * (isBoosting ? 4.2 : 1.2) + (Math.random() - 0.5) * 0.4,
            isBoosting ? '#52b8ff' : isBraking ? '#c9bfa8' : '#b8b8bc',
            isBoosting ? 0.32 : 0.55,
            0.35,
            isBoosting ? 1.3 : isBraking ? 1.5 : 0.9
          );
        }
      }
    }

    // Step active particles
    for (let i = this.active.length - 1; i >= 0; i--) {
      const p = this.active[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        this.active.splice(i, 1);
        this.pool.push(p);
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      const t = 1 - p.life / p.maxLife;
      const scale = p.startScale + (p.endScale - p.startScale) * t;
      p.mesh.scale.setScalar(scale);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - t);
    }
  }
}
