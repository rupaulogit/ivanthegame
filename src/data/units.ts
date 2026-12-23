import type { UnitDefId } from "./ids.ts";

export type UnitRole = "hero" | "striker" | "ranged" | "tank";

export type UnitDef = {
  id: UnitDefId;
  hp: number;
  atk: number;
  aps: number;
  range: number;
  role: UnitRole;
};

export const UNIT_DEFS = {
  hero_ivan: { id: "hero_ivan", hp: 220, atk: 16, aps: 1, range: 1.2, role: "hero" },
  unit_goat: { id: "unit_goat", hp: 90, atk: 9, aps: 1.2, range: 1, role: "striker" },
  unit_cat: { id: "unit_cat", hp: 70, atk: 12, aps: 1.6, range: 1.2, role: "ranged" },
  unit_bear: { id: "unit_bear", hp: 260, atk: 20, aps: 0.7, range: 1, role: "tank" },
} as const satisfies Record<UnitDefId, UnitDef>;
