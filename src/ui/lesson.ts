import type { GameEvent, Phase, RunState } from "../core/types.ts";

/** 5 means the five steps are finished. The value only ever increases. */
export type Lesson = 0 | 1 | 2 | 3 | 4 | 5;

export function clampLesson(value: number): Lesson {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 5) return 5;
  return Math.floor(value) as Lesson;
}

function hasHelper(state: RunState): boolean {
  return [...state.squad, ...state.bench, ...state.overflow].some((unit) => unit !== null && unit.defId !== "hero_ivan");
}

function helperFielded(state: RunState): boolean {
  return state.squad.some((unit) => unit !== null && unit.defId !== "hero_ivan");
}

function raise(step: Lesson, to: Lesson): Lesson {
  return to > step ? to : step;
}

/**
 * Move the lesson forward from a command's events and the resulting state.
 * Coin and Likho picks do not count as taking a helper. A fight, a defeat,
 * or a later wave skips ahead so the hint cannot trap the player.
 */
export function advanceLesson(step: Lesson, state: RunState, events: GameEvent[]): Lesson {
  let next = step;
  const spun = events.some((event) => event.type === "spin_started") || state.picksLeft > 0 || state.grid.some((cell) => cell !== null);
  const tookHelper =
    hasHelper(state) ||
    events.some(
      (event) =>
        event.type === "unit_gained" ||
        (event.type === "cell_picked" && event.symbol !== "coin" && event.symbol !== "likho"),
    );
  const fought =
    events.some((event) => event.type === "battle_started") ||
    state.phase === "battle" ||
    state.phase === "wave_clear" ||
    state.wave > 1;
  const done =
    events.some((event) => event.type === "reward_taken" || event.type === "run_ended") ||
    state.wave > 1 ||
    state.phase === "summary";

  if (spun) next = raise(next, 1);
  if (tookHelper) next = raise(next, 2);
  if (helperFielded(state)) next = raise(next, 3);
  if (fought) next = raise(next, 4);
  if (done) next = raise(next, 5);
  return next;
}

export function lessonCaption(step: Lesson, phase: Phase): string {
  if (step >= 5) return "";
  if (phase === "battle") return "lesson.watch";
  if (phase === "wave_clear") return "lesson.gift";
  if (step <= 0) return "lesson.spin";
  if (step === 1) return "lesson.pick";
  if (step === 2) return "lesson.place";
  return "lesson.fight";
}
