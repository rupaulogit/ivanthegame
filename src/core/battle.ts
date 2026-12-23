import { BALANCE } from "../data/balance.ts";
import { ATK_SCALE, HP_SCALE } from "../data/curves.ts";
import { ENEMY_DEFS } from "../data/enemies.ts";
import { rowY, squadPos, unitStats } from "./army.ts";
import { pctMods } from "./brotherhood.ts";
import { rollOffers } from "./rewards.ts";
import type { BattleEnemy, BattleState, BattleUnit, GameEvent, RunState, SpawnPlanEntry } from "./types.ts";

const DT = 1 / BALANCE.battleHz;

function reject(state: RunState, command: string, reason: string): { state: RunState; events: GameEvent[] } {
  return { state, events: [{ type: "rejected", command, reason }] };
}

function cloneBattle(battle: BattleState): BattleState {
  return {
    ...battle,
    units: battle.units.map((unit) => ({ ...unit })),
    enemies: battle.enemies.map((enemy) => ({ ...enemy })),
  };
}

function relicOn(state: RunState, id: RunState["items"][number]): boolean {
  return state.items.includes(id);
}

function weakPlanIndex(plan: readonly SpawnPlanEntry[]): number {
  let best = -1;
  let score = -1;
  for (let index = 0; index < plan.length; index++) {
    const entry = plan[index];
    if (!entry) continue;
    const atk = ENEMY_DEFS[entry.enemyId].atk * (entry.elite ? BALANCE.eliteAtkMul : 1);
    if (atk > score) {
      score = atk;
      best = index;
    }
  }
  return best;
}

export function startBattle(state: RunState): { state: RunState; events: GameEvent[] } {
  if (state.phase !== "prep") return reject(state, "START_BATTLE", "phase");
  if (state.overflow.length > 0) return reject(state, "START_BATTLE", "overflow");

  const units: BattleUnit[] = [];
  for (let index = 0; index < state.squad.length; index++) {
    const unit = state.squad[index];
    if (!unit) continue;
    const pos = squadPos(index);
    const stats = unitStats(unit, pctMods(state, unit));
    const hair = relicOn(state, "horsehair") ? 1 + BALANCE.horsehairApsPct / 100 : 1;
    units.push({
      id: unit.id,
      defId: unit.defId,
      lane: pos.lane,
      row: pos.row,
      x: pos.lane,
      y: rowY(pos.row),
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      atk: stats.atk,
      aps: stats.aps * hair,
      range: stats.range,
      cooldown: 0,
      alive: true,
      flash: 0,
      shield: relicOn(state, "shield") ? BALANCE.relicShield : 0,
      firstStrike: relicOn(state, "boots"),
    });
  }

  const plan = state.plan.slice().sort((a, b) => a.tick - b.tick || a.lane - b.lane);
  const battle: BattleState = {
    tick: 0,
    units,
    enemies: [],
    plan,
    spawnIndex: 0,
    finished: false,
    outcome: "ongoing",
    goldEarned: 0,
    seq: state.nextId,
    shakeUntil: 0,
    skillUsed: false,
    skillUntil: 0,
    revives: relicOn(state, "living") ? 1 : 0,
    weakIndex: relicOn(state, "deadwater") ? weakPlanIndex(plan) : -1,
  };
  return { state: { ...state, phase: "battle", battle }, events: [{ type: "battle_started" }] };
}

