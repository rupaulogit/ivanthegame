export const PAL = {
  ink: "#3B2A1E",
  parchment: "#F2E3C2",
  cinnabar: "#B3262E",
  gold: "#D9A441",
  gzhel: "#2F4B8A",
  fir: "#3E6B4B",
  night: "#1E1A2E",
} as const;

export const FIELD_TOP = 0.07;
export const FIELD_BOTTOM = 0.9;

export function yFrac(y: number): number {
  return FIELD_TOP + (y / 10) * (FIELD_BOTTOM - FIELD_TOP);
}

export function laneX(lane: number, width: number): number {
  return ((lane + 0.5) / 3) * width;
}
