# Project Specifications — Digging Incremental

## 1. Overview
**Digging Incremental** is a single-player 2D Terraria-inspired micro-voxel digging incremental game built with **Vite, React 19, TypeScript, Tailwind CSS v4, HTML5 2D Canvas, Web Audio API**, and **`localStorage`** (fully client-side, no backend). Its architecture migrates the original prototype into the modular `src/Managers`, `src/Configs`, `src/Data` (`defaults.ts` + `index.ts` reconciler), `src/Core`, `src/Components`, and `src/Styles` pattern defined in `module-architecture.md`.

### Title Screen & Layer Length Configuration
- **Live Animated Oasis Backdrop:** Launches into the `TITLE` overlay rendered over a gently panning live view of the sunlit desert oasis (parallax sky/mountains/dunes/cacti, turquoise oasis pool with reeds/cattails, palm-lined sandy bluff, and trader camp).
- **Layer Length Presets:** Players can select vertical layer height (`150m`, `250m`, `500m` default, `750m`, `1,000m`, or custom `100m`–`1,000m` in `50m` increments via the in-game Layers tab). Across all 11 layers, the default total depth is `5,500m`.
- **Entry Actions:** **Start Digging** (or **Continue Digging** when saved progress exists) unlocks Web Audio, starts the current layer's BGM, and enters `PLAYING`. Returning players also see **Start Fresh World** to reset progress cleanly.

### Core Gameplay Loop
1. **Explore & Dig:** Walk, jump, wall-jump, and swim on the surface or down excavated shafts; hold **Left Click** with Pickaxe or Shovel to carve micro-voxels with real crumbling/avalanche physics.
2. **Illuminate & Discover:** Upgrade Lantern Brilliance and place Wall Torches so buried pixel-art treasures glint and reveal within lantern range.
3. **Excavate & Collect:** Mining away `>= 45%` of a treasure's encasing voxels pops it loose with bounce physics; treasures magnetically fly into the player's Satchel and register in the **Treasure Field Guide**.
4. **Sell & Upgrade:** Open the **Oasis Outpost** drawer (or click the top-bar quick **Sell** button) to convert satchel treasures into coins (`g`), then purchase Stat Upgrades, Auto-Tools, and Field Supplies.
5. **Shatter Ancient Seals & Descend:** Unlock deeper subterranean layers by shattering glowing rune-etched bedrock seals and descend through all 11 geological layers to the Underworld.

---

## 2. World Simulation, Voxel Physics & Controls

### World Dimensions & Lazy Generation
- **Grid Geometry:** `world_width: 462` voxels, `surface_y: 48`, `meters_per_voxel: 0.4`. Each layer spans `max(40, round(effective_depth_meters / 0.4))` voxels vertically — where `effective_depth_meters` uses the layer definition's optional `depth` override when set (`depth: number | null` in `src/Data/Layer/`), falling back to the menu's `layer_length_meters` preset when `null` — plus `12` rows of bottom buffer (bottom `6` rows are unbreakable bedrock).
- **Surface Geography:** Left oasis basin (`x: 0..166`) filled with dynamic `WATER` up to `surface_y + 3`; right sandy bluff (`x: 166..462`) with `OASIS_GRASS` turf patches, `9` palm trees, bushes, purple lotus flowers, oasis cattails/reeds, Trader Camp (`camp_x: 260`), Miner Spawn (`spawn_x: 248`), and `2` starter camp torches.
- **Lazy Band Streaming:** `VoxelWorldManager.ensure_generated_up_to_y()` generates subterranean terrain and treasures in `~240`-row bands ahead of the camera and miner (`default_seed: 4219`, deterministic `hash2`/`smooth_noise`/`fbm` veins and caves) so startup is instant even at `1,000m` per layer.
- **Starter Treasures:** `3` guaranteed starter valuables (`sea_glass`, `amber_chunk`, `ancient_coin`) spawn near `spawn_x` to introduce the core loop immediately.

