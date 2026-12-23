import { ABSORB, BONDS, TITLES, TRAITS, type BondDef, type TitleDef, type TitleId } from "../data/brotherhood.ts";
import { BALANCE } from "../data/balance.ts";
import { ITEM_MOD } from "../data/rewards.ts";
import { UNIT_DEFS } from "../data/units.ts";
import { isSquadOpen, unitStats } from "./army.ts";
import type { RunState, SlotRef, Stars, Unit, UnitDefId } from "./types.ts";

export type AbsorbKind = "merge" | "cross";

export type PctMods = { hpPct: number; atkPct: number };

const ZERO_MODS: PctMods = { hpPct: 0, atkPct: 0 };

function asStars(sum: number): Stars {
  if (sum <= 1) return 1;
  if (sum === 2) return 2;
  return 3;
}

function unionSworn(hostDef: UnitDefId, lists: readonly (readonly UnitDefId[])[]): UnitDefId[] {
  const out: UnitDefId[] = [];
  for (const list of lists) {
    for (const id of list) {
      if (id === "hero_ivan" || id === hostDef || out.includes(id)) continue;
      out.push(id);
    }
  }
  return out;
}

export function absorbKind(host: Unit, guest: Unit): AbsorbKind | null {
  if (host.id === guest.id || guest.defId === "hero_ivan") return null;
  if (host.defId === guest.defId) return "merge";
  if (host.sworn.includes(guest.defId)) return null;
  return "cross";
}

/** Same species stacks stars. A different species is sworn in once, as flat stats. */
export function absorbUnits(host: Unit, guest: Unit): Unit | null {
  const kind = absorbKind(host, guest);
  if (!kind) return null;
  if (kind === "merge") {
    const sum = host.stars + guest.stars;
    const stars = asStars(sum);
    const leftover = sum - stars;
    const def = UNIT_DEFS[host.defId];
    return {
      ...host,
      stars,
      bonusHp: host.bonusHp + guest.bonusHp + Math.floor((def.hp * leftover * ABSORB.leftoverPct) / 100),
      bonusAtk: host.bonusAtk + guest.bonusAtk + Math.floor((def.atk * leftover * ABSORB.leftoverPct) / 100),
      sworn: unionSworn(host.defId, [host.sworn, guest.sworn]),
    };
  }
  const raw = unitStats(guest);
  return {
    ...host,
    bonusHp: host.bonusHp + Math.floor((raw.maxHp * ABSORB.crossPct) / 100),
    bonusAtk: host.bonusAtk + Math.floor((raw.atk * ABSORB.crossPct) / 100),
    sworn: unionSworn(host.defId, [host.sworn, guest.sworn, [guest.defId]]),
  };
}

export type AbsorbTarget = { slot: SlotRef; host: Unit; next: Unit; kind: AbsorbKind };

export function absorbTargets(state: RunState, guest: Unit): AbsorbTarget[] {
  const slots: SlotRef[] = [];
  for (let index = 0; index < state.squad.length; index++) {
    if (isSquadOpen(state.unlocked, index)) slots.push({ area: "squad", index });
  }
  for (let index = 0; index < state.bench.length; index++) slots.push({ area: "bench", index });
  const targets: AbsorbTarget[] = [];
  for (const slot of slots) {
    const host = slot.area === "squad" ? state.squad[slot.index] : state.bench[slot.index];
    if (!host) continue;
    const kind = absorbKind(host, guest);
    const next = kind ? absorbUnits(host, guest) : null;
    if (!kind || !next) continue;
    targets.push({ slot, host, next, kind });
  }
  return targets;
}

export function fielded(state: RunState): Set<UnitDefId> {
  const present = new Set<UnitDefId>();
  for (const unit of state.squad) if (unit) present.add(unit.defId);
  return present;
}

export function activeBonds(state: RunState): BondDef[] {
  const present = fielded(state);
  return BONDS.filter((bond) => present.has(bond.a) && present.has(bond.b));
}

/** Animals standing in the squad, plus any species already sworn into Ivan. */
export function brotherKinds(state: RunState): UnitDefId[] {
  const kinds: UnitDefId[] = [];
  const add = (id: UnitDefId) => {
    if (id === "hero_ivan" || kinds.includes(id)) return;
    kinds.push(id);
  };
  for (const unit of state.squad) if (unit) add(unit.defId);
  for (const unit of state.squad) {
    if (unit?.defId === "hero_ivan") for (const id of unit.sworn) add(id);
  }
  for (const unit of state.bench) {
    if (unit?.defId === "hero_ivan") for (const id of unit.sworn) add(id);
  }
  return kinds;
}

export function titleForKinds(kinds: number): TitleDef {
  for (const title of TITLES) if (kinds >= title.minKinds) return title;
  return TITLES[TITLES.length - 1] ?? TITLES[0];
}

export function ivanTitle(state: RunState): TitleId {
  return titleForKinds(brotherKinds(state).length).id;
}

export function pctMods(state: RunState, unit: Unit): PctMods {
  if (!state.squad.some((other) => other?.id === unit.id)) return ZERO_MODS;
  const trait = TRAITS[unit.defId];
  let hpPct = trait.hpPct;
  let atkPct = trait.atkPct;
  for (const bond of activeBonds(state)) {
    if (bond.a !== unit.defId && bond.b !== unit.defId) continue;
    hpPct += bond.hpPct;
    atkPct += bond.atkPct;
  }
  if (unit.defId === "hero_ivan") {
    const title = titleForKinds(brotherKinds(state).length);
    hpPct += title.hpPct;
    atkPct += title.atkPct;
  }
  for (const item of state.items) {
    if (item === "ribbon") hpPct += ITEM_MOD.ribbonHpPct;
    if (item === "spindle") atkPct += ITEM_MOD.spindleAtkPct;
    const role = UNIT_DEFS[unit.defId].role;
    if (item === "honey" && role === "tank") {
      hpPct += BALANCE.honeyHpPct;
      atkPct += BALANCE.honeyAtkPct;
    }
    if (item === "arrow" && role === "ranged") atkPct += BALANCE.arrowAtkPct;
    if (item === "gusli" && unit.sworn.length > 0) atkPct += BALANCE.gusliAtkPct;
  }
  return { hpPct, atkPct };
}