function spawnEnemy(battle: BattleState, entry: SpawnPlanEntry, wave: number): number {
  const def = ENEMY_DEFS[entry.enemyId];
  const hpScale = HP_SCALE[wave - 1] ?? 1;
  const atkScale = ATK_SCALE[wave - 1] ?? 1;
  let maxHp = Math.floor(def.hp * hpScale);
  let atk = Math.floor(def.atk * atkScale);
  let hp = maxHp;
  let leakDamage: number = BALANCE.leakNormal;
  if (entry.elite) {
    maxHp = Math.floor(maxHp * BALANCE.eliteHpMul);
    atk = Math.floor(atk * BALANCE.eliteAtkMul);
    hp = Math.max(1, Math.floor(maxHp * BALANCE.eliteHpFrac));
    leakDamage = BALANCE.leakElite;
  }
  const id = battle.seq;
  battle.seq += 1;
  const enemy: BattleEnemy = {
    id,
    defId: entry.enemyId,
    lane: entry.lane,
    x: entry.lane,
    y: 0,
    hp,
    maxHp,
    atk,
    speed: def.speed,
    aps: def.aps,
    range: def.role === "flying" ? BALANCE.flyingRange : BALANCE.meleeStop,
    role: def.role,
    cooldown: 0,
    alive: true,
    elite: entry.elite,
    cost: def.cost,
    leakDamage,
    flash: 0,
  };
  battle.enemies.push(enemy);
  return id;
}

function frontUnit(battle: BattleState, lane: number): BattleUnit | null {
  let best: BattleUnit | null = null;
  for (const unit of battle.units) {
    if (!unit.alive || unit.lane !== lane) continue;
    if (!best || unit.y < best.y || (unit.y === best.y && unit.id < best.id)) best = unit;
  }
  return best;
}

function flyingTarget(battle: BattleState): BattleUnit | null {
  let backY = -1;
  for (const unit of battle.units) if (unit.alive && unit.y > backY) backY = unit.y;
  if (backY < 0) return null;
  let best: BattleUnit | null = null;
  for (const unit of battle.units) {
    if (!unit.alive || unit.y !== backY) continue;
    if (!best || unit.hp < best.hp || (unit.hp === best.hp && unit.id < best.id)) best = unit;
  }
  return best;
}

function nearestEnemy(battle: BattleState, unit: BattleUnit): BattleEnemy | null {
  let best: BattleEnemy | null = null;
  let bestD = 0;
  const range2 = unit.range * unit.range;
  for (const enemy of battle.enemies) {
    if (!enemy.alive) continue;
    const dx = enemy.x - unit.x;
    const dy = enemy.y - unit.y;
    const dist2 = dx * dx + dy * dy;
    if (dist2 > range2) continue;
    if (
      !best ||
      dist2 < bestD ||
      (dist2 === bestD && (enemy.hp < best.hp || (enemy.hp === best.hp && enemy.id < best.id)))
    ) {
      best = enemy;
      bestD = dist2;
    }
  }
  return best;
}

function deal(target: { hp: number; alive: boolean; flash: number }, amount: number): number {
  const damage = Math.max(1, Math.floor(amount));
  target.hp -= damage;
  target.flash = BALANCE.flashTicks;
  if (target.hp <= 0) {
    target.hp = 0;
    target.alive = false;
  }
  return damage;
}

function dealUnit(battle: BattleState, unit: BattleUnit, amount: number): number {
  let damage = Math.max(1, Math.floor(amount));
  const shield = unit.shield ?? 0;
  if (shield > 0) {
    const absorbed = shield < damage ? shield : damage;
    unit.shield = shield - absorbed;
    damage -= absorbed;
  }
  unit.flash = BALANCE.flashTicks;
  if (damage <= 0) return 0;
  unit.hp -= damage;
  if (unit.hp <= 0) {
    if (battle.revives > 0) {
      battle.revives -= 1;
      unit.hp = Math.max(1, Math.floor(unit.maxHp * BALANCE.reviveFrac));
      unit.alive = true;
    } else {
      unit.hp = 0;
      unit.alive = false;
    }
  }
  return damage;
}

const SKILL_TICKS = 5 * BALANCE.battleHz;
const SKILL_APS = 1.2;
const SKILL_SHIELD = 0.15;

