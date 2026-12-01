import * as THREE from 'three';
import type { TimeOfDay } from '../core/Engine';
import type { DrivableVehicle } from '../traffic/DrivableVehicle';

export class DayNightSystem {
  private floodLights: THREE.PointLight[] = [];
  private districtLights: THREE.PointLight[] = [];
  private vehicleHeadlight: THREE.SpotLight;
  private vehicleHeadTarget = new THREE.Object3D();
  private emissiveTargets: THREE.MeshStandardMaterial[] = [];

  constructor(scene: THREE.Scene) {
    // 4 Golden Floodlights illuminating Charminar at dusk/night
    const floodCoords: Array<[number, number, number]> = [
      [-14, 2.5, -14],
      [14, 2.5, -14],
      [-14, 2.5, 14],
      [14, 2.5, 14],
    ];
    for (const [fx, fy, fz] of floodCoords) {
      const light = new THREE.PointLight('#ffbe66', 0, 52, 1.4);
      light.position.set(fx, fy, fz);
      scene.add(light);
      this.floodLights.push(light);
    }

    // Warm bazaar & landmark accent pools
    const accentCoords: Array<[number, number, number, string]> = [
      [-48, 6.2, 0, '#ffae52'], // Laad Bazaar glow
      [-92, 6.2, 0, '#ff9e44'],
      [0, 5.5, -138, '#6ec6e0'], // Gulzar Houz fountain turquoise glow
      [-40, 6.5, 64, '#ffd28a'], // Mecca Masjid gate
      [-205, 8.0, 0, '#ffd480'], // Chowmahalla Palace
      [18, 4.5, 31, '#ffbc6b'], // Nimrah Cafe warm glow
    ];
    for (const [ax, ay, az, col] of accentCoords) {
      const l = new THREE.PointLight(col, 0, 38, 1.6);
      l.position.set(ax, ay, az);
      scene.add(l);
      this.districtLights.push(l);
    }

    // Dynamic headlight beam for player's active vehicle at night
    this.vehicleHeadlight = new THREE.SpotLight('#fff4d6', 0, 48, Math.PI * 0.22, 0.45, 1.3);
    scene.add(this.vehicleHeadlight);
    scene.add(this.vehicleHeadTarget);
    this.vehicleHeadlight.target = this.vehicleHeadTarget;
  }

  public registerEmissiveMaterial(mat: THREE.MeshStandardMaterial): void {
    this.emissiveTargets.push(mat);
  }

  public update(mode: TimeOfDay, activeVehicle: DrivableVehicle | null): void {
    const isNight = mode === 'night';
    const isSunset = mode === 'sunset';

    const floodIntensity = isNight ? 18 : isSunset ? 8 : 0;
    for (const fl of this.floodLights) {
      fl.intensity = floodIntensity;
    }

    const districtIntensity = isNight ? 12 : isSunset ? 5 : 0;
    for (const dl of this.districtLights) {
      dl.intensity = districtIntensity;
    }

    const emissiveBoost = isNight ? 1.8 : isSunset ? 0.9 : 0.35;
    for (const mat of this.emissiveTargets) {
      mat.emissiveIntensity = emissiveBoost;
    }

    if (activeVehicle && activeVehicle.model.kind !== 'cycle' && (isNight || isSunset)) {
      const fx = Math.sin(activeVehicle.heading);
      const fz = Math.cos(activeVehicle.heading);
      this.vehicleHeadlight.intensity = isNight ? 28 : 10;
      this.vehicleHeadlight.position.set(
        activeVehicle.position.x + fx * 1.4,
        activeVehicle.position.y + 1.05,
        activeVehicle.position.z + fz * 1.4
      );
      this.vehicleHeadTarget.position.set(
        activeVehicle.position.x + fx * 16,
        activeVehicle.position.y + 0.1,
        activeVehicle.position.z + fz * 16
      );
      this.vehicleHeadTarget.updateMatrixWorld();
    } else {
      this.vehicleHeadlight.intensity = 0;
    }
  }
}
