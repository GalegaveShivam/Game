import * as THREE from 'three';

export type WeatherMode = 'clear' | 'rain';

export class WeatherSystem {
  public mode: WeatherMode = 'clear';
  public readonly group = new THREE.Group();

  private readonly dropCount = 360;
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;
  private clouds: THREE.Group[] = [];
  private asphaltMat: THREE.MeshStandardMaterial | null = null;

  constructor(scene: THREE.Scene) {
    // 1. Pooled Rain Streaks
    this.rainPositions = new Float32Array(this.dropCount * 6);
    for (let i = 0; i < this.dropCount; i++) {
      const rx = (Math.random() - 0.5) * 44;
      const ry = Math.random() * 24;
      const rz = (Math.random() - 0.5) * 44;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx - 0.12;
      this.rainPositions[idx + 4] = ry - 0.95;
      this.rainPositions[idx + 5] = rz - 0.08;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: '#c9e6ff',
      transparent: true,
      opacity: 0.55,
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.group.add(this.rainLines);

    // 2. Drifting Deccan Sky Clouds
    const cloudMat = new THREE.MeshBasicMaterial({
      color: '#f7f5ee',
      transparent: true,
      opacity: 0.78,
    });
    for (let c = 0; c < 12; c++) {
      const cg = new THREE.Group();
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(5 + p * 1.4, 10, 8),
          cloudMat
        );
        puff.position.set((p - 1) * 5.2, (p % 2) * 1.2, (p % 2) * 1.6);
        puff.scale.set(1.5, 0.55, 1.1);
        cg.add(puff);
      }
      cg.position.set(-180 + c * 34, 72 + (c % 3) * 10, -140 + ((c * 67) % 260));
      this.group.add(cg);
      this.clouds.push(cg);
    }

    scene.add(this.group);
  }

  public bindRoadMaterial(mat: THREE.MeshStandardMaterial): void {
    this.asphaltMat = mat;
  }

  public toggleWeather(): WeatherMode {
    this.setWeather(this.mode === 'clear' ? 'rain' : 'clear');
    return this.mode;
  }

  public setWeather(mode: WeatherMode): void {
    this.mode = mode;
    this.rainLines.visible = mode === 'rain';
    if (this.asphaltMat) {
      this.asphaltMat.roughness = mode === 'rain' ? 0.24 : 0.88;
      this.asphaltMat.metalness = mode === 'rain' ? 0.22 : 0.0;
      this.asphaltMat.needsUpdate = true;
    }
  }

  public update(dt: number, anchorPos: THREE.Vector3): void {
    // Drift clouds gently East
    for (const c of this.clouds) {
      c.position.x += dt * 1.8;
      if (c.position.x > 220) c.position.x = -220;
    }

    if (this.mode !== 'rain') return;

    const fallSpeed = 24;
    for (let i = 0; i < this.dropCount; i++) {
      const idx = i * 6;
      this.rainPositions[idx] -= dt * 1.8;
      this.rainPositions[idx + 1] -= dt * fallSpeed;
      this.rainPositions[idx + 2] -= dt * 1.1;

      if (this.rainPositions[idx + 1] < 0) {
        this.rainPositions[idx] = anchorPos.x + (Math.random() - 0.5) * 44;
        this.rainPositions[idx + 1] = 22 + Math.random() * 6;
        this.rainPositions[idx + 2] = anchorPos.z + (Math.random() - 0.5) * 44;
      }

      this.rainPositions[idx + 3] = this.rainPositions[idx] - 0.14;
      this.rainPositions[idx + 4] = this.rainPositions[idx + 1] - 0.95;
      this.rainPositions[idx + 5] = this.rainPositions[idx + 2] - 0.08;
    }

    const attr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    attr.needsUpdate = true;
  }
}
