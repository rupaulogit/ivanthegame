export type { EnemyDefId, Rarity, Stars, SymbolId, UnitDefId } from "../data/ids.ts";
import type { EnemyDefId, Stars, SymbolId, UnitDefId } from "../data/ids.ts";
export type { RewardId } from "../data/rewards.ts";
import type { RewardId } from "../data/rewards.ts";

export type Unit = {
  id: number;
  defId: UnitDefId;
  stars: Stars;
  bonusHp: number;
  bonusAtk: number;
  /** Species sworn in by cross-brotherhood. Not used for same-species merges. */
  sworn: UnitDefId[];
};

export type SlotRef = { area: "squad" | "bench"; index: number };

export type SpawnPlanEntry = {
  enemyId: EnemyDefId;
  lane: number;
  tick: number;
  elite: boolean;
};

export type BattleUnit = {
  id: number;
  defId: UnitDefId;
  lane: number;
  row: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  aps: number;
  range: number;
  cooldown: number;
  alive: boolean;
  flash: number;
  /** Temporary hit points from Ivan's word or the bogatyr shield. Not part of maxHp. */
  shield: number;
  /** Boots-skorokhody: the next strike hits harder, then clears. */
  firstStrike: boolean;
};

export type BattleEnemy = {
  id: number;
  defId: EnemyDefId;
  lane: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  speed: number;
  aps: number;
  range: number;
  role: "melee" | "flying";
  cooldown: number;
  alive: boolean;
  elite: boolean;
  cost: number;
  leakDamage: number;
  flash: number;
};

export type BattleOutcome = "ongoing" | "clear" | "defeat";

export type BattleState = {
  tick: number;
  units: BattleUnit[];
  enemies: BattleEnemy[];
  plan: SpawnPlanEntry[];
  spawnIndex: number;
  finished: boolean;
  outcome: BattleOutcome;
  goldEarned: number;
  seq: number;
  shakeUntil: number;
  /** True after Ivan has spoken this wave. */
  skillUsed: boolean;
  /** Inclusive tick while the word still quickens the squad. */
  skillUntil: number;
  /** Living-water saves left this wave. */
  revives: number;
  /** Plan index weakened by dead water, or -1. */
  weakIndex: number;
};

export type Phase = "prep" | "battle" | "wave_clear" | "summary";

export type RngStreams = {
  slot: number;
  battle: number;
  waves: number;
  rewards: number;
};

export type RunState = {
  version: 1;
  seed: number;
  rng: RngStreams;
  phase: Phase;
  wave: number;
  maxWaves: number;
  gold: number;
  charges: number;
  purchasesThisWave: number;
  picksLeft: number;
  grid: (SymbolId | null)[];
  pins: boolean[];
  squad: (Unit | null)[];
  bench: (Unit | null)[];
  nextId: number;
  izbaHp: number;
  izbaMax: number;
  plan: SpawnPlanEntry[];
  overflow: Unit[];
  /** Back-row cells start locked; true means the cell can hold a unit. */
  unlocked: boolean[];
  /** Stacked ribbon and spindle gifts. Instant cards are not stored. */
  items: RewardId[];
  /** Cards offered after a clear. Empty on the last wave and after a pick. */
  offers: RewardId[];
  battle: BattleState | null;
  victory: boolean;
  waveClearGold: number;
};

export type Command =
  | { type: "START_RUN"; seed: number }
  | { type: "SPIN" }
  | { type: "TOGGLE_PIN"; cell: number }
  | { type: "PICK_CELLS"; cells: number[] }
  | { type: "BUY_SPIN" }
  | { type: "MOVE_UNIT"; from: SlotRef; to: SlotRef }
  | { type: "RESOLVE_OVERFLOW"; into?: SlotRef }
  | { type: "START_BATTLE" }
  | { type: "STEP_BATTLE" }
  | { type: "CONTINUE" }
  | { type: "TAKE_REWARD"; id: RewardId }
  | { type: "UNLOCK_CELL"; index: number }
  | { type: "USE_HERO_SKILL" }
  | { type: "SWEAR_UNIT"; host: SlotRef; guest: SlotRef };

export type GameEvent =
  | { type: "prep_started"; wave: number }
  | { type: "spin_started" }
  | { type: "column_rolled"; column: number; symbols: SymbolId[] }
  | { type: "triple_scored"; symbol: SymbolId; cells: number[] }
  | { type: "cascade"; chain: number }
  | { type: "gold_gained"; amount: number; source: "triple" | "pick" | "release" | "reward" }
  | { type: "elite_queued" }
  | { type: "unit_gained"; defId: UnitDefId; stars: Stars; source: "pick" | "triple" }
  | { type: "cell_picked"; cell: number; symbol: SymbolId }
  | { type: "pin_changed"; cell: number; pinned: boolean }
  | { type: "spin_bought"; cost: number }
  | { type: "unit_moved" }
  | { type: "unit_absorbed"; hostId: number; guestDef: UnitDefId; kind: "merge" | "cross"; stars: Stars }
  | { type: "battle_started" }
  | { type: "enemy_spawned"; id: number }
  | { type: "unit_attacked"; sourceId: number; targetId: number; damage: number }
  | { type: "enemy_died"; id: number; gold: number }
  | { type: "izba_damaged"; amount: number }
  | { type: "wave_completed"; bonus: number; killsGold: number }
  | { type: "reward_taken"; id: RewardId }
  | { type: "cell_unlocked"; index: number }
  | { type: "hero_skill" }
  | { type: "run_ended"; victory: boolean }
  | { type: "rejected"; command: string; reason: string };

export type DispatchOpts = { emitEvents?: boolean };

export type DispatchResult = { state: RunState | null; events: GameEvent[] };
