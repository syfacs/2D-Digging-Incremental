# Rules

## AGENTS.md size
Keep below 24KB. Only modify AGENTS.md if user requests.

## About this project
Single-player 3D stylized low-poly incremental sand-digging simulator built with HTML, CSS, vanilla JavaScript (ES Modules), Three.js (CDN import map), and `localStorage` (no backend, no build step).
- Core loop: Dig sand in first-person inside the 10m × 10m voxel pit → collect stackable sand & underground treasures → escape before Pit Collapse with free instant Surface Recall → sell stacks → buy better tools, backpacks, and consumables → dig deeper through 5 layers → fund the Zone Offering Altar to trigger the zone ending cutscene.
- Full game design, Pit Collapse & Death rules, progression, and balancing live in `docs/SPEC.md`.
- Module structure and reconciler pattern live in `module-architecture.md`.

## Architecture & File Layout
- Root `index.html` loads Three.js via CDN `<script type="importmap">`, `./src/Styles/Main.css`, and `./src/Main.js`.
- All game files and folders live under `src/`:
  - `src/Main.js` — Single entry program script; all other code is organized into ES modules.
  - `src/Core/` — Shared infrastructure (`BaseManager.js`, `EventBus.js`, `Reconciler.js`, `Format.js`).
  - `src/Managers/` — Normalized managers extending `BaseManager` (consistent lifecycle across all managers).
  - `src/Configs/` — Compile-time configs (e.g., `src/Configs/Player.js`).
  - `src/Data/` — Reconciled definitions (e.g., `src/Data/Item/index.js` + `defaults.js` using `reconcile`).
  - `src/Assets/` — Stylized low-poly textures and UI emblems (generated via Nano Banana / `image-generator`).
  - `src/Styles/` — Stylesheets (`Main.css`).
- Minimize hard-coding: drive gameplay behavior dynamically through configs, definitions, and callbacks.
- Persist player save data in `localStorage`.

## Code Style & Naming
Strict naming and quote rules below apply to **JavaScript (`src/**/*.js`)**. HTML and CSS may use standard `kebab-case` (while following `.agents/rules/css-style.md`).
- `snake_case` for JS variables, functions, methods, parameters, and object properties (not `camelCase`).
- `PascalCase` for folder names, JS class names, and top-level `.js` filenames (except `index.js` and `defaults.js` inside `src/Data/` subfolders).
- `SCREAMING_SNAKE_CASE` for config/definition exports and compile-time top-level constants (do not use for functions).
- Double quotes `""` for all JS strings (never single quotes `''`).

## Project Docs
- `docs/SPEC.md` — Game requirements, content tables, and acceptance checks.
- `docs/TESTS.md` — Manual/automated test cases and bug log.
- `docs/PROMPT_LOG.md` — Chronological log of user prompts and agent changes.

## After every task
- Use the `log-prompt` skill to add an entry to `docs/PROMPT_LOG.md`.
