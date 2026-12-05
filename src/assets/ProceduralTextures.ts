import * as THREE from 'three';

function hash2d(seed: number): number {
  let x = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

class TextureRegistry {
  private cache = new Map<string, THREE.CanvasTexture>();

  public getPlasterTexture(baseColor: string, accentColor = '#dfd3be'): THREE.CanvasTexture {
    const key = `plaster_${baseColor}_${accentColor}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 256, 256);

    // Organic lime-plaster grain & weathering
    for (let i = 0; i < 1600; i++) {
      const x = Math.floor(hash2d(i * 2 + 1) * 256);
      const y = Math.floor(hash2d(i * 2 + 2) * 256);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(60,40,20,0.035)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle horizontal stone/lime band
    ctx.fillStyle = accentColor;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(0, 124, 256, 8);
    ctx.fillRect(0, 244, 256, 12);
    ctx.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(key, tex);
    return tex;
  }

  public getCobbleTexture(baseHex = '#b9aa95', groutHex = '#8d7f6c'): THREE.CanvasTexture {
    const key = `cobble_${baseHex}_${groutHex}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = groutHex;
    ctx.fillRect(0, 0, 256, 256);

    const rows = 8;
    const cols = 4;
    const h = 256 / rows;
    const w = 256 / cols;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (w * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * w + offset + 2;
        const y = r * h + 2;
        ctx.fillStyle = baseHex;
        ctx.fillRect(x, y, w - 4, h - 4);
        ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(x + 2, y + 2, w - 8, h - 8);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 8);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(key, tex);
    return tex;
  }

  public getAsphaltTexture(): THREE.CanvasTexture {
    const key = 'asphalt';
    const existing = this.cache.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#383a3e';
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 2400; i++) {
      const x = Math.floor(hash2d(i * 3 + 7001) * 256);
      const y = Math.floor(hash2d(i * 3 + 7002) * 256);
      ctx.fillStyle = i % 3 === 0 ? '#46484d' : '#2d2f33';
      ctx.fillRect(x, y, 2, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 16);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(key, tex);
    return tex;
  }

  public getSignTexture(title: string, subtitle: string, bgColor: string, textColor = '#fff7e0'): THREE.CanvasTexture {
    const key = `sign_${title}_${subtitle}_${bgColor}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 512, 128);

    ctx.strokeStyle = '#e6b85c';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 116);

    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText(title, 256, 58);

    ctx.fillStyle = '#f5d896';
    ctx.font = '600 20px sans-serif';
    ctx.fillText(subtitle, 256, 94);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(key, tex);
    return tex;
  }

  public getShutterTexture(color = '#435e54'): THREE.CanvasTexture {
    const key = `shutter_${color}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 128, 128);

    // Horizontal metallic shutter ribs
    for (let y = 0; y < 128; y += 8) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, y, 128, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(0, y + 2, 128, 1);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(key, tex);
    return tex;
  }

  public getWindowGridTexture(frameHex = '#2a3846', paneHex = '#59829c'): THREE.CanvasTexture {
    const key = `win_${frameHex}_${paneHex}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = frameHex;
    ctx.fillRect(0, 0, 256, 256);

    const cols = 4;
    const rows = 4;
    const cw = 256 / cols;
    const rh = 256 / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw + 6;
        const y = r * rh + 8;
        const lit = ((r * 7 + c * 13) % 5) === 0;
        ctx.fillStyle = lit ? '#e9d399' : paneHex;
        ctx.fillRect(x, y, cw - 12, rh - 16);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(x + 2, y + 2, (cw - 16) * 0.45, rh - 20);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(key, tex);
    return tex;
  }

  public getHighwaySignTexture(line1: string, line2: string): THREE.CanvasTexture {
    const key = `hwy_${line1}_${line2}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#0f5c3e';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 116);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(line1, 256, 54);

    ctx.fillStyle = '#ffd966';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText(line2, 256, 94);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(key, tex);
    return tex;
  }
}

export const Textures = new TextureRegistry();
