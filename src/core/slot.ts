import { BALANCE, LINES } from "../data/balance.ts";
import type { SymbolId } from "../data/ids.ts";
import { SYMBOL_BY_ID } from "../data/symbols.ts";
import { WAVE_DEFS } from "../data/waves.ts";
import { isSquadOpen, makeUnit, placeUnit } from "./army.ts";
import { absorbKind, absorbTargets, absorbUnits } from "./brotherhood.ts";
import { drawStream } from "./rng.ts";
import type { GameEvent, RunState, SlotRef, SpawnPlanEntry, Unit } from "./types.ts";
import { rollSymbol, weightTable } from "./weights.ts";

export type Roller = (state: RunState) => { state: RunState; symbol: SymbolId };

export function defaultRoller(state: RunState): { state: RunState; symbol: SymbolId } {
  const drawn = drawStream(state, "slot");
  return { state: drawn.state, symbol: rollSymbol(weightTable(drawn.state), drawn.value) };
}

export function pinCap(state: RunState): number {
  return BALANCE.pinLimit + (state.items.includes("clew") ? BALANCE.clewPins : 0);
}

export function findTriples(grid: readonly (SymbolId | null)[]): { cells: number[]; symbol: SymbolId }[] {
  const found: { cells: number[]; symbol: SymbolId }[] = [];
  for (const line of LINES) {
    const first = grid[line[0]];
    if (!first) continue;
    if (line.every((index) => grid[index] === first)) found.push({ cells: [...line], symbol: first });
  }
  return found;
}

export function buildPlan(state: RunState): { state: RunState } {
  const def = WAVE_DEFS[state.wave - 1];
  if (!def) return { state: { ...state, plan: [] } };
  let total = 0;
  for (const group of def.groups) total += group.count;
  const plan: SpawnPlanEntry[] = [];
  let cursor = 0;
  let next = state;
  for (const group of def.groups) {
    for (let n = 0; n < group.count; n++) {
      const laneDraw = drawStream(next, "waves");
      next = laneDraw.state;
      const lane = Math.floor(laneDraw.value * BALANCE.squadLanes) % BALANCE.squadLanes;
      const tick = Math.floor((cursor / Math.max(1, total)) * def.spanTicks) + 1;
      plan.push({ enemyId: group.id, lane, tick, elite: false });
      cursor += 1;
    }
  }
  return { state: { ...next, plan } };
}

function reject(state: RunState, command: string, reason: string): { state: RunState; events: GameEvent[] } {
  return { state, events: [{ type: "rejected", command, reason }] };
}

function applyTriple(state: RunState, symbol: SymbolId, events: GameEvent[]): RunState {
  if (symbol === "coin") {
    events.push({ type: "gold_gained", amount: BALANCE.coinTripleGold, source: "triple" });
    return { ...state, gold: state.gold + BALANCE.coinTripleGold };
  }
  if (symbol === "likho") {
    const drawn = drawStream(state, "waves");
    const lane = Math.floor(drawn.value * BALANCE.squadLanes) % BALANCE.squadLanes;
    const entry: SpawnPlanEntry = {
      enemyId: "enemy_ghoul",
      lane,
      tick: BALANCE.eliteSpawnTick,
      elite: true,
    };
    events.push({ type: "elite_queued" });
    return { ...drawn.state, plan: [...drawn.state.plan, entry] };
  }
  const linked = SYMBOL_BY_ID[symbol].unitId;
  if (!linked) return state;
  const unit = makeUnit(state.nextId, linked, 2);
  events.push({ type: "unit_gained", defId: linked, stars: 2, source: "triple" });
  return placeUnit({ ...state, nextId: state.nextId + 1 }, unit);
}

export function resolveTriples(
  state: RunState,
  roller: Roller = defaultRoller,
): { state: RunState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  let next: RunState = { ...state, grid: state.grid.slice(), pins: state.pins.slice() };

  for (let chain = 1; chain <= BALANCE.cascadeMax; chain++) {
    const lines = findTriples(next.grid);
    if (lines.length === 0) break;
    const clear = new Set<number>();
    for (const line of lines) {
      next = applyTriple(next, line.symbol, events);
      for (const cell of line.cells) clear.add(cell);
      events.push({ type: "triple_scored", symbol: line.symbol, cells: [...line.cells] });
    }
    const grid = next.grid.slice();
    const pins = next.pins.slice();
    for (const cell of clear) {
      grid[cell] = null;
      pins[cell] = false;
    }
    next = { ...next, grid, pins };
    if (chain === BALANCE.cascadeMax) break;
    for (let index = 0; index < grid.length; index++) {
      if (grid[index] !== null) continue;
      const rolled = roller(next);
      grid[index] = rolled.symbol;
      next = { ...rolled.state, grid, pins };
    }
    next = { ...next, grid, pins };
    events.push({ type: "cascade", chain });
  }
  return { state: next, events };
}

