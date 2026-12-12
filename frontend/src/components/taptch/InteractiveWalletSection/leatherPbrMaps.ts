import * as THREE from 'three';

export interface LeatherPbrMaps {
  albedoMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates fine, supple full-grain Nappa leather PBR maps without harsh per-pixel noise.
 */
export function createLeatherPbrMaps(size = 512): LeatherPbrMaps {
  const height = new Float32Array(size * size);
  height.fill(0.5);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Soft overlapping organic leather pebbles
  for (let i = 0; i < 3600; i++) {
    const cx = Math.floor(rand() * size);
    const cy = Math.floor(rand() * size);
    const radius = 2.2 + rand() * 3.0;
    const peak = 0.08 + rand() * 0.14;
    const rCeil = Math.ceil(radius);
    for (let dy = -rCeil; dy <= rCeil; dy++) {
      for (let dx = -rCeil; dx <= rCeil; dx++) {
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= radius) {
          const px = (cx + dx + size) % size;
          const py = (cy + dy + size) % size;
          const falloff = Math.cos((dist / radius) * (Math.PI * 0.5));
          height[py * size + px] = Math.min(1, height[py * size + px] + peak * falloff * falloff);
        }
      }
    }
  }

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const strength = 0.85;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const pIdx = idx * 4;
      const h = height[idx];

      // Deep midnight navy leather (#080E19 -> #0D1524) matching Taptch hero navy
      aImg.data[pIdx] = Math.floor(8 + h * 5);
      aImg.data[pIdx + 1] = Math.floor(14 + h * 7);
      aImg.data[pIdx + 2] = Math.floor(25 + h * 11);
      aImg.data[pIdx + 3] = 255;

      const hL = height[y * size + ((x - 1 + size) % size)];
      const hR = height[y * size + ((x + 1) % size)];
      const hU = height[((y - 1 + size) % size) * size + x];
      const hD = height[((y + 1) % size) * size + x];

      let nx = (hL - hR) * strength;
      let ny = (hU - hD) * strength;
      let nz = 1.0;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx /= len;
      ny /= len;
      nz /= len;

      nImg.data[pIdx] = Math.floor((nx * 0.5 + 0.5) * 255);
      nImg.data[pIdx + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
      nImg.data[pIdx + 2] = Math.floor((nz * 0.5 + 0.5) * 255);
      nImg.data[pIdx + 3] = 255;

      // Satin-matte luxury leather roughness (0.52 - 0.72)
      const rough = Math.floor((0.72 - h * 0.2) * 255);
      rImg.data[pIdx] = rough;
      rImg.data[pIdx + 1] = rough;
      rImg.data[pIdx + 2] = rough;
      rImg.data[pIdx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.RepeatWrapping;
  albedoMap.repeat.set(3, 3);

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(3, 3);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);

  return {
    albedoMap,
    normalMap,
    roughnessMap,
    dispose: () => {
      albedoMap.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates a realistic Taptch card face texture when an external product image is unavailable.
 */
export function createFallbackCardTexture(
  label: string,
  material: 'PVC' | 'Metal',
  finish: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 404;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const fin = finish.toLowerCase();
    let bg = '#15181E';
    let fg = '#F8FAFC';

    if (fin.includes('white')) {
      bg = '#F4F5F7';
      fg = '#1E293B';
    } else if (fin.includes('silver')) {
      bg = '#CBD2DA';
      fg = '#1E293B';
    } else if (fin.includes('gold') && !fin.includes('rose')) {
      bg = '#D4B675';
      fg = '#1F1A10';
    } else if (fin.includes('rose')) {
      bg = '#C9968A';
      fg = '#231614';
    }

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 640, 404);

    const grad = ctx.createLinearGradient(0, 0, 640, 404);
    grad.addColorStop(0, 'rgba(255,255,255,0.16)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 404);

    // Top exposed strip: TAPTCH + Finish + NFC waves
    ctx.fillStyle = fg;
    ctx.font = '600 30px Inter, system-ui, sans-serif';
    ctx.fillText('TAPTCH', 38, 60);

    ctx.font = '500 18px Inter, system-ui, sans-serif';
    ctx.globalAlpha = 0.72;
    ctx.fillText(finish.toUpperCase(), 176, 58);
    ctx.globalAlpha = 1;

    // Contactless waves icon on top-right
    ctx.strokeStyle = fg;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let r = 8; r <= 20; r += 6) {
      ctx.beginPath();
      ctx.arc(578, 50, r, -0.65, 0.65);
      ctx.stroke();
    }

    ctx.font = '500 16px Inter, system-ui, sans-serif';
    ctx.globalAlpha = 0.78;
    ctx.fillText(`${material.toUpperCase()} · ${label}`, 38, 356);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
