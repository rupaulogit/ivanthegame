import type { RngStreams, RunState } from "./types.ts";

/** mulberry32. Returns the next unit interval and the updated uint32 state. */
export function mulberry32(seed: number): { state: number; value: number } {
  let a = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { state: a >>> 0, value };
}

/** splitmix32, used once to fan the run seed into four independent streams. */
export function splitmix32(seed: number): { state: number; value: number } {
  const x = (seed + 0x9e3779b9) | 0;
  let z = x;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  const value = (z ^ (z >>> 16)) >>> 0;
  return { state: x >>> 0, value };
}

export function splitStreams(seed: number): RngStreams {
  let x = seed >>> 0;
  const take = () => {
    const next = splitmix32(x);
    x = next.state;
    return next.value;
  };
  return { slot: take(), battle: take(), waves: take(), rewards: take() };
}

export type RngStream = keyof RngStreams;

export function drawStream(state: RunState, stream: RngStream): { state: RunState; value: number } {
  const next = mulberry32(state.rng[stream]);
  return {
    state: { ...state, rng: { ...state.rng, [stream]: next.state } },
    value: next.value,
  };
}
