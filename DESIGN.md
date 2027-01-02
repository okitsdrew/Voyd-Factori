# Voyd Factori: Design

The design contract for the rebuild. If code and this file disagree, one of them is wrong: fix it or log a decision.

- **The original:** a single 6,000-line HTML artifact (`reference/voyd-factori-v1792547288-7233.html`). Read it for ideas. **Never copy code from it.**
- **What we keep:** the idea, the gameplay, the general progression, the name, the medieval-magic theme and the humour ("we were actually the good guys :(", "got it tysvm").
- **What changes freely:** item and machine names, flavour text, every number.

---

## 1. Pillars

1. **Factories.** Building, rebuilding and optimizing production lines is the core loop.
2. **Tight spaces.** Floor space is a resource. The best moments come from fitting a factory into a very small area.
3. **Never in the player's way.** Rearranging is free and smooth. Nothing annoying happens that isn't the player's fault, and when something goes wrong the game says exactly why.
4. **The factory matters beyond itself.** Later, factory output powers an army on a map, so optimization pays off in more than one place.
5. **Built for change.** New ideas, reversals and whole new systems must be cheap to add. See `ARCHITECTURE.md`.

---

## 2. Storage and currency

- **Nothing collects itself.** An item counts only once it is **delivered into a sink**, the **Vault**. Banked items are the currency for buildings and upgrades.
- **A machine whose output has nowhere to go** fills a small internal buffer, then stops.
- **A manual click on a gate** puts items on its output, not in the bank.
- **The Forge n Store is gone.** The standard line is now Forge → belt → Vault.
- **The bank has no cap.**
- **Refunds.** Picking up or deleting any piece (belts included) sends the items inside it to the bank. Byproducts (Agony, Torment, Suffering…) never bank, so they simply vanish. Only Void Gates destroy items.
- **Gold.** Earned by selling Spheres at a **Market**. Used for themed late purchases: you *hire* a Mage, so it costs gold, but you *build* a Forge, so it costs resources. Void Cellars and the Treasury also cost gold.
- **Treasury.** An endless gold sink: small permanent bonuses per stat, each level pricier and weaker than the last (soft cap). It exists so gold never piles up with nothing to buy.

## 3. Floors

- **The main floor** starts small and grows through upgrades, in steps tuned so each stage still feels cramped.
- **Void Cellars** are extra floors ("pocket dimensions"). Items can leave a Cellar but never enter one. Whether Cellars can be upgraded is **open**.
- **All floors work the same way in the sim:** each has its own grid and size.

## 4. Pieces

Everything placed on a floor is a **piece**. Pieces are made of behaviours (see `ARCHITECTURE.md`).

- **Footprints.** Every piece is 1×1 for now. Any size is supported (2×1, 2×2, 3×1…). Pieces larger than 1×1 can be rotated with R, and their ports move with them.
- **Ports.** Machines have **movable input and output ports**:
  - at most one port per tile edge;
  - click a port, then click a highlighted side, to move it;
  - double-click a port to switch it off, and again to switch it back on;
  - moving a port onto a side that has one makes the two swap;
  - drawing a belt from or to a machine moves a port that isn't connected yet to meet it;
  - any input port accepts any ingredient the machine can use;
  - each output port belongs to one product.
- **Smart recipes.**
  - A machine keeps a **small separate buffer for each ingredient it knows**.
  - Whenever it's free, it crafts whichever recipe it can start, taking turns fairly if several can. Iron waiting in a forge never blocks copper.
  - You can **lock** a machine to one recipe in the Inspector. A locked machine refuses other ingredients.
- **Generators (gates).** Produce items when clicked.
- **Helpers.** Tile-taking pieces that affect their neighbours:
  - the **Apprentice** works every adjacent gate;
  - the **Mage** speeds up machines in a radius.

  More helper kinds will come.
- **Modifiers.** Machines have **0–N modifier slots**. A modifier is an add-on drawn on the machine that takes no floor tile. Examples: an antenna that lets helpers reach the machine from farther away; a robo-parasite that adds speed but raises input cost. Each modifier decides whether it's crafted in the factory or bought. **Content comes in M4; the data model exists from the start.**
- **Sinks.**
  - **Vault:** banks anything.
  - **Market:** sells Spheres for gold.
  - **Void Gate:** destroys items; accepts **byproducts only** by default, and the Inspector can switch it to "destroy anything", which shows a warning mark on the floor.
  - **Garrison:** takes gear for the army.
  - Every sink shows an icon for items it refused.

## 5. Belts

