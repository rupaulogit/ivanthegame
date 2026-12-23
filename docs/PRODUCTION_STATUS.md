# Production status

Sprint 4 relic slice is in the working tree, on top of sprints 1–3.

## Sprint 4

- Eighteen relics. Fourteen stay for the run. Apple, key, purse, and the tablecloth resolve at once.
- A card is not offered when it cannot change the run: a relic already owned, a key with every cell open, an apple on a full hut, a tablecloth when spins are already capped.
- Roles: Ivan is the host, the goat strikes, the cat marks, the bear is the wall. Honey helps only the bear. The silver arrow helps only the cat. The gusli help a sworn brother.
- Battle effects: faster attacks, a harder first blow, a starting shield, one revive, a weaker strongest foe, fire every three seconds, and less damage if something reaches the hut.
- The magic ball allows one extra pin. The horseshoe raises luck. The tablecloth grants one spin.
- Lane chips name the main foe on that lane, not only the count.
- The lesson's last line tells the player to take a relic that fits.
- Owned relics show as a single clipped row during a run.

## Still open

- The other helpers (fox, wolf, frog, falcon, firebird), chapters, fifteen waves, and three bosses.
- Economy numbers besides the new relic constants are unchanged.

## Check

```
npm test
npm run typecheck
```

Apply order: `apply_ivan_production.py`, then `apply_ivan_sprint3.py`, then `apply_ivan_sprint4.py`.
