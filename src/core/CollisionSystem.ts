import * as THREE from 'three';
import type { BoxCollider, Collider, CylinderCollider, GroundSurface } from './Types';

export class CollisionSystem {
  private colliders: Collider[] = [];
  private groundSurfaces: GroundSurface[] = [];
  private colliderGrid = new Map<string, Collider[]>();
  private surfaceGrid = new Map<string, GroundSurface[]>();
  private readonly cellSize = 40;
  private worldBounds = { minX: -1620, maxX: 320, minZ: -2340, maxZ: 280 };

  private cellKey(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  private registerColliderInGrid(c: Collider): void {
    const minX = c.kind === 'box' ? c.minX : c.x - c.radius;
    const maxX = c.kind === 'box' ? c.maxX : c.x + c.radius;
    const minZ = c.kind === 'box' ? c.minZ : c.z - c.radius;
    const maxZ = c.kind === 'box' ? c.maxZ : c.z + c.radius;

    const x0 = Math.floor(minX / this.cellSize);
    const x1 = Math.floor(maxX / this.cellSize);
    const z0 = Math.floor(minZ / this.cellSize);
    const z1 = Math.floor(maxZ / this.cellSize);

    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const key = this.cellKey(gx, gz);
        let list = this.colliderGrid.get(key);
        if (!list) {
          list = [];
          this.colliderGrid.set(key, list);
        }
        list.push(c);
      }
    }
  }

  private registerSurfaceInGrid(s: GroundSurface): void {
    const x0 = Math.floor(s.minX / this.cellSize);
    const x1 = Math.floor(s.maxX / this.cellSize);
    const z0 = Math.floor(s.minZ / this.cellSize);
    const z1 = Math.floor(s.maxZ / this.cellSize);

    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const key = this.cellKey(gx, gz);
        let list = this.surfaceGrid.get(key);
        if (!list) {
          list = [];
          this.surfaceGrid.set(key, list);
        }
        list.push(s);
      }
    }
  }

  private getNearbyColliders(x: number, z: number): Collider[] {
    const gx = Math.floor(x / this.cellSize);
    const gz = Math.floor(z / this.cellSize);
    const result: Collider[] = [];
    const seen = new Set<Collider>();

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = this.colliderGrid.get(this.cellKey(gx + dx, gz + dz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          if (!seen.has(c)) {
            seen.add(c);
            result.push(c);
          }
        }
      }
    }
    return result;
  }

  public addBox(
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    tag?: string
  ): void {
    const box: BoxCollider = {
      kind: 'box',
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minY: Math.min(minY, maxY),
      maxY: Math.max(minY, maxY),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      tag,
    };
    this.colliders.push(box);
    this.registerColliderInGrid(box);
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
    const cyl: CylinderCollider = { kind: 'cylinder', x, z, radius, minY, maxY, tag };
    this.colliders.push(cyl);
    this.registerColliderInGrid(cyl);
  }

  public addGroundSurface(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    elevation: number
  ): void {
    const s: GroundSurface = {
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      elevation,
    };
    this.groundSurfaces.push(s);
    this.registerSurfaceInGrid(s);
  }

  public getGroundHeight(x: number, z: number, playerY: number, stepHeight = 0.55): number {
    let highest = 0;
    const key = this.cellKey(Math.floor(x / this.cellSize), Math.floor(z / this.cellSize));

    const surfaces = this.surfaceGrid.get(key);
    if (surfaces) {
      for (let i = 0; i < surfaces.length; i++) {
        const s = surfaces[i];
        if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
          if (s.elevation <= playerY + stepHeight && s.elevation > highest) {
            highest = s.elevation;
          }
        }
      }
    }

    const colliders = this.colliderGrid.get(key);
    if (colliders) {
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (c.kind === 'box') {
          if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
            if (c.maxY <= playerY + stepHeight && c.maxY > highest) {
              highest = c.maxY;
            }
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
    pos.x = Math.max(this.worldBounds.minX + radius, Math.min(this.worldBounds.maxX - radius, pos.x));
    pos.z = Math.max(this.worldBounds.minZ + radius, Math.min(this.worldBounds.maxZ - radius, pos.z));

    const playerBottom = pos.y + stepHeight;
    const playerTop = pos.y + playerHeight;
    const nearby = this.getNearbyColliders(pos.x, pos.z);

    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < nearby.length; i++) {
        const c = nearby[i];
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

  public raycastDistance(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number
  ): { distance: number; hitPoint: THREE.Vector3; hitWorld: boolean } {
    const stepSize = 0.45;
    const steps = Math.ceil(maxDist / stepSize);
    const probe = new THREE.Vector3();

    for (let s = 1; s <= steps; s++) {
      const t = Math.min(maxDist, s * stepSize);
      probe.copy(origin).addScaledVector(dir, t);
      if (probe.y <= 0.02 || this.isPointInsideCollider(probe)) {
        return {
          distance: t,
          hitPoint: probe.clone(),
          hitWorld: true,
        };
      }
    }

    return {
      distance: maxDist,
      hitPoint: origin.clone().addScaledVector(dir, maxDist),
      hitWorld: false,
    };
  }

  public hasLineOfSight(from: THREE.Vector3, to: THREE.Vector3, eyeHeight = 1.45): boolean {
    const start = new THREE.Vector3(from.x, from.y + eyeHeight, from.z);
    const end = new THREE.Vector3(to.x, to.y + eyeHeight, to.z);
    const dir = new THREE.Vector3().subVectors(end, start);
    const dist = dir.length();
    if (dist < 0.5) return true;
    dir.divideScalar(dist);

    const stepSize = 1.2;
    const steps = Math.floor(dist / stepSize);
    const probe = new THREE.Vector3();
    for (let s = 1; s < steps; s++) {
      probe.copy(start).addScaledVector(dir, s * stepSize);
      if (this.isPointInsideCollider(probe)) return false;
    }
    return true;
  }

  private isPointInsideCollider(p: THREE.Vector3): boolean {
    const list = this.colliderGrid.get(
      this.cellKey(Math.floor(p.x / this.cellSize), Math.floor(p.z / this.cellSize))
    );
    if (!list) return false;

    for (let i = 0; i < list.length; i++) {
      const c = list[i];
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
