import * as THREE from 'three';
import { Textures } from '../assets/ProceduralTextures';
import { CollisionSystem } from '../core/CollisionSystem';
import { createPointedArchWall } from './Charminar';

export class LaadBazaar {
  public readonly group = new THREE.Group();
  public readonly bulbMat = new THREE.MeshStandardMaterial({
    color: '#ffeac2',
    emissive: '#ffb84d',
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });

  constructor(scene: THREE.Scene, collision: CollisionSystem) {
    this.build(collision);
    scene.add(this.group);
  }

  private build(collision: CollisionSystem): void {
    // Runs directly West (-X) from Charminar: x = -30 to -156 along z = 0
    const archMat = new THREE.MeshStandardMaterial({
      map: Textures.getPlasterTexture('#ecd8ba', '#d5b994'),
      roughness: 0.78,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#c87248', roughness: 0.72 });

    // Ceremonial Entrance Arch into Laad Bazaar at x = -32
    const entryArch = createPointedArchWall(16.5, 9.8, 2.0, 9.2, 4.8, 8.2, archMat);
    entryArch.position.set(-32, 0, 0);
    entryArch.rotation.y = Math.PI * 0.5;
    this.group.add(entryArch);

    // Side piers of the Laad Bazaar archway
    for (const dz of [-6.4, 6.4]) {
      collision.addCenteredBox(-32, 4.5, dz, 2.2, 9.5, 3.6, 'laad_entry_pier');
    }

    // Signboard above Laad Bazaar entrance
    const signTex = Textures.getSignTexture(
      'LAAD BAZAAR',
      'Historic Choodi & Pearl Market • Est. Qutb Shahi Era',
      '#4a1816'
    );
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 1.7),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5 })
    );
    signBoard.position.set(-30.9, 8.8, 0);
    signBoard.rotation.y = Math.PI * 0.5;
    this.group.add(signBoard);

    // Vibrant Bazaar Shop Blocks on both North (-Z) and South (+Z) sides of the street
    const shopConfigs = [
      { title: 'SHAHI BANGLES', sub: 'Lac & Stone Choodiyan', bg: '#6e1930', color: '#f3d7c3' },
      { title: 'NIZAMI PEARLS', sub: 'Basra & Hyderabadi Moti', bg: '#1e3554', color: '#ede3cf' },
      { title: 'DECCAN ATTAR', sub: 'Pure Oud & Sandalwood', bg: '#1e4a38', color: '#e8d7b7' },
      { title: 'ZARI & BRIDAL', sub: 'Khada Dupatta & Zardozi', bg: '#5a2b16', color: '#f2d9b8' },
      { title: 'MEHMOOD BANGLES', sub: 'Traditional Glass & Lac', bg: '#4e204f', color: '#f0dfd2' },
    ];

    const awningColors = ['#c93b2b', '#e09124', '#1d7569', '#8a2b61', '#285a8f'];
    const bangleColors = ['#e63946', '#ffb703', '#2a9d8f', '#9b5de5', '#f15bb5', '#00bbf9'];

    let xCursor = -44;
    for (let i = 0; i < 6; i++) {
      const shopLen = 17.5;
      const sideConfigs = [
        { zSign: -1, rotY: 0 },
        { zSign: 1, rotY: Math.PI },
      ];

      for (let s = 0; s < sideConfigs.length; s++) {
        const sc = sideConfigs[s];
        const cfg = shopConfigs[(i + s * 2) % shopConfigs.length];
        const wallZ = sc.zSign * 12.2;
        const height = 7.4 + ((i + s) % 2) * 2.2;

        const plasterMat = new THREE.MeshStandardMaterial({
          map: Textures.getPlasterTexture(cfg.color),
          roughness: 0.82,
        });

        // Two-story shop building
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(shopLen - 0.6, height, 8.2), plasterMat);
        bldg.position.set(xCursor, height * 0.5, wallZ);
        bldg.castShadow = true;
        bldg.receiveShadow = true;
        this.group.add(bldg);
        collision.addCenteredBox(xCursor, height * 0.5, wallZ, shopLen - 0.6, height, 8.2, 'laad_shop');

        // Upper-story arched windows & decorative balcony rail
        const balcony = new THREE.Mesh(
          new THREE.BoxGeometry(shopLen - 2.2, 0.25, 1.3),
          trimMat
        );
        balcony.position.set(xCursor, 4.1, wallZ - sc.zSign * 4.6);
        balcony.castShadow = true;
        this.group.add(balcony);

        // Colorful slanted shop awning facing the street
        const awningMat = new THREE.MeshStandardMaterial({
          color: awningColors[(i + s) % awningColors.length],
          roughness: 0.85,
          side: THREE.DoubleSide,
        });
        const awning = new THREE.Mesh(new THREE.BoxGeometry(shopLen - 1.4, 0.14, 3.0), awningMat);
        awning.position.set(xCursor, 3.35, wallZ - sc.zSign * 5.2);
        awning.rotation.x = sc.zSign * 0.26;
        awning.castShadow = true;
        this.group.add(awning);

        // Shop signboard
        const sTex = Textures.getSignTexture(cfg.title, cfg.sub, cfg.bg);
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(5.8, 1.25),
          new THREE.MeshStandardMaterial({ map: sTex, roughness: 0.5 })
        );
        sign.position.set(xCursor, 3.95, wallZ - sc.zSign * 4.16);
        sign.rotation.y = sc.rotY;
        this.group.add(sign);

        // Street-side bangle display stall / counter
        const counterZ = wallZ - sc.zSign * 4.95;
        const counter = new THREE.Mesh(
          new THREE.BoxGeometry(4.2, 0.95, 1.15),
          new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.85 })
        );
        counter.position.set(xCursor - 2.5, 0.48, counterZ);
        counter.castShadow = true;
        this.group.add(counter);
        collision.addCenteredBox(xCursor - 2.5, 0.6, counterZ, 4.2, 1.4, 1.2, 'bazaar_stall');

        // Stacked colorful lac bangle rods on display!
        for (let b = 0; b < 5; b++) {
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.18, 0.055, 6, 14),
            new THREE.MeshStandardMaterial({
              color: bangleColors[(i + b + s) % bangleColors.length],
              roughness: 0.35,
              metalness: 0.35,
            })
          );
          ring.position.set(xCursor - 3.7 + b * 0.6, 1.16, counterZ);
          ring.rotation.y = Math.PI * 0.5;
          this.group.add(ring);
        }
      }

      // Festive overhead fabric canopy banners spanning across Laad Bazaar
      if (i % 2 === 0) {
        const canopyMat = new THREE.MeshStandardMaterial({
          color: awningColors[i % awningColors.length],
          roughness: 0.9,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
        });
        const canopy = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 16), canopyMat);
        canopy.position.set(xCursor, 6.9, 0);
        canopy.rotation.x = Math.PI * 0.5;
        canopy.castShadow = true;
        this.group.add(canopy);

        // Warm festive bazaar string bulbs hanging under canopy
        for (let bz = -6; bz <= 6; bz += 3) {
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), this.bulbMat);
          bulb.position.set(xCursor, 6.55, bz);
          this.group.add(bulb);
        }
      }

      xCursor -= 19;
    }
  }
}
