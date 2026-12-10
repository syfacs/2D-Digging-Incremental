# Digging Incremental — 2D Voxel Digging Game

A single-player 2D Terraria-inspired micro-voxel digging incremental game built with **Vite, React, TypeScript, Tailwind CSS, HTML5 2D Canvas, procedural Web Audio API**, and **`localStorage`**. Descend beneath a sunlit desert oasis with real pixel-crumbling sand, gravel avalanches, flowing oasis water, and collapsing surface props; uncover 49 hand-crafted pixel-art treasures across 11 subterranean layers; upgrade your gear and deploy autonomous Clockwork Mole Drones and Seismic Bore Beams all the way to the Underworld.

## How to open it
**Prerequisites:** Node.js (v18+)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the local dev server:
   ```bash
   npm run dev
   ```
   Then open the local URL shown in the terminal (default `http://localhost:3000`).
3. Type-check and build for production:
   ```bash
   npm run lint
   npm run build
   npm run preview
   ```

## Controls
- **Move:** `A` / `D` or `Left` / `Right` Arrow keys (with 2-voxel auto-step on uneven terrain)
- **Jump / Wall-Jump / Swim:** `Space`, `W`, or `Up` Arrow (supports coyote time, jump buffering, variable jump height, tunnel wall-slide/wall-jump, and swimming in oasis water)
- **Dig / Use Active Tool:** Hold **Left Click** (or touch/drag) within reach to mine with Pickaxe/Shovel, throw Dynamite, or place Wall Torches
- **Quick Wall Torch:** Press `F` (at miner) or **Right Click** (at cursor within reach)
- **Hotbar Tools:** `1` Pickaxe · `2` Shovel · `3` Dynamite · `4` Wall Torch
- **Zoom Camera:** Mouse Wheel (`4.0×`–`7.5×` scale)
- **UI:** Click Outpost tabs (`Satchel`, `Upgrades`, `Tools`, `Layers`) or press `Escape` to close the Outpost drawer

## Features
1. **Live Title Screen & Configurable Layer Length:** Opens over a gently panning animated desert oasis with **Start Digging / Continue Digging**, **Start Fresh World**, and customizable **Layer Length** (`100m`–`1,000m` per layer; presets `150m`, `250m`, `500m` default = `5,500m` total, `750m`, `1,000m`).
2. **Real 2D Micro-Voxel & Fluid Physics:** Granular falling sand and 45° avalanches, chunky gravel cascades, crumbling soft dirt/clay overhangs, flowing oasis water that floods shafts, fracture cracks on damaged hard rock, and collapsing surface props (palm trees, trader camp stall, desert bushes, purple lotus, cattails/reeds, and detaching surface torches).
3. **11 Subterranean Layers & 28 Materials:** Progress from *Sunlit Oasis Sands* through *Redrock Gravel Basin*, *Limestone Caverns*, *Granite Depths*, *Obsidian Mantle*, *Celestial Core*, *Volcanic*, *Abyss*, *Void*, *Unknown*, and *Underworld* — shattering glowing rune-etched Ancient Seal Barriers along the way.
4. **49 Pixel-Art Treasures & 2D Atmospheric Lighting:** Buried valuables only gleam and appear inside your Lantern radius, pop loose with bounce physics when excavated, magnetically fly into your satchel, and log into the **Treasure Field Guide** across 5 rarity tiers (`Common`, `Uncommon`, `Rare`, `Epic`, `Legendary`).
5. **Upgrades, Auto-Tools & Field Supplies:** 6 stat upgrades (Tool Strength with 4 evolving pickaxe blade colors, Excavation Radius, Swing Cadence, Satchel Capacity, Merchant Appraisal, Lantern Brilliance), 4 auto-tools (Clockwork Mole Drones, Drone Diamond Bits, Seismic Bore Beam, Relic Magnet Field), plus Dynamite and Wall Torches.
6. **Procedural Web Audio SFX & 11-Layer BGM:** Material-specific digging foley, avalanche/water sounds, rarity crystal chimes, explosions, and 11 distinct crossfading procedural music themes (one per subterranean layer) with one-click Mute.
7. **Automatic `localStorage` Persistence:** Saves coins, stats, unlocked layers, layer length, satchel, Field Guide discoveries, upgrades, auto-tools, consumables, active tool, and mute preference automatically.

## Built with
Vite, React, TypeScript, Tailwind CSS, HTML5 2D Canvas, Web Audio API, and `localStorage`, structured under `module-architecture.md`. See `docs/SPEC.md`, `docs/TESTS.md`, and `docs/PROMPT_LOG.md`.