export function spin(state: RunState, roller: Roller = defaultRoller): { state: RunState; events: GameEvent[] } {
  if (state.phase !== "prep") return reject(state, "SPIN", "phase");
  if (state.overflow.length > 0) return reject(state, "SPIN", "overflow");
  if (state.charges < 1) return reject(state, "SPIN", "charges");

  const events: GameEvent[] = [{ type: "spin_started" }];
  const grid = state.grid.slice();
  const pins = state.pins.slice();
  let next: RunState = {
    ...state,
    charges: state.charges - 1,
    picksLeft: BALANCE.pickLimit,
    grid,
    pins,
  };

  for (let column = 0; column < BALANCE.squadLanes; column++) {
    const symbols: SymbolId[] = [];
    for (let row = 0; row < BALANCE.squadRows; row++) {
      const index = row * BALANCE.squadLanes + column;
      const kept = pins[index] ? grid[index] : null;
      if (kept) {
        symbols.push(kept);
        continue;
      }
      const rolled = roller(next);
      grid[index] = rolled.symbol;
      next = { ...rolled.state, grid, pins, charges: next.charges, picksLeft: next.picksLeft };
      symbols.push(rolled.symbol);
    }
    events.push({ type: "column_rolled", column, symbols });
  }

  const scored = resolveTriples(next, roller);
  return { state: scored.state, events: [...events, ...scored.events] };
}

export function togglePin(state: RunState, cell: number): { state: RunState; events: GameEvent[] } {
  if (state.phase !== "prep") return reject(state, "TOGGLE_PIN", "phase");
  if (!Number.isInteger(cell) || cell < 0 || cell >= state.grid.length) return reject(state, "TOGGLE_PIN", "cell");
  const pins = state.pins.slice();
  if (pins[cell]) {
    pins[cell] = false;
    return { state: { ...state, pins }, events: [{ type: "pin_changed", cell, pinned: false }] };
  }
  if (state.grid[cell] === null) return reject(state, "TOGGLE_PIN", "empty");
  let count = 0;
  for (const pinned of pins) if (pinned) count += 1;
  if (count >= pinCap(state)) return reject(state, "TOGGLE_PIN", "limit");
  pins[cell] = true;
  return { state: { ...state, pins }, events: [{ type: "pin_changed", cell, pinned: true }] };
}

export function pickCells(state: RunState, cells: readonly number[]): { state: RunState; events: GameEvent[] } {
  if (state.phase !== "prep") return reject(state, "PICK_CELLS", "phase");
  if (state.overflow.length > 0) return reject(state, "PICK_CELLS", "overflow");
  if (cells.length === 0 || cells.length > state.picksLeft) return reject(state, "PICK_CELLS", "count");
  const seen = new Set<number>();
  for (const cell of cells) {
    if (!Number.isInteger(cell) || cell < 0 || cell >= state.grid.length || seen.has(cell)) {
      return reject(state, "PICK_CELLS", "cell");
    }
    seen.add(cell);
    const symbol = state.grid[cell];
    if (!symbol || state.pins[cell] || symbol === "likho") return reject(state, "PICK_CELLS", "symbol");
  }

  const events: GameEvent[] = [];
  const grid = state.grid.slice();
  let next: RunState = { ...state, grid };
  for (const cell of cells) {
    const symbol = grid[cell];
    if (!symbol) return reject(state, "PICK_CELLS", "symbol");
    grid[cell] = null;
    if (symbol === "coin") {
      next = { ...next, gold: next.gold + BALANCE.coinPickGold, grid, picksLeft: next.picksLeft - 1 };
      events.push({ type: "gold_gained", amount: BALANCE.coinPickGold, source: "pick" });
    } else {
      const linked = SYMBOL_BY_ID[symbol].unitId;
      if (!linked) return reject(state, "PICK_CELLS", "symbol");
      const unit = makeUnit(next.nextId, linked, 1);
      next = placeUnit({ ...next, nextId: next.nextId + 1, grid, picksLeft: next.picksLeft - 1 }, unit);
      events.push({ type: "unit_gained", defId: linked, stars: 1, source: "pick" });
    }
    events.push({ type: "cell_picked", cell, symbol });
  }
  return { state: next, events };
}

export function buySpin(state: RunState): { state: RunState; events: GameEvent[] } {
  if (state.phase !== "prep") return reject(state, "BUY_SPIN", "phase");
  const cost = spinPrice(state);
  if (state.gold < cost) return reject(state, "BUY_SPIN", "gold");
  return {
    state: {
      ...state,
      gold: state.gold - cost,
      charges: state.charges + 1,
      purchasesThisWave: state.purchasesThisWave + 1,
    },
    events: [{ type: "spin_bought", cost }],
  };
}

export function spinPrice(state: RunState): number {
  return BALANCE.spinBaseCost + BALANCE.spinCostStep * state.purchasesThisWave;
}

export function releaseOverflow(state: RunState): { state: RunState; events: GameEvent[] } {
  const first = state.overflow[0];
  if (!first) return reject(state, "RESOLVE_OVERFLOW", "empty");
  return {
    state: { ...state, overflow: state.overflow.slice(1), gold: state.gold + BALANCE.releaseGold },
    events: [{ type: "gold_gained", amount: BALANCE.releaseGold, source: "release" }],
  };
}

