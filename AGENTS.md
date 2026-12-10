# Rules

## AGENTS.md size
Keep below 24KB. Only modify AGENTS.md if user requests.

## About this project
**Digging Incremental** — a single-player 2D Terraria-inspired micro-voxel digging incremental game built with **Vite, React, TypeScript, Tailwind CSS, HTML5 2D Canvas, procedural Web Audio API (SFX + 11-layer BGM)**, and **`localStorage`** (fully client-side, no backend).
- Core loop: Walk, jump, wall-jump, and swim beneath a sunlit desert oasis → mine crumbling sand, cascading gravel, soft dirt, and hard rock strata with real 2D cellular voxel & liquid water physics → reveal buried pixel-art treasures within lantern light → collect popped valuables into your satchel → sell treasures for coins → buy stat upgrades, Clockwork Mole Drones, Seismic Bore Beams, Relic Magnets, Dynamite, and Wall Torches → shatter ancient bedrock seals to unlock 11 subterranean layers all the way to the Underworld.
- Full game design, content tables, physics/lighting/audio rules, and migrated module blueprint live in `docs/SPEC.md`.
- Module structure and reconciler pattern live in `module-architecture.md`.

## Architecture & File Layout
The project migrates the Digging Incremental codebase into the `module-architecture.md` pattern:
- Root `index.html` mounts `/src/Main.tsx` (Vite + React + TypeScript + Tailwind CSS).
- All game files and folders live under `src/`:
  - `src/Main.tsx` — Entry bootstrap importing `./Styles/Main.css` and mounting `<App />`.
  - `src/App.tsx` — Thin React viewport shell delegating simulation, rendering, economy, audio, and saves to managers.
  - `src/Core/` — Shared infrastructure (`BaseManager.ts`, `EventBus.ts`, `Reconciler.ts`, `Types.ts`, `Noise.ts`, `Format.ts`).
  - `src/Managers/` — Normalized managers extending `BaseManager` (`GameManager.ts`, `VoxelWorldManager.ts`, `PlayerManager.ts`, `EntityManager.ts`, `EconomyManager.ts`, `RendererManager.ts`, `AudioManager.ts`, `BgmManager.ts`, `SaveManager.ts`).
  - `src/Configs/` — Compile-time configs (`World.ts`, `Player.ts`, `Economy.ts`, `Audio.ts`, `Renderer.ts`, `Save.ts`).
  - `src/Data/` — Reconciled definitions using `defaults.ts` + `index.ts` with `reconcile` (`Material/`, `Layer/`, `Treasure/`, `Rarity/`, `Upgrade/`, `AutoTool/`, `Tool/`, `BgmTheme/`).
  - `src/Components/` — React UI views (`PixelSprite.tsx`, `ShopDrawer.tsx`, `TitleOverlay.tsx`, `HudOverlay.tsx`, `ResetModal.tsx`).
  - `src/Styles/` — Stylesheets (`Main.css`).
- Minimize hard-coding: drive gameplay behavior dynamically through configs, definitions, and callbacks.
- Persist player save data in `localStorage`.

## Code Style & Naming
Rules below apply to **TypeScript and JavaScript (`src/**/*.{ts,tsx,js}`)** (React/DOM built-in attributes follow standard React conventions; CSS follows `.agents/rules/css-style.md`):
- `snake_case` for variables, functions, methods, parameters, and object properties (not `camelCase`).
- `PascalCase` for folder names, class/interface/type/React component names, and top-level `.ts`/`.tsx` filenames (except `index.ts` and `defaults.ts` inside `src/Data/` subfolders).
- `SCREAMING_SNAKE_CASE` for config/definition exports and compile-time top-level constants (do not use for functions).
- Double quotes `""` are preferred for new strings, but not strict — if existing code already uses single quotes `''`, keep them as-is.

## Project Docs
- `docs/SPEC.md` — Game requirements, content tables, and migrated architecture blueprint.
- `docs/TESTS.md` — Manual/automated test cases and bug log.
- `docs/PROMPT_LOG.md` — Chronological log of user prompts and agent changes.

## After every task
- Use the `log-prompt` skill to add an entry to `docs/PROMPT_LOG.md`.
