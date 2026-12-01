import { BALANCE, RARITY_MOD } from "../data/balance.ts";
import type { Rarity } from "../data/ids.ts";
import { SYMBOLS } from "../data/symbols.ts";
import type { SymbolId, UnitDefId } from "../data/ids.ts";
import { luckOf, starsOf } from "./army.ts";
import type { RunState } from "./types.ts";

export function rarityMod(rarity: Rarity, luck: number): number {
  const row = RARITY_MOD[rarity];
  const clamped = luck < BALANCE.luckMin ? BALANCE.luckMin : luck > BALANCE.luckMax ? BALANCE.luckMax : luck;
  const value = row.intercept + row.slope * clamped;
  return value < row.min ? row.min : value;
}

export function weightRows(
  luck: number,
  kin: Partial<Record<UnitDefId, number>>,
): { id: SymbolId; weight: number }[] {
  return SYMBOLS.map((symbol) => {
    const rarity = rarityMod(symbol.rarity, luck);
    let kinMod = 1;
    if (symbol.unitId) {
      const stars = kin[symbol.unitId] ?? 0;
      const bonus = Math.min(BALANCE.kinCap, BALANCE.kinPerStar * stars);
      kinMod = 1 + bonus;
    }
    return { id: symbol.id, weight: symbol.weight * rarity * kinMod };
  });
}

export function weightTable(state: RunState): { id: SymbolId; weight: number }[] {
  const kin: Partial<Record<UnitDefId, number>> = {};
  for (const symbol of SYMBOLS) {
    if (symbol.unitId) kin[symbol.unitId] = starsOf(state, symbol.unitId);
  }
  return weightRows(luckOf(state), kin);
}

export function rollSymbol(table: { id: SymbolId; weight: number }[], u01: number): SymbolId {
  let total = 0;
  for (const row of table) total += row.weight;
  const fallback = table[table.length - 1]?.id ?? "coin";
  if (total <= 0) return table[0]?.id ?? fallback;
  let cursor = u01 * total;
  for (const row of table) {
    cursor -= row.weight;
    if (cursor < 0) return row.id;
  }
  return fallback;
}

export function symbolChances(state: RunState): { id: SymbolId; pct: number }[] {
  const table = weightTable(state);
  let total = 0;
  for (const row of table) total += row.weight;
  return table.map((row) => ({ id: row.id, pct: total === 0 ? 0 : (row.weight / total) * 100 }));
}
