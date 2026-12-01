/** Starting balance values. Tuned later by the balance bot — never inline these in the engine. */
export const BALANCE = {
  startGold: 10,
  izbaMaxHp: 20,
  pickLimit: 3,
  pinLimit: 2,
  cascadeMax: 3,
  benchSize: 3,
  squadLanes: 3,
  squadRows: 3,
  unlockedRows: 2,
  coinPickGold: 8,
  coinTripleGold: 30,
  releaseGold: 3,
  spinBaseCost: 6,
  spinCostStep: 4,
  chargeGrant: 3,
  chargeCarryCap: 3,
  ivanLuck: 10,
  kinPerStar: 0.08,
  kinCap: 0.4,
  luckMin: 0,
  luckMax: 100,
  battleHz: 30,
  meleeStop: 0.8,
  flyingRange: 0.9,
  leakNormal: 1,
  leakElite: 3,
  enrageAfterSec: 60,
  enragePerSec: 0.05,
  waveClearBase: 10,
  waveClearPerWave: 2,
  offerCount: 3,
  cellCost: 14,
  appleHeal: 6,
  purseGold: 12,
  keyRefund: 8,
  maxWaves: 3,
  eliteHpMul: 3,
  eliteAtkMul: 1.5,
  eliteHpFrac: 0.5,
  eliteSpawnTick: 45,
  flashTicks: 8,
  izbaY: 10,
  ivanLane: 1,
  ivanRow: 0,
} as const;

export const STAR_MULT = { 1: 1, 2: 1.8, 3: 3.24 } as const;

export const RARITY_MOD = {
  common: { intercept: 1, slope: -0.003, min: 0.5 },
  uncommon: { intercept: 1, slope: 0, min: 1 },
  rare: { intercept: 1, slope: 0.01, min: 0 },
  epic: { intercept: 1, slope: 0.02, min: 0 },
  bane: { intercept: 1, slope: -0.004, min: 0.4 },
} as const;

/** Squad row y on the battlefield (front, middle, back). */
export const ROW_Y = [7, 8, 9] as const;

export const LINES: readonly (readonly [number, number, number])[] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
];
