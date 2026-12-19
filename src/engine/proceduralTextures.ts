import * as THREE from 'three';

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function createRoadTexture(
  roadTint: string,
  curbA: string,
  curbB: string,
  isTech: boolean,
  anisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base dark asphalt for clear contrast against terrain
  ctx.fillStyle = roadTint;
  ctx.fillRect(0, 0, w, h);

  // Subtle asphalt grain
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const v = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
    ctx.fillStyle = v;
    ctx.fillRect(x, y, 2, 2);
  }

  // Racing line subtle dark tire grooves
  const gradL = ctx.createLinearGradient(w * 0.2, 0, w * 0.42, 0);
  gradL.addColorStop(0, 'rgba(0,0,0,0)');
  gradL.addColorStop(0.5, 'rgba(0,0,0,0.22)');
  gradL.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradL;
  ctx.fillRect(w * 0.2, 0, w * 0.22, h);

  const gradR = ctx.createLinearGradient(w * 0.58, 0, w * 0.8, 0);
  gradR.addColorStop(0, 'rgba(0,0,0,0)');
  gradR.addColorStop(0.5, 'rgba(0,0,0,0.22)');
  gradR.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradR;
  ctx.fillRect(w * 0.58, 0, w * 0.22, h);

  // Bold curb rumble strips on outer 8% left and right
  const curbW = Math.round(w * 0.08);
  const segCount = 4;
  const segH = h / segCount;
  for (let i = 0; i < segCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? curbA : curbB;
    ctx.fillRect(0, i * segH, curbW, segH);
    ctx.fillRect(w - curbW, i * segH, curbW, segH);
  }

  // Crisp wide edge boundary lines
  ctx.fillStyle = isTech ? '#22D3EE' : '#FFFFFF';
  ctx.fillRect(curbW + 3, 0, 12, h);
  ctx.fillRect(w - curbW - 15, 0, 12, h);

  // Bold dashed center line
  ctx.fillStyle = isTech ? '#F59E0B' : '#FACC15';
  const dashH = h / 4;
  ctx.fillRect(w * 0.5 - 6, dashH * 0.15, 12, dashH * 0.62);
  ctx.fillRect(w * 0.5 - 6, dashH * 2.15, 12, dashH * 0.62);

  return finalizeColorTexture(canvas, anisotropy, 1, 1);
}

export function createCheckeredTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cells = 8;
  const cell = size / cells;
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFFFF' : '#0F172A';
      ctx.fillRect(c * cell, r * cell, cell, cell);
    }
  }
  const tex = finalizeColorTexture(canvas, anisotropy, 4, 1);
  return tex;
}

export function createGroundTexture(
  baseColor: string,
  isTech: boolean,
  anisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  if (isTech) {
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.22)';
    ctx.lineWidth = 2;
    const step = 64;
    for (let i = 0; i <= size; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.16)';
    ctx.lineWidth = 1;
    for (let i = 32; i < size; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
    }
  } else {
    // Organic natural texture flecks
    for (let i = 0; i < 3200; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.fillStyle =
        Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(x, y, 4, 4);
    }
  }

  return finalizeColorTexture(canvas, anisotropy, 45, 45);
}

export function createSurfacePatchTexture(
  kind: 'gravel' | 'puddle' | 'mud' | 'slope',
  anisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'gravel') {
    ctx.fillStyle = '#A8A29E';
    ctx.fillRect(0, 0, size, size);
    const tones = ['#78716C', '#D6D3D1', '#57534E', '#E7E5E4'];
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = tones[i % tones.length];
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 1.5 + Math.random() * 3.5;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'puddle') {
    const grad = ctx.createRadialGradient(128, 128, 15, 128, 128, 124);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.85)');
    grad.addColorStop(0.65, 'rgba(14, 165, 233, 0.72)');
    grad.addColorStop(1, 'rgba(125, 211, 252, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    for (let r = 34; r <= 96; r += 26) {
      ctx.beginPath();
      ctx.ellipse(128, 128, r, r * 0.78, 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (kind === 'mud') {
    const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
    grad.addColorStop(0, '#451A03');
    grad.addColorStop(0.75, '#78350F');
    grad.addColorStop(1, 'rgba(120, 53, 15, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(28, 12, 2, 0.35)' : 'rgba(180, 83, 9, 0.28)';
      ctx.beginPath();
      ctx.arc(Math.random() * size, Math.random() * size, 2 + Math.random() * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // slope
    ctx.fillStyle = '#84A98C';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(120, 113, 108, 0.28)' : 'rgba(74, 222, 128, 0.2)';
      ctx.fillRect(Math.random() * size, Math.random() * size, 12, 4);
    }
  }

  return finalizeColorTexture(canvas, anisotropy, 1, 1);
}

export function createNumberDecalTexture(
  carNumber: number,
  bgColor: string,
  accentColor: string,
  anisotropy: number
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(64, 64, 48, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = accentColor;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '900 56px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(carNumber), 64, 68);

  return finalizeColorTexture(canvas, anisotropy, 1, 1);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.65)');
  grad.addColorStop(0.6, 'rgba(2, 6, 23, 0.28)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createSkyGradientTexture(topColor: string, bottomColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, topColor);
  grad.addColorStop(0.65, bottomColor);
  grad.addColorStop(1, bottomColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
