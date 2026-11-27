import * as THREE from 'three';

export interface CityTextureSet {
  asphaltRoad: THREE.CanvasTexture;
  parkGrass: THREE.CanvasTexture;
  windowFacade: THREE.CanvasTexture;
  windowFacadeLit: THREE.CanvasTexture;
  makeSignTexture: (title: string, subtitle: string, bgHex: string, textHex?: string) => THREE.CanvasTexture;
  dispose: () => void;
}

function makeAsphaltCanvas(): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#47464b';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % size;
    const y = (i * 139) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(20,20,24,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }
  return c;
}

function makeParkGrassCanvas(): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#78a560';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const x = (i * 59) % size;
    const y = (i * 101) % size;
    const r = 6 + (i % 10);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(136, 182, 102, 0.25)' : 'rgba(90, 134, 70, 0.2)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function makeWindowGridCanvas(lit: boolean): HTMLCanvasElement {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = lit ? '#ffe6a3' : '#6f8ea6';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#3a2b22';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, size - 6, size - 6);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();
  return c;
}

export function createCityTextures(maxAnisotropy: number): CityTextureSet {
  const tracked: THREE.CanvasTexture[] = [];

  const finalize = (canvas: HTMLCanvasElement, rx = 1, ry = 1) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    tracked.push(tex);
    return tex;
  };

  const asphaltRoad = finalize(makeAsphaltCanvas(), 12, 2);
  const parkGrass = finalize(makeParkGrassCanvas(), 6, 5);
  const windowFacade = finalize(makeWindowGridCanvas(false), 1, 1);
  const windowFacadeLit = finalize(makeWindowGridCanvas(true), 1, 1);

  const makeSignTexture = (
    title: string,
    subtitle: string,
    bgHex: string,
    textHex = '#fff8f2'
  ): THREE.CanvasTexture => {
    const w = 512;
    const h = 160;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,248,242,0.55)';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    ctx.fillStyle = textHex;
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px "Quicksand", sans-serif';
    ctx.fillText(title, w / 2, 74, w - 44);

    ctx.font = '600 24px "Be Vietnam Pro", sans-serif';
    ctx.fillStyle = 'rgba(255,248,242,0.88)';
    ctx.fillText(subtitle, w / 2, 118, w - 44);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    tracked.push(tex);
    return tex;
  };

  return {
    asphaltRoad,
    parkGrass,
    windowFacade,
    windowFacadeLit,
    makeSignTexture,
    dispose: () => {
      tracked.forEach((t) => t.dispose());
    },
  };
}
