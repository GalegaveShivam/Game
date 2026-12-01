import * as THREE from 'three';
import { CollisionSystem } from '../core/CollisionSystem';

export class StreetProps {
  public readonly group = new THREE.Group();

  private ironMat = new THREE.MeshStandardMaterial({
    color: '#202624',
    roughness: 0.45,
    metalness: 0.65,
  });
  public readonly lampGlobeMat = new THREE.MeshStandardMaterial({
    color: '#fff4d2',
    emissive: '#ffd584',
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });
  private woodMat = new THREE.MeshStandardMaterial({ color: '#6b4628', roughness: 0.85 });
  private trunkMat = new THREE.MeshStandardMaterial({ color: '#5c432c', roughness: 0.92 });
  private leafMat = new THREE.MeshStandardMaterial({ color: '#45763a', roughness: 0.85 });

  constructor(scene: THREE.Scene, collision: CollisionSystem) {
    this.populate(collision);
    scene.add(this.group);
  }

  private populate(collision: CollisionSystem): void {
    // 1. Heritage double-globe Nizami Streetlamps along sidewalks & Charminar Plaza
    const lampPositions: Array<[number, number, number]> = [
      [-10.5, 34, 0],
      [10.5, 34, 0],
      [-10.5, 62, 0],
      [10.5, 62, 0],
      [-10.5, 92, 0],
      [10.5, 92, 0],
      [-10.5, -34, 0],
      [10.5, -34, 0],
      [-10.5, -92, 0],
      [10.5, -92, 0],
      [34, -10.2, Math.PI * 0.5],
      [34, 10.2, Math.PI * 0.5],
      [72, -10.2, Math.PI * 0.5],
      [72, 10.2, Math.PI * 0.5],
      [-21, -21, Math.PI * 0.25],
      [21, -21, -Math.PI * 0.25],
      [-21, 21, -Math.PI * 0.25],
      [21, 21, Math.PI * 0.25],
    ];

    for (const [x, z, rotY] of lampPositions) {
      this.addStreetLamp(x, z, rotY, collision);
    }

    // 2. Neem / Gulmohar shade trees around plazas & Mecca Masjid approach
    const treePositions: Array<[number, number, number]> = [
      [-26, 28, 1.15],
      [26, 28, 1.0],
      [26, -28, 1.1],
      [-26, -28, 1.05],
      [-31, 48, 1.15],
      [-31, 80, 1.15],
      [-46, 44, 1.1],
      [-46, 84, 1.1],
      [16, -124, 1.2],
      [-16, -124, 1.2],
      [16, -152, 1.15],
      [-16, -152, 1.15],
      [52, -16, 1.05],
      [96, 16, 1.1],
    ];

    for (const [x, z, scale] of treePositions) {
      this.addTree(x, z, scale, collision);
    }

    // 3. Stone heritage bollards framing Charminar Plaza corners
    for (const bx of [-16, -12, 12, 16]) {
      this.addBollard(bx, 24, collision);
      this.addBollard(bx, -24, collision);
    }

    // 4. Benches around Charminar Plaza & Gulzar Houz
    this.addBench(19, 17, -Math.PI * 0.25, collision);
    this.addBench(-19, -17, Math.PI * 0.75, collision);
    this.addBench(11, -131, -Math.PI * 0.25, collision);
    this.addBench(-11, -145, Math.PI * 0.75, collision);

    // 5. Irani Chai outdoor tables outside Nimrah Cafe (South-East of Charminar)
    this.addChaiTable(21, 29, collision);
    this.addChaiTable(25, 29, collision);
  }

  private addStreetLamp(x: number, z: number, rotY: number, collision: CollisionSystem): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.7, 8), this.ironMat);
    base.position.y = 0.35;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 4.4, 8), this.ironMat);
    pole.position.y = 2.6;
    pole.castShadow = true;

    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.09, 0.09), this.ironMat);
    crossbar.position.y = 4.75;

    for (const dx of [-0.5, 0.5]) {
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), this.lampGlobeMat);
      globe.position.set(dx, 5.0, 0);
      g.add(globe);
    }

    g.add(base, pole, crossbar);
    this.group.add(g);
    collision.addCylinder(x, z, 0.36, 0, 5.2, 'streetlamp');
  }

  private addTree(x: number, z: number, scale: number, collision: CollisionSystem): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 3.2, 8), this.trunkMat);
    trunk.position.y = 1.6;
    trunk.castShadow = true;
    g.add(trunk);

    const canopyOffsets: Array<[number, number, number, number]> = [
      [0, 4.1, 0, 2.05],
      [-1.0, 3.6, 0.6, 1.45],
      [1.05, 3.7, -0.5, 1.45],
      [0.2, 4.7, 0.7, 1.3],
    ];
    for (const [cx, cy, cz, r] of canopyOffsets) {
      const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), this.leafMat);
      foliage.position.set(cx, cy, cz);
      foliage.castShadow = true;
      foliage.receiveShadow = true;
      g.add(foliage);
    }

    this.group.add(g);
    collision.addCylinder(x, z, 0.48 * scale, 0, 4.5, 'tree');
  }

  private addBollard(x: number, z: number, collision: CollisionSystem): void {
    const bollard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.85, 8),
      new THREE.MeshStandardMaterial({ color: '#9c8f7d', roughness: 0.85 })
    );
    bollard.position.set(x, 0.425, z);
    bollard.castShadow = true;
    this.group.add(bollard);
    collision.addCylinder(x, z, 0.26, 0, 1.0, 'bollard');
  }

  private addBench(x: number, z: number, rotY: number, collision: CollisionSystem): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.65), this.woodMat);
    seat.position.y = 0.48;
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.5, 0.12), this.woodMat);
    back.position.set(0, 0.78, -0.26);
    back.castShadow = true;
    for (const lx of [-0.85, 0.85]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.6), this.ironMat);
      leg.position.set(lx, 0.24, 0);
      g.add(leg);
    }

    g.add(seat, back);
    this.group.add(g);
    collision.addCylinder(x, z, 0.85, 0, 1.1, 'bench');
  }

  private addChaiTable(x: number, z: number, collision: CollisionSystem): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: '#e6dfd3', roughness: 0.5 })
    );
    top.position.y = 0.78;
    top.castShadow = true;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.28, 0.76, 8), this.ironMat);
    leg.position.y = 0.38;

    // Two tiny Irani chai cups on the table!
    const cupMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 });
    for (const cx of [-0.18, 0.2]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.11, 8), cupMat);
      cup.position.set(cx, 0.87, 0.05);
      g.add(cup);
    }

    g.add(top, leg);
    this.group.add(g);
    collision.addCylinder(x, z, 0.65, 0, 1.0, 'chai_table');
  }
}
