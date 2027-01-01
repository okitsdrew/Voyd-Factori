# Voyd Factori: Architecture

How the code is organized, and the rules that keep it easy to change. The stack is **TypeScript + Vite + Phaser 3**, the same as Swimply.

> The goal of every rule here is to make change cheap. The design will change often, sometimes by whole systems. If a rule gets in the way of that, change the rule: edit this file and `scripts/check-layers.mjs` together.

---

## 1. Layers

Code lives in `src/<layer>/`. A layer may import only from the layers listed for it. `scripts/check-layers.mjs` enforces this, and it fails on any folder it doesn't know.

| Layer | Holds | May import |
|---|---|---|
| `config` | Tunable-number registry (`defineConfig`) and config sections | nothing |
| `core` | Generic helpers: grid math, ids, RNG, event bus, save I/O | config |
| `data` | Registries: items, recipes, pieces, upgrades, quests, bonuses, modifiers. Pure data plus checks run on load. | config, core |
| `sim` | Game state and rules. Fixed tick. **No Phaser, no DOM, no drawing.** | config, core, data |
| `render` | Phaser drawing of the sim state; art loading | config, core, data, sim |
| `input` | Turns mouse and keyboard into **commands** | config, core, data, sim |
| `ui` | DOM panels: bank, workshop, quest, Inspector, tooltip | config, core, data, sim |
| `dev` | Dev menu, rate-calculator view, test-layout tools | config, core, data, sim |
| `scenes` | Phaser scenes that wire everything together | everything above |
| `tools` | Asset maker (dev-only pages) | config, core, data, render, dev |

`src/main.ts` may import anything.

**The key rule:** `sim` knows nothing about screens. It can run headless (in tests, in the calculator, in fast-forward) and gives exactly the same results.

## 2. Simulation

- **Fixed tick.** The sim ticks 20 times per second (`config`). Rendering interpolates between ticks so movement looks smooth.
- **Whole numbers only.** Item counts are integers. Fractional progress (craft time, helper timers) is kept in ticks or fixed-point values, never in free-floating decimals that drift.
- **Same input, same result.** A given state plus a list of commands always produces the same result. Tests rely on this.
- **State is plain data.** The whole game state is a JSON-friendly object: floors, pieces, bank, stock, prices paid, unlocks and the current quest now; upgrades and army as their milestones arrive. Saving means writing it out. Nothing else needs saving. The undo history isn't saved, so it starts empty after a reload.
- **Floors.** `state.floors` maps a floor id to `{ name, size, pieces, grid }`. `grid` says which piece covers each tile; it is rebuilt from `pieces` on load, so the two can't disagree. The main floor and every Void Cellar are floors, and the sim steps all of them each tick. There is never an "active layer" swapped in and out of global state.
- **Commands.** Every player action is a command object (`place`, `pickUp`, `move`, `moveSelection`, `rotate`, `setPort`, `lockRecipe`, `click`, …). The sim validates a command, then applies it or rejects it with a reason. A refused command changes nothing. Undo and redo keep the inverse commands: each command returns the one that reverses it. A `group` runs several commands as one (drawing a belt line, for example), and if one part is refused, none of it happens. Input devices (mouse now; touch or controller later) only ever produce commands.
- **Item flow.** `sim/flow.ts` moves every item. Everything moves on shared "belt steps" (8 per second at the starting speed), worked out from the tick count, so nothing can drift. Belts are moved starting from the end of each line, so a full line moves as one. Belts pull items in, taking turns between their sides. Machines and sinks are handed theirs.
- **The hand.** `sim/hand.ts` gives the player's clicks a top speed and holds one early click until it may land.
- **Plans.** `sim/planMove.ts` and `sim/planBelts.ts` turn a mouse drag into commands. The preview and the real thing use the same plan, so they always agree.
- **Live rates.** `sim/rates.ts` listens to events and averages the last few seconds, for display only. It isn't saved.
- **Clock.** `sim/clock.ts` turns real time into whole ticks and owns pause and speed, so neither is part of the saved state. After a long freeze it skips ahead instead of catching up (no offline progress).
- **Events.** The sim emits events ("itemBanked", "craftDone", "questComplete", "unlock", "jam") on a bus. UI, audio and quests listen. Systems do not call each other directly.

## 3. Pieces are made of behaviours

A piece definition in `data/pieces` lists the behaviours it has, plus settings for each:

