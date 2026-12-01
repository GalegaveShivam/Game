import * as THREE from 'three';
import type { Interactable, LandmarkInfo } from '../core/Types';

export class DiscoverySystem {
  public currentInteractable: Interactable | null = null;

  public update(
    playerPos: THREE.Vector3,
    landmarks: LandmarkInfo[],
    interactables: Interactable[],
    onDiscover: (landmark: LandmarkInfo) => void
  ): void {
    for (const lm of landmarks) {
      if (lm.discovered) continue;
      const dist = Math.hypot(playerPos.x - lm.position.x, playerPos.z - lm.position.z);
      if (dist <= lm.discoveryRadius) {
        lm.discovered = true;
        onDiscover(lm);
      }
    }

    // Find closest interactable within range (respecting vertical elevation for Charminar balcony)
    let closest: Interactable | null = null;
    let closestDist = Infinity;
    for (const item of interactables) {
      const dy = Math.abs(playerPos.y - item.position.y);
      if (dy > 4.5) continue;
      const dist = Math.hypot(playerPos.x - item.position.x, playerPos.z - item.position.z);
      if (dist <= item.radius && dist < closestDist) {
        closest = item;
        closestDist = dist;
      }
    }
    this.currentInteractable = closest;
  }
}
