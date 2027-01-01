# Voyd Factori: Balance

The production math. Numbers here are the source of truth for `data/` and `config/` defaults. Real values get filled in tier by tier (see `DESIGN.md` §13). Until then this file defines the **units, formulas and rules** every number must follow.

> Drew is new to this kind of math. Every section explains itself in plain words first. Claude walks through new values with Drew before committing them.

---

## 1. Units

- **Time:** seconds. The sim ticks 20 times per second, so 1 tick = 0.05 s.
- **Rate:** **items per second (items/s)**. This is the core unit; every rate in the game is expressed in it.
- **Recipe:** inputs → outputs, plus a **craft time** in seconds at base speed.
- **Machine rate** = outputs per craft ÷ (craft time ÷ craft speed stat).
- **Belt throughput** = slots per tile × tiles per second × maximum stack size.

**Example:**
- A forge smelting 5 nuggets into 1 ingot in 2 s makes 0.5 ingots/s and eats 2.5 nuggets/s.
- A belt moving 2 tiles/s with 4 slots per tile and stacks of 1 carries 8 items/s.
- That one belt could feed about 3 of those forges.

## 2. The rate calculator

Plain words: you say what you want per second, and it works backwards through the recipes.

**How it works:**
- For each step, it finds the rate needed of each ingredient: wanted rate ÷ outputs per craft × inputs per craft.
- It divides by one machine's rate (with current stats) to get **machines needed**, rounded up, plus the fraction that shows how idle the last machine would be.
- For gates, it converts the needed rate into **clicks/s**, then into Apprentices (each Apprentice's click rate × the number of gates it touches).
- For every arrow in the chain, it divides by belt throughput to get **belts needed**.

**Output:** a tree (or table) of machines, helpers and belts, with each step's rate.

**Rules:**
- Every recipe and price added must be checked with the calculator.
- Headless tests compare calculator predictions with real sim runs (see `ARCHITECTURE.md` §9).

## 3. Bonuses and upgrades

Plain words: bonuses add together, so they can't run away.

- **Stat value** = base × (1 + Σ contributions).
- **Incremental upgrades:** each level adds a fixed amount (e.g. +10%). 5 levels = +50%. Cost for level n = base × growth^n, with growth kept gentle (about 1.15–1.35; tune per upgrade).
- **Capability upgrades** are one-off unlocks, priced as milestones, not on a curve.
- **Caps:** each source may have a hard cap (max levels) or a **soft cap**: bonus(n) = cap × (1 − e^(−n / k)). Early levels give almost the full amount, later levels give less and less, and the total never passes `cap`.
- **Forbidden:** ×2 or ×4 multipliers. Big jumps come from new tiers.

**Sanity check for every upgrade:** with the calculator, what does one level change in a typical factory of that tier? It should be **noticeable, not decisive**: roughly +5–15% output for an incremental level.

## 4. Safety-net bonuses (villages, Treasury)

Plain words: players who grind can make up for a weaker factory, but an active player barely notices.

- Both use soft caps (§3).
- **Tuning rule:** after 10 minutes of normal play the bonus should be small (about +5%). After several hours of grinding it should approach its cap, which must be big enough to let a weaker factory finish the game.
- **Treasury:** endless gold purchases, each level pricier and weaker than the last. It exists mostly so late-game gold always has a use.

## 5. Costs and price curves

- **First copies are cheap.** Each additional copy of a piece costs more: cost(k) = base × growth^k.
- **Resource ladder:** what a piece costs moves up the resource ladder as you buy more (the artifact's copper → iron → steel ladder idea). The ladder itself is to be re-derived per tier.
- **Theme:** *built* things cost resources (Forge: ingots). *Hired* or *magical* things cost gold (Mage, Void Cellar).
- **Belts are free.** Moving or re-placing owned pieces is free.

**Tuning rule:** the time to afford the next useful purchase should stay roughly constant within a tier (about 30–90 s early on), measured with dev-menu fast-forward.

## 6. Army power (thermostat)

Plain words: the army eats gear at a steady pace that slowly follows your real production, so bursts don't count.

Every `army.adjustInterval` seconds:

```
inflow      = gear received during the interval ÷ interval
if stockpile > target buffer:   rate += min(step, (inflow - rate) or small push up)
if stockpile shrinking:         rate -= step
rate        = clamp(rate, 0, what the stockpile can sustain)
eat rate × interval from the stockpile
```

- **Tunables (config, dev menu):** `adjustInterval`, `step` (largest change per interval), `targetBuffer` (seconds of supply kept in stock).
- **Attack** = weapon supply rate × weapon tier value. **Defense** = armour supply rate × armour tier value.
- **Test:** a burst of 50 items into a steady 1/s line must not move power by more than a small, configured amount.

## 7. Pacing targets

| Target | Time |
|---|---|
| Factory before the first real fight | about 2 h |
| Factory + first battles | about 3 h |
| Full game with the map phase | 3–5 h |

- Each tier gets a time budget that adds up to these targets. Filled in as tiers are designed.
- Measured with dev-menu fast-forward, a recorded "par" playthrough, and real playtests.

## 8. Tier sheets

One section per tier, filled in when that tier is designed: items, recipes (with rates), pieces and prices, upgrades, quests, time budget and calculator snapshots.

### Tier 1: Copper *(M1, to be designed)*
### Tier 2: Iron / Steel *(M2)*
### Tier 3: Magic *(M3)*
### Tier 4: Gear *(M4)*
