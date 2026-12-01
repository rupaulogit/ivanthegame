import type { RunState } from "../core/types.ts";
import { isRewardId } from "../data/rewards.ts";

export const RUN_KEY = "laretz.run";
export const META_KEY = "laretz.meta";

export type Meta = {
  version: 1;
  reduceMotion: boolean;
  muted: boolean;
  bestWave: number;
  victories: number;
  discovered: string[];
  /** 0–4 is the current lesson step. 5 means the player finished or skipped it. */
  lesson: number;
};

export const DEFAULT_META: Meta = {
  version: 1,
  reduceMotion: false,
  muted: false,
  bestWave: 0,
  victories: 0,
  discovered: ["hero_ivan"],
  lesson: 0,
};

export const webPlatform = {
  id: "web" as const,
  async init(): Promise<void> {},
  async save(key: string, value: string): Promise<void> {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* private mode or quota — the run simply stays in memory */
    }
  },
  async load(key: string): Promise<string | null> {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  async clear(key: string): Promise<void> {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
  async showInterstitial(): Promise<boolean> {
    return false;
  },
  async showRewarded(): Promise<boolean> {
    return false;
  },
  async submitScore(_score: number): Promise<void> {},
  async share(_text: string): Promise<void> {},
};

export function parseRun(raw: string | null): RunState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as RunState;
    if (!value || value.version !== 1 || value.phase !== "prep") return null;
    if (!Array.isArray(value.grid) || value.grid.length !== 9) return null;
    if (!Array.isArray(value.squad) || value.squad.length !== 9) return null;
    if (!Array.isArray(value.bench) || value.bench.length !== 3) return null;
    const fill = (unit: RunState["squad"][number]) =>
      unit ? { ...unit, sworn: Array.isArray(unit.sworn) ? unit.sworn : [], bonusHp: unit.bonusHp ?? 0, bonusAtk: unit.bonusAtk ?? 0 } : null;
    value.squad = value.squad.map(fill);
    value.bench = value.bench.map(fill);
    value.overflow = Array.isArray(value.overflow) ? value.overflow.map(fill).filter((unit) => unit !== null) : [];
    if (!Array.isArray(value.unlocked) || value.unlocked.length !== 9) {
      value.unlocked = Array.from({ length: 9 }, (_, index) => index % 3 < 2);
    }
    value.items = Array.isArray(value.items) ? value.items.filter((id) => typeof id === "string" && isRewardId(id)) : [];
    value.offers = Array.isArray(value.offers) ? value.offers.filter((id) => typeof id === "string" && isRewardId(id)) : [];
    return value;
  } catch {
    return null;
  }
}

export function parseMeta(raw: string | null): Meta {
  if (!raw) return DEFAULT_META;
  try {
    const value = JSON.parse(raw) as Partial<Meta>;
    if (!value || value.version !== 1) return DEFAULT_META;
    const bestWave = typeof value.bestWave === "number" ? value.bestWave : 0;
    const victories = typeof value.victories === "number" ? value.victories : 0;
    const played = bestWave > 0 || victories > 0;
    const lesson =
      typeof value.lesson === "number" && Number.isFinite(value.lesson)
        ? Math.max(0, Math.min(5, Math.floor(value.lesson)))
        : played
          ? 5
          : 0;
    return {
      ...DEFAULT_META,
      ...value,
      reduceMotion: Boolean(value.reduceMotion),
      muted: Boolean(value.muted),
      bestWave,
      victories,
      lesson,
      discovered: Array.isArray(value.discovered) ? value.discovered : DEFAULT_META.discovered,
    };
  } catch {
    return DEFAULT_META;
  }
}