```ts
forge: {
  name: 'Forge', footprint: [1, 1],
  cost: { ingot: 10 }, costCurve: 'forge',
  behaviours: {
    ports: { inputs: 1 },
    crafter: { recipes: ['smeltCopper', 'smeltIron'] },
    modifiable: { slots: 1 },
  },
}
```

Each behaviour is one file in `sim/behaviours/` with its own tests. Its settings are typed and checked in `data/behaviours.ts`, and its saved data lives on the piece under `memory.<behaviour>`. Built so far: `footprint`, `ports`, `crafter` (one recipe at a time; smart choice and lock come in M2), `generator`, `sink` (takes anything), `helper` (clicks gates) and `belt`. A behaviour can also say how it takes, holds and gives items and what its status is, which is how `flow.ts`, tooltips and pick-up work without knowing any piece by name. The full planned set:

| Behaviour | Does |
|---|---|
| `footprint` | Size, rotation, the tiles it covers |
| `ports` | Movable input/output ports, one per edge, can be switched off |
| `crafter` | Per-ingredient buffers, smart recipe choice, optional lock |
| `generator` | Produces on click or when a helper triggers it |
| `sink` | Accepts items by rule (anything / byproducts only / gear / spheres…) |
| `helper` | Affects neighbours within a radius (Apprentice clicks, Mage speed) |
| `modifiable` | Modifier slots |
| `belt`, `splitter`, `crossing` | Item transport |

- **A new machine** is a new data entry that reuses existing behaviours.
- **A new mechanic** (an antenna, a new helper type) is a new behaviour file, registered once and then listed on the pieces that should have it.
- **Behaviours that need to interact** do so through the **bonus system** (§4) or events, never by editing each other.

## 4. Bonus system (stats)