export function useHeroSkill(state: RunState): { state: RunState; events: GameEvent[] } {
  if (state.phase !== "battle" || !state.battle || state.battle.finished) {
    return reject(state, "USE_HERO_SKILL", "phase");
  }
  if (state.battle.skillUsed) return reject(state, "USE_HERO_SKILL", "used");
  const battle = cloneBattle(state.battle);
  battle.skillUsed = true;
  battle.skillUntil = battle.tick + SKILL_TICKS;
  for (const unit of battle.units) {
    if (!unit.alive) continue;
    unit.shield = (unit.shield ?? 0) + Math.floor(unit.maxHp * SKILL_SHIELD);
  }
  return { state: { ...state, battle }, events: [{ type: "hero_skill" }] };
}

function moveMelee(battle: BattleState, enemy: BattleEnemy, step: number) {
  const blocker = frontUnit(battle, enemy.lane);
  if (!blocker) {
    enemy.y += step;
    return;
  }
  const dx = blocker.x - enemy.x;
  const stop2 = BALANCE.meleeStop * BALANCE.meleeStop;
  const dy = blocker.y - enemy.y;
  if (dx * dx + dy * dy <= stop2) return;
  enemy.y += step;
  const dyAfter = blocker.y - enemy.y;
  if (dx * dx + dyAfter * dyAfter < stop2) {
    const reach = Math.sqrt(Math.max(0, stop2 - dx * dx));
    enemy.y = blocker.y - reach;
  }
}

function moveFlying(battle: BattleState, enemy: BattleEnemy, step: number) {
  const target = flyingTarget(battle);
  if (!target) {
    enemy.y += step;
    return;
  }
  const dx = target.x - enemy.x;
  const dy = target.y - enemy.y;
  const dist2 = dx * dx + dy * dy;
  if (dist2 <= enemy.range * enemy.range) return;
  const dist = Math.sqrt(dist2);
  const travel = step < dist ? step : dist;
  enemy.x += (dx / dist) * travel;
  enemy.y += (dy / dist) * travel;
}

/**
 * One fixed 1/30 s tick. The battle object is cloned by the caller and then mutated.
 * Units strike before enemies on the same tick.
 */