### Cellular Micro-Voxel, Fluid & Surface Prop Physics
- **6 Material Physics Behaviors:**
  - `granular_fast` (Sand): Falls straight into air or sinks through water (`72%`), slides diagonally at 45° (`88%` chance), creating dynamic sand avalanches.
  - `granular_clump` (Gravel, Soul Ash): Falls/sinks and cascades diagonally with heavier chunky friction (`42%` chance).
  - `crumble_soft` (Oasis Turf, Clay, Dirt, Redrock Soil, Hadal Coral): Holds mild overhangs, snaps off dangling crumbs with `>= 2` open air neighbors into debris particles, and flakes damaged blocks downward.
  - `solid_hard` (Sandstone through Hellstone): Rigid strata that resist strikes, display fracture crack overlays as HP drops, and emit sparks/chips.
  - `seal` (Ancient Seal Barrier): Indestructible (`999,999` HP) 5-row rune-etched barrier separating locked layers until unlocked.
  - `none` (Air, Water): Dynamic `WATER` runs at `60%` tick cadence (`water_step_accum += 0.6`), falling into tunnels, pouring diagonally off ledges, and spreading up to `4` voxels horizontally to flood excavated shafts.
- **Water Immersion, Splash & Ripple Effects:**
  - **Foreground Water Overlay:** Translucent turquoise water veil, animated caustics, and crisp surface foam render **in front of** the miner and submerged entities strictly over `WATER` voxels so submerged parts visibly sit inside the water.
  - **Entry/Exit Splashes & Bubbles:** Jumping into or leaping out of water spawns velocity-scaled pixel-art water/foam droplets plus procedural splash SFX (`AudioManager.play_water_splash`); swimming emits rising underwater air bubbles.
  - **Surface Ripples:** Entering, exiting, or moving through water generates expanding pixel-art surface wave ripples clipped to actual `WATER` surface cells.
- **Surface Prop Collapse Physics:** Undercutting terrain beneath surface props causes **Palm Trees** to tip with angular gravity and shatter into bark/leaves/coconuts, the **Trader Camp** stall to tilt and collapse into timber/awning/coin sparks, **Bushes/Lotus/Cattails/Reeds** to uproot and tumble, and **Open-Sky Surface Torches** to detach and refund `+1 Torch` to inventory.
- **Debris & Spark Particles:** Up to `750` physics-simulated micro-debris chunks and sparks with gravity (`148`), terrain bounce damping, and settling.

### 2D Platformer Movement & Mining Controls
- **Miner Physics (`PlayerManager`):** Grounded AABB hitbox (`half_w: 1.45`, `height: 4.9`) with horizontal walk/air/water acceleration, `2`-voxel smooth auto-step on uneven terrain, coyote time (`0.11s`), jump buffering (`0.12s`), variable jump height, wall-slide friction + wall-jump (`wall_coyote: 0.12s`) for climbing vertical dig shafts, oasis swimming, and automatic anti-burial lift if sand avalanches onto the miner.
- **Reach-Limited Mining:** Maximum reach `24` voxels from miner torso (`miner_y - 2.6`). Jagged organic circular brush scales with `dig_radius` (`1.24×` wider for Shovel). Each material defines distinct `shovel_mult` (fast on loose sand/dirt) and `pick_mult` (strong on hard stone/obsidian/hellstone).
- **Controls:** `A`/`D` or `Left`/`Right` to move, `Space`/`W`/`Up` to jump/wall-jump/swim, hold **Left Click** (or touch/drag) to mine/throw/place, `F` or **Right Click** for quick Wall Torch, `1`–`4` to select hotbar tool, Mouse Wheel to zoom (`4.0×`–`7.5×`), `Escape` to close drawer.
- **Return to Surface:** Appears in top-right HUD once depth exceeds `8m`, teleporting the miner safely back to `spawn_x` on the oasis surface.

### 2D Terraria-Style Atmospheric Lighting
- Two-pass directional light bleed over the visible viewport (`solid_atten: 34`, `air_atten: 9`) combining sky bleed, emissive deep blocks (`MAGMA_ROCK`, `OBSIDIAN`, `STARSTONE`, `BRIMSTONE`, `RIFT_CRYSTAL`, `ANOMALY_MATTER`, `HELLSTONE`, `SEAL_BEDROCK`), Miner Lantern (`lantern` upgrade), Placed Wall Torches (`radius: 26`), Mole Drone headlamps (`radius: 14`), and lit Dynamite (`radius: 13`).
- **Lantern-Gated Treasure Visibility:** Buried treasures NEVER glow in darkness; their pixel sprites and animated glints only appear when inside the miner's Lantern radius and illuminated (`light > 18` for pixels, `light >= 72` for glints).

