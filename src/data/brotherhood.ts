import type { UnitDefId } from "./ids.ts";

export type TraitId = "fool" | "stubborn" | "sly" | "hide";

export type BondId = "yard" | "hidehorn" | "woodlore" | "herd" | "counsel" | "might";

export type TitleId = "fool" | "sworn" | "bogatyr" | "tsarevich";

export type TraitDef = { id: TraitId; hpPct: number; atkPct: number };

export type BondDef = {
  id: BondId;
  a: UnitDefId;
  b: UnitDefId;
  hpPct: number;
  atkPct: number;
};

export type TitleDef = { id: TitleId; minKinds: number; hpPct: number; atkPct: number };

/** Innate percent mods. They apply only while the unit stands in the squad. */
export const TRAITS = {
  hero_ivan: { id: "fool", hpPct: 0, atkPct: 0 },
  unit_goat: { id: "stubborn", hpPct: 15, atkPct: 0 },
  unit_cat: { id: "sly", hpPct: 0, atkPct: 15 },
  unit_bear: { id: "hide", hpPct: 20, atkPct: 0 },
} as const satisfies Record<UnitDefId, TraitDef>;

/** Both species must be fielded. Percents land on each of the pair. */
export const BONDS: readonly BondDef[] = [
  { id: "yard", a: "unit_goat", b: "unit_cat", hpPct: 0, atkPct: 8 },
  { id: "hidehorn", a: "unit_goat", b: "unit_bear", hpPct: 10, atkPct: 0 },
  { id: "woodlore", a: "unit_cat", b: "unit_bear", hpPct: 0, atkPct: 8 },
  { id: "herd", a: "hero_ivan", b: "unit_goat", hpPct: 8, atkPct: 0 },
  { id: "counsel", a: "hero_ivan", b: "unit_cat", hpPct: 0, atkPct: 10 },
  { id: "might", a: "hero_ivan", b: "unit_bear", hpPct: 10, atkPct: 0 },
];

/** Highest matching row wins. Kinds = distinct animals fielded or sworn into Ivan. */
export const TITLES: readonly TitleDef[] = [
  { id: "tsarevich", minKinds: 3, hpPct: 12, atkPct: 12 },
  { id: "bogatyr", minKinds: 2, hpPct: 8, atkPct: 8 },
  { id: "sworn", minKinds: 1, hpPct: 8, atkPct: 0 },
  { id: "fool", minKinds: 0, hpPct: 0, atkPct: 0 },
];

/** Leftover stars above 3 and cross-brotherhood, as percents of a raw stat. */
export const ABSORB = { leftoverPct: 50, crossPct: 35 } as const;

export function bondsOf(defId: UnitDefId): BondDef[] {
  return BONDS.filter((bond) => bond.a === defId || bond.b === defId);
}
