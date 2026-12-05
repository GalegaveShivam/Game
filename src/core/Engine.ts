import * as THREE from 'three';

export type TimeOfDay = 'day' | 'sunset' | 'night';

export class Engine {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;

  private skyMat!: THREE.MeshBasicMaterial;
  private dayTex!: THREE.CanvasTexture;
  private sunsetTex!: THREE.CanvasTexture;
  private nightTex!: THREE.CanvasTexture;
  private timeOfDay: TimeOfDay = 'day';
  private zombieAtmosphere = false;

  private container: HTMLElement;
  private clock = new THREE.Clock();
  private animId: number | null = null;
  private onUpdate?: (dt: number, elapsed: number) => void;

  constructor(container: HTMLElement) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#9ecbe8');
    this.scene.fog = new THREE.FogExp2('#d8d6c8', 0.0026);

    this.camera = new THREE.PerspectiveCamera(
      58,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.15,
      560
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.className = 'webgl-canvas';
    container.appendChild(this.renderer.domElement);

    // Warm Deccan afternoon lighting
    this.hemiLight = new THREE.HemisphereLight('#dff0ff', '#a88c68', 0.9);
    this.hemiLight.position.set(0, 80, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff2d6', 2.1);
    this.sunLight.position.set(70, 95, 55);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 30;
    this.sunLight.shadow.camera.far = 205;
    const shadowExtent = 65;
    this.sunLight.shadow.camera.left = -shadowExtent;
    this.sunLight.shadow.camera.right = shadowExtent;
    this.sunLight.shadow.camera.top = shadowExtent;
    this.sunLight.shadow.camera.bottom = -shadowExtent;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.05;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.addSkyDome();

    window.addEventListener('resize', this.handleResize);
  }

  public getTimeOfDay(): TimeOfDay {
    return this.timeOfDay;
  }

  public cycleTimeOfDay(): TimeOfDay {
    const order: TimeOfDay[] = ['day', 'sunset', 'night'];
    const next = order[(order.indexOf(this.timeOfDay) + 1) % order.length];
    this.setTimeOfDay(next);
    return next;
  }

  public setTimeOfDay(mode: TimeOfDay): void {
    this.timeOfDay = mode;
    const fog = this.scene.fog as THREE.FogExp2;

    if (mode === 'day') {
      this.skyMat.map = this.dayTex;
      this.scene.background = new THREE.Color('#9ecbe8');
      fog.color.set('#d8d6c8');
      fog.density = 0.0026;
      this.hemiLight.color.set('#dff0ff');
      this.hemiLight.groundColor.set('#a88c68');
      this.hemiLight.intensity = 0.9;
      this.sunLight.color.set('#fff2d6');
      this.sunLight.intensity = 2.1;
      this.renderer.toneMappingExposure = 1.05;
    } else if (mode === 'sunset') {
      this.skyMat.map = this.sunsetTex;
      this.scene.background = new THREE.Color('#d47f57');
      fog.color.set('#c97a54');
      fog.density = 0.0032;
      this.hemiLight.color.set('#ffd0a6');
      this.hemiLight.groundColor.set('#5e4332');
      this.hemiLight.intensity = 0.72;
      this.sunLight.color.set('#ff9b52');
      this.sunLight.intensity = 1.65;
      this.renderer.toneMappingExposure = 1.0;
    } else {
      this.skyMat.map = this.nightTex;
      this.scene.background = new THREE.Color('#0f1628');
      fog.color.set('#141c30');
      fog.density = 0.0038;
      this.hemiLight.color.set('#445c8a');
      this.hemiLight.groundColor.set('#1c1816');
      this.hemiLight.intensity = 0.55;
      this.sunLight.color.set('#7fa2d9');
      this.sunLight.intensity = 0.45;
      this.renderer.toneMappingExposure = 1.15;
    }
    this.skyMat.needsUpdate = true;
    if (this.zombieAtmosphere) {
      this.applyZombieOverlay();
    }
  }

  public setZombieAtmosphere(enabled: boolean): void {
    this.zombieAtmosphere = enabled;
    this.setTimeOfDay(this.timeOfDay);
  }

  private applyZombieOverlay(): void {
    const fog = this.scene.fog as THREE.FogExp2;
    this.scene.background = new THREE.Color('#263329');
    fog.color.set('#2a3d2f');
    fog.density = 0.0054;
    this.hemiLight.color.set('#76ad7e');
    this.hemiLight.groundColor.set('#241c1a');
    this.hemiLight.intensity = 0.65;
    this.sunLight.color.set('#d97d4f');
    this.sunLight.intensity = 1.1;
  }

  public setUpdateCallback(cb: (dt: number, elapsed: number) => void): void {
    this.onUpdate = cb;
  }

  public updateSunTarget(playerPos: THREE.Vector3): void {
    const offsetX = this.timeOfDay === 'sunset' ? -85 : 65;
    const heightY = this.timeOfDay === 'sunset' ? 42 : this.timeOfDay === 'night' ? 75 : 95;
    const offsetZ = this.timeOfDay === 'sunset' ? 25 : 50;
    this.sunLight.position.set(playerPos.x + offsetX, heightY, playerPos.z + offsetZ);
    this.sunLight.target.position.set(playerPos.x, 0, playerPos.z);
    this.sunLight.target.updateMatrixWorld();
  }

  public start(): void {
    if (this.animId !== null) return;
    this.clock.start();
    const tick = () => {
      this.animId = requestAnimationFrame(tick);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.elapsedTime;
      this.onUpdate?.(dt, elapsed);
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  public dispose(): void {
    if (this.animId !== null) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }

  private makeSkyGradient(stops: Array<[number, string]>): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    for (const [pos, col] of stops) {
      grad.addColorStop(pos, col);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private addSkyDome(): void {
    this.dayTex = this.makeSkyGradient([
      [0.0, '#4d88c4'],
      [0.45, '#8ec2e6'],
      [0.72, '#d8e4df'],
      [1.0, '#ead8b8'],
    ]);
    this.sunsetTex = this.makeSkyGradient([
      [0.0, '#2a2b5c'],
      [0.35, '#8c3f5d'],
      [0.65, '#e87a46'],
      [1.0, '#ffd07a'],
    ]);
    this.nightTex = this.makeSkyGradient([
      [0.0, '#070b18'],
      [0.5, '#131d36'],
      [0.8, '#1d2945'],
      [1.0, '#26314a'],
    ]);

    this.skyMat = new THREE.MeshBasicMaterial({ map: this.dayTex, side: THREE.BackSide, fog: false });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), this.skyMat);
    this.scene.add(sky);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };
}
