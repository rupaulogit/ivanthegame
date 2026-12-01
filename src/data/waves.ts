import type { EnemyDefId } from "./ids.ts";

export type WaveGroup = { id: EnemyDefId; count: number };

export type WaveDef = {
  wave: number;
  /** Ticks (30 Hz) over which the group is spread. */
  spanTicks: number;
  groups: readonly WaveGroup[];
};

/** Hand-authored M1 waves. The budget generator arrives with act 1. */
export const WAVE_DEFS = [
  {
    wave: 1,
    spanTicks: 8 * 30,
    groups: [
      { id: "enemy_ghoul", count: 4 },
      { id: "enemy_werewolf", count: 2 },
    ],
  },
  {
    wave: 2,
    spanTicks: 10 * 30,
    groups: [
      { id: "enemy_ghoul", count: 4 },
      { id: "enemy_werewolf", count: 3 },
      { id: "enemy_raven", count: 2 },
    ],
  },
  {
    wave: 3,
    spanTicks: 12 * 30,
    groups: [
      { id: "enemy_ghoul", count: 5 },
      { id: "enemy_werewolf", count: 3 },
      { id: "enemy_raven", count: 3 },
    ],
  },
] as const satisfies readonly WaveDef[];
