/** Reward-card ids. Persistent relics stay on the run; the rest resolve at once. */
export const REWARDS = [
  "ribbon",
  "spindle",
  "apple",
  "key",
  "purse",
  "horsehair",
  "boots",
  "firefeather",
  "living",
  "deadwater",
  "clew",
  "honey",
  "arrow",
  "birch",
  "horseshoe",
  "gusli",
  "tablecloth",
  "shield",
] as const;

export type RewardId = (typeof REWARDS)[number];

export const ITEM_MOD = { ribbonHpPct: 8, spindleAtkPct: 8 } as const;

/** Relics kept for the rest of the run. Each stacks once. */
export const KEPT_RELICS = [
  "ribbon",
  "spindle",
  "horsehair",
  "boots",
  "firefeather",
  "living",
  "deadwater",
  "clew",
  "honey",
  "arrow",
  "birch",
  "horseshoe",
  "gusli",
  "shield",
] as const satisfies readonly RewardId[];

const KEPT = new Set<string>(KEPT_RELICS);

export function isRewardId(value: string): value is RewardId {
  return (REWARDS as readonly string[]).includes(value);
}

export function isKeptRelic(id: RewardId): boolean {
  return KEPT.has(id);
}
