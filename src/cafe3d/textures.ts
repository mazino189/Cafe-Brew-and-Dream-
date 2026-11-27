import * as THREE from 'three';

export interface CafeTextureSet {
  floorTile: THREE.CanvasTexture;
  woodGrain: THREE.CanvasTexture;
  darkWood: THREE.CanvasTexture;
  plasterWall: THREE.CanvasTexture;
  sidewalkBrick: THREE.CanvasTexture;
  chalkboardMenu: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates Vietnamese patterned encaustic cement tiles ("gạch bông phố cổ")
 */
function createVietnameseTileCanvas(): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#efe3d0';
  ctx.fillRect(0, 0, size, size);

  const half = size / 2;
  for (let gx = 0; gx < 2; gx++) {
    for (let gy = 0; gy < 2; gy++) {
      const ox = gx * half;
      const oy = gy * half;
      ctx.save();
      ctx.translate(ox + half / 2, oy + half / 2);

      // Subtle grout border
      ctx.strokeStyle = '#d3c2aa';
      ctx.lineWidth = 3;
      ctx.strokeRect(-half / 2 + 1.5, -half / 2 + 1.5, half - 3, half - 3);

      // Traditional four-petal floral diamond motif in muted olive & coffee ochre
      ctx.fillStyle = (gx + gy) % 2 === 0 ? '#d8c5a8' : '#e4d5bc';
      ctx.beginPath();
      ctx.moveTo(0, -half * 0.42);
      ctx.lineTo(half * 0.42, 0);
      ctx.lineTo(0, half * 0.42);
      ctx.lineTo(-half * 0.42, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#6f8564';
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.beginPath();
        ctx.ellipse(0, -half * 0.22, 8, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = '#8b5a36';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f4ead8';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }
  return canvas;
}

function createWoodCanvas(baseHex: string, streakHex: string, plankLines = true): HTMLCanvasElement {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle wood fiber streaks
  ctx.strokeStyle = streakHex;
  for (let i = 0; i < 65; i++) {
    ctx.globalAlpha = 0.12 + (i % 5) * 0.03;
    ctx.lineWidth = 1 + (i % 3);
    const y = (i / 65) * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.3, y + Math.sin(i) * 4, w * 0.7, y - Math.cos(i) * 4, w, y);
    ctx.stroke();
  }

  if (plankLines) {
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = '#2b160c';
    ctx.lineWidth = 2;
    for (let p = 1; p < 4; p++) {
      const py = (p * h) / 4;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  return canvas;
}

function createPlasterWallCanvas(): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f4e6cf';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const x = (i * 53) % size;
    const y = (i * 97) % size;
    const r = 8 + (i % 18);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(218, 194, 158, 0.16)' : 'rgba(255, 250, 240, 0.18)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

function createSidewalkBrickCanvas(): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#b9a892';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const bh = size / rows;
  const bw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw / 2);
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + offset;
      const y = r * bh;
      const shade = ((r * 7 + c * 13) & 3) * 6;
      ctx.fillStyle = `rgb(${194 - shade}, ${176 - shade}, ${152 - shade})`;
      ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    }
  }
  return canvas;
}

function createChalkboardCanvas(): HTMLCanvasElement {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#25211e';
  ctx.fillRect(0, 0, w, h);

  // Subtle chalk dust frame
  ctx.strokeStyle = '#e6d3b3';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  ctx.fillStyle = '#f3d285';
  ctx.font = 'bold 34px "Quicksand", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BREW & DREAM', w / 2, 58);

  ctx.fillStyle = '#f7efe3';
  ctx.font = '600 18px "Be Vietnam Pro", sans-serif';
  ctx.fillText('— CÀ PHÊ PHỐ CỔ —', w / 2, 86);

  ctx.textAlign = 'left';
  ctx.font = '500 20px "Be Vietnam Pro", sans-serif';
  const items = [
    ['Cà phê sữa đá', '25k'],
    ['Bạc xỉu ba tầng', '28k'],
    ['Cà phê trứng HN', '35k'],
    ['Trà đào cam sả', '30k'],
  ];

  items.forEach(([name, price], i) => {
    const y = 128 + i * 28;
    ctx.fillStyle = '#f7efe3';
    ctx.fillText(name, 42, y);
    ctx.fillStyle = '#e9b08c';
    ctx.textAlign = 'right';
    ctx.fillText(price, w - 42, y);
    ctx.textAlign = 'left';
  });

  return canvas;
}

function createContactShadowCanvas(): HTMLCanvasElement {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(34, 18, 10, 0.45)');
  grad.addColorStop(0.6, 'rgba(34, 18, 10, 0.16)');
  grad.addColorStop(1, 'rgba(34, 18, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

export function createCafeTextures(maxAnisotropy: number): CafeTextureSet {
  const floorTile = finalizeTexture(createVietnameseTileCanvas(), maxAnisotropy, 5, 4, true);
  const woodGrain = finalizeTexture(createWoodCanvas('#8b5936', '#563118', true), maxAnisotropy, 2, 2, true);
  const darkWood = finalizeTexture(createWoodCanvas('#5a351c', '#351c0c', false), maxAnisotropy, 2, 1, true);
  const plasterWall = finalizeTexture(createPlasterWallCanvas(), maxAnisotropy, 3, 2, true);
  const sidewalkBrick = finalizeTexture(createSidewalkBrickCanvas(), maxAnisotropy, 6, 4, true);
  const chalkboardMenu = finalizeTexture(createChalkboardCanvas(), maxAnisotropy, 1, 1, true);
  chalkboardMenu.wrapS = THREE.ClampToEdgeWrapping;
  chalkboardMenu.wrapT = THREE.ClampToEdgeWrapping;

  const contactShadow = new THREE.CanvasTexture(createContactShadowCanvas());
  contactShadow.needsUpdate = true;

  return {
    floorTile,
    woodGrain,
    darkWood,
    plasterWall,
    sidewalkBrick,
    chalkboardMenu,
    contactShadow,
    dispose: () => {
      floorTile.dispose();
      woodGrain.dispose();
      darkWood.dispose();
      plasterWall.dispose();
      sidewalkBrick.dispose();
      chalkboardMenu.dispose();
      contactShadow.dispose();
    },
  };
}
