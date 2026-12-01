import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { makeUnit } from "../core/army.ts";
import { dispatch } from "../core/dispatch.ts";
import type { RunState } from "../core/types.ts";
import { parseMeta } from "../platform/storage.ts";
import { advanceLesson, clampLesson, lessonCaption } from "./lesson.ts";

function fresh(): RunState {
  const state = dispatch(null, { type: "START_RUN", seed: 7 }).state;
  if (!state) throw new Error("expected run");
  return state;
}

describe("lesson", () => {
  it("starts on the spin step", () => {
    const state = fresh();
    assert.equal(advanceLesson(0, state, []), 0);
    assert.equal(lessonCaption(0, "prep"), "lesson.spin");
  });

  it("moves spin, then a beast, then the field", () => {
    const state = fresh();
    assert.equal(advanceLesson(0, state, [{ type: "spin_started" }]), 1);
    assert.equal(advanceLesson(1, state, [{ type: "cell_picked", cell: 0, symbol: "coin" }]), 1);
    assert.equal(advanceLesson(1, state, [{ type: "cell_picked", cell: 1, symbol: "goat" }]), 2);
    const benched = {
      ...state,
      bench: [makeUnit(2, "unit_goat", 1), null, null] as RunState["bench"],
    };
    assert.equal(advanceLesson(0, benched, []), 2);
    const squad = state.squad.slice();
    squad[0] = makeUnit(3, "unit_cat", 1);
    assert.equal(advanceLesson(0, { ...state, squad }, []), 3);
    assert.equal(lessonCaption(3, "prep"), "lesson.fight");
  });

  it("jumps to the gift when the fight starts, and ends after it", () => {
    const state = fresh();
    assert.equal(advanceLesson(0, state, [{ type: "battle_started" }]), 4);
    assert.equal(lessonCaption(2, "battle"), "lesson.watch");
    assert.equal(lessonCaption(4, "wave_clear"), "lesson.gift");
    assert.equal(advanceLesson(4, state, [{ type: "reward_taken", id: "apple" }]), 5);
    assert.equal(advanceLesson(2, { ...state, wave: 2 }, []), 5);
    assert.equal(advanceLesson(3, { ...state, phase: "summary" }, []), 5);
    assert.equal(lessonCaption(5, "prep"), "");
  });

  it("never walks backwards", () => {
    assert.equal(advanceLesson(3, fresh(), []), 3);
    assert.equal(clampLesson(-4), 0);
    assert.equal(clampLesson(2.8), 2);
    assert.equal(clampLesson(99), 5);
  });

  it("does not reteach a tale that already has a record", () => {
    const recorded = parseMeta(JSON.stringify({ version: 1, bestWave: 2, victories: 0 }));
    const blank = parseMeta(JSON.stringify({ version: 1, bestWave: 0, victories: 0 }));
    const kept = parseMeta(JSON.stringify({ version: 1, bestWave: 4, lesson: 1 }));
    assert.equal(recorded.lesson, 5);
    assert.equal(blank.lesson, 0);
    assert.equal(kept.lesson, 1);
  });
});