- **One lane, first in first out.** Mixed items are allowed. If the front item can't go where the belt leads, everything behind it waits.
- **Slots and stacks.** Each belt tile holds a fixed number of slots. Each slot carries a **stack of one item type**, drawn as **one pixel per item** (1 = a dot, 9 = a 3×3 square).
  - The maximum stack size starts at 1 and rises through upgrades.
  - Machines fill a stack before sending it off.
- **Belts are free and unlimited.** There's one belt type. Its speed and maximum stack size rise through upgrades, one of them a Puddle-Jump-style speed jump.
- **Joining:** a belt pointing into the **side** of another merges in, filling gaps, and the two take turns fairly when both are busy.
- **Head-on:** a belt pointing into an oncoming belt doesn't connect.
- **Dead ends:** a belt pointing at nothing just stops. Items wait at its end and are **never dropped**.
- **Mixed-belt deadlocks are part of the puzzle**, but always explained. The jammed belt flashes its front item, and the machine's status says why, e.g. "Jammed: copper buffer full, waiting on iron ingots".
- **Belt Splitter:** 1×1 with movable ports, 1 in and 2 out.
  - By default it **alternates** between its outputs and **overflows** to the free side when one is blocked.
  - An output can be given a **filter** in the Inspector. Filtered items go only to that output; everything else goes to the other.
- **Belt Highway:** a single crossing tile. One flow passes east–west and another north–south without mixing.
- **Saturation:** a belt running at or near capacity shows a subtle "saturated" marker, and its tooltip gives actual vs maximum items/s.

## 6. Editing (never get in the player's way)

- **Rearranging is free.** Picking a piece up returns it to stock in full, and placing from stock is free. You only pay for new copies.
- **Drag a piece** to move it. Dropping it onto other pieces makes them **slide into the space you left**, keeping their arrangement. If they can't fit, the ghost turns red and the drop is refused.
- **Click-drag on empty floor** draws a box selection. Shift adds to it; Ctrl removes from it.
- **Drag a selection** to move it as a unit. Belts stay connected and keep their items. You can rotate (R) or flip (F) while carrying it.
- **Shortcuts:**

  | Keys | Action |
  |---|---|
  | Ctrl+Z / Ctrl+Y | Undo / redo |
  | Ctrl+A | Select all |
  | Ctrl+C / Ctrl+X / Ctrl+V | Copy / cut / paste |
  | Del | Delete |
  | Esc | Cancel |
  | Space | Pause |
  | R / F | Rotate / flip |
  | Q | Pipette (pick the piece under the cursor) |
  | 1–9 | Hotbar: picks from the Workshop list, in order |
  | Right-click | Pick up |
  | B | Belt paint mode |
  | Shift+arrows | Nudge the whole factory |

- **Belt paint mode (B):** drag to draw belts, with automatic corners and direction. Gates can still be clicked while it's on. Holding the right button sweeps belts up.
- **Paste previews** show a green or red ghost and the total cost.
- **Editing is allowed while paused.**
- **Later:** a saved-layouts (blueprint) library.

## 7. Information

- **Rate calculator.** Works from recipe data. Ask for "1 steel/s" and it answers with the machines, gates, helpers and **belts** needed at each step, with belt throughput as a hard limit. It powers the readouts, the dev menu and `BALANCE.md`.
- **One tooltip design for everything** (pieces, bank entries, shop items, upgrades):
  - anchored beside the hovered tile, never following the cursor and never covering what you're looking at; it flips sides near edges;
  - fixed order: **name → status → live rate vs ideal rate → buffers → bonus breakdown**;
  - status examples: Working / Blocked: output full / Waiting: needs 5 copper nuggets / Jammed: …;
  - **Shift** shows the detailed version.
- **Status icons are drawn on pieces**, so a blocked machine is obvious without hovering.
- **Inspector.** Click a piece to open every setting it has in the side column: recipe lock, ports, splitter filters, Void Gate mode, modifier slots.
- **Screen layout:** the artifact's layout. The factory floor is on the left. The side column holds the **Bank** (with a stored / per-second toggle), the **Workshop** (Build, Upgrades…), the **current quest** and the Inspector. We may reorganise it later.

## 8. Upgrades and bonuses

- **Incremental upgrades:** many small levels that add together, e.g. +10% craft speed per level (5 levels = +50%, not ×1.6), with gently rising prices.
- **Capability upgrades:** unlock something new, e.g. a bigger floor, a belt speed jump, a higher maximum stack size, a new recipe.
- **No ×2 / ×4 blowups.** Big jumps come from new tiers of machines and recipes.
- **One shared bonus system.** Every lasting effect feeds named **stats** (craft speed, yield, sell value, helper range, belt speed…). The sources are upgrades, modifiers, village quests, the Treasury and, later, conquests. Bonuses add within a stat, and each source can have its own cap or soft cap. Tooltips and the calculator always show the breakdown.