export function absorbOverflow(state: RunState, into: SlotRef): { state: RunState; events: GameEvent[] } {
  if (state.phase !== "prep") return reject(state, "RESOLVE_OVERFLOW", "phase");
  const guest = state.overflow[0];
  if (!guest) return reject(state, "RESOLVE_OVERFLOW", "empty");
  const target = absorbTargets(state, guest).find((row) => row.slot.area === into.area && row.slot.index === into.index);
  if (!target) return reject(state, "RESOLVE_OVERFLOW", "absorb");
  const squad = state.squad.slice();
  const bench = state.bench.slice();
  writeSlot(squad, bench, into, target.next);
  return {
    state: { ...state, squad, bench, overflow: state.overflow.slice(1) },
    events: [
      {
        type: "unit_absorbed",
        hostId: target.next.id,
        guestDef: guest.defId,
        kind: target.kind,
        stars: target.next.stars,
      },
    ],
  };
}

function readSlot(squad: (Unit | null)[], bench: (Unit | null)[], slot: SlotRef): Unit | null {
  if (slot.area === "bench") return bench[slot.index] ?? null;
  return squad[slot.index] ?? null;
}

function writeSlot(squad: (Unit | null)[], bench: (Unit | null)[], slot: SlotRef, unit: Unit | null) {
  if (slot.area === "bench") bench[slot.index] = unit;
  else squad[slot.index] = unit;
}

function validSlot(state: RunState, slot: SlotRef): boolean {
  if (slot.area === "bench") return Number.isInteger(slot.index) && slot.index >= 0 && slot.index < BALANCE.benchSize;
  if (!Number.isInteger(slot.index) || slot.index < 0 || slot.index >= state.squad.length) return false;
  return isSquadOpen(state.unlocked, slot.index);
}

export function moveUnit(state: RunState, from: SlotRef, to: SlotRef): { state: RunState; events: GameEvent[] } {
  if (state.phase !== "prep") return reject(state, "MOVE_UNIT", "phase");
  if (!validSlot(state, from) || !validSlot(state, to)) {
    return reject(state, "MOVE_UNIT", "slot");
  }
  if (from.area === to.area && from.index === to.index) return reject(state, "MOVE_UNIT", "same");
  const squad = state.squad.slice();
  const bench = state.bench.slice();
  const source = readSlot(squad, bench, from);
  if (!source) return reject(state, "MOVE_UNIT", "empty");
  const dest = readSlot(squad, bench, to);
  if (source.defId === "hero_ivan" && to.area !== "squad") return reject(state, "MOVE_UNIT", "ivan");
  if (dest?.defId === "hero_ivan" && from.area !== "squad") return reject(state, "MOVE_UNIT", "ivan");
  if (dest && source.defId === dest.defId && source.defId !== "hero_ivan") {
    const merged = absorbUnits(dest, source);
    if (!merged) return reject(state, "MOVE_UNIT", "absorb");
    writeSlot(squad, bench, to, merged);
    writeSlot(squad, bench, from, null);
    return {
      state: { ...state, squad, bench },
      events: [{ type: "unit_absorbed", hostId: merged.id, guestDef: source.defId, kind: "merge", stars: merged.stars }],
    };
  }
  writeSlot(squad, bench, to, source);
  writeSlot(squad, bench, from, dest);
  return { state: { ...state, squad, bench }, events: [{ type: "unit_moved" }] };
}

/** Deliberate cross-brotherhood. Same-species merges stay on MOVE_UNIT. */
export function swearUnit(state: RunState, host: SlotRef, guest: SlotRef): { state: RunState; events: GameEvent[] } {
  if (state.phase !== "prep") return reject(state, "SWEAR_UNIT", "phase");
  if (state.overflow.length > 0) return reject(state, "SWEAR_UNIT", "overflow");
  if (!validSlot(state, host) || !validSlot(state, guest)) return reject(state, "SWEAR_UNIT", "slot");
  if (host.area === guest.area && host.index === guest.index) return reject(state, "SWEAR_UNIT", "same");
  const squad = state.squad.slice();
  const bench = state.bench.slice();
  const hostUnit = readSlot(squad, bench, host);
  const guestUnit = readSlot(squad, bench, guest);
  if (!hostUnit || !guestUnit) return reject(state, "SWEAR_UNIT", "empty");
  if (absorbKind(hostUnit, guestUnit) !== "cross") return reject(state, "SWEAR_UNIT", "kind");
  const next = absorbUnits(hostUnit, guestUnit);
  if (!next) return reject(state, "SWEAR_UNIT", "absorb");
  writeSlot(squad, bench, host, next);
  writeSlot(squad, bench, guest, null);
  return {
    state: { ...state, squad, bench },
    events: [
      {
        type: "unit_absorbed",
        hostId: next.id,
        guestDef: guestUnit.defId,
        kind: "cross",
        stars: next.stars,
      },
    ],
  };
}
