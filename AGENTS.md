# Rules

## AGENTS.md size
Keep below 24KB. Only modify AGENTS.md if user requests.

## About this project
Single-player 3D incremental sand-digging simulator built with HTML, CSS, vanilla JavaScript (ES Modules), Three.js, and `localStorage` (no backend).
- Core loop: Dig sand → find underground treasures → sell sand & valuables → buy better tools, backpacks, and items → dig deeper through layers → fund the Zone Offering Altar to trigger the zone ending cutscene.
- Full game design, progression, and balancing live in `docs/SPEC.md`.
- Module structure and reconciler pattern live in `module-architecture.md`.

## Architecture & File Layout
- All game files and folders live under `src/`.
- Use a single entry program script (`src/Main.js`); all other code is organized into ES modules.
- Follow `module-architecture.md` when creating modules:
  - Managers in `src/Managers/` (normalize a consistent Manager pattern across all managers).
  - Configs in `src/Configs/` (e.g., `src/Configs/Player.js`).
  - Data/Definitions in `src/Data/` (e.g., `src/Data/Item/index.js` + `defaults.js` using `reconcile`).
- Minimize hard-coding: drive gameplay behavior dynamically through configs, definitions, and callbacks.
- Persist player save data in `localStorage`.

## Code Style & Naming
- `snake_case` for variables, functions, parameters, and object properties (not `camelCase`).
- `PascalCase` for folder names and top-level `.js` filenames (except `index.js` and `defaults.js` inside `src/Data/` subfolders).
- `SCREAMING_SNAKE_CASE` for config/definition exports and compile-time top-level constants (do not use for functions).
- Double quotes `""` for all strings (never single quotes `''`).

## Project Docs
- `docs/SPEC.md` — Game requirements, content tables, and acceptance checks.
- `docs/TESTS.md` — Manual/automated test cases and bug log.
- `docs/PROMPT_LOG.md` — Chronological log of user prompts and agent changes.

## After every task
- Use the `log-prompt` skill to add an entry to `docs/PROMPT_LOG.md`.