## 9. Progression and quests

- **One quest system in data** runs the tutorial and every later goal.
  - **Goal types:** click gates X times, deliver X to a sink, sustain Y/s (measured the steady way, as in §10), build Z, or own an upgrade.
  - **Rewards:** unlocks, items or gold.
- **The new tutorial** starts with a gate, a Vault and a belt that stops one tile short of it. Quests are numbered: 1) Baby Clicks, 2) Origin Story, 3) “Hired” Labor, 4) Kindle the Flame, 5) Overtime.
- **Tiers:** content is rebuilt **one tier at a time** (copper → iron/steel → magic → gear). Each tier is designed here, balanced with the calculator and playtested before the next.
- **Unlocks can come from any source:** quest, tier, village, or later "conquered X".

## 10. Army (factory side)

- **The Garrison** takes weapons and armour into a **stockpile**.
- **The army eats from the stockpile at a steady supply rate** that works like a thermostat:
  - stockpile growing → it eats a little more;
  - shrinking → a little less;
  - empty → only what arrives.
- **That supply rate is the army's power.** A burst (a flushed buffer) only refills the stockpile and barely moves the power number. Only a truly faster factory raises it, and it rises smoothly. The readout updates every few seconds with a rising/falling arrow.
- **Two stats:** **Attack** (weapons supply rate × weapon tier) and **Defense** (armour supply rate × armour tier).
- **Power is locked** at the start of each battle.

## 11. Map phase (designed later, hooks now)

- **Not designed yet.** It gets designed on paper alongside the factory milestones and built once ready. **There is no temporary threshold stand-in.**
- **Battles are a real scene,** like Swimply's but better. The **factory keeps running** during battles, so players never avoid fighting to watch their factory.
- **Villages** open by some access rule (likely food, as before; **open**) and give **infinite scaling quests** with soft-capped permanent bonuses. Known village bonuses from the original: sell value and machine production; a third is to be checked in the reference file.
  - **Purpose:** a safety net. An active, skilled player barely feels these bonuses in the short term. A player who grinds for hours with a weaker factory feels them a lot and can still finish.
- **What the factory exposes:**
  1. army stats (Attack and Defense);
  2. unlocks that can come from any source;
  3. the shared bonus system.

## 12. Pacing targets (all tunable)

- About **2 hours** of factory before the first real fight.
- About **3 hours** for the factory plus first battles.
- **3–5 hours** for the full game with the map phase.
- **No offline progress** for now.

## 13. Milestones

| # | Scope |
|---|---|
| **M0** (done) | Setup: repo, Vite/TS/Phaser, docs, layer check, pre-commit hook, sim tests, dev menu skeleton, save system, multi-floor sim base, command/undo base |
| **M1** (done) | Copper tier: gate, Apprentice, Forge, belts, Vault, movable ports, core editing (drag, swap/slide, undo, pipette, hotbar, belt paint), rate calculator, new tutorial start |
| **Art** (next) | Asset maker ported from Swimply (sprite editor, JSON art, save plumbing) with new Pieces and Floor tabs, 32×32 tiles |
| **M2** | First, menus and onboarding: Workshop tabs, red "!" on new unlocks, spotlight tutorials (details below). Then iron/steel: multi-input machines, smart recipes, box select / copy / paste, floor expansion, first upgrades, Spheres |
| **M3** | Magic: Mana Splicer, Condenser, Belt Splitter, Belt Highway, Market and gold, byproducts, Void Gate, Mage, Void Cellars |
| **M4** | Gear: Garrison, army stats, villages' factory side, modifiers, Treasury |
| **Map** | Once designed |