---

## 3. Subterranean Layers & Materials

### 11 Geological Layers (`src/Data/Layer/`)
Depths below show default `500m` layer length (`5,500m` total). Every layer definition supports an optional `depth` config (`depth: number | null`, defaulting to `null` in `defaults.ts`) that overrides the menu Layer Length preset with a custom vertical thickness in meters (e.g., `250`, `500`, `1000`), with subsequent layers stacking cumulatively below it. Every layer above index `0` is gated by a glowing rune-etched Ancient Seal Barrier.

| # | Layer Name | Default Depth | Unlock Cost | Primary Materials (Weighted) | Cave Freq | Treasure Density |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | **Sunlit Oasis Sands** | `0m – 500m` | `0g` | Sand (50), Clay (18), Gravel (16), Dirt (10), Sandstone (6) | 0.16 | 0.90 |
| 1 | **Redrock Gravel Basin** | `500m – 1,000m` | `520g` | Red Dirt (32), Gravel (30), Sandstone (22), Shale (16) | 0.20 | 0.92 |
| 2 | **Limestone Caverns** | `1,000m – 1,500m` | `2,800g` | Limestone (36), Shale (24), Dirt (20), Gravel (12), Stone (8) | 0.25 | 0.95 |
| 3 | **Granite Depths** | `1,500m – 2,000m` | `12,500g` | Stone (40), Granite (40), Limestone (12), Basalt (8) | 0.22 | 0.98 |
| 4 | **Obsidian Mantle** | `2,000m – 2,500m` | `48,000g` | Basalt (38), Obsidian (36), Magma Rock (18), Granite (8) | 0.24 | 1.00 |
| 5 | **Celestial Core** | `2,500m – 3,000m` | `175,000g` | Starstone (62), Obsidian (26), Magma Rock (12) | 0.26 | 1.05 |
| 6 | **Volcanic** | `3,000m – 3,500m` | `580,000g` | Volcanic Slag (42), Brimstone (28), Magma Rock (20), Obsidian (10) | 0.25 | 1.08 |
| 7 | **Abyss** | `3,500m – 4,000m` | `1,850,000g` | Abyssal Stone (52), Hadal Coral (28), Obsidian (12), Starstone (8) | 0.28 | 1.10 |
| 8 | **Void** | `4,000m – 4,500m` | `5,600,000g` | Voidstone (54), Rift Crystal (30), Abyssal Stone (16) | 0.30 | 1.12 |
| 9 | **Unknown** | `4,500m – 5,000m` | `16,500,000g` | Eldritch Slate (50), Anomaly Matter (34), Voidstone (16) | 0.29 | 1.15 |
| 10 | **Underworld** | `5,000m – 5,500m` | `48,000,000g` | Hellstone (52), Soul Ash (26), Brimstone (14), Magma Rock (8) | 0.27 | 1.20 |

