# Generic Sand Digging Simulator

A single-player 3D stylized low-poly incremental sand-digging simulator built with **HTML, CSS, vanilla JavaScript (ES Modules), Three.js**, and **`localStorage`**. Launch from the scenic Start Menu, pick your zone, dig deep through 5 sand layers inside a 10m × 10m coastal pit, discover 40 underground treasures across 6 animated rarity tiers, escape before each 10-minute **Pit Collapse**, upgrade your tools and backpacks, and fund the **Offering Altar** to launch into space!

## How to open it
Because this project uses native ES Modules (`<script type="module">`) and a Three.js CDN import map, serve the folder over a local HTTP server (opening `index.html` directly via `file://` is blocked by browser CORS rules):

- **Option 1 — Node (`npx serve`):**
  ```bash
  npx serve .
  ```
  Then open the shown local URL (e.g. `http://localhost:3000`) in your browser.
- **Option 2 — VS Code Live Server:**
  Right-click `index.html` in VS Code and select **Open with Live Server**.

## Controls
- **Desktop:** `WASD` / Arrow keys to move, `Space` to jump, click canvas for mouse look (Pointer Lock), hold **Left Click** to dig inside the 10m × 10m pit, `E` to interact with stalls, `R` for free instant **Surface Recall**, `1`–`5` to trigger consumables.
- **Mobile (`375px`+):** Drag viewport to look, touch D-pad to move, on-screen **Dig**, **Jump**, **Recall**, and station quick-access buttons.

## Features
1. **Start Menu, Zone Select & Graphics/FPS Settings:** Opens into **"Generic Sand Digging Simulator"** over a live scenic beach view with **Play** (dynamic Zone Select), **Settings** (Graphics presets `Low`/`Medium`/`High`, configurable Framerate cap defaulting to **60 FPS**, optional FPS counter), and in-game **Return to Start Menu** to switch zones anytime.
2. **Stylized Low-Poly Sunny Beach (Zone 1):** Animated rolling ocean swells, shoreline surf waves washing up onto the beach, wind-rustling palm trees & bushes, handcrafted Seller/Shop/Altar stalls, warning-tape digging pit, and Rocket Launchpad.
3. **Chunked 10m × 10m Voxel Pit (Down to 5,000m):** Sparse vertical voxel chunks with 5 progressive sand layers, layer hardness scaling, and unbreakable Bedrock at max depth.
4. **Pit Collapse & Death System:** Every 10 minutes (configurable), the pit warns players and **Collapses** (refilling with fresh sand). Players caught inside die, dropping 20% of coins and at least 40% of stored sand stacks and valuables — use free instant **Surface Recall** (`R`) to escape in time!
5. **Stackable Inventory & 6-Tier Rarity VFX:** Sand stacks cleanly by layer type and valuables stack by item type across 40 treasures, with animated gradients and 2D `<canvas>` particle effects from Common up to Exotic.
6. **Progression & Ending Cutscene:** 10 digging tools (with first-person 3D viewmodels), 10 backpacks, 5 consumables (Dynamite, Treasure Radar, Overclock Energy Drink, Lucky Charm Potion, Mega TNT Barrel), Offering Altar funding (`$5,000,000`), and a full Rocket Space Launch ending cutscene.
7. **Automatic `localStorage` Saves:** Persists money, gear, stackable inventory, Codex, altar progress, collapse timer, graphics/FPS preferences, and excavated pit tunnels across page refreshes.

## Built with
HTML, CSS, vanilla JavaScript (ES Modules), Three.js (CDN import map), and `localStorage`, with help from a coding agent. See `docs/SPEC.md`, `docs/TESTS.md`, and `docs/PROMPT_LOG.md`.
