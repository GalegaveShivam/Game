import * as THREE from 'three';

type SignalAxis = 'ns' | 'ew';
type SignalPhase = 'ns_green' | 'ns_amber' | 'ew_green' | 'ew_amber';

interface SignalPole {
  axis: SignalAxis;
  stopPos: THREE.Vector3;
  redMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
}

export class TrafficSignals {
  public readonly group = new THREE.Group();
  private poles: SignalPole[] = [];
  private phase: SignalPhase = 'ns_green';
  private timer = 10;

  constructor(scene: THREE.Scene) {
    this.buildSignals();
    scene.add(this.group);
  }

  public update(dt: number): void {
    this.timer -= dt;
    if (this.timer <= 0) {
      if (this.phase === 'ns_green') {
        this.phase = 'ns_amber';
        this.timer = 2.5;
      } else if (this.phase === 'ns_amber') {
        this.phase = 'ew_green';
        this.timer = 10;
      } else if (this.phase === 'ew_green') {
        this.phase = 'ew_amber';
        this.timer = 2.5;
      } else {
        this.phase = 'ns_green';
        this.timer = 10;
      }
    }

    for (const p of this.poles) {
      const isMyGreen =
        (p.axis === 'ns' && this.phase === 'ns_green') ||
        (p.axis === 'ew' && this.phase === 'ew_green');
      const isMyAmber =
        (p.axis === 'ns' && this.phase === 'ns_amber') ||
        (p.axis === 'ew' && this.phase === 'ew_amber');
      const isMyRed = !isMyGreen && !isMyAmber;

      p.greenMat.emissiveIntensity = isMyGreen ? 2.2 : 0.08;
      p.amberMat.emissiveIntensity = isMyAmber ? 2.2 : 0.08;
      p.redMat.emissiveIntensity = isMyRed ? 2.2 : 0.08;
    }
  }

  public shouldAiStop(pos: THREE.Vector3, heading: number): boolean {
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const isNs = Math.abs(fwdZ) > Math.abs(fwdX);

    if (isNs && this.phase === 'ns_green') return false;
    if (!isNs && this.phase === 'ew_green') return false;

    for (const p of this.poles) {
      if ((isNs && p.axis !== 'ns') || (!isNs && p.axis !== 'ew')) continue;
      const dx = p.stopPos.x - pos.x;
      const dz = p.stopPos.z - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 3.5 && dist < 11.5) {
        const dot = (dx * fwdX + dz * fwdZ) / dist;
        if (dot > 0.72) return true;
      }
    }
    return false;
  }

  private buildSignals(): void {
    const poleMat = new THREE.MeshStandardMaterial({ color: '#26292e', roughness: 0.45, metalness: 0.6 });
    const housingMat = new THREE.MeshStandardMaterial({ color: '#181a1c', roughness: 0.5 });

    const configs: Array<{ x: number; z: number; rotY: number; axis: SignalAxis }> = [
      { x: 8.6, z: 31, rotY: 0, axis: 'ns' },
      { x: -8.6, z: -31, rotY: Math.PI, axis: 'ns' },
      { x: 31, z: -8.6, rotY: -Math.PI * 0.5, axis: 'ew' },
      { x: -31, z: 8.6, rotY: Math.PI * 0.5, axis: 'ew' },
    ];

    for (const c of configs) {
      const g = new THREE.Group();
      g.position.set(c.x, 0, c.z);
      g.rotation.y = c.rotY;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.2, 8), poleMat);
      post.position.y = 2.1;
      post.castShadow = true;

      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.08), poleMat);
      arm.position.set(-0.6, 4.1, 0);

      const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.96, 0.28), housingMat);
      box.position.set(-1.1, 3.8, 0);

      const redMat = new THREE.MeshStandardMaterial({ color: '#ff2b2b', emissive: '#ff1a1a', emissiveIntensity: 0.1 });
      const amberMat = new THREE.MeshStandardMaterial({ color: '#ffaa22', emissive: '#ff9900', emissiveIntensity: 0.1 });
      const greenMat = new THREE.MeshStandardMaterial({ color: '#26e068', emissive: '#14c852', emissiveIntensity: 0.1 });

      const red = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), redMat);
      red.position.set(-1.1, 4.08, 0.13);
      const amber = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), amberMat);
      amber.position.set(-1.1, 3.8, 0.13);
      const green = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), greenMat);
      green.position.set(-1.1, 3.52, 0.13);

      g.add(post, arm, box, red, amber, green);
      this.group.add(g);

      this.poles.push({
        axis: c.axis,
        stopPos: new THREE.Vector3(c.x, 0, c.z),
        redMat,
        amberMat,
        greenMat,
      });
    }
  }
}
