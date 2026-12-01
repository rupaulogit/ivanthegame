# Decisions

- The live preview requires TanStack Start + React on port 8080, so the game shell is React rather than a standalone Vite + Preact app; `src/core` stays pure TypeScript.
- Game tests run under node:test (already wired) instead of adding Vitest; Biome is not added because the workspace lints with ESLint.
- Same-species drop merges into the unit you drop on. Different species still swap, so positioning stays safe.
- Cross-brotherhood is only offered from the overflow dialog. A host accepts each guest species once. Ivan cannot be consumed.
- Stars cap at 3. Each leftover star adds 50% of that unit's base HP and ATK as a flat bonus.
- A sworn guest adds 35% of their raw (pre-mod) stats as a flat bonus on the host.
- Traits, bonds, and Ivan's title are integer percent mods. They apply only while that body stands in the squad.
- Ivan's title counts distinct animal species on the field, plus species already sworn into him.
- Final stat = floor((base × starMult + flat bonus) × (100 + pct) / 100).
- Back-row cells are bought one at a time for cellCost. The front two rows start open.
- Each clear before the last wave offers three distinct rewards. Picking one applies it and starts the next prep. Continue is refused while cards are still on the table.
- Ribbon and spindle are run-wide percent gifts and stack. Apple, key, and purse resolve immediately. A key with nothing left to open refunds keyRefund gold.

- M1 uses three hand-authored waves, not the budget generator.
- Symbol-distribution tolerance is 1.5 percentage points at 50k rolls (a relative 1.5% band is too tight for that sample).
- No starter-core pick until cores exist.
- Each battle tick clones `BattleState` once, then mutates the clone, so React strict mode cannot double-apply a tick.
- On the same tick, squad units strike before enemies.
- The stage is a fluid 9:16 column with 18px text, not a 720px layout scaled down (that would shrink text below the minimum on a phone).
- UI styling uses the workspace Tailwind tokens instead of CSS modules.
- Wave 1–3 HP/ATK scales are literal products of 1.13 and 1.07; the engine does not call `Math.pow`.
- A Likho triple adds one elite ghoul (act-1 stand-in) at 50% HP to the wave you are about to fight.
- Content is checked with `satisfies` and node tests; Zod schemas are deferred.
- GitHub Pages and VK are deferred; this slice ships in the web preview.
- Flying ravens close to 0.9 cells so every helper can hit them; a wider standoff would soft-lock the wave.
- The five-step lesson is meta, not part of the hashed run. It only moves forward. A missing lesson on a meta that already has a record counts as finished.
- Gusli is one fixed plucked phrase in the Web Audio API. It starts on the first gesture, follows mute, and is not part of the run.
