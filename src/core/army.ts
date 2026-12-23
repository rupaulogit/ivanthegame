import { BALANCE, ROW_Y, STAR_MULT } from "../data/balance.ts";
import { UNIT_DEFS } from "../data/units.ts";
import type { RunState, Stars, Unit, UnitDefId } from "./types.ts";

export function clamp(n: number, lo: number, hi: number): number {
  if (n < lo) return lo;
  if (n > hi) return hi;
  return n;
}

export function squadIndex(lane: number, row: number): number {
  return lane * BALANCE.squadRows + row;
}

export function squadPos(index: number): { lane: number; row: number } {
  return { lane: Math.floor(index / BALANCE.squadRows), row: index % BALANCE.squadRows };
}

export function isSquadOpen(unlocked: readonly boolean[], index: number): boolean {
  return unlocked[index] === true;
}

export function startingUnlocked(): boolean[] {
  return Array.from({ length: BALANCE.squadLanes * BALANCE.squadRows }, (_, index) => squadPos(index).row < BALANCE.unlockedRows);
}

export function rowY(row: number): number {
  return ROW_Y[row] ?? ROW_Y[0];
}

export function makeUnit(id: number, defId: UnitDefId, stars: Stars): Unit {
  return { id, defId, stars, bonusHp: 0, bonusAtk: 0, sworn: [] };
}

/** Final stat = floor((base × starMult + absorbedBonus) × (100 + pct) / 100). */
export function unitStats(unit: Unit, pct?: { hpPct: number; atkPct: number }): { maxHp: number; atk: number; aps: number; range: number } {
  const def = UNIT_DEFS[unit.defId];
  const mult = STAR_MULT[unit.stars];
  const hpPct = pct?.hpPct ?? 0;
  const atkPct = pct?.atkPct ?? 0;
  return {
    maxHp: Math.floor(((def.hp * mult + unit.bonusHp) * (100 + hpPct)) / 100),
    atk: Math.floor(((def.atk * mult + unit.bonusAtk) * (100 + atkPct)) / 100),
    aps: def.aps,
    range: def.range,
  };
}

export function starsOf(state: RunState, defId: UnitDefId): number {
  let stars = 0;
  for (const unit of state.squad) if (unit && unit.defId === defId) stars += unit.stars;
  for (const unit of state.bench) if (unit && unit.defId === defId) stars += unit.stars;
  return stars;
}

/** Bench first, then the first open squad cell, otherwise the overflow queue. */
export function placeUnit(state: RunState, unit: Unit): RunState {
  const benchIndex = state.bench.findIndex((cell) => cell === null);
  if (benchIndex >= 0) {
    const bench = state.bench.slice();
    bench[benchIndex] = unit;
    return { ...state, bench };
  }
  const open = firstOpenSquad(state.squad, state.unlocked);
  if (open !== null) {
    const squad = state.squad.slice();
    squad[open] = unit;
    return { ...state, squad };
  }
  return { ...state, overflow: [...state.overflow, unit] };
}

function firstOpenSquad(squad: (Unit | null)[], unlocked: readonly boolean[]): number | null {
  for (let index = 0; index < squad.length; index++) {
    if (!isSquadOpen(unlocked, index)) continue;
    if (squad[index] === null) return index;
  }
  return null;
}

export function luckOf(state: RunState): number {
  const ivan = state.squad.some((unit) => unit?.defId === "hero_ivan");
  const relic = state.items.includes("horseshoe") ? BALANCE.horseshoeLuck : 0;
  return clamp((ivan ? BALANCE.ivanLuck : 0) + relic, BALANCE.luckMin, BALANCE.luckMax);
}