export function stepBattle(state: RunState, emitEvents = true): { state: RunState; events: GameEvent[] } {
  if (state.phase !== "battle" || !state.battle || state.battle.finished) {
    return reject(state, "STEP_BATTLE", "phase");
  }
  const events: GameEvent[] = [];
  const battle = cloneBattle(state.battle);
  battle.tick += 1;
  const seconds = battle.tick / BALANCE.battleHz;
  const enrage =
    seconds > BALANCE.enrageAfterSec ? 1 + BALANCE.enragePerSec * (seconds - BALANCE.enrageAfterSec) : 1;
  let gold = state.gold;
  let izbaHp = state.izbaHp;

  for (const unit of battle.units) if (unit.flash > 0) unit.flash -= 1;
  for (const enemy of battle.enemies) if (enemy.flash > 0) enemy.flash -= 1;

  while (battle.spawnIndex < battle.plan.length) {
    const entry = battle.plan[battle.spawnIndex];
    if (!entry || entry.tick > battle.tick) break;
    const weakening = relicOn(state, "deadwater") && battle.spawnIndex === battle.weakIndex;
    const id = spawnEnemy(battle, entry, state.wave);
    if (weakening) {
      const spawned = battle.enemies[battle.enemies.length - 1];
      if (spawned) spawned.atk = Math.max(1, Math.floor((spawned.atk * (100 - BALANCE.deadWaterPct)) / 100));
    }
    battle.spawnIndex += 1;
    if (emitEvents) events.push({ type: "enemy_spawned", id });
  }

  for (const enemy of battle.enemies) {
    if (!enemy.alive) continue;
    const step = enemy.speed * DT * enrage;
    if (enemy.role === "flying") moveFlying(battle, enemy, step);
    else moveMelee(battle, enemy, step);
    if (enemy.alive && enemy.y >= BALANCE.izbaY) {
      enemy.alive = false;
      let leak = enemy.leakDamage;
      if (relicOn(state, "birch")) leak = Math.max(1, Math.floor((leak * (100 - BALANCE.birchPct)) / 100));
      izbaHp -= leak;
      battle.shakeUntil = battle.tick + BALANCE.flashTicks;
      if (emitEvents) events.push({ type: "izba_damaged", amount: leak });
    }
  }

  const units = battle.units.slice().sort((a, b) => a.id - b.id);
  const skilled = battle.skillUsed && battle.tick <= battle.skillUntil;
  for (const unit of units) {
    if (!unit.alive) continue;
    unit.cooldown -= DT;
    if (unit.cooldown > 0) continue;
    const target = nearestEnemy(battle, unit);
    if (!target) continue;
    let atk = unit.atk;
    if (unit.firstStrike) {
      atk = Math.floor(atk * BALANCE.bootsAtkMul);
      unit.firstStrike = false;
    }
    const damage = deal(target, atk);
    unit.cooldown = 1 / (unit.aps * (skilled ? SKILL_APS : 1));
    unit.flash = BALANCE.flashTicks;
    if (emitEvents) events.push({ type: "unit_attacked", sourceId: unit.id, targetId: target.id, damage });
    if (!target.alive) {
      gold += target.cost;
      battle.goldEarned += target.cost;
      if (emitEvents) events.push({ type: "enemy_died", id: target.id, gold: target.cost });
    }
  }

  const enemies = battle.enemies.slice().sort((a, b) => a.id - b.id);
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    enemy.cooldown -= DT;
    if (enemy.cooldown > 0) continue;
    const target = enemy.role === "flying" ? flyingTarget(battle) : frontUnit(battle, enemy.lane);
    if (!target?.alive) continue;
    const dx = target.x - enemy.x;
    const dy = target.y - enemy.y;
    const reach = enemy.role === "flying" ? enemy.range : BALANCE.meleeStop;
    if (dx * dx + dy * dy > reach * reach + 1e-9) continue;
    const damage = dealUnit(battle, target, enemy.atk * enrage);
    enemy.cooldown = 1 / enemy.aps;
    if (emitEvents && damage > 0) events.push({ type: "unit_attacked", sourceId: enemy.id, targetId: target.id, damage });
  }

  if (relicOn(state, "firefeather") && battle.tick % BALANCE.featherTicks === 0) {
    let ember: BattleEnemy | null = null;
    for (const enemy of battle.enemies) {
      if (!enemy.alive) continue;
      if (!ember || enemy.y < ember.y || (enemy.y === ember.y && enemy.id < ember.id)) ember = enemy;
    }
    if (ember) {
      const damage = deal(ember, BALANCE.featherDamage);
      if (emitEvents) events.push({ type: "unit_attacked", sourceId: 0, targetId: ember.id, damage });
      if (!ember.alive) {
        gold += ember.cost;
        battle.goldEarned += ember.cost;
        if (emitEvents) events.push({ type: "enemy_died", id: ember.id, gold: ember.cost });
      }
    }
  }

  if (izbaHp <= 0) {
    battle.finished = true;
    battle.outcome = "defeat";
    return {
      state: { ...state, battle, gold, izbaHp: 0, phase: "summary", victory: false },
      events: emitEvents ? [...events, { type: "run_ended", victory: false }] : [],
    };
  }

  const pending = battle.spawnIndex < battle.plan.length;
  const living = battle.enemies.some((enemy) => enemy.alive);
  if (!pending && !living) {
    battle.finished = true;
    battle.outcome = "clear";
    const bonus = BALANCE.waveClearBase + BALANCE.waveClearPerWave * state.wave;
    let cleared: RunState = {
      ...state,
      battle,
      gold: gold + bonus,
      izbaHp,
      phase: "wave_clear",
      waveClearGold: bonus,
      offers: [],
    };
    if (state.wave < state.maxWaves) {
      const rolled = rollOffers(cleared);
      cleared = { ...rolled.state, offers: rolled.offers };
    }
    return {
      state: cleared,
      events: emitEvents ? [...events, { type: "wave_completed", bonus, killsGold: battle.goldEarned }] : [],
    };
  }

  return { state: { ...state, battle, gold, izbaHp }, events: emitEvents ? events : [] };
}
