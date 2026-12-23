import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { luckOf, makeUnit, unitStats } from "./army.ts";
import { absorbUnits, ivanTitle, pctMods } from "./brotherhood.ts";
import { relicFits, rollOffers, takeReward } from "./rewards.ts";
import { dispatch } from "./dispatch.ts";
import { hashState } from "./hash.ts";
import { mulberry32 } from "./rng.ts";
import { findTriples, resolveTriples, spin, togglePin } from "./slot.ts";
import { encodeRun, parseRun } from "../platform/storage.ts";
import { REWARDS } from "../data/rewards.ts";
import type { BattleEnemy, RunState, SymbolId } from "./types.ts";
import { rarityMod, rollSymbol, weightRows } from "./weights.ts";

const here = dirname(fileURLToPath(import.meta.url));

function runOf(seed: number): RunState {
  const state = dispatch(null, { type: "START_RUN", seed }).state;
  if (!state) throw new Error("expected run");
  return state;
}

describe("rng", () => {
  it("repeats a stream from the same seed", () => {
    const a = mulberry32(99);
    const b = mulberry32(99);
    assert.equal(a.value, b.value);
    assert.equal(a.state, b.state);
    assert.equal(mulberry32(a.state).value, mulberry32(b.state).value);
  });
});

describe("weights", () => {
  it("matches the luck curves at 0 and 50", () => {
    assert.equal(rarityMod("common", 0), 1);
    assert.equal(rarityMod("uncommon", 0), 1);
    assert.equal(rarityMod("bane", 0), 1);
    assert.equal(rarityMod("common", 50), 0.85);
    assert.equal(rarityMod("uncommon", 50), 1);
    assert.equal(rarityMod("bane", 50), 0.8);
    assert.equal(rarityMod("rare", 50), 1.5);
    assert.equal(rarityMod("epic", 50), 2);
  });

  it("stays within 1.5 percentage points over 50000 rolls", () => {
    for (const luck of [0, 50]) {
      const table = weightRows(luck, {});
      let total = 0;
      for (const row of table) total += row.weight;
      const counts = new Map<SymbolId, number>();
      let seed = 12345;
      const samples = 50000;
      for (let i = 0; i < samples; i++) {
        const next = mulberry32(seed);
        seed = next.state;
        const id = rollSymbol(table, next.value);
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
      for (const row of table) {
        const theory = row.weight / total;
        const got = (counts.get(row.id) ?? 0) / samples;
        assert.ok(
          Math.abs(got - theory) < 0.015,
          `luck ${luck} ${row.id} got ${got.toFixed(4)} theory ${theory.toFixed(4)}`,
        );
      }
    }
  });

  it("raises a species weight with kin stars", () => {
    const plain = weightRows(0, {});
    const kin = weightRows(0, { unit_goat: 3 });
    const goatPlain = plain.find((row) => row.id === "goat")?.weight ?? 0;
    const goatKin = kin.find((row) => row.id === "goat")?.weight ?? 0;
    assert.ok(goatKin > goatPlain);
    assert.equal(goatKin, 16 * (1 + 0.08 * 3));
  });
});

describe("casket", () => {
  it("scores rows and columns but not a lone diagonal", () => {
    const diagonal: (SymbolId | null)[] = ["goat", "coin", "coin", "coin", "goat", "coin", "coin", "coin", "goat"];
    assert.equal(findTriples(diagonal).length, 0);
    const row: (SymbolId | null)[] = ["goat", "goat", "goat", "coin", "cat", "bear", "likho", "coin", "cat"];
    const lines = findTriples(row);
    assert.equal(lines.length, 1);
    assert.deepEqual(lines[0]?.cells, [0, 1, 2]);
  });

  it("stops a goat cascade at 3 chains", () => {
    const state = runOf(3);
    const filled: RunState = {
      ...state,
      grid: ["goat", "goat", "goat", "goat", "goat", "goat", "goat", "goat", "goat"],
    };
    const roller = (current: RunState) => ({ state: current, symbol: "goat" as const });
    const scored = resolveTriples(filled, roller);
    const triples = scored.events.filter((event) => event.type === "triple_scored");
    const cascades = scored.events.filter((event) => event.type === "cascade");
    assert.equal(triples.length, 18);
    assert.equal(cascades.length, 2);
    assert.ok(scored.state.overflow.length > 0);
    assert.ok(scored.state.bench.some((unit) => unit?.defId === "unit_goat" && unit.stars === 2));
  });

  it("keeps pins, spends a charge, and blocks a third pin", () => {
    let state: RunState = {
      ...runOf(4),
      grid: ["goat", "cat", "bear", "coin", "likho", "goat", "cat", "bear", "coin"],
      charges: 2,
    };
    state = togglePin(state, 0).state;
    state = togglePin(state, 1).state;
    const third = togglePin(state, 2);
    assert.equal(third.events[0]?.type, "rejected");
    const roller = (current: RunState) => ({ state: current, symbol: "likho" as const });
    const spun = spin(state, roller).state;
    assert.equal(spun.grid[0], "goat");
    assert.equal(spun.grid[1], "cat");
    assert.equal(spun.charges, 1);
    assert.equal(spun.pins[0], true);
    assert.equal(spun.pins[1], true);
    assert.equal(spun.picksLeft, 3);
  });

  it("picks a unit and a coin, and refuses likho", () => {
    const state: RunState = {
      ...runOf(5),
      grid: ["goat", "cat", "bear", "coin", "likho", "goat", "cat", "bear", "coin"],
      picksLeft: 3,
    };
    const picked = dispatch(state, { type: "PICK_CELLS", cells: [0, 3] });
    assert.ok(picked.state);
    assert.equal(picked.state.grid[0], null);
    assert.equal(picked.state.grid[3], null);
    assert.equal(picked.state.picksLeft, 1);
    assert.equal(picked.state.gold, 18);
    assert.equal(picked.state.bench[0]?.defId, "unit_goat");
    assert.equal(picked.state.bench[0]?.stars, 1);
    const banned = dispatch(picked.state, { type: "PICK_CELLS", cells: [4] });
    assert.equal(banned.events[0]?.type, "rejected");
    assert.equal(banned.state, picked.state);
  });

  it("prices extra spins 6 then 10", () => {
    let state = runOf(1);
    assert.equal(state.charges, 3);
    state = dispatch(state, { type: "BUY_SPIN" }).state ?? state;
    assert.equal(state.gold, 4);
    assert.equal(state.charges, 4);
    const broke = dispatch(state, { type: "BUY_SPIN" });
    assert.equal(broke.events[0]?.type, "rejected");
    assert.equal(broke.state?.gold, 4);
  });
});

describe("army", () => {
  it("applies star multipliers", () => {
    assert.equal(unitStats(makeUnit(1, "unit_goat", 1)).maxHp, 90);
    assert.equal(unitStats(makeUnit(1, "unit_goat", 2)).maxHp, 162);
    assert.equal(unitStats(makeUnit(1, "unit_goat", 2)).atk, 16);
    assert.equal(unitStats(makeUnit(1, "unit_goat", 3)).maxHp, 291);
    assert.equal(unitStats(makeUnit(1, "hero_ivan", 1)).maxHp, 220);
  });

  it("refuses to bench Ivan", () => {
    const state = runOf(1);
    const moved = dispatch(state, {
      type: "MOVE_UNIT",
      from: { area: "squad", index: 3 },
      to: { area: "bench", index: 0 },
    });
    assert.equal(moved.events[0]?.type, "rejected");
    assert.equal(moved.state?.squad[3]?.defId, "hero_ivan");
  });
});

describe("brotherhood", () => {
  it("stacks twin stars and turns a fourth star into a flat bonus", () => {
    let state = runOf(1);
    state = {
      ...state,
      bench: [makeUnit(8, "unit_goat", 1), makeUnit(9, "unit_goat", 1), null],
    };
    const merged = dispatch(state, {
      type: "MOVE_UNIT",
      from: { area: "bench", index: 1 },
      to: { area: "bench", index: 0 },
    });
    assert.equal(merged.state?.bench[0]?.stars, 2);
    assert.equal(merged.state?.bench[0]?.id, 8);
    assert.equal(merged.state?.bench[1], null);
    assert.equal(merged.events.some((event) => event.type === "unit_absorbed"), true);

    const leftover = absorbUnits(makeUnit(1, "unit_goat", 2), makeUnit(2, "unit_goat", 2));
    assert.ok(leftover);
    assert.equal(leftover.stars, 3);
    assert.equal(leftover.bonusHp, 45);
    assert.equal(leftover.bonusAtk, 4);
    assert.equal(unitStats(leftover).maxHp, 336);
  });

  it("still swaps different species instead of swearing them", () => {
    const state = runOf(1);
    const squad = state.squad.slice();
    squad[0] = makeUnit(11, "unit_cat", 1);
    const swapped = dispatch(
      { ...state, squad },
      { type: "MOVE_UNIT", from: { area: "squad", index: 0 }, to: { area: "squad", index: 3 } },
    );
    assert.equal(swapped.state?.squad[3]?.defId, "unit_cat");
    assert.equal(swapped.state?.squad[0]?.defId, "hero_ivan");
    assert.equal(swapped.events[0]?.type, "unit_moved");
  });

  it("swears an overflow guest into Ivan once and can still release", () => {
    const state = runOf(2);
    const guest = makeUnit(20, "unit_cat", 1);
    const full = { ...state, overflow: [guest] };
    const sworn = dispatch(full, { type: "RESOLVE_OVERFLOW", into: { area: "squad", index: 3 } });
    const hero = sworn.state?.squad[3];
    assert.equal(sworn.state?.overflow.length, 0);
    assert.equal(hero?.defId, "hero_ivan");
    assert.deepEqual(hero?.sworn, ["unit_cat"]);
    assert.equal(hero?.bonusHp, 24);
    assert.equal(hero?.bonusAtk, 4);
    assert.equal(hero?.stars, 1);
    assert.equal(ivanTitle(sworn.state ?? state), "sworn");
    const again = dispatch(
      { ...(sworn.state ?? state), overflow: [makeUnit(21, "unit_cat", 1)] },
      { type: "RESOLVE_OVERFLOW", into: { area: "squad", index: 3 } },
    );
    assert.equal(again.events[0]?.type, "rejected");
    assert.equal(again.state?.overflow.length, 1);

    const released = dispatch(full, { type: "RESOLVE_OVERFLOW" });
    assert.equal(released.state?.gold, state.gold + 3);
    assert.equal(released.state?.overflow.length, 0);
    assert.equal(released.state?.squad[3]?.sworn.length, 0);
  });

  it("applies traits, bonds, and the title only on the field", () => {
    const state = runOf(1);
    const goat = makeUnit(4, "unit_goat", 1);
    const cat = makeUnit(5, "unit_cat", 1);
    const bear = makeUnit(6, "unit_bear", 1);
    const squad = state.squad.slice();
    squad[0] = goat;
    squad[1] = cat;
    const pair = { ...state, squad };
    assert.equal(ivanTitle(state), "fool");
    assert.equal(ivanTitle(pair), "bogatyr");
    assert.deepEqual(pctMods(pair, goat), { hpPct: 23, atkPct: 8 });
    assert.equal(unitStats(goat, pctMods(pair, goat)).maxHp, 110);
    assert.equal(unitStats(goat, pctMods(pair, goat)).atk, 9);
    const benched = { ...pair, bench: [makeUnit(7, "unit_goat", 1), null, null] };
    assert.deepEqual(pctMods(benched, benched.bench[0]!), { hpPct: 0, atkPct: 0 });

    squad[2] = bear;
    const trio = { ...state, squad };
    const ivan = trio.squad[3];
    assert.ok(ivan);
    assert.equal(ivanTitle(trio), "tsarevich");
    assert.deepEqual(pctMods(trio, ivan), { hpPct: 30, atkPct: 22 });
    assert.equal(unitStats(ivan, pctMods(trio, ivan)).maxHp, 286);
    assert.equal(absorbUnits(goat, ivan), null);
    const started = dispatch(trio, { type: "START_BATTLE" }).state;
    assert.equal(started?.battle?.units.find((unit) => unit.defId === "unit_goat")?.maxHp, 119);
  });
});

describe("rewards", () => {
  it("sells a back-row cell and refuses a second buy without gold", () => {
    const state = { ...runOf(1), gold: 14 };
    assert.equal(state.unlocked[2], false);
    const opened = dispatch(state, { type: "UNLOCK_CELL", index: 2 });
    assert.equal(opened.state?.unlocked[2], true);
    assert.equal(opened.state?.gold, 0);
    const broke = dispatch(opened.state, { type: "UNLOCK_CELL", index: 5 });
    assert.equal(broke.events[0]?.type, "rejected");
    assert.equal(broke.state?.unlocked[5], false);
    const placed = dispatch(opened.state, {
      type: "MOVE_UNIT",
      from: { area: "squad", index: 3 },
      to: { area: "squad", index: 2 },
    });
    assert.equal(placed.state?.squad[2]?.defId, "hero_ivan");
  });

  it("deals three gifts and will not skip the choice", () => {
    let state: RunState = { ...runOf(4), plan: [] };
    state = dispatch(state, { type: "START_BATTLE" }).state ?? state;
    state = dispatch(state, { type: "STEP_BATTLE" }).state ?? state;
    assert.equal(state.phase, "wave_clear");
    assert.equal(state.offers.length, 3);
    assert.equal(new Set(state.offers).size, 3);
    const skipped = dispatch(state, { type: "CONTINUE" });
    assert.equal(skipped.events[0]?.type, "rejected");
    const card = state.offers[0];
    assert.ok(card);
    const taken = dispatch(state, { type: "TAKE_REWARD", id: card });
    assert.equal(taken.state?.phase, "prep");
    assert.equal(taken.state?.wave, 2);
    assert.equal(taken.state?.offers.length, 0);
  });

  it("applies a ribbon, an apple, a key, and a purse", () => {
    const base = runOf(3);
    const ribbon = dispatch({ ...base, phase: "wave_clear", offers: ["ribbon"] }, { type: "TAKE_REWARD", id: "ribbon" });
    assert.ok(ribbon.state?.items.includes("ribbon"));
    const goat = makeUnit(4, "unit_goat", 1);
    const squad = ribbon.state?.squad.slice() ?? [];
    squad[0] = goat;
    const fielded = { ...ribbon.state!, squad };
    assert.equal(pctMods(fielded, goat).hpPct, 31);

    const apple = takeReward({ ...base, phase: "wave_clear", offers: ["apple"], izbaHp: 10 }, "apple");
    assert.equal(apple.state.izbaHp, 16);
    const key = takeReward({ ...base, phase: "wave_clear", offers: ["key"] }, "key");
    assert.equal(key.state.unlocked[2], true);
    const purse = takeReward({ ...base, phase: "wave_clear", offers: ["purse"], gold: 1 }, "purse");
    assert.equal(purse.state.gold, 13);
    const rolled = rollOffers(base);
    assert.equal(rolled.offers.length, 3);
    assert.notEqual(rolled.state.rng.rewards, base.rng.rewards);
  });

  it("skips gifts on the last wave", () => {
    let state: RunState = { ...runOf(6), wave: 3, plan: [] };
    state = dispatch(state, { type: "START_BATTLE" }).state ?? state;
    state = dispatch(state, { type: "STEP_BATTLE" }).state ?? state;
    assert.equal(state.phase, "wave_clear");
    assert.equal(state.offers.length, 0);
    const done = dispatch(state, { type: "CONTINUE" });
    assert.equal(done.state?.phase, "summary");
    assert.equal(done.state?.victory, true);
  });

  it("offers eighteen relics and skips a card that cannot help", () => {
    assert.equal(REWARDS.length, 18);
    const base = runOf(3);
    assert.equal(relicFits({ ...base, izbaHp: base.izbaMax }, "apple"), false);
    assert.equal(relicFits({ ...base, unlocked: base.unlocked.map(() => true) }, "key"), false);
    assert.equal(relicFits({ ...base, items: ["ribbon"] }, "ribbon"), false);
    assert.equal(relicFits({ ...base, charges: 3 }, "tablecloth"), false);
    const cloth = takeReward({ ...base, phase: "wave_clear", offers: ["tablecloth"], charges: 1 }, "tablecloth");
    assert.equal(cloth.state.charges, 2);
    const shoe = takeReward({ ...base, phase: "wave_clear", offers: ["horseshoe"] }, "horseshoe");
    assert.equal(luckOf(shoe.state), 18);
    const bear = makeUnit(9, "unit_bear", 1);
    const goat = makeUnit(10, "unit_goat", 1);
    const squad = base.squad.slice();
    squad[0] = bear;
    squad[1] = goat;
    const sweet = { ...base, squad, items: ["honey" as const] };
    assert.ok(pctMods(sweet, bear).hpPct > pctMods({ ...sweet, items: [] }, bear).hpPct);
    assert.equal(pctMods(sweet, goat).hpPct, pctMods({ ...sweet, items: [] }, goat).hpPct);
    let pinned: RunState = { ...base, grid: ["goat", "cat", "bear", "coin", "goat", "cat", "bear", "coin", "goat"], items: ["clew"] };
    pinned = togglePin(pinned, 0).state;
    pinned = togglePin(pinned, 1).state;
    const third = togglePin(pinned, 2);
    assert.equal(third.state.pins.filter(Boolean).length, 3);
  });
});

describe("relic battles", () => {
  function foe(partial: Partial<BattleEnemy> & Pick<BattleEnemy, "id" | "lane" | "y">): BattleEnemy {
    return {
      defId: "enemy_ghoul",
      x: partial.lane,
      hp: 40,
      maxHp: 40,
      atk: 8,
      speed: 0,
      aps: 0.01,
      range: 2,
      role: "melee",
      cooldown: 99,
      alive: true,
      elite: false,
      cost: 1,
      leakDamage: 1,
      flash: 0,
      ...partial,
    };
  }

  it("applies shield, haste, dead water, birch, living water, boots, and the feather", () => {
    const plain = dispatch(runOf(1), { type: "START_BATTLE" }).state;
    const fast = dispatch({ ...runOf(1), items: ["horsehair"] }, { type: "START_BATTLE" }).state;
    assert.ok(plain?.battle && fast?.battle);
    assert.ok((fast.battle.units[0]?.aps ?? 0) > (plain.battle.units[0]?.aps ?? 0));
    const armed = dispatch({ ...runOf(1), items: ["shield"] }, { type: "START_BATTLE" }).state;
    assert.equal(armed?.battle?.units[0]?.shield, 8);

    const plan = [
      { enemyId: "enemy_ghoul" as const, lane: 0, tick: 1, elite: false },
      { enemyId: "enemy_werewolf" as const, lane: 1, tick: 1, elite: true },
    ];
    const open = dispatch(dispatch({ ...runOf(1), plan }, { type: "START_BATTLE" }).state, { type: "STEP_BATTLE" }).state;
    const cursed = dispatch({ ...runOf(1), plan, items: ["deadwater"] }, { type: "START_BATTLE" }).state;
    assert.equal(cursed?.battle?.weakIndex, 1);
    const weakened = dispatch(cursed, { type: "STEP_BATTLE" }).state;
    const elite = open?.battle?.enemies.find((enemy) => enemy.elite);
    const dulled = weakened?.battle?.enemies.find((enemy) => enemy.elite);
    assert.ok(elite && dulled && dulled.atk < elite.atk);

    let birch = dispatch({ ...runOf(1), items: ["birch"] }, { type: "START_BATTLE" }).state;
    assert.ok(birch?.battle);
    const home = birch.izbaHp;
    birch.battle.enemies.push(foe({ id: 900, lane: 0, y: 10, leakDamage: 4 }));
    birch = dispatch(birch, { type: "STEP_BATTLE" }).state;
    assert.equal(home - (birch?.izbaHp ?? home), 3);

    let living = dispatch({ ...runOf(1), items: ["living"] }, { type: "START_BATTLE" }).state;
    assert.ok(living?.battle?.units[0]);
    const hero = living.battle.units[0];
    hero.hp = 1;
    hero.shield = 0;
    living.battle.enemies.push(foe({ id: 901, lane: hero.lane, y: hero.y - 0.2, atk: 80, aps: 30, cooldown: 0 }));
    living = dispatch(living, { type: "STEP_BATTLE" }).state;
    const stood = living?.battle?.units.find((unit) => unit.id === hero.id);
    assert.equal(stood?.alive, true);
    assert.equal(living?.battle?.revives, 0);

    let boots = dispatch({ ...runOf(1), items: ["boots"] }, { type: "START_BATTLE" }).state;
    assert.ok(boots?.battle?.units[0]);
    const striker = boots.battle.units[0];
    boots.battle.enemies.push(foe({ id: 902, lane: striker.lane, y: striker.y - 0.4, hp: 500, maxHp: 500 }));
    const opening = dispatch(boots, { type: "STEP_BATTLE" });
    const firstHit = opening.events.find((event) => event.type === "unit_attacked" && event.sourceId === striker.id);
    let later = opening.state;
    let second = 0;
    for (let tick = 0; tick < 40 && later?.phase === "battle"; tick++) {
      const stepped = dispatch(later, { type: "STEP_BATTLE" });
      const hit = stepped.events.find((event) => event.type === "unit_attacked" && event.sourceId === striker.id);
      if (hit && hit.type === "unit_attacked") second = hit.damage;
      later = stepped.state;
      if (second > 0) break;
    }
    assert.equal(firstHit?.type, "unit_attacked");
    if (firstHit?.type === "unit_attacked") assert.ok(firstHit.damage > second && second > 0);

    let feather = dispatch({ ...runOf(1), items: ["firefeather"] }, { type: "START_BATTLE" }).state;
    assert.ok(feather?.battle);
    feather.battle.tick = 89;
    feather.battle.enemies.push(foe({ id: 903, lane: 2, y: 0, hp: 30, maxHp: 30 }));
    feather = dispatch(feather, { type: "STEP_BATTLE" }).state;
    assert.equal(feather?.battle?.enemies.find((enemy) => enemy.id === 903)?.hp, 26);
  });
});

describe("battle determinism", () => {
  function play(seed: number): RunState | null {
    let state = dispatch(null, { type: "START_RUN", seed }).state;
    state = dispatch(state, { type: "SPIN" }).state;
    state = dispatch(state, { type: "START_BATTLE" }).state;
    for (let tick = 0; tick < 200 && state?.phase === "battle"; tick++) {
      state = dispatch(state, { type: "STEP_BATTLE" }).state;
    }
    return state;
  }

  it("hashes equal for the same seed and commands", () => {
    const a = play(42);
    const b = play(42);
    assert.equal(hashState(a), hashState(b));
    assert.notEqual(hashState(a), hashState(play(99)));
    const roundTrip = JSON.parse(JSON.stringify(a)) as RunState;
    assert.equal(hashState(roundTrip), hashState(a));
    assert.ok(a && a.battle && a.battle.tick > 0);
  });

  it("speaks once per wave and shields the squad", () => {
    let state = dispatch(runOf(8), { type: "START_BATTLE" }).state;
    assert.ok(state?.battle);
    const before = state.battle.units[0]?.shield ?? 0;
    const spoken = dispatch(state, { type: "USE_HERO_SKILL" });
    assert.equal(spoken.events[0]?.type, "hero_skill");
    assert.equal(spoken.state?.battle?.skillUsed, true);
    assert.ok((spoken.state?.battle?.units[0]?.shield ?? 0) > before);
    const again = dispatch(spoken.state, { type: "USE_HERO_SKILL" });
    assert.equal(again.events[0]?.type, "rejected");
    assert.equal(again.state, spoken.state);
  });
});

describe("brotherhood command", () => {
  it("swears a guest on purpose and still swaps on a plain move", () => {
    const state = runOf(2);
    const squad = state.squad.slice();
    squad[0] = makeUnit(30, "unit_cat", 1);
    const ready = { ...state, squad };
    const swapped = dispatch(ready, {
      type: "MOVE_UNIT",
      from: { area: "squad", index: 0 },
      to: { area: "squad", index: 3 },
    });
    assert.equal(swapped.events[0]?.type, "unit_moved");
    const sworn = dispatch(ready, {
      type: "SWEAR_UNIT",
      host: { area: "squad", index: 3 },
      guest: { area: "squad", index: 0 },
    });
    assert.equal(sworn.events[0]?.type, "unit_absorbed");
    assert.equal(sworn.state?.squad[0], null);
    assert.deepEqual(sworn.state?.squad[3]?.sworn, ["unit_cat"]);
    const same = dispatch(
      { ...ready, bench: [makeUnit(31, "unit_goat", 1), makeUnit(32, "unit_goat", 1), null] },
      { type: "SWEAR_UNIT", host: { area: "bench", index: 0 }, guest: { area: "bench", index: 1 } },
    );
    assert.equal(same.events[0]?.type, "rejected");
  });

  it("reads old prep saves and version 2 battle saves", () => {
    const state = runOf(1);
    assert.equal(parseRun(JSON.stringify(state))?.phase, "prep");
    assert.equal(parseRun(encodeRun(state, 2))?.gold, state.gold);
    const battle = dispatch(state, { type: "START_BATTLE" }).state;
    assert.equal(parseRun(encodeRun(battle ?? state, 4))?.phase, "battle");
    assert.equal(parseRun(JSON.stringify({ ...state, phase: "summary" })), null);
  });
});

describe("source guards", () => {
  it("keeps the core free of ambient randomness and host clocks", () => {
    const banned = /Math\.random|\bDate\b|\bperformance\b|\bconsole\b/;
    for (const file of walk(join(here), (name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))) {
      const text = readFileSync(file, "utf8");
      assert.equal(banned.test(text), false, file);
    }
  });

  it("keeps Cyrillic inside the locale dictionary", () => {
    const cyrillic = /[\u0400-\u04FF]/;
    const root = join(here, "..");
    for (const file of walk(root, (name) => name.endsWith(".ts") || name.endsWith(".tsx"))) {
      if (file.includes(`${join("src", "locales")}`)) continue;
      const text = readFileSync(file, "utf8");
      assert.equal(cyrillic.test(text), false, file);
    }
  });
});

function walk(dir: string, accept: (name: string) => boolean): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules") continue;
    const path = join(dir, entry);
    const info = statSync(path);
    if (info.isDirectory()) found.push(...walk(path, accept));
    else if (accept(entry)) found.push(path);
  }
  return found;
}
