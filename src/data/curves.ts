/**
 * Precomputed enemy scaling for the M1 slice (waves 1–3).
 * HP × 1.13^(w−1), ATK × 1.07^(w−1). Literal products — the engine must not call Math.pow.
 * w1: 1.13^0 = 1, 1.07^0 = 1
 * w2: 1.13, 1.07
 * w3: 1.13×1.13 = 1.2769, 1.07×1.07 = 1.1449
 */
export const HP_SCALE = [1, 1.13, 1.2769] as const;
export const ATK_SCALE = [1, 1.07, 1.1449] as const;
