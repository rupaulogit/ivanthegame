import { i as __toESM } from "../_runtime.mjs";
import { K as require_react, b as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as Settings, c as Heart, i as Star, l as Coins, o as Pin, r as Swords, s as Lock, t as Trophy, u as BookOpen } from "../_libs/lucide-react.mjs";
import { n as t } from "./router-B-03lPWw.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-BXMDyUBh.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
/** Starting balance values. Tuned later by the balance bot — never inline these in the engine. */
var BALANCE = {
	startGold: 10,
	izbaMaxHp: 20,
	pickLimit: 3,
	pinLimit: 2,
	cascadeMax: 3,
	benchSize: 3,
	squadLanes: 3,
	squadRows: 3,
	unlockedRows: 2,
	coinPickGold: 8,
	coinTripleGold: 30,
	releaseGold: 3,
	spinBaseCost: 6,
	spinCostStep: 4,
	chargeGrant: 3,
	chargeCarryCap: 3,
	ivanLuck: 10,
	kinPerStar: .08,
	kinCap: .4,
	luckMin: 0,
	luckMax: 100,
	battleHz: 30,
	meleeStop: .8,
	flyingRange: .9,
	leakNormal: 1,
	leakElite: 3,
	enrageAfterSec: 60,
	enragePerSec: .05,
	waveClearBase: 10,
	waveClearPerWave: 2,
	offerCount: 3,
	cellCost: 14,
	appleHeal: 6,
	purseGold: 12,
	keyRefund: 8,
	maxWaves: 3,
	eliteHpMul: 3,
	eliteAtkMul: 1.5,
	eliteHpFrac: .5,
	eliteSpawnTick: 45,
	flashTicks: 8,
	izbaY: 10,
	ivanLane: 1,
	ivanRow: 0
};
var STAR_MULT = {
	1: 1,
	2: 1.8,
	3: 3.24
};
var RARITY_MOD = {
	common: {
		intercept: 1,
		slope: -.003,
		min: .5
	},
	uncommon: {
		intercept: 1,
		slope: 0,
		min: 1
	},
	rare: {
		intercept: 1,
		slope: .01,
		min: 0
	},
	epic: {
		intercept: 1,
		slope: .02,
		min: 0
	},
	bane: {
		intercept: 1,
		slope: -.004,
		min: .4
	}
};
/** Squad row y on the battlefield (front, middle, back). */
var ROW_Y = [
	7,
	8,
	9
];
var LINES = [
	[
		0,
		1,
		2
	],
	[
		3,
		4,
		5
	],
	[
		6,
		7,
		8
	],
	[
		0,
		3,
		6
	],
	[
		1,
		4,
		7
	],
	[
		2,
		5,
		8
	]
];
var UNIT_DEFS = {
	hero_ivan: {
		id: "hero_ivan",
		hp: 220,
		atk: 16,
		aps: 1,
		range: 1.2
	},
	unit_goat: {
		id: "unit_goat",
		hp: 90,
		atk: 9,
		aps: 1.2,
		range: 1
	},
	unit_cat: {
		id: "unit_cat",
		hp: 70,
		atk: 12,
		aps: 1.6,
		range: 1.2
	},
	unit_bear: {
		id: "unit_bear",
		hp: 260,
		atk: 20,
		aps: .7,
		range: 1
	}
};
function clamp(n, lo, hi) {
	if (n < lo) return lo;
	if (n > hi) return hi;
	return n;
}
function squadIndex(lane, row) {
	return lane * BALANCE.squadRows + row;
}
function squadPos(index) {
	return {
		lane: Math.floor(index / BALANCE.squadRows),
		row: index % BALANCE.squadRows
	};
}
function isSquadOpen(unlocked, index) {
	return unlocked[index] === true;
}
function startingUnlocked() {
	return Array.from({ length: BALANCE.squadLanes * BALANCE.squadRows }, (_, index) => squadPos(index).row < BALANCE.unlockedRows);
}
function rowY(row) {
	return ROW_Y[row] ?? ROW_Y[0];
}
function makeUnit(id, defId, stars) {
	return {
		id,
		defId,
		stars,
		bonusHp: 0,
		bonusAtk: 0,
		sworn: []
	};
}
/** Final stat = floor((base × starMult + absorbedBonus) × (100 + pct) / 100). */
function unitStats(unit, pct) {
	const def = UNIT_DEFS[unit.defId];
	const mult = STAR_MULT[unit.stars];
	const hpPct = pct?.hpPct ?? 0;
	const atkPct = pct?.atkPct ?? 0;
	return {
		maxHp: Math.floor((def.hp * mult + unit.bonusHp) * (100 + hpPct) / 100),
		atk: Math.floor((def.atk * mult + unit.bonusAtk) * (100 + atkPct) / 100),
		aps: def.aps,
		range: def.range
	};
}
function starsOf(state, defId) {
	let stars = 0;
	for (const unit of state.squad) if (unit && unit.defId === defId) stars += unit.stars;
	for (const unit of state.bench) if (unit && unit.defId === defId) stars += unit.stars;
	return stars;
}
/** Bench first, then the first open squad cell, otherwise the overflow queue. */
function placeUnit(state, unit) {
	const benchIndex = state.bench.findIndex((cell) => cell === null);
	if (benchIndex >= 0) {
		const bench = state.bench.slice();
		bench[benchIndex] = unit;
		return {
			...state,
			bench
		};
	}
	const open = firstOpenSquad(state.squad, state.unlocked);
	if (open !== null) {
		const squad = state.squad.slice();
		squad[open] = unit;
		return {
			...state,
			squad
		};
	}
	return {
		...state,
		overflow: [...state.overflow, unit]
	};
}
function firstOpenSquad(squad, unlocked) {
	for (let index = 0; index < squad.length; index++) {
		if (!isSquadOpen(unlocked, index)) continue;
		if (squad[index] === null) return index;
	}
	return null;
}
function luckOf(state) {
	return clamp(state.squad.some((unit) => unit?.defId === "hero_ivan") ? BALANCE.ivanLuck : 0, BALANCE.luckMin, BALANCE.luckMax);
}
/** Innate percent mods. They apply only while the unit stands in the squad. */
var TRAITS = {
	hero_ivan: {
		id: "fool",
		hpPct: 0,
		atkPct: 0
	},
	unit_goat: {
		id: "stubborn",
		hpPct: 15,
		atkPct: 0
	},
	unit_cat: {
		id: "sly",
		hpPct: 0,
		atkPct: 15
	},
	unit_bear: {
		id: "hide",
		hpPct: 20,
		atkPct: 0
	}
};
/** Both species must be fielded. Percents land on each of the pair. */
var BONDS = [
	{
		id: "yard",
		a: "unit_goat",
		b: "unit_cat",
		hpPct: 0,
		atkPct: 8
	},
	{
		id: "hidehorn",
		a: "unit_goat",
		b: "unit_bear",
		hpPct: 10,
		atkPct: 0
	},
	{
		id: "woodlore",
		a: "unit_cat",
		b: "unit_bear",
		hpPct: 0,
		atkPct: 8
	},
	{
		id: "herd",
		a: "hero_ivan",
		b: "unit_goat",
		hpPct: 8,
		atkPct: 0
	},
	{
		id: "counsel",
		a: "hero_ivan",
		b: "unit_cat",
		hpPct: 0,
		atkPct: 10
	},
	{
		id: "might",
		a: "hero_ivan",
		b: "unit_bear",
		hpPct: 10,
		atkPct: 0
	}
];
/** Highest matching row wins. Kinds = distinct animals fielded or sworn into Ivan. */
var TITLES = [
	{
		id: "tsarevich",
		minKinds: 3,
		hpPct: 12,
		atkPct: 12
	},
	{
		id: "bogatyr",
		minKinds: 2,
		hpPct: 8,
		atkPct: 8
	},
	{
		id: "sworn",
		minKinds: 1,
		hpPct: 8,
		atkPct: 0
	},
	{
		id: "fool",
		minKinds: 0,
		hpPct: 0,
		atkPct: 0
	}
];
/** Leftover stars above 3 and cross-brotherhood, as percents of a raw stat. */
var ABSORB = {
	leftoverPct: 50,
	crossPct: 35
};
function bondsOf(defId) {
	return BONDS.filter((bond) => bond.a === defId || bond.b === defId);
}
/** Reward-card ids. Ribbon and spindle stay on the run; the rest resolve at once. */
var REWARDS = [
	"ribbon",
	"spindle",
	"apple",
	"key",
	"purse"
];
var ITEM_MOD = {
	ribbonHpPct: 8,
	spindleAtkPct: 8
};
function isRewardId(value) {
	return REWARDS.includes(value);
}
var ZERO_MODS = {
	hpPct: 0,
	atkPct: 0
};
function asStars(sum) {
	if (sum <= 1) return 1;
	if (sum === 2) return 2;
	return 3;
}
function unionSworn(hostDef, lists) {
	const out = [];
	for (const list of lists) for (const id of list) {
		if (id === "hero_ivan" || id === hostDef || out.includes(id)) continue;
		out.push(id);
	}
	return out;
}
function absorbKind(host, guest) {
	if (host.id === guest.id || guest.defId === "hero_ivan") return null;
	if (host.defId === guest.defId) return "merge";
	if (host.sworn.includes(guest.defId)) return null;
	return "cross";
}
/** Same species stacks stars. A different species is sworn in once, as flat stats. */
function absorbUnits(host, guest) {
	const kind = absorbKind(host, guest);
	if (!kind) return null;
	if (kind === "merge") {
		const sum = host.stars + guest.stars;
		const stars = asStars(sum);
		const leftover = sum - stars;
		const def = UNIT_DEFS[host.defId];
		return {
			...host,
			stars,
			bonusHp: host.bonusHp + guest.bonusHp + Math.floor(def.hp * leftover * ABSORB.leftoverPct / 100),
			bonusAtk: host.bonusAtk + guest.bonusAtk + Math.floor(def.atk * leftover * ABSORB.leftoverPct / 100),
			sworn: unionSworn(host.defId, [host.sworn, guest.sworn])
		};
	}
	const raw = unitStats(guest);
	return {
		...host,
		bonusHp: host.bonusHp + Math.floor(raw.maxHp * ABSORB.crossPct / 100),
		bonusAtk: host.bonusAtk + Math.floor(raw.atk * ABSORB.crossPct / 100),
		sworn: unionSworn(host.defId, [
			host.sworn,
			guest.sworn,
			[guest.defId]
		])
	};
}
function absorbTargets(state, guest) {
	const slots = [];
	for (let index = 0; index < state.squad.length; index++) if (isSquadOpen(state.unlocked, index)) slots.push({
		area: "squad",
		index
	});
	for (let index = 0; index < state.bench.length; index++) slots.push({
		area: "bench",
		index
	});
	const targets = [];
	for (const slot of slots) {
		const host = slot.area === "squad" ? state.squad[slot.index] : state.bench[slot.index];
		if (!host) continue;
		const kind = absorbKind(host, guest);
		const next = kind ? absorbUnits(host, guest) : null;
		if (!kind || !next) continue;
		targets.push({
			slot,
			host,
			next,
			kind
		});
	}
	return targets;
}
function fielded(state) {
	const present = /* @__PURE__ */ new Set();
	for (const unit of state.squad) if (unit) present.add(unit.defId);
	return present;
}
function activeBonds(state) {
	const present = fielded(state);
	return BONDS.filter((bond) => present.has(bond.a) && present.has(bond.b));
}
/** Animals standing in the squad, plus any species already sworn into Ivan. */
function brotherKinds(state) {
	const kinds = [];
	const add = (id) => {
		if (id === "hero_ivan" || kinds.includes(id)) return;
		kinds.push(id);
	};
	for (const unit of state.squad) if (unit) add(unit.defId);
	for (const unit of state.squad) if (unit?.defId === "hero_ivan") for (const id of unit.sworn) add(id);
	for (const unit of state.bench) if (unit?.defId === "hero_ivan") for (const id of unit.sworn) add(id);
	return kinds;
}
function titleForKinds(kinds) {
	for (const title of TITLES) if (kinds >= title.minKinds) return title;
	return TITLES[TITLES.length - 1] ?? TITLES[0];
}
function ivanTitle(state) {
	return titleForKinds(brotherKinds(state).length).id;
}
function pctMods(state, unit) {
	if (!state.squad.some((other) => other?.id === unit.id)) return ZERO_MODS;
	const trait = TRAITS[unit.defId];
	let hpPct = trait.hpPct;
	let atkPct = trait.atkPct;
	for (const bond of activeBonds(state)) {
		if (bond.a !== unit.defId && bond.b !== unit.defId) continue;
		hpPct += bond.hpPct;
		atkPct += bond.atkPct;
	}
	if (unit.defId === "hero_ivan") {
		const title = titleForKinds(brotherKinds(state).length);
		hpPct += title.hpPct;
		atkPct += title.atkPct;
	}
	for (const item of state.items) {
		if (item === "ribbon") hpPct += ITEM_MOD.ribbonHpPct;
		if (item === "spindle") atkPct += ITEM_MOD.spindleAtkPct;
	}
	return {
		hpPct,
		atkPct
	};
}
/**
* Precomputed enemy scaling for the M1 slice (waves 1–3).
* HP × 1.13^(w−1), ATK × 1.07^(w−1). Literal products — the engine must not call Math.pow.
* w1: 1.13^0 = 1, 1.07^0 = 1
* w2: 1.13, 1.07
* w3: 1.13×1.13 = 1.2769, 1.07×1.07 = 1.1449
*/
var HP_SCALE = [
	1,
	1.13,
	1.2769
];
var ATK_SCALE = [
	1,
	1.07,
	1.1449
];
var ENEMY_DEFS = {
	enemy_ghoul: {
		id: "enemy_ghoul",
		hp: 60,
		atk: 8,
		speed: .6,
		cost: 1,
		aps: 1,
		role: "melee"
	},
	enemy_werewolf: {
		id: "enemy_werewolf",
		hp: 45,
		atk: 7,
		speed: 1.2,
		cost: 1,
		aps: 1,
		role: "melee"
	},
	enemy_raven: {
		id: "enemy_raven",
		hp: 30,
		atk: 6,
		speed: 1,
		cost: 1,
		aps: 1,
		role: "flying"
	}
};
/** mulberry32. Returns the next unit interval and the updated uint32 state. */
function mulberry32(seed) {
	let a = seed + 1831565813 | 0;
	let t = Math.imul(a ^ a >>> 15, 1 | a);
	t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
	const value = ((t ^ t >>> 14) >>> 0) / 4294967296;
	return {
		state: a >>> 0,
		value
	};
}
/** splitmix32, used once to fan the run seed into four independent streams. */
function splitmix32(seed) {
	const x = seed + 2654435769 | 0;
	let z = x;
	z = Math.imul(z ^ z >>> 16, 2246822507);
	z = Math.imul(z ^ z >>> 13, 3266489909);
	const value = (z ^ z >>> 16) >>> 0;
	return {
		state: x >>> 0,
		value
	};
}
function splitStreams(seed) {
	let x = seed >>> 0;
	const take = () => {
		const next = splitmix32(x);
		x = next.state;
		return next.value;
	};
	return {
		slot: take(),
		battle: take(),
		waves: take(),
		rewards: take()
	};
}
function drawStream(state, stream) {
	const next = mulberry32(state.rng[stream]);
	return {
		state: {
			...state,
			rng: {
				...state.rng,
				[stream]: next.state
			}
		},
		value: next.value
	};
}
function reject$2(state, command, reason) {
	return {
		state,
		events: [{
			type: "rejected",
			command,
			reason
		}]
	};
}
/** Three distinct cards, drawn without replacement from the rewards stream. */
function rollOffers(state) {
	const bag = [...REWARDS];
	const offers = [];
	let next = state;
	while (offers.length < BALANCE.offerCount && bag.length > 0) {
		const drawn = drawStream(next, "rewards");
		next = drawn.state;
		const index = Math.floor(drawn.value * bag.length) % bag.length;
		const picked = bag.splice(index, 1)[0];
		if (picked) offers.push(picked);
	}
	return {
		state: next,
		offers
	};
}
function takeReward(state, id) {
	if (state.phase !== "wave_clear") return reject$2(state, "TAKE_REWARD", "phase");
	if (!state.offers.includes(id)) return reject$2(state, "TAKE_REWARD", "offer");
	const events = [];
	let next = {
		...state,
		offers: []
	};
	if (id === "ribbon" || id === "spindle") next = {
		...next,
		items: [...next.items, id]
	};
	else if (id === "apple") {
		const healed = Math.min(BALANCE.appleHeal, Math.max(0, next.izbaMax - next.izbaHp));
		next = {
			...next,
			izbaHp: next.izbaHp + healed
		};
	} else if (id === "purse") {
		next = {
			...next,
			gold: next.gold + BALANCE.purseGold
		};
		events.push({
			type: "gold_gained",
			amount: BALANCE.purseGold,
			source: "reward"
		});
	} else {
		const index = next.unlocked.findIndex((open) => !open);
		if (index < 0) {
			next = {
				...next,
				gold: next.gold + BALANCE.keyRefund
			};
			events.push({
				type: "gold_gained",
				amount: BALANCE.keyRefund,
				source: "reward"
			});
		} else {
			const unlocked = next.unlocked.slice();
			unlocked[index] = true;
			next = {
				...next,
				unlocked
			};
			events.push({
				type: "cell_unlocked",
				index
			});
		}
	}
	events.push({
		type: "reward_taken",
		id
	});
	return {
		state: next,
		events
	};
}
function unlockCell(state, index) {
	if (state.phase !== "prep") return reject$2(state, "UNLOCK_CELL", "phase");
	if (!Number.isInteger(index) || index < 0 || index >= state.unlocked.length) return reject$2(state, "UNLOCK_CELL", "cell");
	if (state.unlocked[index]) return reject$2(state, "UNLOCK_CELL", "open");
	if (state.gold < BALANCE.cellCost) return reject$2(state, "UNLOCK_CELL", "gold");
	const unlocked = state.unlocked.slice();
	unlocked[index] = true;
	return {
		state: {
			...state,
			unlocked,
			gold: state.gold - BALANCE.cellCost
		},
		events: [{
			type: "cell_unlocked",
			index
		}]
	};
}
var DT = 1 / BALANCE.battleHz;
function reject$1(state, command, reason) {
	return {
		state,
		events: [{
			type: "rejected",
			command,
			reason
		}]
	};
}
function cloneBattle(battle) {
	return {
		...battle,
		units: battle.units.map((unit) => ({ ...unit })),
		enemies: battle.enemies.map((enemy) => ({ ...enemy }))
	};
}
function startBattle(state) {
	if (state.phase !== "prep") return reject$1(state, "START_BATTLE", "phase");
	if (state.overflow.length > 0) return reject$1(state, "START_BATTLE", "overflow");
	const units = [];
	for (let index = 0; index < state.squad.length; index++) {
		const unit = state.squad[index];
		if (!unit) continue;
		const pos = squadPos(index);
		const stats = unitStats(unit, pctMods(state, unit));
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
			aps: stats.aps,
			range: stats.range,
			cooldown: 0,
			alive: true,
			flash: 0
		});
	}
	const battle = {
		tick: 0,
		units,
		enemies: [],
		plan: state.plan.slice().sort((a, b) => a.tick - b.tick || a.lane - b.lane),
		spawnIndex: 0,
		finished: false,
		outcome: "ongoing",
		goldEarned: 0,
		seq: state.nextId,
		shakeUntil: 0
	};
	return {
		state: {
			...state,
			phase: "battle",
			battle
		},
		events: [{ type: "battle_started" }]
	};
}
function spawnEnemy(battle, entry, wave) {
	const def = ENEMY_DEFS[entry.enemyId];
	const hpScale = HP_SCALE[wave - 1] ?? 1;
	const atkScale = ATK_SCALE[wave - 1] ?? 1;
	let maxHp = Math.floor(def.hp * hpScale);
	let atk = Math.floor(def.atk * atkScale);
	let hp = maxHp;
	let leakDamage = BALANCE.leakNormal;
	if (entry.elite) {
		maxHp = Math.floor(maxHp * BALANCE.eliteHpMul);
		atk = Math.floor(atk * BALANCE.eliteAtkMul);
		hp = Math.max(1, Math.floor(maxHp * BALANCE.eliteHpFrac));
		leakDamage = BALANCE.leakElite;
	}
	const id = battle.seq;
	battle.seq += 1;
	const enemy = {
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
		flash: 0
	};
	battle.enemies.push(enemy);
	return id;
}
function frontUnit(battle, lane) {
	let best = null;
	for (const unit of battle.units) {
		if (!unit.alive || unit.lane !== lane) continue;
		if (!best || unit.y < best.y || unit.y === best.y && unit.id < best.id) best = unit;
	}
	return best;
}
function flyingTarget(battle) {
	let backY = -1;
	for (const unit of battle.units) if (unit.alive && unit.y > backY) backY = unit.y;
	if (backY < 0) return null;
	let best = null;
	for (const unit of battle.units) {
		if (!unit.alive || unit.y !== backY) continue;
		if (!best || unit.hp < best.hp || unit.hp === best.hp && unit.id < best.id) best = unit;
	}
	return best;
}
function nearestEnemy(battle, unit) {
	let best = null;
	let bestD = 0;
	const range2 = unit.range * unit.range;
	for (const enemy of battle.enemies) {
		if (!enemy.alive) continue;
		const dx = enemy.x - unit.x;
		const dy = enemy.y - unit.y;
		const dist2 = dx * dx + dy * dy;
		if (dist2 > range2) continue;
		if (!best || dist2 < bestD || dist2 === bestD && (enemy.hp < best.hp || enemy.hp === best.hp && enemy.id < best.id)) {
			best = enemy;
			bestD = dist2;
		}
	}
	return best;
}
function deal(target, amount) {
	const damage = Math.max(1, Math.floor(amount));
	target.hp -= damage;
	target.flash = BALANCE.flashTicks;
	if (target.hp <= 0) {
		target.hp = 0;
		target.alive = false;
	}
	return damage;
}
function moveMelee(battle, enemy, step) {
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
function moveFlying(battle, enemy, step) {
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
	enemy.x += dx / dist * travel;
	enemy.y += dy / dist * travel;
}
/**
* One fixed 1/30 s tick. The battle object is cloned by the caller and then mutated.
* Units strike before enemies on the same tick.
*/
function stepBattle(state, emitEvents = true) {
	if (state.phase !== "battle" || !state.battle || state.battle.finished) return reject$1(state, "STEP_BATTLE", "phase");
	const events = [];
	const battle = cloneBattle(state.battle);
	battle.tick += 1;
	const seconds = battle.tick / BALANCE.battleHz;
	const enrage = seconds > BALANCE.enrageAfterSec ? 1 + BALANCE.enragePerSec * (seconds - BALANCE.enrageAfterSec) : 1;
	let gold = state.gold;
	let izbaHp = state.izbaHp;
	for (const unit of battle.units) if (unit.flash > 0) unit.flash -= 1;
	for (const enemy of battle.enemies) if (enemy.flash > 0) enemy.flash -= 1;
	while (battle.spawnIndex < battle.plan.length) {
		const entry = battle.plan[battle.spawnIndex];
		if (!entry || entry.tick > battle.tick) break;
		const id = spawnEnemy(battle, entry, state.wave);
		battle.spawnIndex += 1;
		if (emitEvents) events.push({
			type: "enemy_spawned",
			id
		});
	}
	for (const enemy of battle.enemies) {
		if (!enemy.alive) continue;
		const step = enemy.speed * DT * enrage;
		if (enemy.role === "flying") moveFlying(battle, enemy, step);
		else moveMelee(battle, enemy, step);
		if (enemy.alive && enemy.y >= BALANCE.izbaY) {
			enemy.alive = false;
			izbaHp -= enemy.leakDamage;
			battle.shakeUntil = battle.tick + BALANCE.flashTicks;
			if (emitEvents) events.push({
				type: "izba_damaged",
				amount: enemy.leakDamage
			});
		}
	}
	const units = battle.units.slice().sort((a, b) => a.id - b.id);
	for (const unit of units) {
		if (!unit.alive) continue;
		unit.cooldown -= DT;
		if (unit.cooldown > 0) continue;
		const target = nearestEnemy(battle, unit);
		if (!target) continue;
		const damage = deal(target, unit.atk);
		unit.cooldown = 1 / unit.aps;
		unit.flash = BALANCE.flashTicks;
		if (emitEvents) events.push({
			type: "unit_attacked",
			sourceId: unit.id,
			targetId: target.id,
			damage
		});
		if (!target.alive) {
			gold += target.cost;
			battle.goldEarned += target.cost;
			if (emitEvents) events.push({
				type: "enemy_died",
				id: target.id,
				gold: target.cost
			});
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
		if (dx * dx + dy * dy > reach * reach) continue;
		const damage = deal(target, enemy.atk * enrage);
		enemy.cooldown = 1 / enemy.aps;
		if (emitEvents) events.push({
			type: "unit_attacked",
			sourceId: enemy.id,
			targetId: target.id,
			damage
		});
	}
	if (izbaHp <= 0) {
		battle.finished = true;
		battle.outcome = "defeat";
		return {
			state: {
				...state,
				battle,
				gold,
				izbaHp: 0,
				phase: "summary",
				victory: false
			},
			events: emitEvents ? [...events, {
				type: "run_ended",
				victory: false
			}] : []
		};
	}
	const pending = battle.spawnIndex < battle.plan.length;
	const living = battle.enemies.some((enemy) => enemy.alive);
	if (!pending && !living) {
		battle.finished = true;
		battle.outcome = "clear";
		const bonus = BALANCE.waveClearBase + BALANCE.waveClearPerWave * state.wave;
		let cleared = {
			...state,
			battle,
			gold: gold + bonus,
			izbaHp,
			phase: "wave_clear",
			waveClearGold: bonus,
			offers: []
		};
		if (state.wave < state.maxWaves) {
			const rolled = rollOffers(cleared);
			cleared = {
				...rolled.state,
				offers: rolled.offers
			};
		}
		return {
			state: cleared,
			events: emitEvents ? [...events, {
				type: "wave_completed",
				bonus,
				killsGold: battle.goldEarned
			}] : []
		};
	}
	return {
		state: {
			...state,
			battle,
			gold,
			izbaHp
		},
		events: emitEvents ? events : []
	};
}
/** M1 reel: five symbols. Weights keep their full-table values and are normalised at roll time. */
var SYMBOLS = [
	{
		id: "goat",
		rarity: "common",
		weight: 16,
		unitId: "unit_goat"
	},
	{
		id: "cat",
		rarity: "common",
		weight: 14,
		unitId: "unit_cat"
	},
	{
		id: "bear",
		rarity: "uncommon",
		weight: 11,
		unitId: "unit_bear"
	},
	{
		id: "coin",
		rarity: "common",
		weight: 14,
		unitId: null
	},
	{
		id: "likho",
		rarity: "bane",
		weight: 10,
		unitId: null
	}
];
var SYMBOL_BY_ID = {
	goat: SYMBOLS[0],
	cat: SYMBOLS[1],
	bear: SYMBOLS[2],
	coin: SYMBOLS[3],
	likho: SYMBOLS[4]
};
/** Hand-authored M1 waves. The budget generator arrives with act 1. */
var WAVE_DEFS = [
	{
		wave: 1,
		spanTicks: 240,
		groups: [{
			id: "enemy_ghoul",
			count: 4
		}, {
			id: "enemy_werewolf",
			count: 2
		}]
	},
	{
		wave: 2,
		spanTicks: 300,
		groups: [
			{
				id: "enemy_ghoul",
				count: 4
			},
			{
				id: "enemy_werewolf",
				count: 3
			},
			{
				id: "enemy_raven",
				count: 2
			}
		]
	},
	{
		wave: 3,
		spanTicks: 360,
		groups: [
			{
				id: "enemy_ghoul",
				count: 5
			},
			{
				id: "enemy_werewolf",
				count: 3
			},
			{
				id: "enemy_raven",
				count: 3
			}
		]
	}
];
function rarityMod(rarity, luck) {
	const row = RARITY_MOD[rarity];
	const clamped = luck < BALANCE.luckMin ? BALANCE.luckMin : luck > BALANCE.luckMax ? BALANCE.luckMax : luck;
	const value = row.intercept + row.slope * clamped;
	return value < row.min ? row.min : value;
}
function weightRows(luck, kin) {
	return SYMBOLS.map((symbol) => {
		const rarity = rarityMod(symbol.rarity, luck);
		let kinMod = 1;
		if (symbol.unitId) {
			const stars = kin[symbol.unitId] ?? 0;
			kinMod = 1 + Math.min(BALANCE.kinCap, BALANCE.kinPerStar * stars);
		}
		return {
			id: symbol.id,
			weight: symbol.weight * rarity * kinMod
		};
	});
}
function weightTable(state) {
	const kin = {};
	for (const symbol of SYMBOLS) if (symbol.unitId) kin[symbol.unitId] = starsOf(state, symbol.unitId);
	return weightRows(luckOf(state), kin);
}
function rollSymbol(table, u01) {
	let total = 0;
	for (const row of table) total += row.weight;
	const fallback = table[table.length - 1]?.id ?? "coin";
	if (total <= 0) return table[0]?.id ?? fallback;
	let cursor = u01 * total;
	for (const row of table) {
		cursor -= row.weight;
		if (cursor < 0) return row.id;
	}
	return fallback;
}
function symbolChances(state) {
	const table = weightTable(state);
	let total = 0;
	for (const row of table) total += row.weight;
	return table.map((row) => ({
		id: row.id,
		pct: total === 0 ? 0 : row.weight / total * 100
	}));
}
function defaultRoller(state) {
	const drawn = drawStream(state, "slot");
	return {
		state: drawn.state,
		symbol: rollSymbol(weightTable(drawn.state), drawn.value)
	};
}
function findTriples(grid) {
	const found = [];
	for (const line of LINES) {
		const first = grid[line[0]];
		if (!first) continue;
		if (line.every((index) => grid[index] === first)) found.push({
			cells: [...line],
			symbol: first
		});
	}
	return found;
}
function buildPlan(state) {
	const def = WAVE_DEFS[state.wave - 1];
	if (!def) return { state: {
		...state,
		plan: []
	} };
	let total = 0;
	for (const group of def.groups) total += group.count;
	const plan = [];
	let cursor = 0;
	let next = state;
	for (const group of def.groups) for (let n = 0; n < group.count; n++) {
		const laneDraw = drawStream(next, "waves");
		next = laneDraw.state;
		const lane = Math.floor(laneDraw.value * BALANCE.squadLanes) % BALANCE.squadLanes;
		const tick = Math.floor(cursor / Math.max(1, total) * def.spanTicks) + 1;
		plan.push({
			enemyId: group.id,
			lane,
			tick,
			elite: false
		});
		cursor += 1;
	}
	return { state: {
		...next,
		plan
	} };
}
function reject(state, command, reason) {
	return {
		state,
		events: [{
			type: "rejected",
			command,
			reason
		}]
	};
}
function applyTriple(state, symbol, events) {
	if (symbol === "coin") {
		events.push({
			type: "gold_gained",
			amount: BALANCE.coinTripleGold,
			source: "triple"
		});
		return {
			...state,
			gold: state.gold + BALANCE.coinTripleGold
		};
	}
	if (symbol === "likho") {
		const drawn = drawStream(state, "waves");
		const entry = {
			enemyId: "enemy_ghoul",
			lane: Math.floor(drawn.value * BALANCE.squadLanes) % BALANCE.squadLanes,
			tick: BALANCE.eliteSpawnTick,
			elite: true
		};
		events.push({ type: "elite_queued" });
		return {
			...drawn.state,
			plan: [...drawn.state.plan, entry]
		};
	}
	const linked = SYMBOL_BY_ID[symbol].unitId;
	if (!linked) return state;
	const unit = makeUnit(state.nextId, linked, 2);
	events.push({
		type: "unit_gained",
		defId: linked,
		stars: 2,
		source: "triple"
	});
	return placeUnit({
		...state,
		nextId: state.nextId + 1
	}, unit);
}
function resolveTriples(state, roller = defaultRoller) {
	const events = [];
	let next = {
		...state,
		grid: state.grid.slice(),
		pins: state.pins.slice()
	};
	for (let chain = 1; chain <= BALANCE.cascadeMax; chain++) {
		const lines = findTriples(next.grid);
		if (lines.length === 0) break;
		const clear = /* @__PURE__ */ new Set();
		for (const line of lines) {
			next = applyTriple(next, line.symbol, events);
			for (const cell of line.cells) clear.add(cell);
			events.push({
				type: "triple_scored",
				symbol: line.symbol,
				cells: [...line.cells]
			});
		}
		const grid = next.grid.slice();
		const pins = next.pins.slice();
		for (const cell of clear) {
			grid[cell] = null;
			pins[cell] = false;
		}
		next = {
			...next,
			grid,
			pins
		};
		if (chain === BALANCE.cascadeMax) break;
		for (let index = 0; index < grid.length; index++) {
			if (grid[index] !== null) continue;
			const rolled = roller(next);
			grid[index] = rolled.symbol;
			next = {
				...rolled.state,
				grid,
				pins
			};
		}
		next = {
			...next,
			grid,
			pins
		};
		events.push({
			type: "cascade",
			chain
		});
	}
	return {
		state: next,
		events
	};
}
function spin(state, roller = defaultRoller) {
	if (state.phase !== "prep") return reject(state, "SPIN", "phase");
	if (state.overflow.length > 0) return reject(state, "SPIN", "overflow");
	if (state.charges < 1) return reject(state, "SPIN", "charges");
	const events = [{ type: "spin_started" }];
	const grid = state.grid.slice();
	const pins = state.pins.slice();
	let next = {
		...state,
		charges: state.charges - 1,
		picksLeft: BALANCE.pickLimit,
		grid,
		pins
	};
	for (let column = 0; column < BALANCE.squadLanes; column++) {
		const symbols = [];
		for (let row = 0; row < BALANCE.squadRows; row++) {
			const index = row * BALANCE.squadLanes + column;
			const kept = pins[index] ? grid[index] : null;
			if (kept) {
				symbols.push(kept);
				continue;
			}
			const rolled = roller(next);
			grid[index] = rolled.symbol;
			next = {
				...rolled.state,
				grid,
				pins,
				charges: next.charges,
				picksLeft: next.picksLeft
			};
			symbols.push(rolled.symbol);
		}
		events.push({
			type: "column_rolled",
			column,
			symbols
		});
	}
	const scored = resolveTriples(next, roller);
	return {
		state: scored.state,
		events: [...events, ...scored.events]
	};
}
function togglePin(state, cell) {
	if (state.phase !== "prep") return reject(state, "TOGGLE_PIN", "phase");
	if (!Number.isInteger(cell) || cell < 0 || cell >= state.grid.length) return reject(state, "TOGGLE_PIN", "cell");
	const pins = state.pins.slice();
	if (pins[cell]) {
		pins[cell] = false;
		return {
			state: {
				...state,
				pins
			},
			events: [{
				type: "pin_changed",
				cell,
				pinned: false
			}]
		};
	}
	if (state.grid[cell] === null) return reject(state, "TOGGLE_PIN", "empty");
	let count = 0;
	for (const pinned of pins) if (pinned) count += 1;
	if (count >= BALANCE.pinLimit) return reject(state, "TOGGLE_PIN", "limit");
	pins[cell] = true;
	return {
		state: {
			...state,
			pins
		},
		events: [{
			type: "pin_changed",
			cell,
			pinned: true
		}]
	};
}
function pickCells(state, cells) {
	if (state.phase !== "prep") return reject(state, "PICK_CELLS", "phase");
	if (state.overflow.length > 0) return reject(state, "PICK_CELLS", "overflow");
	if (cells.length === 0 || cells.length > state.picksLeft) return reject(state, "PICK_CELLS", "count");
	const seen = /* @__PURE__ */ new Set();
	for (const cell of cells) {
		if (!Number.isInteger(cell) || cell < 0 || cell >= state.grid.length || seen.has(cell)) return reject(state, "PICK_CELLS", "cell");
		seen.add(cell);
		const symbol = state.grid[cell];
		if (!symbol || state.pins[cell] || symbol === "likho") return reject(state, "PICK_CELLS", "symbol");
	}
	const events = [];
	const grid = state.grid.slice();
	let next = {
		...state,
		grid
	};
	for (const cell of cells) {
		const symbol = grid[cell];
		if (!symbol) return reject(state, "PICK_CELLS", "symbol");
		grid[cell] = null;
		if (symbol === "coin") {
			next = {
				...next,
				gold: next.gold + BALANCE.coinPickGold,
				grid,
				picksLeft: next.picksLeft - 1
			};
			events.push({
				type: "gold_gained",
				amount: BALANCE.coinPickGold,
				source: "pick"
			});
		} else {
			const linked = SYMBOL_BY_ID[symbol].unitId;
			if (!linked) return reject(state, "PICK_CELLS", "symbol");
			const unit = makeUnit(next.nextId, linked, 1);
			next = placeUnit({
				...next,
				nextId: next.nextId + 1,
				grid,
				picksLeft: next.picksLeft - 1
			}, unit);
			events.push({
				type: "unit_gained",
				defId: linked,
				stars: 1,
				source: "pick"
			});
		}
		events.push({
			type: "cell_picked",
			cell,
			symbol
		});
	}
	return {
		state: next,
		events
	};
}
function buySpin(state) {
	if (state.phase !== "prep") return reject(state, "BUY_SPIN", "phase");
	const cost = spinPrice(state);
	if (state.gold < cost) return reject(state, "BUY_SPIN", "gold");
	return {
		state: {
			...state,
			gold: state.gold - cost,
			charges: state.charges + 1,
			purchasesThisWave: state.purchasesThisWave + 1
		},
		events: [{
			type: "spin_bought",
			cost
		}]
	};
}
function spinPrice(state) {
	return BALANCE.spinBaseCost + BALANCE.spinCostStep * state.purchasesThisWave;
}
function releaseOverflow(state) {
	if (!state.overflow[0]) return reject(state, "RESOLVE_OVERFLOW", "empty");
	return {
		state: {
			...state,
			overflow: state.overflow.slice(1),
			gold: state.gold + BALANCE.releaseGold
		},
		events: [{
			type: "gold_gained",
			amount: BALANCE.releaseGold,
			source: "release"
		}]
	};
}
function absorbOverflow(state, into) {
	if (state.phase !== "prep") return reject(state, "RESOLVE_OVERFLOW", "phase");
	const guest = state.overflow[0];
	if (!guest) return reject(state, "RESOLVE_OVERFLOW", "empty");
	const target = absorbTargets(state, guest).find((row) => row.slot.area === into.area && row.slot.index === into.index);
	if (!target) return reject(state, "RESOLVE_OVERFLOW", "absorb");
	const squad = state.squad.slice();
	const bench = state.bench.slice();
	writeSlot(squad, bench, into, target.next);
	return {
		state: {
			...state,
			squad,
			bench,
			overflow: state.overflow.slice(1)
		},
		events: [{
			type: "unit_absorbed",
			hostId: target.next.id,
			guestDef: guest.defId,
			kind: target.kind,
			stars: target.next.stars
		}]
	};
}
function readSlot(squad, bench, slot) {
	if (slot.area === "bench") return bench[slot.index] ?? null;
	return squad[slot.index] ?? null;
}
function writeSlot(squad, bench, slot, unit) {
	if (slot.area === "bench") bench[slot.index] = unit;
	else squad[slot.index] = unit;
}
function validSlot(state, slot) {
	if (slot.area === "bench") return Number.isInteger(slot.index) && slot.index >= 0 && slot.index < BALANCE.benchSize;
	if (!Number.isInteger(slot.index) || slot.index < 0 || slot.index >= state.squad.length) return false;
	return isSquadOpen(state.unlocked, slot.index);
}
function moveUnit(state, from, to) {
	if (state.phase !== "prep") return reject(state, "MOVE_UNIT", "phase");
	if (!validSlot(state, from) || !validSlot(state, to)) return reject(state, "MOVE_UNIT", "slot");
	if (from.area === to.area && from.index === to.index) return reject(state, "MOVE_UNIT", "same");
	const squad = state.squad.slice();
	const bench = state.bench.slice();
	const source = readSlot(squad, bench, from);
	if (!source) return reject(state, "MOVE_UNIT", "empty");
	const dest = readSlot(squad, bench, to);
	if (source.defId === "hero_ivan" && to.area !== "squad") return reject(state, "MOVE_UNIT", "ivan");
	if (dest?.defId === "hero_ivan" && from.area !== "squad") return reject(state, "MOVE_UNIT", "ivan");
	if (dest && source.defId === dest.defId && source.defId !== "hero_ivan") {
		const merged = absorbUnits(dest, source);
		if (!merged) return reject(state, "MOVE_UNIT", "absorb");
		writeSlot(squad, bench, to, merged);
		writeSlot(squad, bench, from, null);
		return {
			state: {
				...state,
				squad,
				bench
			},
			events: [{
				type: "unit_absorbed",
				hostId: merged.id,
				guestDef: source.defId,
				kind: "merge",
				stars: merged.stars
			}]
		};
	}
	writeSlot(squad, bench, to, source);
	writeSlot(squad, bench, from, dest);
	return {
		state: {
			...state,
			squad,
			bench
		},
		events: [{ type: "unit_moved" }]
	};
}
function present(state) {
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
		canPick: state.phase === "prep" && state.picksLeft > 0 && !blocked
	};
}
function createRun(seed) {
	const base = {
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
		grid: [
			null,
			null,
			null,
			null,
			null,
			null,
			null,
			null,
			null
		],
		pins: [
			false,
			false,
			false,
			false,
			false,
			false,
			false,
			false,
			false
		],
		squad: [
			null,
			null,
			null,
			null,
			null,
			null,
			null,
			null,
			null
		],
		bench: [
			null,
			null,
			null
		],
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
		waveClearGold: 0
	};
	const squad = base.squad.slice();
	squad[squadIndex(BALANCE.ivanLane, BALANCE.ivanRow)] = makeUnit(1, "hero_ivan", 1);
	return buildPlan({
		...base,
		squad
	}).state;
}
function continueRun(state) {
	if (state.phase !== "wave_clear") return {
		state,
		events: [{
			type: "rejected",
			command: "CONTINUE",
			reason: "phase"
		}]
	};
	if (state.offers.length > 0) return {
		state,
		events: [{
			type: "rejected",
			command: "CONTINUE",
			reason: "reward"
		}]
	};
	if (state.wave >= state.maxWaves) return {
		state: {
			...state,
			phase: "summary",
			victory: true
		},
		events: [{
			type: "run_ended",
			victory: true
		}]
	};
	const next = {
		...state,
		phase: "prep",
		wave: state.wave + 1,
		battle: null,
		purchasesThisWave: 0,
		charges: Math.min(state.charges, BALANCE.chargeCarryCap) + BALANCE.chargeGrant,
		waveClearGold: 0,
		offers: []
	};
	return {
		state: buildPlan(next).state,
		events: [{
			type: "prep_started",
			wave: next.wave
		}]
	};
}
function dispatch(state, command, opts) {
	const emit = opts?.emitEvents !== false;
	if (command.type === "START_RUN") return {
		state: createRun(command.seed),
		events: emit ? [{
			type: "prep_started",
			wave: 1
		}] : []
	};
	if (!state) return {
		state: null,
		events: [{
			type: "rejected",
			command: command.type,
			reason: "no-run"
		}]
	};
	const result = route(state, command);
	if (!emit) return {
		state: result.state,
		events: []
	};
	return result;
}
function route(state, command) {
	switch (command.type) {
		case "START_RUN": return {
			state: createRun(command.seed),
			events: [{
				type: "prep_started",
				wave: 1
			}]
		};
		case "SPIN": return spin(state);
		case "TOGGLE_PIN": return togglePin(state, command.cell);
		case "PICK_CELLS": return pickCells(state, command.cells);
		case "BUY_SPIN": return buySpin(state);
		case "MOVE_UNIT": return moveUnit(state, command.from, command.to);
		case "RESOLVE_OVERFLOW": return command.into ? absorbOverflow(state, command.into) : releaseOverflow(state);
		case "START_BATTLE": return startBattle(state);
		case "STEP_BATTLE": return stepBattle(state, true);
		case "CONTINUE": return continueRun(state);
		case "TAKE_REWARD": {
			const taken = takeReward(state, command.id);
			if (taken.events[0]?.type === "rejected") return taken;
			const next = continueRun(taken.state ?? state);
			return {
				state: next.state,
				events: [...taken.events, ...next.events]
			};
		}
		case "UNLOCK_CELL": return unlockCell(state, command.index);
		default: return {
			state,
			events: [{
				type: "rejected",
				command: String(command),
				reason: "unknown"
			}]
		};
	}
}
var RUN_KEY = "laretz.run";
var META_KEY = "laretz.meta";
var DEFAULT_META = {
	version: 1,
	reduceMotion: false,
	muted: false,
	bestWave: 0,
	victories: 0,
	discovered: ["hero_ivan"]
};
var webPlatform = {
	id: "web",
	async init() {},
	async save(key, value) {
		try {
			localStorage.setItem(key, value);
		} catch {}
	},
	async load(key) {
		try {
			return localStorage.getItem(key);
		} catch {
			return null;
		}
	},
	async clear(key) {
		try {
			localStorage.removeItem(key);
		} catch {}
	},
	async showInterstitial() {
		return false;
	},
	async showRewarded() {
		return false;
	},
	async submitScore(_score) {},
	async share(_text) {}
};
function parseRun(raw) {
	if (!raw) return null;
	try {
		const value = JSON.parse(raw);
		if (!value || value.version !== 1 || value.phase !== "prep") return null;
		if (!Array.isArray(value.grid) || value.grid.length !== 9) return null;
		if (!Array.isArray(value.squad) || value.squad.length !== 9) return null;
		if (!Array.isArray(value.bench) || value.bench.length !== 3) return null;
		const fill = (unit) => unit ? {
			...unit,
			sworn: Array.isArray(unit.sworn) ? unit.sworn : [],
			bonusHp: unit.bonusHp ?? 0,
			bonusAtk: unit.bonusAtk ?? 0
		} : null;
		value.squad = value.squad.map(fill);
		value.bench = value.bench.map(fill);
		value.overflow = Array.isArray(value.overflow) ? value.overflow.map(fill).filter((unit) => unit !== null) : [];
		if (!Array.isArray(value.unlocked) || value.unlocked.length !== 9) value.unlocked = Array.from({ length: 9 }, (_, index) => index % 3 < 2);
		value.items = Array.isArray(value.items) ? value.items.filter((id) => typeof id === "string" && isRewardId(id)) : [];
		value.offers = Array.isArray(value.offers) ? value.offers.filter((id) => typeof id === "string" && isRewardId(id)) : [];
		return value;
	} catch {
		return null;
	}
}
function parseMeta(raw) {
	if (!raw) return DEFAULT_META;
	try {
		const value = JSON.parse(raw);
		if (!value || value.version !== 1) return DEFAULT_META;
		return {
			...DEFAULT_META,
			...value,
			discovered: Array.isArray(value.discovered) ? value.discovered : DEFAULT_META.discovered
		};
	} catch {
		return DEFAULT_META;
	}
}
var PAL = {
	ink: "#3B2A1E",
	parchment: "#F2E3C2",
	cinnabar: "#B3262E",
	gold: "#D9A441",
	gzhel: "#2F4B8A",
	fir: "#3E6B4B",
	night: "#1E1A2E"
};
var FIELD_TOP = .07;
function yFrac(y) {
	return FIELD_TOP + y / 10 * .8300000000000001;
}
function laneX(lane, width) {
	return (lane + .5) / 3 * width;
}
var specks = null;
function paperSpecks() {
	if (specks) return specks;
	const baked = [];
	let seed = 24301;
	for (let i = 0; i < 70; i++) {
		seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
		const x = seed % 1e3 / 1e3;
		seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
		const y = seed % 1e3 / 1e3;
		baked.push({
			x,
			y
		});
	}
	specks = baked;
	return baked;
}
function blot(ctx, x, y, rx, ry, fill) {
	ctx.beginPath();
	ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
	ctx.fillStyle = fill;
	ctx.fill();
	ctx.lineWidth = 3;
	ctx.strokeStyle = PAL.ink;
	ctx.stroke();
}
function puppet(ctx, id, flash) {
	const body = flash ? PAL.gold : PAL.ink;
	if (id === "hero_ivan") {
		blot(ctx, 0, 8, 12, 14, PAL.cinnabar);
		blot(ctx, 0, -12, 9, 9, PAL.parchment);
		ctx.fillStyle = PAL.cinnabar;
		ctx.beginPath();
		ctx.moveTo(-12, -16);
		ctx.lineTo(8, -28);
		ctx.lineTo(12, -12);
		ctx.closePath();
		ctx.fill();
		ctx.stroke();
		ctx.strokeStyle = PAL.ink;
		ctx.lineWidth = 3;
		ctx.beginPath();
		ctx.moveTo(14, 4);
		ctx.lineTo(24, -16);
		ctx.stroke();
		return;
	}
	if (id === "unit_goat") {
		blot(ctx, 0, 6, 13, 11, PAL.parchment);
		ctx.strokeStyle = PAL.gold;
		ctx.lineWidth = 3;
		ctx.beginPath();
		ctx.moveTo(-6, -6);
		ctx.quadraticCurveTo(-14, -24, -2, -16);
		ctx.moveTo(6, -6);
		ctx.quadraticCurveTo(14, -24, 2, -16);
		ctx.stroke();
		ctx.strokeStyle = PAL.cinnabar;
		ctx.beginPath();
		ctx.moveTo(-12, 4);
		ctx.lineTo(-18, 12);
		ctx.moveTo(12, 4);
		ctx.lineTo(18, 12);
		ctx.stroke();
		return;
	}
	if (id === "unit_cat") {
		blot(ctx, 0, 6, 12, 12, body === PAL.gold ? PAL.gold : PAL.ink);
		ctx.fillStyle = PAL.gold;
		ctx.fillRect(-8, 6, 16, 3);
		ctx.beginPath();
		ctx.moveTo(-8, -4);
		ctx.lineTo(-14, -16);
		ctx.lineTo(-2, -8);
		ctx.moveTo(8, -4);
		ctx.lineTo(14, -16);
		ctx.lineTo(2, -8);
		ctx.closePath();
		ctx.fill();
		ctx.strokeStyle = PAL.ink;
		ctx.stroke();
		return;
	}
	if (id === "unit_bear") {
		blot(ctx, 0, 8, 16, 16, body === PAL.gold ? PAL.gold : PAL.ink);
		blot(ctx, -10, -10, 5, 5, PAL.ink);
		blot(ctx, 10, -10, 5, 5, PAL.ink);
		ctx.fillStyle = PAL.cinnabar;
		ctx.fillRect(-14, 6, 28, 4);
		return;
	}
	if (id === "enemy_raven") {
		ctx.fillStyle = PAL.ink;
		ctx.strokeStyle = PAL.ink;
		ctx.lineWidth = 3;
		ctx.beginPath();
		ctx.moveTo(-16, 4);
		ctx.lineTo(0, -4);
		ctx.lineTo(16, 4);
		ctx.lineTo(0, 0);
		ctx.closePath();
		ctx.fill();
		ctx.stroke();
		ctx.fillStyle = PAL.gold;
		ctx.beginPath();
		ctx.moveTo(0, 0);
		ctx.lineTo(8, 2);
		ctx.lineTo(0, 6);
		ctx.fill();
		return;
	}
	if (id === "enemy_werewolf") {
		blot(ctx, 0, 6, 12, 10, PAL.ink);
		ctx.beginPath();
		ctx.moveTo(8, 2);
		ctx.lineTo(20, 6);
		ctx.lineTo(8, 10);
		ctx.closePath();
		ctx.fillStyle = PAL.parchment;
		ctx.fill();
		ctx.stroke();
		return;
	}
	blot(ctx, 0, 8, 12, 14, PAL.gzhel);
	blot(ctx, 4, -2, 3, 3, PAL.cinnabar);
}
function bar(ctx, x, y, pct) {
	const width = 30;
	ctx.fillStyle = PAL.ink;
	ctx.fillRect(x - width / 2, y, width, 5);
	ctx.fillStyle = pct < .35 ? PAL.cinnabar : PAL.fir;
	ctx.fillRect(x - width / 2, y, Math.max(0, width * pct), 5);
}
function drawActor(ctx, id, x, y, frame, flash, hp, maxHp, stars, reduceMotion) {
	const squash = reduceMotion ? 1 : 1 + ((frame + Math.floor(x)) % 2 === 0 ? .06 : -.04);
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(1, squash);
	puppet(ctx, id, flash > 0);
	ctx.restore();
	if (maxHp > 0) bar(ctx, x, y - 34, hp / maxHp);
	if (stars > 1) {
		const gap = 9;
		const start = x - (stars - 1) * gap / 2;
		for (let i = 0; i < stars; i++) {
			ctx.beginPath();
			ctx.arc(start + i * gap, y + 28, 3.5, 0, Math.PI * 2);
			ctx.fillStyle = PAL.gold;
			ctx.fill();
			ctx.lineWidth = 1.5;
			ctx.strokeStyle = PAL.ink;
			ctx.stroke();
		}
	}
}
function drawIzba(ctx, x, y, hp, maxHp) {
	ctx.fillStyle = PAL.cinnabar;
	ctx.strokeStyle = PAL.ink;
	ctx.lineWidth = 3;
	ctx.beginPath();
	ctx.moveTo(x - 28, y);
	ctx.lineTo(x, y - 26);
	ctx.lineTo(x + 28, y);
	ctx.closePath();
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = PAL.parchment;
	ctx.fillRect(x - 22, y, 44, 28);
	ctx.strokeRect(x - 22, y, 44, 28);
	ctx.fillStyle = PAL.gold;
	ctx.fillRect(x - 6, y + 8, 12, 12);
	ctx.strokeRect(x - 6, y + 8, 12, 12);
	ctx.beginPath();
	ctx.moveTo(x - 16, y + 28);
	ctx.lineTo(x - 22, y + 42);
	ctx.moveTo(x + 16, y + 28);
	ctx.lineTo(x + 22, y + 42);
	ctx.stroke();
	bar(ctx, x, y - 32, maxHp === 0 ? 0 : hp / maxHp);
}
function drawField(canvas, state, timeMs, reduceMotion) {
	const cssW = canvas.clientWidth;
	const cssH = canvas.clientHeight;
	if (cssW < 2 || cssH < 2) return;
	const dpr = Math.min(2, window.devicePixelRatio || 1);
	const pxW = Math.floor(cssW * dpr);
	const pxH = Math.floor(cssH * dpr);
	if (canvas.width !== pxW || canvas.height !== pxH) {
		canvas.width = pxW;
		canvas.height = pxH;
	}
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	ctx.clearRect(0, 0, cssW, cssH);
	ctx.fillStyle = PAL.parchment;
	ctx.fillRect(0, 0, cssW, cssH);
	ctx.fillStyle = "rgba(59, 42, 30, 0.06)";
	for (const speck of paperSpecks()) ctx.fillRect(speck.x * cssW, speck.y * cssH, 2, 2);
	const frame = Math.floor(timeMs / 1e3 * 12);
	const battle = state.battle;
	const shake = !reduceMotion && battle && battle.tick < battle.shakeUntil;
	ctx.save();
	if (shake) ctx.translate(frame % 2 === 0 ? 4 : -4, 0);
	ctx.lineWidth = 16;
	ctx.lineCap = "round";
	ctx.strokeStyle = "rgba(59, 42, 30, 0.12)";
	for (let lane = 0; lane < 3; lane++) {
		const x = laneX(lane, cssW);
		ctx.beginPath();
		ctx.moveTo(x, yFrac(0) * cssH);
		ctx.lineTo(x, cssH);
		ctx.stroke();
	}
	const actors = [];
	if (battle && (state.phase === "battle" || state.phase === "wave_clear" || state.phase === "summary")) {
		for (const unit of battle.units) {
			if (!unit.alive && unit.flash <= 0) continue;
			actors.push({
				id: unit.defId,
				x: laneX(unit.x, cssW),
				y: yFrac(unit.y) * cssH,
				flash: unit.flash,
				hp: unit.hp,
				maxHp: unit.maxHp,
				stars: 0
			});
		}
		for (const enemy of battle.enemies) {
			if (!enemy.alive && enemy.flash <= 0) continue;
			actors.push({
				id: enemy.defId,
				x: laneX(enemy.x, cssW),
				y: yFrac(enemy.y) * cssH,
				flash: enemy.flash,
				hp: enemy.hp,
				maxHp: enemy.maxHp,
				stars: 0
			});
		}
	} else for (let index = 0; index < state.squad.length; index++) {
		const unit = state.squad[index];
		if (!unit) continue;
		const pos = squadPos(index);
		const y = ROW_Y[pos.row] ?? 7;
		actors.push({
			id: unit.defId,
			x: laneX(pos.lane, cssW),
			y: yFrac(y) * cssH,
			flash: 0,
			hp: 1,
			maxHp: 1,
			stars: unit.stars
		});
	}
	for (const actor of actors) drawActor(ctx, actor.id, actor.x, actor.y, frame, actor.flash, actor.hp, actor.maxHp, actor.stars, reduceMotion);
	drawIzba(ctx, cssW / 2, yFrac(10) * cssH - 8, state.izbaHp, state.izbaMax);
	ctx.restore();
}
function squadAnchor(lane, row) {
	const y = ROW_Y[row] ?? 7;
	return {
		left: `${lane / 3 * 100}%`,
		top: `${(yFrac(y) - .06) * 100}%`
	};
}
var box = "0 0 64 64";
function SymbolGlyph({ id }) {
	if (id === "goat") return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		viewBox: box,
		className: "h-10 w-10",
		"aria-hidden": "true",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", {
				cx: "32",
				cy: "40",
				rx: "14",
				ry: "12",
				fill: "var(--color-parchment)",
				stroke: "var(--color-ink)",
				strokeWidth: "3"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M24 30 Q16 12 30 20 M40 30 Q48 12 34 20",
				fill: "none",
				stroke: "var(--color-gold)",
				strokeWidth: "3"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M20 40 H12 M44 40 H52",
				stroke: "var(--color-cinnabar)",
				strokeWidth: "3"
			})
		]
	});
	if (id === "cat") return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		viewBox: box,
		className: "h-10 w-10",
		"aria-hidden": "true",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				cx: "32",
				cy: "36",
				r: "14",
				fill: "var(--color-ink)"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M20 28 L14 12 L28 24 Z M44 28 L50 12 L36 24 Z",
				fill: "var(--color-ink)",
				stroke: "var(--color-gold)",
				strokeWidth: "2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M22 40 H42",
				stroke: "var(--color-gold)",
				strokeWidth: "3"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				cx: "26",
				cy: "34",
				r: "2",
				fill: "var(--color-gold)"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				cx: "38",
				cy: "34",
				r: "2",
				fill: "var(--color-gold)"
			})
		]
	});
	if (id === "bear") return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		viewBox: box,
		className: "h-10 w-10",
		"aria-hidden": "true",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				cx: "18",
				cy: "20",
				r: "7",
				fill: "var(--color-ink)"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				cx: "46",
				cy: "20",
				r: "7",
				fill: "var(--color-ink)"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				cx: "32",
				cy: "38",
				r: "16",
				fill: "var(--color-ink)"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "22",
				y: "36",
				width: "20",
				height: "5",
				fill: "var(--color-cinnabar)"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				cx: "32",
				cy: "42",
				r: "4",
				fill: "var(--color-parchment)"
			})
		]
	});
	if (id === "coin") return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		viewBox: box,
		className: "h-10 w-10",
		"aria-hidden": "true",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			cx: "32",
			cy: "32",
			r: "16",
			fill: "var(--color-gold)",
			stroke: "var(--color-ink)",
			strokeWidth: "3"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			cx: "32",
			cy: "32",
			r: "8",
			fill: "none",
			stroke: "var(--color-ink)",
			strokeWidth: "3"
		})]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		viewBox: box,
		className: "h-10 w-10",
		"aria-hidden": "true",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M12 18 H52 L32 28 Z",
				fill: "var(--color-ink)"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				cx: "32",
				cy: "40",
				r: "14",
				fill: "var(--color-parchment)",
				stroke: "var(--color-ink)",
				strokeWidth: "3"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				cx: "32",
				cy: "40",
				r: "5",
				fill: "var(--color-cinnabar)"
			})
		]
	});
}
var BOOK = [
	"hero_ivan",
	"unit_goat",
	"unit_cat",
	"unit_bear"
];
var REEL = SYMBOLS.map((symbol) => symbol.id);
function freshSeed() {
	const buf = /* @__PURE__ */ new Uint32Array(1);
	crypto.getRandomValues(buf);
	return buf[0] || 1;
}
function GameApp() {
	const [screen, setScreen] = (0, import_react.useState)("menu");
	const [run, setRun] = (0, import_react.useState)(null);
	const [resume, setResume] = (0, import_react.useState)(null);
	const [meta, setMeta] = (0, import_react.useState)(DEFAULT_META);
	const [toast, setToast] = (0, import_react.useState)(null);
	const [chosen, setChosen] = (0, import_react.useState)([]);
	const [held, setHeld] = (0, import_react.useState)(null);
	const [chancesOpen, setChancesOpen] = (0, import_react.useState)(false);
	const [paused, setPaused] = (0, import_react.useState)(false);
	const [speed, setSpeed] = (0, import_react.useState)(1);
	const [spinning, setSpinning] = (0, import_react.useState)(false);
	const [stopped, setStopped] = (0, import_react.useState)(3);
	const [flick, setFlick] = (0, import_react.useState)(0);
	const metaRef = (0, import_react.useRef)(meta);
	metaRef.current = meta;
	const runRef = (0, import_react.useRef)(run);
	runRef.current = run;
	const speedRef = (0, import_react.useRef)(speed);
	speedRef.current = speed;
	const pausedRef = (0, import_react.useRef)(paused);
	pausedRef.current = paused;
	const savedPrep = (0, import_react.useRef)("");
	const scoredRun = (0, import_react.useRef)("");
	(0, import_react.useEffect)(() => {
		let cancel = false;
		(async () => {
			const [metaRaw, runRaw] = await Promise.all([webPlatform.load(META_KEY), webPlatform.load(RUN_KEY)]);
			if (cancel) return;
			const loadedMeta = parseMeta(metaRaw);
			metaRef.current = loadedMeta;
			setMeta(loadedMeta);
			setResume(parseRun(runRaw));
		})();
		return () => {
			cancel = true;
		};
	}, []);
	(0, import_react.useEffect)(() => {
		if (!run || run.phase !== "prep") return;
		const key = `${run.seed}:${run.wave}`;
		if (savedPrep.current === key) return;
		savedPrep.current = key;
		setResume(run);
		webPlatform.save(RUN_KEY, JSON.stringify(run));
	}, [run]);
	(0, import_react.useEffect)(() => {
		if (run?.phase !== "summary") return;
		const key = `${run.seed}:${run.victory ? "w" : "l"}`;
		if (scoredRun.current === key) return;
		scoredRun.current = key;
		const current = metaRef.current;
		const next = {
			...current,
			bestWave: Math.max(current.bestWave, run.wave),
			victories: current.victories + (run.victory ? 1 : 0)
		};
		metaRef.current = next;
		setMeta(next);
		setResume(null);
		webPlatform.save(META_KEY, JSON.stringify(next));
		webPlatform.clear(RUN_KEY);
	}, [run]);
	(0, import_react.useEffect)(() => {
		const onHide = () => {
			if (document.hidden) setPaused(true);
		};
		document.addEventListener("visibilitychange", onHide);
		return () => document.removeEventListener("visibilitychange", onHide);
	}, []);
	(0, import_react.useEffect)(() => {
		if (screen !== "play" || run?.phase !== "battle") return;
		let frame = 0;
		let acc = 0;
		let last = performance.now();
		const loop = (now) => {
			const dt = Math.min(.1, (now - last) / 1e3);
			last = now;
			if (!pausedRef.current) {
				acc += dt;
				const step = 1 / 30;
				let ticks = 0;
				const cap = 6 * speedRef.current;
				while (acc >= step && ticks < cap) {
					acc -= step;
					ticks += 1;
				}
				if (ticks > 0) setRun((current) => {
					if (!current || current.phase !== "battle") return current;
					let next = current;
					for (let i = 0; i < ticks; i++) {
						if (next.phase !== "battle") break;
						next = dispatch(next, { type: "STEP_BATTLE" }).state ?? next;
					}
					return next;
				});
			}
			frame = requestAnimationFrame(loop);
		};
		frame = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(frame);
	}, [screen, run?.phase]);
	(0, import_react.useEffect)(() => {
		if (!spinning) return;
		const reel = window.setInterval(() => setFlick((value) => value + 1), 80);
		const columns = window.setInterval(() => {
			setStopped((value) => {
				if (value >= 2) {
					window.clearInterval(columns);
					setSpinning(false);
					return 3;
				}
				return value + 1;
			});
		}, 320);
		return () => {
			window.clearInterval(reel);
			window.clearInterval(columns);
		};
	}, [spinning]);
	function remember(defId) {
		const current = metaRef.current;
		if (current.discovered.includes(defId)) return;
		const next = {
			...current,
			discovered: [...current.discovered, defId]
		};
		metaRef.current = next;
		setMeta(next);
		webPlatform.save(META_KEY, JSON.stringify(next));
	}
	function note(events) {
		let message = null;
		for (const event of events) if (event.type === "unit_gained") {
			remember(event.defId);
			message = t("toast.pick", { name: t(`unit.${event.defId}.name`) });
		} else if (event.type === "unit_absorbed") message = event.kind === "merge" ? t("toast.absorbed", { name: t(`unit.${event.guestDef}.name`) }) : t("toast.sworn", { name: t(`unit.${event.guestDef}.name`) });
		else if (event.type === "triple_scored") message = t("toast.triple");
		else if (event.type === "elite_queued") message = t("toast.likho");
		else if (event.type === "gold_gained") message = t("toast.coin", { n: event.amount });
		else if (event.type === "pin_changed") message = event.pinned ? t("toast.pin") : t("toast.unpin");
		else if (event.type === "spin_bought") message = t("toast.buy");
		else if (event.type === "cell_unlocked") message = t("toast.cell");
		else if (event.type === "reward_taken") message = t("toast.reward", { name: t(`reward.${event.id}.name`) });
		else if (event.type === "rejected" && event.reason === "charges") message = t("toast.noreel");
		else if (event.type === "rejected" && event.command === "UNLOCK_CELL" && event.reason === "gold") message = t("toast.nogold");
		if (!message) return;
		setToast(message);
		window.setTimeout(() => setToast(null), 1400);
	}
	function send(command) {
		const result = dispatch(runRef.current, command);
		runRef.current = result.state;
		setRun(result.state);
		note(result.events);
		if (command.type === "SPIN" && result.events.some((event) => event.type === "spin_started")) {
			setChosen([]);
			if (metaRef.current.reduceMotion) {
				setSpinning(false);
				setStopped(3);
			} else {
				setStopped(0);
				setSpinning(true);
			}
		}
	}
	function playNew() {
		savedPrep.current = "";
		scoredRun.current = "";
		setHeld(null);
		setChosen([]);
		setPaused(false);
		setChancesOpen(false);
		send({
			type: "START_RUN",
			seed: freshSeed()
		});
		setScreen("play");
	}
	function updateMeta(patch) {
		const next = {
			...metaRef.current,
			...patch
		};
		metaRef.current = next;
		setMeta(next);
		webPlatform.save(META_KEY, JSON.stringify(next));
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "letterbox",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "stage",
			children: [
				screen === "menu" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Menu, {
					canContinue: Boolean(run && run.phase !== "summary" || !run && resume),
					onPlay: playNew,
					onContinue: () => {
						if (!run && resume) {
							runRef.current = resume;
							setRun(resume);
						}
						setScreen("play");
					},
					onBook: () => setScreen("book"),
					onRecords: () => setScreen("records"),
					onSettings: () => setScreen("settings")
				}) : null,
				screen === "book" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Book, {
					meta,
					onBack: () => setScreen("menu")
				}) : null,
				screen === "records" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Records, {
					meta,
					onBack: () => setScreen("menu")
				}) : null,
				screen === "settings" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SettingsScreen, {
					meta,
					onToggleMotion: () => updateMeta({ reduceMotion: !meta.reduceMotion }),
					onToggleSound: () => updateMeta({ muted: !meta.muted }),
					onReset: () => {
						const fresh = { ...DEFAULT_META };
						metaRef.current = fresh;
						setMeta(fresh);
						setRun(null);
						setResume(null);
						runRef.current = null;
						webPlatform.save(META_KEY, JSON.stringify(fresh));
						webPlatform.clear(RUN_KEY);
						setScreen("menu");
					},
					onBack: () => setScreen(run ? "play" : "menu")
				}) : null,
				screen === "play" && run ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, {
					run,
					meta,
					toast,
					chosen,
					held,
					chancesOpen,
					paused,
					speed,
					spinning,
					stopped,
					flick,
					onMenu: () => setScreen("menu"),
					onSettings: () => setScreen("settings"),
					onSend: send,
					onChoose: setChosen,
					onHold: setHeld,
					onChances: setChancesOpen,
					onPause: setPaused,
					onSpeed: () => setSpeed((value) => value === 1 ? 2 : 1),
					onAgain: playNew
				}) : null
			]
		})
	});
}
function Menu({ canContinue, onPlay, onContinue, onBook, onRecords, onSettings }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-full flex-col gap-4 p-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "ornament flex flex-1 flex-col items-center justify-center gap-4 px-3 py-6 text-center",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "font-display text-4xl leading-tight text-cinnabar",
					children: t("app.title")
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "max-w-sm text-lg leading-snug",
					children: t("menu.blurb")
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				"data-testid": "play",
				className: "btn-primary min-h-14",
				onClick: onPlay,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Swords, { "aria-hidden": "true" }), t("menu.play")]
			}),
			canContinue ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				"data-testid": "continue",
				className: "btn-ghost min-h-12",
				onClick: onContinue,
				children: t("menu.continue")
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col gap-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "btn-ghost min-h-12",
						onClick: onBook,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookOpen, { "aria-hidden": "true" }), t("menu.book")]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "btn-ghost min-h-12",
						onClick: onRecords,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trophy, { "aria-hidden": "true" }), t("menu.records")]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "btn-ghost min-h-12",
						onClick: onSettings,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings, { "aria-hidden": "true" }), t("menu.settings")]
					})
				]
			})
		]
	});
}
function Book({ meta, onBack }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-full flex-col gap-3 p-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "font-display text-3xl text-cinnabar",
				children: t("book.title")
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex flex-1 flex-col gap-3 overflow-y-auto",
				children: BOOK.map((id) => {
					const known = meta.discovered.includes(id);
					const stats = unitStats(makeUnit(0, id, 1));
					const trait = TRAITS[id];
					const bonds = bondsOf(id).map((bond) => t(`bond.${bond.id}.name`)).join(", ");
					return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("article", {
						className: "ornament p-3",
						children: known ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-lg font-bold",
								children: t(`unit.${id}.name`)
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-lg leading-snug",
								children: t(`unit.${id}.blurb`)
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-lg text-gzhel",
								children: t("book.stats", {
									hp: stats.maxHp,
									atk: stats.atk
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-lg",
								children: t("book.trait", { name: t(`trait.${trait.id}.name`) })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-lg leading-snug",
								children: t(`trait.${trait.id}.blurb`)
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-lg leading-snug",
								children: t("book.bonds", { names: bonds })
							})
						] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-lg",
							children: t("book.locked")
						})
					}, id);
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "btn-ghost min-h-12",
				onClick: onBack,
				children: t("book.back")
			})
		]
	});
}
function Records({ meta, onBack }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-full flex-col gap-4 p-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "font-display text-3xl text-cinnabar",
				children: t("records.title")
			}),
			meta.bestWave === 0 && meta.victories === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg",
				children: t("records.empty")
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg",
				children: t("records.best", { n: meta.bestWave })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg",
				children: t("records.wins", { n: meta.victories })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "flex-1" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "btn-ghost min-h-12",
				onClick: onBack,
				children: t("records.back")
			})
		]
	});
}
function SettingsScreen({ meta, onToggleMotion, onToggleSound, onReset, onBack }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-full flex-col gap-3 p-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "font-display text-3xl text-cinnabar",
				children: t("menu.settings")
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				className: "btn-ghost min-h-12 justify-between",
				onClick: onToggleMotion,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t("settings.motion") }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: meta.reduceMotion ? "✓" : "—" })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				className: "btn-ghost min-h-12 justify-between",
				onClick: onToggleSound,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t("settings.sound") }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: meta.muted ? "—" : "✓" })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg leading-snug",
				children: t("settings.soundLater")
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "btn-primary min-h-12",
				onClick: onReset,
				children: t("settings.reset")
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "flex-1" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "btn-ghost min-h-12",
				onClick: onBack,
				children: t("settings.back")
			})
		]
	});
}
function Play({ run, meta, toast, chosen, held, chancesOpen, paused, speed, spinning, stopped, flick, onMenu, onSettings, onSend, onChoose, onHold, onChances, onPause, onSpeed, onAgain }) {
	const hud = present(run);
	const prep = run.phase === "prep";
	const narratorKey = `narrator.${run.wave}`;
	const showHint = prep && run.picksLeft === 0 && run.grid.every((cell) => cell === null);
	const [inspect, setInspect] = (0, import_react.useState)(false);
	const heldUnit = held ? held.area === "bench" ? run.bench[held.index] : run.squad[held.index] : null;
	(0, import_react.useEffect)(() => {
		if (!held) setInspect(false);
	}, [held]);
	function face(index) {
		const symbol = run.grid[index] ?? null;
		if (!spinning || index % 3 < stopped) return symbol;
		return REEL[(flick + index) % REEL.length] ?? "coin";
	}
	function toggleCell(index) {
		if (!hud.canPick || spinning) return;
		const symbol = run.grid[index];
		if (!symbol || symbol === "likho" || run.pins[index]) return;
		if (chosen.includes(index)) onChoose(chosen.filter((cell) => cell !== index));
		else if (chosen.length < run.picksLeft) onChoose([...chosen, index]);
	}
	function place(area, index) {
		if (!prep || spinning) return;
		if (!held) {
			if (area === "bench" ? run.bench[index] : run.squad[index]) onHold({
				area,
				index
			});
			return;
		}
		if (held.area === area && held.index === index) {
			setInspect(true);
			return;
		}
		onSend({
			type: "MOVE_UNIT",
			from: held,
			to: {
				area,
				index
			}
		});
		onHold(null);
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-full min-h-0 flex-col gap-2 p-3",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "flex items-start justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "font-display text-xl leading-tight text-cinnabar",
						children: t("hud.act")
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "flex flex-wrap gap-x-3 text-lg leading-tight",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								"data-testid": "ivan-title",
								children: t(`title.${hud.title}`)
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t("hud.wave", { n: `${run.wave}/${hud.maxWaves}` }) }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "inline-flex items-center gap-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Heart, {
									className: "size-4",
									"aria-hidden": "true"
								}), t("hud.izba", { hp: `${hud.izbaHp}/${hud.izbaMax}` })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "inline-flex items-center gap-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Coins, {
									className: "size-4",
									"aria-hidden": "true"
								}), t("hud.gold", { n: hud.gold })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t("hud.luck", { n: hud.luck }) })
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "btn-ghost size-12 shrink-0 px-0",
					onClick: onSettings,
					"aria-label": t("menu.settings"),
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings, { "aria-hidden": "true" })
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg leading-snug",
				children: showHint ? t("hint.prep") : t(narratorKey)
			}),
			prep ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Preview, { plan: run.plan }) : null,
			prep && run.items.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ItemRow, { items: run.items }) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
				run,
				reduceMotion: meta.reduceMotion,
				prep,
				held,
				cellCost: hud.cellCost,
				onPlace: place,
				onUnlock: (index) => onSend({
					type: "UNLOCK_CELL",
					index
				})
			}),
			prep ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bench, {
					run,
					held,
					onPlace: place
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Casket, {
					run,
					chosen,
					spinning,
					face,
					onToggle: toggleCell,
					onPin: (index) => onSend({
						type: "TOGGLE_PIN",
						cell: index
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-2 gap-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							"data-testid": "spin",
							className: "btn-primary col-span-2 min-h-12",
							disabled: !hud.canSpin || spinning,
							onClick: () => onSend({ type: "SPIN" }),
							children: t("spin", { n: hud.charges })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							"data-testid": "pick",
							className: "btn-ghost min-h-12",
							disabled: !hud.canPick || chosen.length === 0 || spinning,
							onClick: () => {
								onSend({
									type: "PICK_CELLS",
									cells: chosen
								});
								onChoose([]);
							},
							children: t("pick", {
								k: chosen.length,
								max: hud.pickLimit
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							"data-testid": "battle",
							className: "btn-fir min-h-12",
							disabled: !hud.canBattle || spinning,
							onClick: () => onSend({ type: "START_BATTLE" }),
							children: t("battle")
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "btn-ghost min-h-12",
							onClick: () => onChances(true),
							children: t("chances")
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "btn-ghost min-h-12",
							disabled: !hud.canBuy || spinning,
							onClick: () => onSend({ type: "BUY_SPIN" }),
							children: t("buy", { cost: hud.spinPrice })
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-center text-lg leading-none text-gzhel",
					children: held ? t("held.hint") : t("pin.hint")
				})
			] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "btn-ghost min-h-12",
					onClick: onSpeed,
					children: t("battle.speed", { n: speed })
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "btn-ghost min-h-12",
					onClick: () => onPause(true),
					children: t("battle.pause")
				})]
			}),
			toast ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "pointer-events-none absolute top-16 left-1/2 z-20 -translate-x-1/2 border-2 border-ink bg-gold px-3 py-2 text-lg text-ink",
				children: toast
			}) : null,
			chancesOpen ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Dialog, {
				title: t("chances.title"),
				onClose: () => onChances(false),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
					className: "flex flex-col gap-2",
					children: symbolChances(run).map((row) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
						className: "flex items-center justify-between gap-3 text-lg",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "inline-flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SymbolGlyph, { id: row.id }), t(`symbol.${row.id}`)]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [row.pct.toFixed(1), "%"] })]
					}, row.id))
				})
			}) : null,
			run.overflow[0] ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Dialog, {
				title: t("overflow.title"),
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-lg leading-snug",
						children: t("overflow.body", { gold: hud.releaseGold })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-lg font-bold",
						children: t(`unit.${run.overflow[0].defId}.name`)
					}),
					run.overflow.length > 1 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-lg",
						children: t("overflow.more", { n: run.overflow.length - 1 })
					}) : null,
					absorbTargets(run, run.overflow[0]).map((target) => {
						const before = placedStats(run, target.slot, target.host);
						const after = placedStats(run, target.slot, target.next);
						const detail = target.kind === "merge" ? t("overflow.stars", {
							from: target.host.stars,
							to: target.next.stars
						}) : t("overflow.cross");
						return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							"data-testid": `absorb-${target.slot.area}-${target.slot.index}`,
							className: "btn-ghost min-h-12 justify-start text-left",
							onClick: () => onSend({
								type: "RESOLVE_OVERFLOW",
								into: target.slot
							}),
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "flex flex-col items-start",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									t(`unit.${target.host.defId}.name`),
									" · ",
									detail
								] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t("overflow.stats", {
									fromHp: before.maxHp,
									hp: after.maxHp,
									fromAtk: before.atk,
									atk: after.atk
								}) })]
							})
						}, `${target.slot.area}-${target.slot.index}`);
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "btn-primary min-h-12",
						onClick: () => onSend({ type: "RESOLVE_OVERFLOW" }),
						children: t("overflow.release")
					})
				]
			}) : null,
			inspect && heldUnit ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Dialog, {
				title: heldUnit.defId === "hero_ivan" ? t(`title.${hud.title}`) : t(`unit.${heldUnit.defId}.name`),
				onClose: () => {
					setInspect(false);
					onHold(null);
				},
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UnitCard, {
					run,
					unit: heldUnit
				})
			}) : null,
			run.phase === "wave_clear" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Dialog, {
				title: t("clear.title"),
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-lg leading-snug",
						children: t("clear.body", { n: run.waveClearGold })
					}),
					run.offers.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-lg leading-snug",
						children: t("clear.pick")
					}) : null,
					run.offers.map((id) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						"data-testid": `reward-${id}`,
						className: "btn-ghost min-h-12 justify-start text-left",
						onClick: () => onSend({
							type: "TAKE_REWARD",
							id
						}),
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "flex flex-col items-start",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t(`reward.${id}.name`) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t(`reward.${id}.blurb`) })]
						})
					}, id)),
					run.offers.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						"data-testid": "next-wave",
						className: "btn-primary min-h-12",
						onClick: () => onSend({ type: "CONTINUE" }),
						children: run.wave >= run.maxWaves ? t("clear.finish") : t("clear.next")
					}) : null
				]
			}) : null,
			run.phase === "summary" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Dialog, {
				title: run.victory ? t("summary.win") : t("summary.lose"),
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-lg leading-snug",
						children: run.victory ? t("summary.winBody") : t("summary.loseBody")
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "btn-primary min-h-12",
						onClick: onAgain,
						children: t("summary.again")
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "btn-ghost min-h-12",
						onClick: onMenu,
						children: t("summary.menu")
					})
				]
			}) : null,
			paused && run.phase === "battle" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Dialog, {
				title: t("pause.title"),
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "btn-primary min-h-12",
					onClick: () => onPause(false),
					children: t("battle.resume")
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "btn-ghost min-h-12",
					onClick: onMenu,
					children: t("battle.menu")
				})]
			}) : null
		]
	});
}
function ItemRow({ items }) {
	const counts = /* @__PURE__ */ new Map();
	for (const id of items) counts.set(id, (counts.get(id) ?? 0) + 1);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex items-center gap-2 overflow-x-auto",
		children: [...counts.entries()].map(([id, count]) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
			className: "shrink-0 border-2 border-gold px-2 py-1 text-lg",
			children: [
				t(`reward.${id}.name`),
				" ×",
				count
			]
		}, id))
	});
}
function Preview({ plan }) {
	const groups = /* @__PURE__ */ new Map();
	for (const entry of plan) {
		const key = `${entry.enemyId}:${entry.elite ? "1" : "0"}`;
		const row = groups.get(key) ?? {
			id: entry.enemyId,
			elite: entry.elite,
			count: 0
		};
		row.count += 1;
		groups.set(key, row);
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex items-center gap-2 overflow-x-auto",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "shrink-0 text-lg",
			children: t("preview.title")
		}), [...groups.values()].map((group) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
			className: "shrink-0 border-2 border-ink px-2 py-1 text-lg",
			children: [
				t(`enemy.${group.id}`),
				" ×",
				group.count,
				group.elite ? ` · ${t("preview.elite")}` : ""
			]
		}, `${group.id}:${group.elite}`))]
	});
}
function Field({ run, reduceMotion, prep, held, cellCost, onPlace, onUnlock }) {
	const canvasRef = (0, import_react.useRef)(null);
	const runRef = (0, import_react.useRef)(run);
	runRef.current = run;
	const motionRef = (0, import_react.useRef)(reduceMotion);
	motionRef.current = reduceMotion;
	(0, import_react.useEffect)(() => {
		let frame = 0;
		const loop = (now) => {
			const canvas = canvasRef.current;
			if (canvas) drawField(canvas, runRef.current, now, motionRef.current);
			frame = requestAnimationFrame(loop);
		};
		frame = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(frame);
	}, []);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "relative min-h-28 flex-1",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("canvas", {
			ref: canvasRef,
			className: "absolute inset-0 h-full w-full"
		}), prep ? Array.from({ length: 9 }, (_, index) => {
			const lane = Math.floor(index / 3);
			const row = index % 3;
			const squadAt = squadIndex(lane, row);
			const open = isSquadOpen(run.unlocked, squadAt);
			const anchor = squadAnchor(lane, row);
			const selected = held?.area === "squad" && held.index === squadAt;
			const afford = run.gold >= cellCost;
			return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				"data-testid": `squad-${squadAt}`,
				"aria-label": open ? t("bench") : t("locked.buy", { cost: cellCost }),
				disabled: !open && !afford,
				onClick: () => open ? onPlace("squad", squadAt) : onUnlock(squadAt),
				className: `absolute flex items-center justify-center border-2 ${selected ? "border-gold" : "border-ink/30"} ${open ? "bg-parchment/20" : afford ? "bg-gold/30" : "bg-ink/10"}`,
				style: {
					left: anchor.left,
					top: anchor.top,
					width: "33.33%",
					height: "12%"
				},
				children: open ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "inline-flex items-center gap-1 text-lg",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, {
						className: "size-4",
						"aria-hidden": "true"
					}), cellCost]
				})
			}, squadAt);
		}) : null]
	});
}
function Bench({ run, held, onPlace }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex items-center justify-center gap-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "text-lg",
			children: t("bench")
		}), run.bench.map((unit, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UnitToken, {
			unit,
			selected: held?.area === "bench" && held.index === index,
			testId: `bench-${index}`,
			onClick: () => onPlace("bench", index)
		}, index))]
	});
}
function UnitToken({ unit, selected, testId, onClick }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		type: "button",
		"data-testid": testId,
		onClick,
		className: `flex h-16 w-16 flex-col items-center justify-center border-2 border-ink text-lg ${selected ? "bg-gold" : "bg-parchment"}`,
		"aria-label": unit ? t(`unit.${unit.defId}.name`) : t("bench"),
		children: [unit ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SymbolGlyph, { id: unit.defId === "hero_ivan" ? "coin" : symbolFor(unit.defId) }) : null, unit && (unit.stars > 1 || unit.bonusHp > 0 || unit.bonusAtk > 0 || unit.sworn.length > 0) ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [unit.stars > 1 ? unit.stars : "", unit.bonusHp > 0 || unit.bonusAtk > 0 || unit.sworn.length > 0 ? "+" : ""] }) : null]
	});
}
function symbolFor(id) {
	if (id === "unit_goat") return "goat";
	if (id === "unit_cat") return "cat";
	if (id === "unit_bear") return "bear";
	return "coin";
}
function placedStats(run, slot, unit) {
	const squad = run.squad.slice();
	const bench = run.bench.slice();
	if (slot.area === "squad") squad[slot.index] = unit;
	else bench[slot.index] = unit;
	return unitStats(unit, pctMods({
		...run,
		squad,
		bench
	}, unit));
}
function UnitCard({ run, unit }) {
	const onField = run.squad.some((other) => other?.id === unit.id);
	const stats = unitStats(unit, pctMods(run, unit));
	const trait = TRAITS[unit.defId];
	const bonds = activeBonds(run).filter((bond) => bond.a === unit.defId || bond.b === unit.defId);
	const bondNames = bonds.length > 0 ? bonds.map((bond) => t(`bond.${bond.id}.name`)).join(", ") : t("card.none");
	const swornNames = unit.sworn.length > 0 ? unit.sworn.map((id) => t(`unit.${id}.name`)).join(", ") : t("card.none");
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		"data-testid": "unit-card",
		className: "flex flex-col gap-2",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "inline-flex items-center gap-1 text-lg text-gold",
				children: Array.from({ length: unit.stars }, (_, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Star, {
					className: "size-5 fill-gold text-ink",
					"aria-hidden": "true"
				}, index))
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg",
				children: t(`unit.${unit.defId}.blurb`)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg text-gzhel",
				children: t("card.field", {
					hp: stats.maxHp,
					atk: stats.atk
				})
			}),
			unit.defId === "hero_ivan" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg leading-snug",
				children: t(`title.${present(run).title}.blurb`)
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg leading-snug",
				children: t("card.trait", { name: t(`trait.${trait.id}.name`) })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg leading-snug",
				children: t(`trait.${trait.id}.blurb`)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg leading-snug",
				children: t("card.bonds", { names: bondNames })
			}),
			bonds.map((bond) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg leading-snug text-gzhel",
				children: t(`bond.${bond.id}.blurb`)
			}, bond.id)),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg leading-snug",
				children: t("card.sworn", { names: swornNames })
			}),
			onField ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg leading-snug",
				children: t("card.bench")
			})
		]
	});
}
function Casket({ run, chosen, spinning, face, onToggle, onPin }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "casket px-2 py-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-center font-display text-xl text-cinnabar",
			children: t("casket.title")
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "mx-auto grid w-fit grid-cols-3 gap-2",
			children: Array.from({ length: 9 }, (_, index) => {
				const symbol = face(index);
				const pinned = Boolean(run.pins[index]);
				const selected = chosen.includes(index);
				return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReelCell, {
					symbol,
					pinned,
					selected,
					likho: run.grid[index] === "likho",
					testId: `cell-${index}`,
					onPress: () => onToggle(index),
					onLong: () => {
						if (!spinning) onPin(index);
					}
				}, index);
			})
		})]
	});
}
function ReelCell({ symbol, pinned, selected, likho, testId, onPress, onLong }) {
	const timer = (0, import_react.useRef)(null);
	const fired = (0, import_react.useRef)(false);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		type: "button",
		"data-testid": testId,
		"aria-label": symbol ? t(`symbol.${symbol}`) : t("casket.title"),
		className: `relative flex h-16 w-16 items-center justify-center border-2 border-ink ${selected ? "bg-gold" : likho ? "bg-cinnabar/15" : "bg-parchment"}`,
		onPointerDown: () => {
			fired.current = false;
			timer.current = window.setTimeout(() => {
				fired.current = true;
				onLong();
			}, 450);
		},
		onPointerUp: () => {
			if (timer.current) window.clearTimeout(timer.current);
			if (!fired.current) onPress();
		},
		onPointerLeave: () => {
			if (timer.current) window.clearTimeout(timer.current);
		},
		onContextMenu: (event) => {
			event.preventDefault();
			if (timer.current) window.clearTimeout(timer.current);
			fired.current = true;
			onLong();
		},
		children: [symbol ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SymbolGlyph, { id: symbol }) : null, pinned ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pin, {
			className: "absolute top-0.5 right-0.5 size-4 text-cinnabar",
			"aria-hidden": "true"
		}) : null]
	});
}
function Dialog({ title, children, onClose }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-night/80 p-4",
		role: "dialog",
		"aria-modal": "true",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "ornament my-auto flex max-h-full w-full max-w-sm flex-col gap-3 overflow-y-auto p-4",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "font-display text-3xl text-cinnabar",
					children: title
				}),
				children,
				onClose ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "btn-ghost min-h-12",
					onClick: onClose,
					children: t("chances.close")
				}) : null
			]
		})
	});
}
function Home() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GameApp, {});
}
//#endregion
export { Home as component };
