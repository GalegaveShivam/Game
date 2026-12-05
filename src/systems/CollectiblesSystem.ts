import * as THREE from 'three';

interface PearlCollectible {
  id: string;
  label: string;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  collected: boolean;
}

export class CollectiblesSystem {
  public readonly group = new THREE.Group();
  public readonly pearls: PearlCollectible[] = [];

  constructor(scene: THREE.Scene) {
    const spots: Array<[string, string, number, number, number]> = [
      ['pearl_balcony', 'Charminar Balcony Pearl', 4.5, 16.7, 11.1],
      ['pearl_mecca', 'Mecca Masjid Pearl', -82, 1.0, 64],
      ['pearl_gulzar', 'Gulzar Houz Pearl', 0, 1.0, -150],
      ['pearl_chowmahalla', 'Chowmahalla Palace Pearl', -208, 1.0, 0],
      ['pearl_laad', 'Laad Bazaar Secret Pearl', -112, 0.9, -6.5],
      ['pearl_sardar', 'Sardar Mahal Pearl', 96, 0.9, 6.5],
      ['pearl_musi', 'Musi Nayapul Pearl', 8, 1.1, -345],
      ['pearl_tankbund', 'Tank Bund Pearl', -258, 1.1, -935],
      ['pearl_ameerpet', 'Ameerpet Metro Pearl', -620, 1.0, -1280],
      ['pearl_miyapur', 'Miyapur Terminal Pearl', -1400, 1.0, -2120],
    ];

    const pearlMat = new THREE.MeshStandardMaterial({
      color: '#fff8eb',
      emissive: '#f5d47a',
      emissiveIntensity: 0.7,
      roughness: 0.15,
      metalness: 0.4,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ffd966',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });

    for (const [id, label, x, y, z] of spots) {
      const g = new THREE.Group();
      g.position.set(x, y, z);

      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), pearlMat);
      orb.castShadow = true;
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.82, 18), ringMat);
      halo.rotation.x = -Math.PI * 0.5;
      halo.position.y = -0.45;
      g.add(orb, halo);

      this.group.add(g);
      this.pearls.push({
        id,
        label,
        mesh: g,
        pos: new THREE.Vector3(x, y, z),
        collected: false,
      });
    }

    scene.add(this.group);
  }

  public getCollectedCount(): number {
    return this.pearls.filter((p) => p.collected).length;
  }

  public update(
    elapsed: number,
    playerPos: THREE.Vector3,
    onCollect: (label: string, reward: number) => void
  ): void {
    for (const p of this.pearls) {
      if (p.collected) continue;
      p.mesh.rotation.y = elapsed * 2.0;
      p.mesh.position.y = p.pos.y + Math.sin(elapsed * 3.0 + p.pos.x) * 0.16;

      const dy = Math.abs(playerPos.y + 0.8 - p.pos.y);
      const dist = Math.hypot(playerPos.x - p.pos.x, playerPos.z - p.pos.z);
      if (dy < 2.5 && dist < 2.2) {
        p.collected = true;
        p.mesh.visible = false;
        onCollect(p.label, 100);
      }
    }
  }
}
