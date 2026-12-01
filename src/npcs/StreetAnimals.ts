import * as THREE from 'three';

interface Pigeon {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  home: THREE.Vector3;
  vel: THREE.Vector3;
  flying: boolean;
  flyTimer: number;
  phase: number;
}

interface StreetDog {
  group: THREE.Group;
  tail: THREE.Mesh;
  phase: number;
}

export class StreetAnimals {
  public readonly group = new THREE.Group();
  private pigeons: Pigeon[] = [];
  private dogs: StreetDog[] = [];

  constructor(scene: THREE.Scene) {
    this.spawnPigeons();
    this.spawnStreetDogs();
    scene.add(this.group);
  }

  public update(dt: number, elapsed: number, dangerPos: THREE.Vector3): void {
    for (const p of this.pigeons) {
      const d = Math.hypot(
        p.group.position.x - dangerPos.x,
        p.group.position.z - dangerPos.z
      );

      if (!p.flying && d < 5.5) {
        p.flying = true;
        p.flyTimer = 2.6 + Math.random() * 1.4;
        const ang = Math.atan2(
          p.group.position.x - dangerPos.x,
          p.group.position.z - dangerPos.z
        ) + (Math.random() - 0.5) * 0.8;
        p.vel.set(Math.sin(ang) * 5.2, 3.6 + Math.random() * 1.6, Math.cos(ang) * 5.2);
      }

      if (p.flying) {
        p.flyTimer -= dt;
        p.group.position.addScaledVector(p.vel, dt);
        p.group.rotation.y = Math.atan2(p.vel.x, p.vel.z);
        p.phase += dt * 26;
        const flap = Math.sin(p.phase) * 0.85;
        p.leftWing.rotation.z = flap;
        p.rightWing.rotation.z = -flap;

        if (p.flyTimer > 1.2) {
          p.vel.y = Math.max(-0.5, p.vel.y - dt * 2.2);
        } else {
          // Circle gently back toward home plaza
          const hx = p.home.x - p.group.position.x;
          const hz = p.home.z - p.group.position.z;
          p.vel.x += hx * dt * 1.8;
          p.vel.z += hz * dt * 1.8;
          p.vel.y = (p.home.y - p.group.position.y) * 1.8;
          if (p.flyTimer <= 0 || p.group.position.y <= p.home.y + 0.04) {
            p.group.position.y = p.home.y;
            p.flying = false;
            p.leftWing.rotation.z = 0;
            p.rightWing.rotation.z = 0;
          }
        }
      } else {
        // Gentle pecking animation on Charminar Plaza
        p.phase += dt * 5.2;
        p.group.rotation.x = Math.max(0, Math.sin(p.phase)) * 0.35;
      }
    }

    for (const dog of this.dogs) {
      dog.phase += dt * 6;
      dog.tail.rotation.z = Math.sin(dog.phase) * 0.35;
      dog.group.position.y = Math.sin(elapsed * 2 + dog.phase * 0.1) * 0.005;
    }
  }

  private spawnPigeons(): void {
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#7b848c', roughness: 0.75 });
    const wingMat = new THREE.MeshStandardMaterial({ color: '#586169', roughness: 0.8 });

    // Flock pecking around Charminar Plaza south-east & north-west stones
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), bodyMat);
      body.scale.set(0.8, 0.8, 1.45);
      body.position.y = 0.12;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 7, 6), bodyMat);
      head.position.set(0, 0.21, 0.11);

      const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.14), wingMat);
      leftWing.position.set(-0.11, 0.14, 0);
      const rightWing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.14), wingMat);
      rightWing.position.set(0.11, 0.14, 0);

      g.add(body, head, leftWing, rightWing);
      const px = (i < 7 ? 13 : -13) + (Math.random() - 0.5) * 5;
      const pz = (i < 7 ? 15 : -15) + (Math.random() - 0.5) * 5;
      g.position.set(px, 0.02, pz);
      g.rotation.y = Math.random() * Math.PI * 2;
      this.group.add(g);

      this.pigeons.push({
        group: g,
        leftWing,
        rightWing,
        home: g.position.clone(),
        vel: new THREE.Vector3(),
        flying: false,
        flyTimer: 0,
        phase: i * 0.9,
      });
    }
  }

  private spawnStreetDogs(): void {
    const spots: Array<[number, number, number, string]> = [
      [18.2, 24.5, -2.2, '#b88552'],
      [-26.5, -12.5, 0.6, '#3b332d'],
    ];

    for (const [x, z, rot, col] of spots) {
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 });
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.42, 5, 8), mat);
      body.rotation.x = Math.PI * 0.5;
      body.position.y = 0.36;
      body.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), mat);
      head.position.set(0, 0.5, 0.28);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.1), mat);
      snout.position.set(0, 0.47, 0.39);
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.26, 6), mat);
      tail.position.set(0, 0.44, -0.32);
      tail.rotation.x = -0.7;

      for (const [lx, lz] of [
        [-0.08, 0.18],
        [0.08, 0.18],
        [-0.08, -0.18],
        [0.08, -0.18],
      ]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.32, 6), mat);
        leg.position.set(lx, 0.16, lz);
        g.add(leg);
      }

      g.add(body, head, snout, tail);
      g.position.set(x, 0, z);
      g.rotation.y = rot;
      this.group.add(g);
      this.dogs.push({ group: g, tail, phase: x });
    }
  }
}