### 28 Materials (`src/Data/Material/`)
| Material | Hardness | Physics | Sound | Shovel × | Pick × | Emissive |
| --- | --- | --- | --- | --- | --- | --- |
| Air (`AIR`) | 0 | `none` | `sand` | 1.0 | 1.0 | — |
| Oasis Water (`WATER`) | 0 | `none` | `sand` | 0 | 0 | — |
| Oasis Sand (`SAND`) | 2 | `granular_fast` | `sand` | 1.9 | 1.0 | — |
| Oasis Turf (`OASIS_GRASS`) | 4 | `crumble_soft` | `dirt` | 1.8 | 1.0 | — |
| Coarse Gravel (`GRAVEL`) | 5 | `granular_clump` | `gravel` | 1.75 | 1.0 | — |
| Wet Clay (`CLAY`) | 9 | `crumble_soft` | `dirt` | 1.65 | 1.0 | — |
| Packed Dirt (`DIRT`) | 14 | `crumble_soft` | `dirt` | 1.6 | 1.1 | — |
| Redrock Soil (`RED_DIRT`) | 22 | `crumble_soft` | `dirt` | 1.55 | 1.15 | — |
| Sandstone (`SANDSTONE`) | 34 | `solid_hard` | `stone` | 0.7 | 1.3 | — |
| Layered Shale (`SHALE`) | 48 | `solid_hard` | `stone` | 0.6 | 1.35 | — |
| Limestone (`LIMESTONE`) | 72 | `solid_hard` | `stone` | 0.55 | 1.4 | — |
| Hard Stone (`STONE`) | 110 | `solid_hard` | `stone` | 0.45 | 1.45 | — |
| Speckled Granite (`GRANITE`) | 175 | `solid_hard` | `stone` | 0.4 | 1.5 | — |
| Deep Basalt (`BASALT`) | 270 | `solid_hard` | `obsidian` | 0.35 | 1.55 | — |
| Magma Crust (`MAGMA_ROCK`) | 340 | `solid_hard` | `obsidian` | 0.35 | 1.55 | 165 |
| Obsidian (`OBSIDIAN`) | 440 | `solid_hard` | `obsidian` | 0.3 | 1.65 | 42 |
| Celestial Starstone (`STARSTONE`) | 600 | `solid_hard` | `obsidian` | 0.3 | 1.7 | 90 |
| Volcanic Slag (`VOLCANIC_SLAG`) | 800 | `solid_hard` | `obsidian` | 0.3 | 1.65 | 90 |
| Molten Brimstone (`BRIMSTONE`) | 950 | `solid_hard` | `obsidian` | 0.28 | 1.65 | 145 |
| Abyssal Biolume (`HADAL_CORAL`) | 1,150 | `crumble_soft` | `stone` | 0.65 | 1.55 | 135 |
| Hadal Abyssite (`ABYSSAL_STONE`) | 1,350 | `solid_hard` | `obsidian` | 0.25 | 1.65 | 35 |
| Fractured Voidstone (`VOIDSTONE`) | 1,900 | `solid_hard` | `obsidian` | 0.24 | 1.7 | 55 |
| Rift Crystal (`RIFT_CRYSTAL`) | 2,250 | `solid_hard` | `obsidian` | 0.22 | 1.7 | 160 |
| Cursed Soul Ash (`SOUL_ASH`) | 2,700 | `granular_clump` | `gravel` | 1.55 | 1.4 | 60 |
| Uncharted Slate (`ELDRITCH_SLATE`) | 2,900 | `solid_hard` | `obsidian` | 0.22 | 1.72 | 65 |
| Paradox Anomaly (`ANOMALY_MATTER`) | 3,400 | `solid_hard` | `obsidian` | 0.22 | 1.72 | 155 |
| Infernal Hellstone (`HELLSTONE`) | 4,600 | `solid_hard` | `obsidian` | 0.2 | 1.75 | 185 |
| Ancient Seal Barrier (`SEAL_BEDROCK`) | 999,999 | `seal` | `seal` | 0 | 0 | 70 |

---

## 4. Rarities & 49 Embedded Treasures (`src/Data/Rarity/`, `src/Data/Treasure/`)

### 5 Rarity Tiers
| Tier | Label | Color | Discovery Chime |
| --- | --- | --- | --- |
| `common` | Common | `#cbd5e1` | 2-note chime (`D5, A5`) |
| `uncommon` | Uncommon | `#4ade80` | 3-note chime (`C5, E5, B5`) |
| `rare` | Rare | `#60a5fa` | 4-note chime (`D5, F#5, A5, D6`) |
| `epic` | Epic | `#c084fc` | 5-note arpeggio (`C5..E6`) |
| `legendary` | Legendary | `#fbbf24` | 6-note radiant fanfare (`A4..E6`) |

