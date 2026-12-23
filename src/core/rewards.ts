import { BALANCE } from "../data/balance.ts";
import { REWARDS, isKeptRelic, type RewardId } from "../data/rewards.ts";
import { drawStream } from "./rng.ts";
import type { GameEvent, RunState } from "./types.ts";

function reject(state: RunState, command: string, reason: string): { state: RunState; events: GameEvent[] } {
  return { state, events: [{ type: "rejected", command, reason }] };
}

/** Skip cards that cannot change this run. */
export function relicFits(state: RunState, id: RewardId): boolean {
  if (isKeptRelic(id) && state.items.includes(id)) return false;
  if (id === "key" && state.unlocked.every(Boolean)) return false;
  if (id === "apple" && state.izbaHp >= state.izbaMax) return false;
  if (id === "tablecloth" && state.charges >= BALANCE.chargeCarryCap) return false;
  return true;
}

/** Three distinct cards, drawn without replacement from the rewards stream. */
export function rollOffers(state: RunState): { state: RunState; offers: RewardId[] } {
  const bag: RewardId[] = REWARDS.filter((id) => relicFits(state, id));
  const offers: RewardId[] = [];
  let next = state;
  while (offers.length < BALANCE.offerCount && bag.length > 0) {
    const drawn = drawStream(next, "rewards");
    next = drawn.state;
    const index = Math.floor(drawn.value * bag.length) % bag.length;
    const picked = bag.splice(index, 1)[0];
    if (picked) offers.push(picked);
  }
  return { state: next, offers };
}

export function takeReward(state: RunState, id: RewardId): { state: RunState; events: GameEvent[] } {
  if (state.phase !== "wave_clear") return reject(state, "TAKE_REWARD", "phase");
  if (!state.offers.includes(id)) return reject(state, "TAKE_REWARD", "offer");
  const events: GameEvent[] = [];
  let next: RunState = { ...state, offers: [] };
  if (isKeptRelic(id)) {
    if (!next.items.includes(id)) next = { ...next, items: [...next.items, id] };
  } else if (id === "apple") {
    const healed = Math.min(BALANCE.appleHeal, Math.max(0, next.izbaMax - next.izbaHp));
    next = { ...next, izbaHp: next.izbaHp + healed };
  } else if (id === "purse") {
    next = { ...next, gold: next.gold + BALANCE.purseGold };
    events.push({ type: "gold_gained", amount: BALANCE.purseGold, source: "reward" });
  } else if (id === "tablecloth") {
    next = { ...next, charges: Math.min(BALANCE.chargeCarryCap, next.charges + 1) };
  } else {
    const index = next.unlocked.findIndex((open) => !open);
    if (index < 0) {
      next = { ...next, gold: next.gold + BALANCE.keyRefund };
      events.push({ type: "gold_gained", amount: BALANCE.keyRefund, source: "reward" });
    } else {
      const unlocked = next.unlocked.slice();
      unlocked[index] = true;
      next = { ...next, unlocked };
      events.push({ type: "cell_unlocked", index });
    }
  }
  events.push({ type: "reward_taken", id });
  return { state: next, events };
}

export function unlockCell(state: RunState, index: number): { state: RunState; events: GameEvent[] } {
  if (state.phase !== "prep") return reject(state, "UNLOCK_CELL", "phase");
  if (!Number.isInteger(index) || index < 0 || index >= state.unlocked.length) return reject(state, "UNLOCK_CELL", "cell");
  if (state.unlocked[index]) return reject(state, "UNLOCK_CELL", "open");
  if (state.gold < BALANCE.cellCost) return reject(state, "UNLOCK_CELL", "gold");
  const unlocked = state.unlocked.slice();
  unlocked[index] = true;
  return {
    state: { ...state, unlocked, gold: state.gold - BALANCE.cellCost },
    events: [{ type: "cell_unlocked", index }],
  };
}
