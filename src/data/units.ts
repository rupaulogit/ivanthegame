import type { UnitDefId } from "./ids.ts";

export type UnitDef = {
  id: UnitDefId;
  hp: number;
  atk: number;
  aps: number;
  range: number;
};

export const UNIT_DEFS = {
  hero_ivan: { id: "hero_ivan", hp: 220, atk: 16, aps: 1, range: 1.2 },
  unit_goat: { id: "unit_goat", hp: 90, atk: 9, aps: 1.2, range: 1 },
  unit_cat: { id: "unit_cat", hp: 70, atk: 12, aps: 1.6, range: 1.2 },
  unit_bear: { id: "unit_bear", hp: 260, atk: 20, aps: 0.7, range: 1 },
} as const satisfies Record<UnitDefId, UnitDef>;
