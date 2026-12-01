/** Reward-card ids. Ribbon and spindle stay on the run; the rest resolve at once. */
export const REWARDS = ["ribbon", "spindle", "apple", "key", "purse"] as const;

export type RewardId = (typeof REWARDS)[number];

export const ITEM_MOD = { ribbonHpPct: 8, spindleAtkPct: 8 } as const;

export function isRewardId(value: string): value is RewardId {
  return (REWARDS as readonly string[]).includes(value);
}
