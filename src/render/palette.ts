export const PAL = {
  ink: "#35251C",
  parchment: "#F3E5C3",
  paper: "#F8EBCF",
  cinnabar: "#A92530",
  gold: "#C69A50",
  gzhel: "#4A3A32",
  fir: "#657B58",
  night: "#241C18",
  deep: "#801D27",
  shadow: "#D9C79F",
} as const;

export const FIELD_TOP = 0.07;
export const FIELD_BOTTOM = 0.9;

export function yFrac(y: number): number {
  return FIELD_TOP + (y / 10) * (FIELD_BOTTOM - FIELD_TOP);
}

export function laneX(lane: number, width: number): number {
  return ((lane + 0.5) / 3) * width;
}
