// World layout: two parallel shores running east-west (X), a bay between them (Z).
// Near shore faces the bay to the south (-Z). Far shore is the "background city" across the water.
export const WORLD = {
  xMin: -232, xMax: 232,
  near: { water: 0, promenade: [0, 8], road: 16, roadHalf: 6, walk: [22, 26], lot: 26.5, back: 62 },
  far: { water: -220, promenade: [-228, -220], road: -236, roadHalf: 6, walk: [-246, -242], lot: -246.5, back: -302 },
  bridge: { x: 216, half: 6.5, z0: -220, z1: 0, deck: 0.55 },
  waterY: -0.6,
};

export interface Island { name: string; x: number; z: number; r: number; }
export const ISLANDS: Island[] = [
  { name: 'lighthouse', x: -70, z: -105, r: 24 },
  { name: 'palm', x: 60, z: -140, r: 14 },
  { name: 'rock', x: 140, z: -70, r: 10 },
];

// Extra walkable rectangles (piers): [xMin, xMax, zMin, zMax]
export const PIERS: [number, number, number, number][] = [
  [-22, -18, -16, 0],
  [18, 22, -220, -204],
  [-70 - 2, -70 + 2, -105 + 22, -105 + 38], // island dock reaching toward the near shore
];

export function onBridge(x: number, z: number) {
  const b = WORLD.bridge;
  return Math.abs(x - b.x) <= b.half && z <= b.z1 && z >= b.z0;
}

export function isLand(x: number, z: number): boolean {
  if (x < WORLD.xMin || x > WORLD.xMax) return false;
  if (z >= WORLD.near.water && z <= WORLD.near.back) return true;
  if (z <= WORLD.far.water && z >= WORLD.far.back) return true;
  if (onBridge(x, z)) return true;
  for (const i of ISLANDS) if ((x - i.x) ** 2 + (z - i.z) ** 2 <= i.r * i.r) return true;
  for (const [a, b, c, d] of PIERS) if (x >= a && x <= b && z >= c && z <= d) return true;
  return false;
}

/** Boats: open water only (piers and the bridge deck block them). */
export function isWater(x: number, z: number): boolean {
  if (x < WORLD.xMin - 40 || x > WORLD.xMax + 40) return false;
  if (z > WORLD.near.water - 0.5 || z < WORLD.far.water + 0.5) return false;
  if (onBridge(x, z)) return false;
  for (const i of ISLANDS) if ((x - i.x) ** 2 + (z - i.z) ** 2 <= (i.r + 1) ** 2) return false;
  for (const [a, b, c, d] of PIERS) if (x >= a - 0.5 && x <= b + 0.5 && z >= c - 0.5 && z <= d + 0.5) return false;
  return true;
}

export function groundHeight(x: number, z: number) {
  return onBridge(x, z) ? WORLD.bridge.deck : (PIERS.some(([a, b, c, d]) => x >= a && x <= b && z >= c && z <= d) ? 0.3 : 0);
}
