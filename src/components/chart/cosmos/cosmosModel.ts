import type { NguHanh, Palace, Star, ZiweiChart } from '../../../core/types/ZiweiTypes';

export const COSMOS_ELEMENT_COLORS: Record<NguHanh, string> = {
  Kim: '#d9e2ee',
  Mộc: '#8ce0ae',
  Thủy: '#8acbe4',
  Hỏa: '#f3a18d',
  Thổ: '#e6c17a',
};

export const COSMOS_SIHUA_COLORS = {
  Lộc: '#8fd3a8',
  Quyền: '#f0b36a',
  Khoa: '#91b9c4',
  Kỵ: '#f08b7c',
} as const;

export interface CosmosBackgroundStar {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  phase: number;
  speed: number;
  depth: number;
  color: string;
  cross: boolean;
}

export interface CosmosConstellationStar {
  name: string;
  dx: number;
  dy: number;
  radius: number;
  alpha: number;
  phase: number;
  speed: number;
  color: string;
  isMain: boolean;
  cross: boolean;
}

export interface CosmosConstellation {
  palace: Palace;
  x: number;
  y: number;
  color: string;
  stars: CosmosConstellationStar[];
}

export interface CosmosSkyModel {
  backgroundStars: CosmosBackgroundStar[];
  constellations: CosmosConstellation[];
  seed: number;
}

const SKY_COLORS = ['#fff5d9', '#f8f1df', '#d6e9ff', '#b9d7f0', '#f0cc7e'];

/** PRNG nhỏ, đủ nhanh và tái lập được trên mọi trình duyệt. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function randomBetween(random: () => number, min: number, max: number): number {
  return min + random() * (max - min);
}

function getStarColor(star: Star): string {
  return COSMOS_ELEMENT_COLORS[star.nguHanh];
}

function makeConstellationStars(
  stars: Star[],
  random: () => number,
  isMain: boolean,
): CosmosConstellationStar[] {
  return stars.map((star, index) => {
    const angle = index * 2.399963 + randomBetween(random, -0.35, 0.35);
    const distance = isMain
      ? randomBetween(random, 0.014, 0.044)
      : randomBetween(random, 0.026, 0.07);

    return {
      name: star.name,
      dx: Math.cos(angle) * distance,
      dy: Math.sin(angle) * distance * 0.8,
      radius: isMain ? randomBetween(random, 2.4, 4.1) : randomBetween(random, 0.75, 1.8),
      alpha: isMain ? randomBetween(random, 0.78, 1) : randomBetween(random, 0.32, 0.75),
      phase: randomBetween(random, 0, Math.PI * 2),
      speed: randomBetween(random, 0.7, 2.4),
      color: getStarColor(star),
      isMain,
      cross: isMain && index === 0,
    };
  });
}

export function buildCosmosSky(chart: ZiweiChart, showAuxStars: boolean): CosmosSkyModel {
  const seed = hashSeed([
    chart.namCanChi.displayName,
    chart.cungMenhChi,
    chart.cungThanChi,
    showAuxStars ? 'aux' : 'main',
  ].join('|'));
  const random = mulberry32(seed);

  const backgroundStars: CosmosBackgroundStar[] = Array.from(
    { length: showAuxStars ? 840 : 620 },
    () => ({
      x: random(),
      y: random(),
      radius: randomBetween(random, 0.35, 1.45),
      alpha: randomBetween(random, 0.22, 0.88),
      phase: randomBetween(random, 0, Math.PI * 2),
      speed: randomBetween(random, 0.35, 2.1),
      depth: randomBetween(random, 0.12, 1),
      color: SKY_COLORS[Math.floor(random() * SKY_COLORS.length)] ?? '#fff5d9',
      cross: random() > 0.972,
    }),
  );

  const constellations = chart.palaces.map((palace) => {
    const angle = ((90 + palace.chiIndex * 30) * Math.PI) / 180;
    const centerX = 0.5 + Math.cos(angle) * 0.36 + randomBetween(random, -0.012, 0.012);
    const centerY = 0.38 + Math.sin(angle) * 0.22 + randomBetween(random, -0.01, 0.01);
    const mainStars = palace.mainStars.length > 0 ? palace.mainStars : palace.borrowedStars;
    const auxStars = showAuxStars ? palace.auxStars : [];
    const element = palace.mainStars[0]?.nguHanh
      ?? palace.auxStars[0]?.nguHanh
      ?? 'Thổ';

    return {
      palace,
      x: centerX,
      y: centerY,
      color: COSMOS_ELEMENT_COLORS[element],
      stars: [
        ...makeConstellationStars(mainStars, random, true),
        ...makeConstellationStars(auxStars, random, false),
      ],
    };
  });

  return { backgroundStars, constellations, seed };
}
