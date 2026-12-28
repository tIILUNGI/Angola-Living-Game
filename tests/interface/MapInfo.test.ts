import { describe, expect, it } from 'vitest';
import { formatMapNavigationInfo, ELEVATED_NAVIGATION_NOTICE } from '../../src/interface/map/MapInfo';

describe('formatMapNavigationInfo', () => {
  it('reports elevated terrace clearly and does not pretend route exists', () => {
    const text = formatMapNavigationInfo({
      elevated: true,
      destination: null,
      status: 'idle',
      playerX: 0,
      playerZ: 0,
    });
    expect(text).toBe(ELEVATED_NAVIGATION_NOTICE);
    expect(text.toLowerCase()).toContain('piso elevado');
    expect(text.toLowerCase()).toContain('2d');
  });

  it('reports no route / blocked destination clearly', () => {
    const text = formatMapNavigationInfo({
      destination: { x: 10, z: 20 },
      destinationLabel: 'Lote 11',
      status: 'blocked',
      playerX: 0,
      playerZ: 0,
      remainingDistance: 0,
    });
    expect(text.toLowerCase()).toContain('sem rota');
    expect(text).toContain('Lote 11');
  });

  it('shows remaining distance for active route', () => {
    const text = formatMapNavigationInfo({
      destination: { x: 10, z: 20 },
      destinationLabel: 'Mercado',
      status: 'active',
      playerX: 0,
      playerZ: 0,
      remainingDistance: 123.4,
    });
    expect(text).toContain('Mercado');
    expect(text).toContain('123 m');
    expect(text.toLowerCase()).toContain('restante');
  });

  it('shows arrival feedback', () => {
    const text = formatMapNavigationInfo({
      destination: { x: 10, z: 20 },
      destinationLabel: 'Cantina',
      status: 'arrived',
      playerX: 10,
      playerZ: 20,
      remainingDistance: 0,
    });
    expect(text.toLowerCase()).toContain('chegaste');
    expect(text).toContain('Cantina');
  });
});
