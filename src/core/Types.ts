import * as THREE from 'three';

export interface BoxCollider {
  kind: 'box';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  tag?: string;
}

export interface CylinderCollider {
  kind: 'cylinder';
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
  tag?: string;
}

export type Collider = BoxCollider | CylinderCollider;

export interface GroundSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  elevation: number;
}

export interface LandmarkInfo {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  history: string;
  position: THREE.Vector3;
  discoveryRadius: number;
  interactRadius: number;
  color: string;
  discovered: boolean;
}

export interface DistrictZone {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  priority: number;
}

export interface Interactable {
  id: string;
  label: string;
  position: THREE.Vector3;
  radius: number;
  onInteract: () => void;
}

export type GameState = 'menu' | 'playing' | 'paused';
