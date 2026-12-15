import { describe, it, expect } from 'vitest';
import { resolveProceduralMaterial } from '../studio/materials/proceduralCardMaterials';
import { resolveVariantTheme } from '../types/cardDesign';

describe('resolveProceduralMaterial', () => {
  it('maps Silver Metal to non-reflective satin brushed silver parameters', () => {
    const theme = resolveVariantTheme({ material: 'metal', surface: 'silver' })!;
    const mat = resolveProceduralMaterial(theme);
    expect(mat.id).toBe('metal-silver');
    expect(mat.material).toBe('metal');
    expect(mat.envMapIntensity).toBe(0);
    expect(mat.clearcoat).toBe(0);
    expect(mat.brushIntensity).toBeGreaterThan(0.02);
    expect(mat.brushIntensity).toBeLessThan(0.08);
    expect(mat.isLightSurface).toBe(true);
  });

  it('maps Gold Metal and Rose Gold Metal to distinct non-reflective finishes', () => {
    const goldTheme = resolveVariantTheme({ material: 'metal', surface: 'gold' })!;
    const roseTheme = resolveVariantTheme({ material: 'metal', surface: 'rose-gold' })!;
    const goldMat = resolveProceduralMaterial(goldTheme);
    const roseMat = resolveProceduralMaterial(roseTheme);

    expect(goldMat.id).toBe('metal-gold');
    expect(roseMat.id).toBe('metal-rose-gold');
    expect(goldMat.baseColor).not.toBe(roseMat.baseColor);
    expect(goldMat.envMapIntensity).toBe(0);
    expect(roseMat.envMapIntensity).toBe(0);
  });

  it('maps Black Metal and Matte Black PVC to distinct roughness and base colours', () => {
    const blackMetal = resolveProceduralMaterial(
      resolveVariantTheme({ material: 'metal', surface: 'black' })!,
    );
    const blackPvc = resolveProceduralMaterial(
      resolveVariantTheme({ material: 'pvc', surface: 'black' })!,
    );

    expect(blackMetal.id).toBe('metal-black');
    expect(blackPvc.id).toBe('pvc-black');
    expect(blackMetal.metalness).toBeGreaterThan(blackPvc.metalness);
    expect(blackPvc.roughness).toBeGreaterThan(blackMetal.roughness);
  });

  it('maps White Metal and Chalk White PVC properly', () => {
    const whiteMetal = resolveProceduralMaterial({
      id: 'var_metal_white',
      label: 'White Metal',
      material: 'metal',
      surface: 'white',
      background: '#ECEEF2',
      borderColor: '#D1D5DB',
      primaryText: '#111827',
      secondaryText: '#4B5563',
      accent: '#111827',
      qrColor: '#111827',
      defaultFoil: 'dark',
    });
    const whitePvc = resolveProceduralMaterial(
      resolveVariantTheme({ material: 'pvc', surface: 'white' })!,
    );

    expect(whiteMetal.id).toBe('metal-white');
    expect(whitePvc.id).toBe('pvc-white');
    expect(whiteMetal.metalness).toBeGreaterThan(whitePvc.metalness);
  });
});