### Treasures by Layer (49 Total; Raw Values Scaled by `0.52×`, min `4g`)
- **Layer 0 — Sunlit Oasis Sands (5):** Oasis Sea Glass (Common, 5g), Sunlit Amber (Common, 9g), Pharaoh Coin (Uncommon, 17g), Golden Scarab (Rare, 33g), Buried Coffer (Epic, 70g).
- **Layer 1 — Redrock Gravel Basin (5):** Raw Copper Vein (Common, 25g), Ammonite Fossil (Common, 41g), Desert Turquoise (Uncommon, 68g), Radiant Topaz (Rare, 117g), Explorer Compass (Epic, 213g).
- **Layer 2 — Limestone Caverns (5):** Gleaming Silver (Common, 86g), Amethyst Cluster (Uncommon, 146g), Ancient Trilobite (Uncommon, 224g), Carved Jade Idol (Rare, 374g), Royal Geode (Epic, 650g).
- **Layer 3 — Granite Depths (5):** Pure Gold Vein (Common, 281g), Crimson Ruby (Uncommon, 458g), Deep Sapphire (Rare, 738g), Dwarven Crown (Epic, 1,222g), Star Meteorite (Legendary, 2,028g).
- **Layer 4 — Obsidian Mantle (5):** Diamond Cluster (Uncommon, 962g), Emerald Heart (Rare, 1,586g), Molten Scale (Rare, 2,548g), Solar Prism (Epic, 4,212g), Void Opal (Legendary, 6,864g).
- **Layer 5 — Celestial Core (4):** Aether Crystal (Rare, 3,536g), Celestial Astrolabe (Epic, 6,136g), Core Heartstone (Legendary, 10,920g), Astral Sovereign Crown (Legendary, 18,720g).
- **Layer 6 — Volcanic (4):** Ember Tourmaline (Uncommon, 21,840g), Caldera Ruby Prism (Rare, 35,360g), Phoenix Plume (Epic, 59,800g), Heart of the Caldera (Legendary, 101,400g).
- **Layer 7 — Abyss (4):** Hadal Black Pearl (Uncommon, 70,200g), Biolume Relic (Rare, 114,400g), Trench Trident Crest (Epic, 195,000g), Eye of the Leviathan (Legendary, 322,400g).
- **Layer 8 — Void (4):** Nullglass Shard (Uncommon, 213,200g), Singularity Orb (Rare, 353,600g), Eclipse Signet (Epic, 598,000g), Crown of Nothingness (Legendary, 1,014,000g).
- **Layer 9 — Unknown (4):** Uncharted Tessera (Uncommon, 650,000g), Paradox Prism (Rare, 1,066,000g), Watcher's Lens (Epic, 1,820,000g), Key of the Unknown (Legendary, 3,068,000g).
- **Layer 10 — Underworld (4):** Charon's Obol (Uncommon, 2,028,000g), Brimstone Core (Rare, 3,328,000g), Sovereign Chalice (Epic, 5,720,000g), Diadem of the Underworld (Legendary, 10,140,000g).

---

## 5. Tools, Stat Upgrades, Auto-Tools & Field Supplies

### Hotbar Tools (4 Slots — `src/Data/Tool/`)
1. **Pickaxe (`1`):** High rock multiplier; blade color visually evolves at Tool Strength Lv `4` (Gold), Lv `8` (Amethyst), and Lv `12+` (Celestial Cyan).
2. **Shovel (`2`):** `1.24×` wider brush and high multiplier on sand, turf, gravel, clay, dirt, and soul ash.
3. **Dynamite (`3`):** Throws a bouncing lit stick (`1.05s` fuse); detonates a crater of radius `11.5 + dig_radius_lvl * 0.9` with `max(48, pick_power * 4.5)` explosion damage (`2.6×` material multiplier). Starts with `2`.
4. **Wall Torch (`4`, `F`, or Right-Click):** Places a flickering point light (`radius: 26`, minimum `6`-voxel spacing, surface torches require terrain support). Starts with `6`.

### Stat Upgrades (6 — `src/Data/Upgrade/`)
Upgrade cost formula: `round(base_cost * cost_mult ^ level)`.

