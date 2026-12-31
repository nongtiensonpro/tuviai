import { buildCosmosSky, hashSeed, mulberry32 } from '@components/chart/cosmos/cosmosModel';
import { createMockChart } from '../fixtures/mockChart';

describe('cosmosModel', () => {
  it('creates a deterministic sky for the same chart', () => {
    const chart = createMockChart();
    const first = buildCosmosSky(chart, false);
    const second = buildCosmosSky(chart, false);

    expect(first.seed).toBe(second.seed);
    expect(first.backgroundStars).toEqual(second.backgroundStars);
    expect(first.constellations).toEqual(second.constellations);
  });

  it('uses all 12 palaces and keeps main stars when aux is hidden', () => {
    const model = buildCosmosSky(createMockChart(), false);

    expect(model.constellations).toHaveLength(12);
    expect(model.backgroundStars).toHaveLength(620);
    // Mock chart có 16 điểm sáng chính/mượn; cung VCD dùng sao mượn thay chính tinh.
    expect(model.constellations.reduce((total, constellation) => total + constellation.stars.length, 0)).toBe(16);
    expect(model.constellations.every((constellation) => constellation.stars.every((star) => star.isMain))).toBe(true);
  });

  it('adds auxiliary stars and a denser sky when enabled', () => {
    const chart = createMockChart();
    const mainModel = buildCosmosSky(chart, false);
    const auxModel = buildCosmosSky(chart, true);

    expect(auxModel.backgroundStars).toHaveLength(840);
    expect(auxModel.constellations.reduce((total, constellation) => total + constellation.stars.length, 0))
      .toBeGreaterThan(mainModel.constellations.reduce((total, constellation) => total + constellation.stars.length, 0));
    expect(auxModel.constellations.some((constellation) => constellation.stars.some((star) => !star.isMain))).toBe(true);
  });

  it('provides a repeatable PRNG and stable string hash', () => {
    const first = mulberry32(42);
    const second = mulberry32(42);
    expect([first(), first(), first()]).toEqual([second(), second(), second()]);
    expect(hashSeed('Tử Vi')).toBe(hashSeed('Tử Vi'));
    expect(hashSeed('Tử Vi')).not.toBe(hashSeed('Thiên Phủ'));
  });
});
