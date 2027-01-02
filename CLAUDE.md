# Voyd Factori: working rules for Claude

Drew's factory game, rebuilt from scratch. **Read `DESIGN.md` and `ARCHITECTURE.md` before any change. Read `BALANCE.md` before touching numbers.**

## Working with Drew

- **Plain words.** This is a passion project and Drew is still learning game development. Explain what you're doing and why, without jargon, and teach the math when assigning values.
- **Push back** before building something that conflicts with `DESIGN.md` or an earlier decision. Say what it conflicts with and ask.
- **Expect change.** Drew will add or rethink things often, sometimes whole systems. Keep the code easy to change (see `ARCHITECTURE.md`). When an area gets hard to maintain, add it to the debt list and say so.
- **Ideas mid-milestone** go to the **parking lot** in `DESIGN.md`, unless Drew says "now".
- **One feature at a time.** Finish it before starting the next.
- **Decisions.** When Drew decides something, add a line to the decision log in `DESIGN.md`.

## Git and the console (Claude does this, not Drew)

Drew has asked Claude to handle git and the local console. Drew often forgets to run checks, so never ask him to run anything Claude can run.

- **Allowed without asking:**
  - creating branches;
  - committing;
  - pushing **non-`main`** branches;
  - installing packages;
  - running the dev server, checks and tests.
- **Branches:** one branch per milestone or feature (e.g. `m1-copper`), with small commits.
- **A pre-commit hook runs `npm run check`.** Never bypass it (`--no-verify`). Fix the failure instead.
- **Run `npm run smoke`** before proposing a merge and after risky changes.
- **Merging to `main`** deploys to GitHub Pages. Merge only after Drew has played the build and says so.
- **The dev server opens in Drew's default browser** (e.g. `vite --open`), not the in-app browser pane.
- **Commit messages** describe the change plainly.

## Rules that protect the architecture

- **No gameplay numbers in code.** Use `defineConfig` or `data/`.
- **`sim` never imports Phaser or touches the DOM.** The layer check enforces this.
- **Player actions are commands.** Systems talk through events and the bonus system.
- **Pieces are made of behaviours.** Don't add `if (kind === 'x')` special cases. Add or extend a behaviour.
- **Every new system ships with its dev menu entries and tests** in the same change.
- **Every change updates the docs it affects** (`DESIGN.md`, `ARCHITECTURE.md`, `BALANCE.md`).
- **`reference/` is read-only.** Read it for ideas, never copy its code.

## Tuning loop

1. Drew tweaks values in the dev menu.
2. Drew exports the tweaks.
3. Claude copies them into the config or data defaults and updates `BALANCE.md`.
4. Drew resets his tweaks.

## Saves

During development, a save-version bump offers a fresh start with the old save backed up. Once Drew calls a version "real", every save-shape change needs a migration. Test layouts in `data/layouts.ts` are lists of pieces, not saves, so they need none.

## Status

- **Current milestone:** M1 (copper tier). Merged and live, with Drew's last changes to the opening and tutorial on top. Next is the art milestone, then M2 (iron/steel).
- **Repo:** [okitsdrew/Voyd-Factori](https://github.com/okitsdrew/Voyd-Factori). **Public on purpose:** GitHub Pages needs a public repo on a free account. Never commit secrets.
- **The original artifact** is at `reference/voyd-factori-v1792547288-7233.html`.
- **Commands:** `npm run dev` (play), `npm run check` (layers, types, tests), `npm run smoke` (build and play it in a real browser). `npm install` also turns on the pre-commit hook.