| Key | Name | Max Lv | Base Cost | Cost Mult | Stat Scaling Formula |
| --- | --- | --- | --- | --- | --- |
| `pick_power` | **Tool Strength** | 30 | `75g` | `1.72` | `round(2 + lvl * 2.2 + lvl^2.28 * 1.15)` DMG |
| `dig_radius` | **Excavation Radius** | 12 | `125g` | `2.05` | `3.3 + lvl * 0.65` px |
| `swing_speed` | **Swing Cadence** | 14 | `110g` | `1.90` | Interval `max(0.065, 0.28 * 0.9^lvl)` s |
| `satchel_size` | **Satchel Capacity** | 18 | `90g` | `1.85` | `12 + lvl * 6` items |
| `appraisal` | **Merchant Appraisal** | 18 | `180g` | `1.95` | `1 + lvl * 0.16` sell multiplier |
| `lantern` | **Lantern Brilliance** | 12 | `120g` | `1.95` | `20 + lvl * 6` voxel radius |

### Auto-Tools (4 — `src/Data/AutoTool/`) & Field Supplies
| Key | Name | Max Lv | Base Cost | Cost Mult | Effect / Formula |
| --- | --- | --- | --- | --- | --- |
| `mole_drone` | **Clockwork Mole Drone** | 8 | `420g` | `2.75` | Deploys `lvl` autonomous flying brass drill-bots targeting nearby buried treasures & downward terrain |
| `drill_power` | **Drone Diamond Bits** | 22 | `550g` | `1.85` | `round(4 + lvl * 4.5 + lvl^2.22 * 1.5)` DMG, faster flight & drill cadence |
| `seismic_thumper` | **Seismic Bore Beam** | 12 | `1,200g` | `2.15` | Fires a vertical kinetic beam every `max(3.0, 14.0 - lvl * 0.95)` s downward along shaft |
| `magnet_coil` | **Relic Magnet Field** | 12 | `480g` | `1.95` | Pulls popped treasures from `20 + lvl * 9` voxels |
| `dynamite_5` | **Dynamite ×5** *(Supply)* | ∞ | `160g` | — | Adds `+5` Dynamite sticks |
| `torch_10` | **Wall Torches ×10** *(Supply)* | ∞ | `70g` | — | Adds `+10` Wall Torches |

---

## 6. Procedural Audio (`AudioManager` & `BgmManager`)
- **Web Audio SFX (`AudioManager`):** Synthesizes white/pink noise buffers and oscillators with per-category rate limits for `sand`, `gravel`, `dirt`, `stone`, `obsidian`, and `seal` strikes/shatters, avalanche trickles, water flow, rarity treasure chimes, cascading coin sell clinks, dynamite explosions, seal unlock fanfare, upgrade chimes, seismic beam zaps, torch ignition, and heavy/light wood/flora collapses.
- **11-Layer Procedural BGM (`BgmManager` + `src/Data/BgmTheme/`):** Each of the 11 layers has its own 32-step sequence, tempo (`64`–`102` BPM), chord progression, filter/echo parameters, and synthesized lead voice (`oud`, `marimba`, `crystal`, `stone_organ`, `volcanic`, `celestial`, `sonar`, `void_bell`, `anomaly`, `hell_organ`). Smoothly crossfades (`0.55s` out / `0.9s` in) whenever the miner enters a new geological layer, mixed gently (`bgm_master_volume: 0.135`) beneath SFX with global Mute toggle.

---

## 7. Persistence (`localStorage`) & Input Validation
- **Save Key:** `digging_incremental_save_v1` (defined in `src/Configs/Save.ts`).
- **Persisted Fields:** `coins`, `total_coins_earned`, `total_voxels_mined`, `max_depth_meters`, `unlocked_layer`, `layer_length_meters`, `satchel`, `discovered`, `upgrades`, `auto_tools`, `dynamite_count`, `torch_count`, `active_tool`, `muted`.
- **Autosave & Reset:** Saves on every economic action (sell, upgrade, auto-tool, supply, unlock, mute, layer length change) and periodically every `4.0s` while playing. Includes an in-game confirmation modal (**New Expedition**) that clears saved progress while preserving chosen `layer_length_meters`.
- **Styling & UI Safety:** Layer length clamps cleanly to `100m`–`1,000m` in `50m` steps, buttons disable cleanly when unaffordable/maxed/empty, and CSS colours use `:root` custom properties (`var(--name)`) per `.agents/rules/css-style.md`.

