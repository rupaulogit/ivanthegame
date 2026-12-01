import type { EnemyDefId } from "./ids.ts";

export type EnemyDef = {
  id: EnemyDefId;
  hp: number;
  atk: number;
  speed: number;
  cost: number;
  aps: number;
  role: "melee" | "flying";
};

export const ENEMY_DEFS = {
  enemy_ghoul: { id: "enemy_ghoul", hp: 60, atk: 8, speed: 0.6, cost: 1, aps: 1, role: "melee" },
  enemy_werewolf: { id: "enemy_werewolf", hp: 45, atk: 7, speed: 1.2, cost: 1, aps: 1, role: "melee" },
  enemy_raven: { id: "enemy_raven", hp: 30, atk: 6, speed: 1, cost: 1, aps: 1, role: "flying" },
} as const satisfies Record<EnemyDefId, EnemyDef>;
