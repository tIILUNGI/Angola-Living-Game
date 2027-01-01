import { describe, expect, it } from 'vitest';
import { DataTexture, SRGBColorSpace } from 'three';
import { MaterialLibrary } from '../../src/environment/materials/MaterialLibrary';
import { ALL_MATERIAL_KEYS } from '../../src/environment/materials/MaterialKeys';

describe('MaterialLibrary', () => {
  it('returns the same shared material for repeated lookups', () => {
    const library = new MaterialLibrary();
    const first = library.get('asphalt');
    const second = library.get('asphalt');
    expect(first).toBe(second);
    expect(library.materialCount).toBe(1);
    expect(library.registeredMaterialCount).toBe(1);
    library.dispose();
  });

  it('creates every declared palette material with coherent physical values', () => {
    const library = new MaterialLibrary();
    library.preloadAll();
    expect(library.materialCount).toBe(ALL_MATERIAL_KEYS.length);
    expect(library.registeredMaterialCount).toBe(ALL_MATERIAL_KEYS.length);
    for (const key of ALL_MATERIAL_KEYS) {
      const material = library.get(key);
      expect(material.name, key).toBe(key);
      expect(Number.isFinite(material.roughness), key).toBe(true);
      expect(material.roughness, key).toBeGreaterThanOrEqual(0);
      expect(material.roughness, key).toBeLessThanOrEqual(1);
      expect(material.metalness, key).toBeGreaterThanOrEqual(0);
      expect(material.metalness, key).toBeLessThanOrEqual(1);
      // No artificial chrome: even glazing, water and galvanised metal stay rough/matte.
      expect(material.roughness, key).toBeGreaterThanOrEqual(0.12);
      expect(material.metalness, key).toBeLessThanOrEqual(0.55);
    }
    // Glossy exceptions are limited to water and glazing.
    const glossiest = ALL_MATERIAL_KEYS.map((key) => ({ key, roughness: library.get(key).roughness })).sort(
      (a, b) => a.roughness - b.roughness,
    );
    expect(glossiest.slice(0, 4).map((entry) => entry.key).sort()).toEqual(
      ['glass', 'glass-light', 'water', 'solar-panel'].sort(),
    );
    // Matte masonry walls.
    expect(library.get('plaster-cream').roughness).toBeGreaterThan(0.85);
    expect(library.get('asphalt').roughness).toBeGreaterThan(0.85);
    // Glazing is the smoothest surface but still not a mirror.
    expect(library.get('glass').roughness).toBeLessThan(library.get('plaster-cream').roughness);
    library.dispose();
  });

  it('shares one procedural texture per pattern across materials and keeps it sRGB', () => {
    const library = new MaterialLibrary(2);
    library.preloadAll();
    const plasterKeys = ALL_MATERIAL_KEYS.filter((key) => key.startsWith('plaster-'));
    const maps = new Set(plasterKeys.map((key) => library.get(key).map));
    expect(maps.size).toBeLessThanOrEqual(1);
    const asphalt = library.get('asphalt').map as DataTexture;
    expect(asphalt).toBeInstanceOf(DataTexture);
    expect(asphalt.colorSpace).toBe(SRGBColorSpace);
    expect(asphalt.image.width).toBeLessThanOrEqual(256);
    expect(asphalt.image.height).toBeLessThanOrEqual(256);
    expect(asphalt.anisotropy).toBe(2);
    expect(library.patternTextureCount).toBe(library.registeredTextureCount);
    // 65 materials share 21 procedural patterns.
    expect(library.patternTextureCount).toBeLessThan(ALL_MATERIAL_KEYS.length);
    // Metals and frames share the 'metal' pattern instead of owning a texture each.
    expect(library.get('metal-dark').map).toBe(library.get('frame-aluminium').map);
    library.dispose();
  });

  it('caches sign materials by text and colours and marks them registered', () => {
    const library = new MaterialLibrary();
    const a = library.getSignMaterial('MERCEARIA KIAXI', { background: '#1f4d3a', foreground: '#fff4dc' });
    const b = library.getSignMaterial('MERCEARIA KIAXI', { background: '#1f4d3a', foreground: '#fff4dc' });
    const c = library.getSignMaterial('PADARIA MUXIMA', { background: '#7a2e1c' });
    expect(a).toBe(b);
    expect(c).not.toBe(a);
    expect(library.signTextureCount).toBe(2);
    expect(library.materialCount).toBe(2);
    expect(library.registeredMaterialCount).toBe(2);
    expect(library.registeredTextureCount).toBe(2);
    expect(a.map).not.toBeNull();
    expect(a.emissiveIntensity).toBeGreaterThan(0);
    library.dispose();
  });

  it('updates anisotropy on all live textures when the quality preset changes', () => {
    const library = new MaterialLibrary(1);
    library.get('asphalt');
    library.get('sidewalk');
    library.getSignMaterial('CAFÉ SEMBA', { background: '#3a2418' });
    library.setAnisotropy(4);
    expect(library.get('asphalt').map?.anisotropy).toBe(4);
    expect(library.get('sidewalk').map?.anisotropy).toBe(4);
    const signAnisotropy = library.getSignMaterial('CAFÉ SEMBA', { background: '#3a2418' }).map?.anisotropy;
    expect(signAnisotropy).toBe(4);
    library.setAnisotropy(0);
    expect(library.get('asphalt').map?.anisotropy).toBe(1);
    library.dispose();
  });

  it('disposes materials and textures and is idempotent', () => {
    const library = new MaterialLibrary();
    const material = library.get('asphalt');
    const texture = material.map as DataTexture;
    let materialDisposed = 0;
    let textureDisposed = 0;
    material.addEventListener('dispose', () => {
      materialDisposed += 1;
    });
    texture.addEventListener('dispose', () => {
      textureDisposed += 1;
    });
    library.dispose();
    expect(materialDisposed).toBe(1);
    expect(textureDisposed).toBe(1);
    expect(library.disposedState).toBe(true);
    expect(library.materialCount).toBe(0);
    expect(library.registeredTextureCount).toBe(0);
    library.dispose();
    expect(materialDisposed).toBe(1);
    expect(textureDisposed).toBe(1);
  });
});