---

## 8. Migrated Module Architecture Blueprint (`module-architecture.md`)
All game logic from the zip (`App.tsx`, `data.ts`, `types.ts`, `world.ts`, `renderer.ts`, `sound.ts`, `bgm.ts`, `ShopDrawer.tsx`, `PixelSprite.tsx`) migrates cleanly into the `module-architecture.md` layout (dropping unused AI Studio server/Gemini dependencies and placeholder images):

- `index.html` — Root Vite entry loading Google Fonts (`Pixelify Sans`, `Plus Jakarta Sans`, `JetBrains Mono`) and `/src/Main.tsx`.
- `src/Main.tsx` — Entry bootstrap mounting `<App />` and `./Styles/Main.css`.
- `src/App.tsx` — Thin React shell binding canvas events and rendering HUD/overlays from `GameManager` snapshots.
- `src/Core/` — `BaseManager.ts`, `EventBus.ts`, `Reconciler.ts`, `Types.ts`, `Noise.ts`, `Format.ts`.
- `src/Configs/` — `World.ts` (`WORLD_CONFIG`), `Player.ts` (`PLAYER_CONFIG`), `Economy.ts` (`ECONOMY_CONFIG`), `Audio.ts` (`AUDIO_CONFIG`), `Renderer.ts` (`RENDERER_CONFIG`), `Save.ts` (`SAVE_CONFIG`).
- `src/Data/` — Reconciled definitions (`defaults.ts` + `index.ts` calling `reconcile`):
  - `Material/` (`MATERIALS`)
  - `Layer/` (`LAYER_TEMPLATES`, `LAYERS`, `build_layers`)
  - `Treasure/` (`TREASURES`, `TREASURE_BY_ID`)
  - `Rarity/` (`RARITIES`)
  - `Upgrade/` (`UPGRADES`)
  - `AutoTool/` (`AUTO_TOOLS`)
  - `Tool/` (`HOTBAR_TOOLS`, `TOOL_SPRITES`)
  - `HudIcon/` (`HUD_ICONS` mapping transparent voxel PNG icons from `src/Assets/Icons/`)
  - `BgmTheme/` (`BGM_THEMES`)
- `src/Managers/` — Normalized managers extending `BaseManager`:
  - `GameManager.ts` (RAF loop, state machine, camera, input routing, HUD snapshots)
  - `VoxelWorldManager.ts` (typed voxel grids, lazy band gen, cellular sand/gravel/dirt/water physics, mining brush, seal shattering, 2-pass 2D lighting)
  - `PlayerManager.ts` (platformer physics, wall-jump, swimming, auto-step, reach clamping, surface return)
  - `EntityManager.ts` (treasures & magnet collection, debris particles, floating texts, dynamite, mole drones, seismic beams, torches, collapsing surface props)
  - `EconomyManager.ts` (satchel selling, upgrades, auto-tools, supplies, seal unlocks, layer-length rebuild)
  - `RendererManager.ts` (offscreen `ImageData` terrain + rim/cracks, parallax oasis backdrop, props, entities, animated 11×14 pixel miner & tiered tools, reticle, banners, floating text)
  - `AudioManager.ts` (Web Audio procedural SFX & mute state)
  - `BgmManager.ts` (11-layer crossfading procedural BGM scheduler)
  - `SaveManager.ts` (`localStorage` load/save/autosave/reset)
- `src/Components/` — `PixelSprite.tsx`, `ShopDrawer.tsx`, `TitleOverlay.tsx`, `HudOverlay.tsx`, `ResetModal.tsx`.
- `src/Styles/Main.css` — Tailwind CSS v4 + `:root` colour/font variables (`var(--name)`) + Terraria-style beveled RPG classes and custom scrollbars.

---

## 9. Not in This Version
- Multiplayer or leaderboards (single-player only).
- Backend APIs, Express server, or Gemini API calls (removed from AI Studio template; 100% client-side with `localStorage`).
- Multiple surface biomes/zones beyond the Desert Oasis shaft (extensible via `src/Data/Layer/`).
