import * as THREE from 'three';
import type { VariantTheme } from '../../types/cardDesign';

export interface ProceduralMaterialConfig {
  id: string;
  material: 'metal' | 'pvc';
  surface: VariantTheme['surface'];
  baseColor: string;
  edgeColor: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  envMapIntensity: number;
  brushIntensity: number;
  bumpScale: number;
  anisotropy: number;
  isLightSurface: boolean;
}

const PROCEDURAL_MATERIAL_CONFIGS: Record<string, ProceduralMaterialConfig> = {
  'metal-silver': {
    id: 'metal-silver',
    material: 'metal',
    surface: 'silver',
    baseColor: '#C5CAD2',
    edgeColor: '#DCE0E6',
    metalness: 0.12,
    roughness: 0.78,
    clearcoat: 0,
    clearcoatRoughness: 1,
    envMapIntensity: 0,
    brushIntensity: 0.035,
    bumpScale: 0.0007,
    anisotropy: 0,
    isLightSurface: true,
  },
  'metal-gold': {
    id: 'metal-gold',
    material: 'metal',
    surface: 'gold',
    baseColor: '#C29D48',
    edgeColor: '#D6B668',
    metalness: 0.12,
    roughness: 0.78,
    clearcoat: 0,
    clearcoatRoughness: 1,
    envMapIntensity: 0,
    brushIntensity: 0.035,
    bumpScale: 0.0007,
    anisotropy: 0,
    isLightSurface: false,
  },
  'metal-rose-gold': {
    id: 'metal-rose-gold',
    material: 'metal',
    surface: 'rose-gold',
    baseColor: '#B87A66',
    edgeColor: '#CE937F',
    metalness: 0.12,
    roughness: 0.78,
    clearcoat: 0,
    clearcoatRoughness: 1,
    envMapIntensity: 0,
    brushIntensity: 0.035,
    bumpScale: 0.0007,
    anisotropy: 0,
    isLightSurface: false,
  },
  'metal-black': {
    id: 'metal-black',
    material: 'metal',
    surface: 'black',
    baseColor: '#111317',
    edgeColor: '#2A2E37',
    metalness: 0.1,
    roughness: 0.78,
    clearcoat: 0,
    clearcoatRoughness: 1,
    envMapIntensity: 0,
    brushIntensity: 0.035,
    bumpScale: 0.0007,
    anisotropy: 0,
    isLightSurface: false,
  },
  'metal-white': {
    id: 'metal-white',
    material: 'metal',
    surface: 'white',
    baseColor: '#EAECEF',
    edgeColor: '#F6F7F9',
    metalness: 0.08,
    roughness: 0.8,
    clearcoat: 0,
    clearcoatRoughness: 1,
    envMapIntensity: 0,
    brushIntensity: 0.028,
    bumpScale: 0.0005,
    anisotropy: 0,
    isLightSurface: true,
  },
  'pvc-black': {
    id: 'pvc-black',
    material: 'pvc',
    surface: 'black',
    baseColor: '#0D0E12',
    edgeColor: '#1E2026',
    metalness: 0.02,
    roughness: 0.88,
    clearcoat: 0,
    clearcoatRoughness: 1,
    envMapIntensity: 0,
    brushIntensity: 0.012,
    bumpScale: 0.0003,
    anisotropy: 0,
    isLightSurface: false,
  },
  'pvc-white': {
    id: 'pvc-white',
    material: 'pvc',
    surface: 'white',
    baseColor: '#F5F5F3',
    edgeColor: '#FFFFFF',
    metalness: 0.02,
    roughness: 0.88,
    clearcoat: 0,
    clearcoatRoughness: 1,
    envMapIntensity: 0,
    brushIntensity: 0.01,
    bumpScale: 0.0002,
    anisotropy: 0,
    isLightSurface: true,
  },
};

export function resolveProceduralMaterial(theme?: VariantTheme | null): ProceduralMaterialConfig {
  if (!theme) return PROCEDURAL_MATERIAL_CONFIGS['pvc-black'];
  const mat = theme.material === 'metal' ? 'metal' : 'pvc';
  const key = `${mat}-${theme.surface}`;
  if (PROCEDURAL_MATERIAL_CONFIGS[key]) {
    return PROCEDURAL_MATERIAL_CONFIGS[key];
  }
  if (mat === 'metal') {
    return {
      ...PROCEDURAL_MATERIAL_CONFIGS['metal-black'],
      baseColor: theme.background || '#1B1E24',
    };
  }
  return {
    ...PROCEDURAL_MATERIAL_CONFIGS[theme.surface === 'white' ? 'pvc-white' : 'pvc-black'],
    baseColor: theme.background || '#14161B',
  };
}

export interface BrushedMetalMaps {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates procedural directional brushed-metal / matte-PVC PBR maps
 * (color variation, roughness streaks, and micro-groove bump map) without static images.
 */
export function createProceduralSurfaceMaps(config: ProceduralMaterialConfig): BrushedMetalMaps {
  const width = 1024;
  const height = 640;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const colorCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const roughCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d')!;

  // Base fills
  colorCtx.fillStyle = config.baseColor;
  colorCtx.fillRect(0, 0, width, height);

  const baseRoughVal = Math.round(config.roughness * 255);
  roughCtx.fillStyle = `rgb(${baseRoughVal},${baseRoughVal},${baseRoughVal})`;
  roughCtx.fillRect(0, 0, width, height);

  bumpCtx.fillStyle = 'rgb(128,128,128)';
  bumpCtx.fillRect(0, 0, width, height);

  // Deterministic pseudo-random generator so texture is consistent without flicker
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Ultra-fine directional brushed-metal micro-grain (subtle, never striped)
  const lineCount = config.material === 'metal' ? 1800 : 350;
  for (let i = 0; i < lineCount; i++) {
    const y = rand() * height;
    const x = rand() * width * 0.5;
    const len = width * (0.25 + rand() * 0.6);
    const bright = rand() > 0.5;
    const alpha = (0.012 + rand() * 0.028) * (config.brushIntensity / 0.045);

    colorCtx.strokeStyle = bright
      ? `rgba(255,255,255,${Math.min(0.048, alpha)})`
      : `rgba(0,0,0,${Math.min(0.042, alpha * 0.85)})`;
    colorCtx.lineWidth = 0.45 + rand() * 0.35;
    colorCtx.beginPath();
    colorCtx.moveTo(x - width * 0.1, y);
    colorCtx.lineTo(x + len, y);
    colorCtx.stroke();

    const rDelta = Math.round((rand() - 0.5) * 18 * (config.material === 'metal' ? 1 : 0.3));
    const rVal = Math.max(24, Math.min(235, baseRoughVal + rDelta));
    roughCtx.strokeStyle = `rgba(${rVal},${rVal},${rVal},0.22)`;
    roughCtx.lineWidth = 0.6;
    roughCtx.beginPath();
    roughCtx.moveTo(0, y);
    roughCtx.lineTo(width, y);
    roughCtx.stroke();

    const bVal = bright ? 136 : 120;
    bumpCtx.strokeStyle = `rgba(${bVal},${bVal},${bVal},${Math.min(0.14, alpha * 2.2)})`;
    bumpCtx.lineWidth = 0.5;
    bumpCtx.beginPath();
    bumpCtx.moveTo(x - width * 0.1, y);
    bumpCtx.lineTo(x + len, y);
    bumpCtx.stroke();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;

  return {
    colorMap,
    roughnessMap,
    bumpMap,
    dispose: () => {
      colorMap.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}
