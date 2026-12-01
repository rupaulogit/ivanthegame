import type { Rarity, SymbolId, UnitDefId } from "./ids.ts";

export type SymbolDef = {
  id: SymbolId;
  rarity: Rarity;
  weight: number;
  unitId: UnitDefId | null;
};

/** M1 reel: five symbols. Weights keep their full-table values and are normalised at roll time. */
export const SYMBOLS = [
  { id: "goat", rarity: "common", weight: 16, unitId: "unit_goat" },
  { id: "cat", rarity: "common", weight: 14, unitId: "unit_cat" },
  { id: "bear", rarity: "uncommon", weight: 11, unitId: "unit_bear" },
  { id: "coin", rarity: "common", weight: 14, unitId: null },
  { id: "likho", rarity: "bane", weight: 10, unitId: null },
] as const satisfies readonly SymbolDef[];

export const SYMBOL_BY_ID: Record<SymbolId, SymbolDef> = {
  goat: SYMBOLS[0],
  cat: SYMBOLS[1],
  bear: SYMBOLS[2],
  coin: SYMBOLS[3],
  likho: SYMBOLS[4],
};
