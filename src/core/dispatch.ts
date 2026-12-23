import { BALANCE } from "../data/balance.ts";
import { luckOf, makeUnit, squadIndex, startingUnlocked } from "./army.ts";
import { ivanTitle } from "./brotherhood.ts";
import { startBattle, stepBattle, useHeroSkill } from "./battle.ts";
import { splitStreams } from "./rng.ts";
import { takeReward, unlockCell } from "./rewards.ts";
import { absorbOverflow, buildPlan, buySpin, moveUnit, pickCells, releaseOverflow, spin, spinPrice, swearUnit, togglePin } from "./slot.ts";
import type { Command, DispatchOpts, DispatchResult, RunState } from "./types.ts";

export function present(state: RunState) {
  const price = spinPrice(state);
  const blocked = state.overflow.length > 0;
  return {
    wave: state.wave,
    maxWaves: state.maxWaves,
    izbaHp: state.izbaHp,
    izbaMax: state.izbaMax,
    gold: state.gold,
    luck: luckOf(state),
    charges: state.charges,
    picksLeft: state.picksLeft,
    pickLimit: BALANCE.pickLimit,
    spinPrice: price,
    releaseGold: BALANCE.releaseGold,
    title: ivanTitle(state),
    cellCost: BALANCE.cellCost,
    offers: state.offers,
    items: state.items,
    canSpin: state.phase === "prep" && state.charges > 0 && !blocked,
    canBuy: state.phase === "prep" && state.gold >= price && !blocked,
    canBattle: state.phase === "prep" && !blocked,
    canPick: state.phase === "prep" && state.picksLeft > 0 && !blocked,
  };
}

export function createRun(seed: number): RunState {
  const base: RunState = {
    version: 1,
    seed: seed >>> 0,
    rng: splitStreams(seed >>> 0),
    phase: "prep",
    wave: 1,
    maxWaves: BALANCE.maxWaves,
    gold: BALANCE.startGold,
    charges: Math.min(0, BALANCE.chargeCarryCap) + BALANCE.chargeGrant,
    purchasesThisWave: 0,
    picksLeft: 0,
    grid: [null, null, null, null, null, null, null, null, null],
    pins: [false, false, false, false, false, false, false, false, false],
    squad: [null, null, null, null, null, null, null, null, null],
    bench: [null, null, null],
    nextId: 2,
    izbaHp: BALANCE.izbaMaxHp,
    izbaMax: BALANCE.izbaMaxHp,
    plan: [],
    overflow: [],
    unlocked: startingUnlocked(),
    items: [],
    offers: [],
    battle: null,
    victory: false,
    waveClearGold: 0,
  };
  const squad = base.squad.slice();
  squad[squadIndex(BALANCE.ivanLane, BALANCE.ivanRow)] = makeUnit(1, "hero_ivan", 1);
  return buildPlan({ ...base, squad }).state;
}

function continueRun(state: RunState): DispatchResult {
  if (state.phase !== "wave_clear") {
    return { state, events: [{ type: "rejected", command: "CONTINUE", reason: "phase" }] };
  }
  if (state.offers.length > 0) {
    return { state, events: [{ type: "rejected", command: "CONTINUE", reason: "reward" }] };
  }
  if (state.wave >= state.maxWaves) {
    return {
      state: { ...state, phase: "summary", victory: true },
      events: [{ type: "run_ended", victory: true }],
    };
  }
  const next: RunState = {
    ...state,
    phase: "prep",
    wave: state.wave + 1,
    battle: null,
    purchasesThisWave: 0,
    charges: Math.min(state.charges, BALANCE.chargeCarryCap) + BALANCE.chargeGrant,
    waveClearGold: 0,
    offers: [],
  };
  const planned = buildPlan(next);
  return { state: planned.state, events: [{ type: "prep_started", wave: next.wave }] };
}

export function dispatch(state: RunState | null, command: Command, opts?: DispatchOpts): DispatchResult {
  const emit = opts?.emitEvents !== false;
  if (command.type === "START_RUN") {
    return { state: createRun(command.seed), events: emit ? [{ type: "prep_started", wave: 1 }] : [] };
  }
  if (!state) return { state: null, events: [{ type: "rejected", command: command.type, reason: "no-run" }] };

  const result = route(state, command);
  if (!emit) return { state: result.state, events: [] };
  return result;
}

function route(state: RunState, command: Command): DispatchResult {
  switch (command.type) {
    case "START_RUN":
      return { state: createRun(command.seed), events: [{ type: "prep_started", wave: 1 }] };
    case "SPIN":
      return spin(state);
    case "TOGGLE_PIN":
      return togglePin(state, command.cell);
    case "PICK_CELLS":
      return pickCells(state, command.cells);
    case "BUY_SPIN":
      return buySpin(state);
    case "MOVE_UNIT":
      return moveUnit(state, command.from, command.to);
    case "RESOLVE_OVERFLOW":
      return command.into ? absorbOverflow(state, command.into) : releaseOverflow(state);
    case "START_BATTLE":
      return startBattle(state);
    case "STEP_BATTLE":
      return stepBattle(state, true);
    case "CONTINUE":
      return continueRun(state);
    case "TAKE_REWARD": {
      const taken = takeReward(state, command.id);
      if (taken.events[0]?.type === "rejected") return taken;
      const next = continueRun(taken.state ?? state);
      return { state: next.state, events: [...taken.events, ...next.events] };
    }
    case "UNLOCK_CELL":
      return unlockCell(state, command.index);
    case "USE_HERO_SKILL":
      return useHeroSkill(state);
    case "SWEAR_UNIT":
      return swearUnit(state, command.host, command.guest);
    default: {
      const exhaustive: never = command;
      return { state, events: [{ type: "rejected", command: String(exhaustive), reason: "unknown" }] };
    }
  }
}
