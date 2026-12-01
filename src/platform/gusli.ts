/**
 * A short original gusli phrase. Fixed notes, no randomness.
 * The Web Audio graph lives in the browser and never touches the run hash.
 */

const PHRASE = [220, 246.94, 261.63, 293.66, 329.63, 293.66, 261.63, 246.94, 220, 329.63, 392, 329.63, 293.66, 261.63, 246.94, 220];
const LEVEL = 0.18;

type Pace = "walk" | "battle";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
let pace: Pace = "walk";
let nextTime = 0;
let stepIndex = 0;
let looping = false;

export function setGusliMuted(value: boolean): void {
  muted = value;
  if (!ctx || !master) return;
  master.gain.setTargetAtTime(value ? 0 : LEVEL, ctx.currentTime, 0.08);
}

export function setGusliPace(next: Pace): void {
  pace = next;
}

export function primeGusli(): void {
  if (typeof window === "undefined") return;
  if (!ctx || !master) {
    const Ctx = window.AudioContext;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : LEVEL;
    master.connect(ctx.destination);
    nextTime = ctx.currentTime + 0.06;
  }
  if (ctx.state === "suspended") void ctx.resume();
  if (!looping) {
    looping = true;
    window.setTimeout(pump, 80);
  }
}

function pump(): void {
  if (!ctx || !master) {
    looping = false;
    return;
  }
  if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
  const gap = pace === "battle" ? 0.2 : 0.32;
  const hold = pace === "battle" ? 0.42 : 0.7;
  while (nextTime < ctx.currentTime + 0.35) {
    if (!muted) pluck(ctx, master, nextTime, PHRASE[stepIndex % PHRASE.length] ?? 220, hold);
    stepIndex += 1;
    const breath = stepIndex % PHRASE.length === 0;
    nextTime += gap * (breath ? 2 : 1);
  }
  window.setTimeout(pump, 90);
}

function pluck(audio: AudioContext, out: GainNode, time: number, freq: number, hold: number): void {
  const body = audio.createOscillator();
  const overtone = audio.createOscillator();
  const overtoneGain = audio.createGain();
  const filter = audio.createBiquadFilter();
  const amp = audio.createGain();
  body.type = "triangle";
  overtone.type = "sine";
  body.frequency.setValueAtTime(freq * 1.02, time);
  body.frequency.exponentialRampToValueAtTime(freq, time + 0.06);
  overtone.frequency.setValueAtTime(freq * 2, time);
  overtoneGain.gain.value = 0.35;
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(2400, time);
  filter.frequency.exponentialRampToValueAtTime(420, time + hold);
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.exponentialRampToValueAtTime(0.9, time + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + hold);
  body.connect(filter);
  overtone.connect(overtoneGain);
  overtoneGain.connect(filter);
  filter.connect(amp);
  amp.connect(out);
  body.start(time);
  overtone.start(time);
  body.stop(time + hold + 0.02);
  overtone.stop(time + hold + 0.02);
}