**M2 menus and onboarding** (all Drew's ideas, built at the start of M2):

- **Workshop tabs**, like Swimply's menu, now that there are enough pieces to fill them.
- **Red "!" on new unlocks** until the mouse passes over them, like Swimply.
- **Spotlight tutorials.** At key moments the screen darkens or blurs, sometimes with one part left clear to point at it, and text pops up, sometimes with a picture. Example: placing the first Forge shows a Forge with its output selected and "Click an input/output to change its side". The goal is smooth, clear onboarding. They come after the art milestone so the pictures can use real sprites.

**Spheres, Splicer and Condenser** are not designed for the remake yet. In the original game:

- the **Arcane Shaper** turned steel into empty **Mana Spheres**;
- the **Mana Splicer** split a magic resource into a useful part and a byproduct;
- the **Condenser** filled an empty Mana Sphere with the useful part, making Spheres that sold for more.

## 14. Open questions

- Can Void Cellars be upgraded?
- How villages are accessed (food?).
- The third village bonus.
- Belt stack-size steps and the speed upgrade (to decide with the first upgrades in M2).
- What "Spheres" in M2 covers. Likely only the empty Mana Spheres and their Arcane Shaper, since filling them needs M3's Splicer and Condenser.
- What Spheres are for during M2, since the Market that buys them comes in M3.
- Whether M2's multi-input layouts work without a Belt Splitter or Belt Highway. Check when designing the iron/steel tier.

## 15. Parking lot

Ideas for later. Not in scope until moved into a milestone.

- Longer belt bridges/tunnels (a pair of tiles that skips several).
- Blueprint library (named saved layouts).
- Touch and full controller support (the input layer is ready for it).
- Desktop / Steam packaging (Electron or Tauri).
- More save slots.
- Offline progress.
- Factory background editor (as part of the art tools).

## 16. Decision log

Newest first. One line per decision: date, what, why.

- **2027-01-01:** Spheres go in M2. The Belt Splitter, Belt Highway, Mana Splicer and Condenser go in M3. Drew's choice.
- **2027-01-01:** M1 is done. Workshop tabs, the red "!" on new unlocks and spotlight tutorials moved from the parking lot to the start of M2 *(timing suggested by Claude)*. Why: M2 adds enough pieces to need them, and the art milestone first gives the tutorials real pictures.
- **2027-01-01:** A new game starts with a gate, a Vault and a belt one tile short of it. Why: the player sees copper come out on the first click, but has to build a belt or move the Vault to progress.
- **2027-01-01:** The copper tutorial is five numbered quests. “Baby Clicks” only asks for 3 clicks, and “Origin Story” then asks for the belt.
- **2027-01-01:** Copper is a quick intro, so the last quest stays at 1 ingot/s. Pacing targets are a loose baseline, never a minimum. Why: Drew doesn't want to waste the player's time.
- **2027-01-01:** Drew's first tuning pass: 4 nuggets per ingot instead of 5, and Apprentices, Forges and Copper Gates start at 5 ingots. New floor, belt and port colours. Replaces those copper numbers below.
- **2027-01-01:** Hand-clicking is capped at 5 clicks per second. Why: Drew asked for it after the first playtest.
- **2027-01-01:** Copper tier numbers agreed (see `BALANCE.md` Tier 1): belts 8 items/s, Apprentices 1 click/s per touching gate, Forges 5 nuggets → 1 ingot in 2 s, prices ×1.5 per copy, 5×5 floor. Why: they divide evenly, and a small floor makes space the puzzle from the start.
- **2027-01-01:** The hotbar is the numbered Workshop list, not a separate bar *(Claude's choice)*. Why: with five pieces a second list would only repeat the first.
- **2027-01-01:** A full machine or belt that is connected shows no warning mark *(Claude's choice)*. Why: making more than the line can use is normal. Warnings are for things the player has to fix.
- **2027-01-01:** M0 ships a Test Block and a Test Slab instead of real machines *(Claude's choice)*. Why: the copper tier is designed in M1, and placing, undo and saving needed something to work on. M1 removes them.
- **2027-01-01:** Repo `okitsdrew/Voyd-Factori` is public. Why: free GitHub Pages only works for public repos, and the original game was already public.
- **2027-01-01:** Rebuild from scratch in TS + Vite + Phaser 3 with a pure sim. Why: the artifact mixed logic and drawing in one file and became impossible to change safely.
- **2027-01-01:** Sink-only storage; Forge n Store removed. Why: uncollected and auto-collected resources were confusing.
- **2027-01-01:** One-lane first-in-first-out belts with real item stacks. Why: clear to read, makes mixing a real puzzle, and stacks give a space-friendly upgrade path. Two lanes were considered and rejected.
- **2027-01-01:** Army power from a thermostat supply rate, not counted arrivals. Why: the old per-second count jumped around and was inflated by buffer flushes.
- **2027-01-01:** Additive bonuses with caps; no ×2/×4 upgrades. Why: old upgrades felt either game-breaking or non-existent.
- **2027-01-01:** No threshold stand-in for the map. Why: avoid making design choices for a temporary system.
- **2027-01-01:** Smart recipes via per-ingredient buffers. Why: replaces the old "switch after a 2-second lull" hack; machines never clog because of a recipe setting.