- Every lasting effect registers a **contribution** to a named stat: `{ stat: 'craftSpeed', source: 'upgrade:arcane', amount: 0.10, scope: 'global' | pieceId }`.
- **Stat value** = base × (1 + sum of that stat's contributions), with each source's cap or soft cap applied before summing.
- **Sources:** upgrades, modifiers, village quests, Treasury, conquests. They only add contributions. They never change other code.
- **Reading stats:** `sim` reads stats through one function, `stat(name, piece?)`. Tooltips call `statBreakdown(name, piece?)` to show where a value comes from.

## 5. Data and config

- **No gameplay numbers in code.** Every tunable value goes through `defineConfig(name, group, defaults, meta)` with a min/max/step for the dev menu, or lives in a `data/` registry. Data can read config through a `get`, as the copper pieces do, so dev menu changes apply at once.
- **Everything is referred to by string id** (`'forge'`, `'smeltCopper'`, `'nugget'`).
- **Registries are checked on load.** A missing id, an unknown behaviour or a bad number gives a clear error listing the problem, not a crash deep inside the sim.
- **The rate calculator** (`sim/calc.ts`) reads only `data` plus the current stats. It doesn't run the sim, so it's instant and always agrees with the recipe data.

## 6. Army power (thermostat)

- The Garrison sink puts gear into `state.army.stockpile`.
- Every N seconds (config), `army.supplyRate` moves toward the rate that keeps the stockpile steady:
  - it rises by at most a configured step while the stockpile grows;
  - it falls while the stockpile shrinks;
  - it is capped by what is actually available.
- Attack and Defense come from `supplyRate` × tier value.
- A battle snapshots them when it starts.
- See `BALANCE.md` for the formula.

## 7. Saves

- **Storage.** One localStorage key, holding `{ version, state }`. Saving writes at most once every few seconds (config), plus an immediate write when the page is hidden or closed. `core/save.ts` decides how saves are stored, so a desktop build can swap it. `core/files.ts` does file downloads and uploads. These two are the only files in the no-screen layers allowed to touch the browser.
- **Version bumps.** `SAVE_VERSION` and `migrations` are in `sim/saveFormat.ts`. If `migrations[n]` exists, a version-n save is upgraded to n+1. If it doesn't, the player is offered a fresh start, the old save is copied to a backup key, and nothing is overwritten until they choose.
- **Development phase:** migrations are optional. **"Real" phase:** from a version we declare real, every bump needs one.
- **Checking.** `parseGameState` checks every part of a loaded save. A damaged save, or one from a newer version, gets the same fresh-start offer.
- **Export/import.** A file download and upload, in the dev menu and the settings.
- **Test layouts.** These are in `data/layouts.ts` as short lists of pieces, and `sim/layouts.ts` turns one into a fresh game. They aren't saves, so a save-format change doesn't touch them.

## 8. Dev tools

- **Dev menu** (`dev/`). Built so far: the settings list, time controls, rate calculator, test layouts, tweaks and saves (export, copy, import), and cheats (items, unlock everything, finish a quest, add a Void Cellar). The rest of this list arrives with the systems it needs. It is in the public build too while the game is in development.
  - Toggled with the backtick key or a DEV button.
  - Builds itself from every `defineConfig` section: sliders, number boxes, checkboxes, colours. Changed values are highlighted, with a reset for each.
  - Time controls: pause, single tick, ×N speed, fast-forward N minutes headless.
  - Cheats: unlock all, grant items and gold, fake "conquered X".
  - The rate calculator panel.
  - Tweak export/import.
  - Test layouts: load any layout (built); save the current floor to the repo (later).
  - Scenes can add their own buttons.
- **Asset maker** (`tools/`, dev-only page, ported from Swimply).
  - **Reused from Swimply:** the sprite editor, the JSON sprite format (palette + character rows), the Workspace, the Vite data-API plugin (whitelisted writes, conflict check) and `applySprite`.
  - **Rebuilt for this game:** a **Pieces** tab (sprite per piece, animation states idle / working / blocked, modifier overlays) and a **Floor** tab (factory background tiles).
  - Tiles are 32×32. Code-drawn placeholders show until real art exists.
- **Audio.** `core/audio` plays named sound events (`forge_craft`, `vault_deposit`…). No sounds yet; adding one means dropping in a file and mapping its name.

## 9. Testing

- **Sim tests** run headless on the sim with no screen. Examples:
  - "this layout makes 1 ingot/s after 60 s";
  - "a mixed belt jams with this reason";
  - "a burst doesn't raise army power";
  - "undo restores the exact state".
- Every behaviour has tests.
- **Calculator tests** check the calculator's predictions against a headless sim run of the same layout.
- **Smoke test** (Playwright, like Swimply's `scripts/smoke.mjs`): boots the game, plays through test layouts and the tutorial start via a `window.voyd` debug handle and dev menu buttons, and fails on any page error or `console.error`.
- **`npm run check`** runs the layer check, typecheck and sim tests. A **pre-commit hook** runs it automatically.
- **`npm run smoke`** builds the game and runs the smoke test on that build, before merges and for risky changes.
- **GitHub runs both** on every pull request (`.github/workflows/ci.yml`). On `main` it then puts the build live on GitHub Pages.

## 10. Planned folder layout

```
src/
  main.ts
  config/      defineConfig registry + sections (sim, belts, army, ui…)
  core/        grid, ids, rng, events, save, audio
  data/        items, recipes, pieces, upgrades, quests, bonuses, modifiers, layouts
  sim/         state, tick, commands, undo, floors, stats, army, calc, behaviours/
  render/      art, floor view, piece views, belt/item drawing, overlays
  input/       pointer + keyboard → commands, selection, drag, belt paint
  ui/          bank, workshop, quest, inspector, tooltip
  dev/         DevMenu, calculator panel, layouts
  scenes/      Boot, Factory, (later) Map, Battle
  tools/       asset maker
scripts/       check-layers.mjs, smoke.mjs, data-api.ts
reference/     the original artifact (read-only)
```

## 11. Adding things (checklists)

**A new item:**
1. Entry in `data/items`.
2. A sprite, or use the placeholder.

**A new machine:**
1. Entry in `data/pieces` using existing behaviours.
2. Its recipes in `data/recipes`.
3. A sprite, or use the placeholder.
4. An unlock source (quest, tier).
5. Prices in `BALANCE.md`.
6. A test layout if it adds a new kind of line.

**A new behaviour or system:**
1. A file in `sim/behaviours/`, or a new sim module.
2. Tests.
3. Dev menu entries for its tunables, in the same change.
4. If other systems must react, use events or stats, never direct calls.
5. Update this file and `DESIGN.md`.

## 12. Debt list

Places that are getting hard to maintain. Add an entry when you notice one, and remove it when it's fixed. A rebuild of a part is a planned choice made from this list.

- **Code-drawn art** in `render/placeholders.ts` is listed by piece kind. The art milestone replaces it with sprites.
- **Full rings of belts stand still.** If every slot of a closed loop is taken, nothing can move first. Nothing is lost, and removing one item frees it.
