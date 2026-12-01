import * as THREE from 'three';
import type { BoxCollider, Collider, CylinderCollider, GroundSurface } from './Types';

export class CollisionSystem {
  private colliders: Collider[] = [];
  private groundSurfaces: GroundSurface[] = [];
  private worldBounds = { minX: -260, maxX: 220, minZ: -220, maxZ: 220 };

  public addBox(
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    tag?: string
  ): void {
    this.colliders.push({
      kind: 'box',
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minY: Math.min(minY, maxY),
      maxY: Math.max(minY, maxY),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      tag,
    });
  }

  public addCenteredBox(
    cx: number,
    cy: number,
    cz: number,
    width: number,
    height: number,
    depth: number,
    tag?: string
  ): void {
    this.addBox(
      cx - width * 0.5,
      cx + width * 0.5,
      cy - height * 0.5,
      cy + height * 0.5,
      cz - depth * 0.5,
      cz + depth * 0.5,
      tag
    );
  }

  public addCylinder(x: number, z: number, radius: number, minY: number, maxY: number, tag?: string): void {
    this.colliders.push({ kind: 'cylinder', x, z, radius, minY, maxY, tag });
  }

  public addGroundSurface(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    elevation: number
  ): void {
    this.groundSurfaces.push({
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      elevation,
    });
  }

  public getGroundHeight(x: number, z: number, playerY: number, stepHeight = 0.55): number {
    let highest = 0;

    for (let i = 0; i < this.groundSurfaces.length; i++) {
      const s = this.groundSurfaces[i];
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
        if (s.elevation <= playerY + stepHeight && s.elevation > highest) {
          highest = s.elevation;
        }
      }
    }

    // Also allow standing on top of low box colliders if reachable
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (c.kind === 'box') {
        if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
          if (c.maxY <= playerY + stepHeight && c.maxY > highest) {
            highest = c.maxY;
          }
        }
      }
    }

    return highest;
  }

  public resolveHorizontal(
    pos: THREE.Vector3,
    radius: number,
    playerHeight: number,
    stepHeight = 0.45
  ): void {
    // Keep within playable Old Hyderabad district bounds
    pos.x = Math.max(this.worldBounds.minX + radius, Math.min(this.worldBounds.maxX - radius, pos.x));
    pos.z = Math.max(this.worldBounds.minZ + radius, Math.min(this.worldBounds.maxZ - radius, pos.z));

    const playerBottom = pos.y + stepHeight;
    const playerTop = pos.y + playerHeight;

    // Two iterations prevent corner snagging between adjacent colliders
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < this.colliders.length; i++) {
        const c = this.colliders[i];
        if (c.maxY <= playerBottom || c.minY >= playerTop) continue;

        if (c.kind === 'box') {
          this.resolveCircleVsBox(pos, radius, c);
        } else {
          this.resolveCircleVsCylinder(pos, radius, c);
        }
      }
    }
  }

  public getCameraDistance(target: THREE.Vector3, desiredPos: THREE.Vector3): number {
    const dir = new THREE.Vector3().subVectors(desiredPos, target);
    const maxDist = dir.length();
    if (maxDist < 0.001) return maxDist;
    dir.divideScalar(maxDist);

    let closest = maxDist;
    const steps = 10;
    const probe = new THREE.Vector3();

    for (let s = 1; s <= steps; s++) {
      const t = (s / steps) * maxDist;
      probe.copy(target).addScaledVector(dir, t);
      if (probe.y < 0.35) {
        closest = Math.min(closest, Math.max(1.5, t - 0.25));
        break;
      }
      if (this.isPointInsideCollider(probe)) {
        closest = Math.min(closest, Math.max(1.5, t - 0.35));
        break;
      }
    }

    return closest;
  }

  public getColliders(): readonly Collider[] {
    return this.colliders;
  }

  private isPointInsideCollider(p: THREE.Vector3): boolean {
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (p.y < c.minY || p.y > c.maxY) continue;
      if (c.kind === 'box') {
        if (p.x >= c.minX && p.x <= c.maxX && p.z >= c.minZ && p.z <= c.maxZ) {
          return true;
        }
      } else {
        const dx = p.x - c.x;
        const dz = p.z - c.z;
        if (dx * dx + dz * dz <= c.radius * c.radius) {
          return true;
        }
      }
    }
    return false;
  }

  private resolveCircleVsBox(pos: THREE.Vector3, radius: number, box: BoxCollider): void {
    const closestX = Math.max(box.minX, Math.min(pos.x, box.maxX));
    const closestZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));

    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq >= radius * radius) return;

    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const overlap = radius - dist;
      pos.x += (dx / dist) * overlap;
      pos.z += (dz / dist) * overlap;
    } else {
      // Center is inside box: push out along nearest edge
      const leftPen = pos.x - box.minX;
      const rightPen = box.maxX - pos.x;
      const topPen = pos.z - box.minZ;
      const bottomPen = box.maxZ - pos.z;
      const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

      if (minPen === leftPen) pos.x = box.minX - radius;
      else if (minPen === rightPen) pos.x = box.maxX + radius;
      else if (minPen === topPen) pos.z = box.minZ - radius;
      else pos.z = box.maxZ + radius;
    }
  }

  private resolveCircleVsCylinder(pos: THREE.Vector3, radius: number, cyl: CylinderCollider): void {
    const dx = pos.x - cyl.x;
    const dz = pos.z - cyl.z;
    const minDist = radius + cyl.radius;
    const distSq = dx * dx + dz * dz;

    if (distSq >= minDist * minDist) return;

    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const overlap = minDist - dist;
      pos.x += (dx / dist) * overlap;
      pos.z += (dz / dist) * overlap;
    } else {
      pos.x += minDist;
    }
  }
}
