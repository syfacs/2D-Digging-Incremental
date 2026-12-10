# Project Specifications — Sand Digging Simulator

## 1. Overview
A single-player 3D incremental sand-digging simulator built with **HTML, CSS, vanilla JavaScript (ES Modules), Three.js**, and **`localStorage`** (no backend).

### Core Gameplay Loop
1. **Dig sand** inside the designated digging area to descend deeper underground.
2. **Discover underground treasures** (valuables) hidden across sand layers.
3. **Sell sand and valuables** at the Seller station for money.
4. **Buy upgrades and items** (digging tools, backpacks, consumables) at the Shop.
5. **Repeat**, reaching deeper layers and funding the **Offering Altar** to trigger the zone's ending cutscene and unlock the next zone.

---

## 2. World & Map Layout (Zone 1: Sunny Beach)
- **Theme:** Bright sunny beach environment (ocean horizon, palm trees, wooden stalls, beach props, launchpad).
- **Digging Area:** A **10m × 10m** square pit marked with yellow/black **warning tape** around all four edges.
  - Digging is **only permitted inside** the 10m × 10m boundary.
  - Max depth is configurable (`max_depth: 5000` meters / 5km by default).
  - Reaching `max_depth` exposes an unbreakable **Bedrock** floor (Minecraft-style dark patterned stone).
- **Interactive Stations (Surface):**
  - **Seller:** Converts all carried sand and valuables (or selected items) into money.
  - **Shop:** Sells Digging Tools, Backpacks, and Consumable Items.
  - **Offering Altar:** Accepts money donations (incremental or lump sum) toward the zone's completion goal. Displays live progress (`$current / $target`).
  - **Rocket Launchpad:** Visual centerpiece near the altar used for the Zone 1 ending cutscene.
- **Surface Return:** Players can return to the surface at any time via a surface-return action or consumable (e.g., Surface Rope / Recall button) so they are never stuck deep underground.

---

## 3. Digging Mechanics & Layer Hardness
- Each dig action removes sand volume based on the equipped tool's `dig_speed` and `dig_efficiency`, adding sand units to the player's backpack (up to backpack capacity).
- Each sand layer has a `hardness` rating:
  - Effective dig speed scales with `min(1, tool.dig_power / layer.hardness)` (with a small floor so weak tools still chip slowly rather than soft-locking, while strongly incentivizing upgrades).
  - Better tools increase **dig speed** (faster swings/ticks), **dig efficiency** (more sand/depth per dig), **dig power** (cuts through deeper hardness), and **luck bonus**.
- When sand is excavated, a configurable roll determines whether a **Valuable** from the current layer's loot table is discovered and added to the backpack (or dropped/collected if space permits), triggering a rarity-styled discovery popup.

---

## 4. Rarity System (6 Tiers)
All rarity properties (color, drop weight, value multiplier, and UI/VFX callbacks) are data-driven in `src/Data/Rarity/`.

| # | Rarity | Base Weight | Value Mult | Color / Palette | Visual & Label Effects |
| --- | --- | --- | --- | --- | --- |
| 1 | **Common** | 54.0% | 1.0× | `#B8C0CC` (Soft Gray) | Clean static pill badge |
| 2 | **Unique** | 25.0% | 1.8× | `#2ECC71` (Emerald Green) | Soft outer glow border |
| 3 | **Epic** | 12.0% | 3.5× | `#9B59B6` → `#E056FD` (Royal Purple) | Animated sliding gradient text + subtle pulse |
| 4 | **Legendary** | 6.0% | 7.5× | `#F39C12` → `#FFE066` (Solar Gold) | Shimmering metallic sweep + floating 2D sparkle particles around label |
| 5 | **Mythical** | 2.5% | 16.0× | `#FF2E63` → `#A855F7` (Crimson Magenta) | Dual-wave animated gradient + pulsing aura + rising 2D ember/star particles |
| 6 | **Exotic** | 0.5% | 40.0× | `#00F5D4` → `#7B2CBF` → `#FF006E` → `#FEE440` (Prismatic) | Full rainbow animated gradient + chromatic glow + orbiting & burst 2D particle trail + special discovery banner |

---

## 5. Sand Layers & Valuables (5 Layers × 8 Valuables = 40 Total)
Depth thresholds, sand colors, hardness, and loot tables are configurable in `src/Data/Layer/` and `src/Data/Valuable/`.

### Layer Summary
| Layer | Name | Depth Range | Sand Color | Hardness | Sand Sell Value |
| --- | --- | --- | --- | --- | --- |
| 1 | **Golden Beach Sand** | `0m – 100m` | `#F4D58D` (Warm Beach Sand) | 1 | $1 |
| 2 | **Crimson Terracotta Sand** | `100m – 500m` | `#A94438` (Dark Red Sand) | 4 | $5 |
| 3 | **Volcanic Ash Sand** | `500m – 1,500m` | `#3B3A42` (Charcoal Basalt) | 12 | $20 |
| 4 | **Bioluminescent Crystal Sand** | `1,500m – 3,000m` | `#1E6091` (Deep Glowing Teal) | 30 | $75 |
| 5 | **Abyssal Void Sand** | `3,000m – 5,000m` | `#240046` (Cosmic Indigo-Black) | 75 | $250 |
| — | **Bedrock** | `> 5,000m` | `#1C1C1E` (Unbreakable Bedrock) | ∞ | N/A |

### Valuables by Layer (8 per Layer)
Base values scale with rarity multiplier (`final_value = base_value * rarity.value_mult`).

#### Layer 1 — Golden Beach Sand (`0m – 100m`)
1. **Sea Shell** (Common, $15)
2. **Smooth Sea Glass** (Common, $22)
3. **Lost Sunglasses** (Unique, $30)
4. **Tarnished Brass Coin** (Unique, $40)
5. **Silver Locket** (Epic, $65)
6. **Sunken Pocket Watch** (Legendary, $90)
7. **Pirate Captain's Compass** (Mythical, $120)
8. **Heart of the Tide Pearl** (Exotic, $180)

#### Layer 2 — Crimson Terracotta Sand (`100m – 500m`)
1. **Red Clay Shard** (Common, $85)
2. **Copper Ore Chunk** (Common, $110)
3. **Fossilized Sand Dollar** (Unique, $145)
4. **Amber-Trapped Beetle** (Unique, $190)
5. **Sunstone Idol** (Epic, $280)
6. **Ancient Gold Doubloon** (Legendary, $400)
7. **Ruby Scarab Brooch** (Mythical, $550)
8. **Crown of the Red Dunes** (Exotic, $800)

#### Layer 3 — Volcanic Ash Sand (`500m – 1,500m`)
1. **Pumice Stone** (Common, $400)
2. **Obsidian Splinter** (Common, $520)
3. **Sulfur Geode** (Unique, $680)
4. **Magma Glass Orb** (Unique, $850)
5. **Forged Basalt Blade** (Epic, $1,250)
6. **Dragonfire Opal** (Legendary, $1,800)
7. **Phoenix Feather Fossil** (Mythical, $2,600)
8. **Core-Born Ignis Diamond** (Exotic, $3,800)

#### Layer 4 — Bioluminescent Crystal Sand (`1,500m – 3,000m`)
1. **Luminous Quartz** (Common, $1,800)
2. **Glowing Coral Fragment** (Common, $2,300)
3. **Azure Prism Shard** (Unique, $3,000)
4. **Leviathan Scale** (Unique, $3,800)
5. **Atlantean Astrolabe** (Epic, $5,400)
6. **Abyssal Sapphire Chalice** (Legendary, $7,800)
7. **Siren's Resonance Crystal** (Mythical, $11,000)
8. **Starlight Ocean Relic** (Exotic, $16,500)

#### Layer 5 — Abyssal Void Sand (`3,000m – 5,000m`)
1. **Null-Sand Pebble** (Common, $7,500)
2. **Dark Matter Sliver** (Common, $9,800)
3. **Gravity-Bent Ring** (Unique, $13,000)
4. **Chrono-Shard** (Unique, $17,000)
5. **Voidwalker Mask** (Epic, $24,000)
6. **Nebula Core Fragment** (Legendary, $34,000)
7. **Singularity Prism** (Mythical, $48,000)
8. **Celestial Astral Engine** (Exotic, $72,000)

---

## 6. Equipment & Items

### Digging Tools (10 Tiers)
Defined in `src/Data/Tool/`. Player starts with **Plastic Basket**.

| # | Name | Cost | Dig Power | Dig Speed | Dig Efficiency | Luck Bonus |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Plastic Basket** *(Starter)* | $0 | 1 | 1.0× | 1 | +0% |
| 2 | **Wooden Shovel** | $100 | 2 | 1.25× | 2 | +2% |
| 3 | **Rusty Trowel** | $450 | 4 | 1.5× | 3 | +5% |
| 4 | **Steel Spade** | $1,800 | 8 | 1.8× | 5 | +8% |
| 5 | **Reinforced Beach Scoop** | $6,500 | 14 | 2.1× | 8 | +12% |
| 6 | **Pneumatic Sand Drill** | $22,000 | 24 | 2.5× | 13 | +16% |
| 7 | **Hydraulic Auger** | $75,000 | 38 | 3.0× | 20 | +22% |
| 8 | **Thermal Plasma Bore** | $240,000 | 56 | 3.6× | 32 | +30% |
| 9 | **Quantum Excavator** | $750,000 | 80 | 4.3× | 50 | +40% |
| 10 | **Celestial Singularity Drill** | $2,200,000 | 120 | 5.2× | 80 | +55% |

### Backpacks (10 Tiers)
Defined in `src/Data/Backpack/`. Player starts with **Small Rugged Backpack**.

| # | Name | Cost | Capacity (Units) |
| --- | --- | --- | --- |
| 1 | **Small Rugged Backpack** *(Starter)* | $0 | 15 |
| 2 | **Canvas Beach Sack** | $80 | 35 |
| 3 | **Woven Wicker Pack** | $350 | 75 |
| 4 | **Hiker's Duffel** | $1,400 | 160 |
| 5 | **Reinforced Cargo Pack** | $5,000 | 350 |
| 6 | **Industrial Sand Hopper** | $18,000 | 750 |
| 7 | **Pressurized Mineral Tank** | $60,000 | 1,600 |
| 8 | **Cryo-Compressed Vault Pack** | $190,000 | 3,500 |
| 9 | **Quantum Pocket Storage** | $600,000 | 8,000 |
| 10 | **Singularity Infinite-Fold Pack** | $1,800,000 | 20,000 |

### Usable / Consumable Items (6 Items)
Defined in `src/Data/Item/` with dynamic `on_use` callbacks.

| # | Name | Cost | Effect |
| --- | --- | --- | --- |
| 1 | **Surface Rope** | $50 | Instantly teleports the player back to the surface with all carried loot. |
| 2 | **Dynamite** | $300 | Blasts a 2.5m radius sphere of sand, instantly excavating sand and revealing/collecting valuables. |
| 3 | **Treasure Radar** | $1,200 | Highlights nearby hidden valuables through sand with glowing beacons for 45 seconds. |
| 4 | **Overclock Energy Drink** | $2,500 | Boosts dig speed and dig efficiency by +50% for 60 seconds. |
| 5 | **Lucky Charm Potion** | $5,000 | Doubles rare valuable drop weights (Epic+) for 60 seconds. |
| 6 | **Mega TNT Barrel** | $15,000 | Blasts a massive 5m radius crater, ignoring layer hardness up to Layer 5. |

---

## 7. Zone System & Ending Cutscene
- Zones are defined dynamically in `src/Data/Zone/` so future zones plug in without rewriting core managers.
- Each zone specifies: `id`, `name`, `theme_config`, `max_depth`, `layers`, `altar_cost`, `ending_cutscene_id`, and `next_zone_id`.
- **Zone 1 (`beach_zone` — Sunny Beach):**
  - **Offering Altar Goal:** `$5,000,000` (configurable).
  - **Ending Cutscene (`rocket_space_launch`):**
    1. Camera pans to the Rocket Launchpad on the beach.
    2. Player boards the rocket; hatch closes and countdown begins (`3... 2... 1...`).
    3. Ignition particles, screen shake, and rising thrust plume as the rocket lifts off into the sky and transitions into dark starlit space.
    4. Victory overlay displays Zone 1 completion stats (time played, deepest depth, total earned, valuables discovered) and marks Zone 1 completed / next zone unlocked, with an option to continue playing.

---

## 8. Persistence (`localStorage`)
Saved automatically on key events (sell, buy, altar donation, periodic autosave) under a versioned key in `src/Configs/Save.js`:
- `money`, `total_earned`, `deepest_depth`
- `equipped_tool_id`, `owned_tool_ids`
- `equipped_backpack_id`, `owned_backpack_ids`
- `inventory_sand`, `inventory_valuables`, `consumable_counts`
- `zone_progress` (active zone, altar donated amount, completed/unlocked zones)
- `discovered_valuables` (codex/collection tracking)
- Includes a **Reset Save** option in settings with confirmation.

---

## 9. Module Architecture Blueprint
Follows `module-architecture.md` and `AGENTS.md`:
- `src/Main.js` — Single entry script initializing Three.js, managers, loop, and UI.
- `src/Configs/` — Compile-time configs (`Game.js`, `Player.js`, `Digging.js`, `Save.js`, `Ui.js`).
- `src/Data/` — Reconciled definitions with `defaults.js` + `index.js` (`Tool/`, `Backpack/`, `Item/`, `Layer/`, `Valuable/`, `Rarity/`, `Zone/`).
- `src/Managers/` — Normalized manager modules (`SceneManager.js`, `PlayerManager.js`, `DigManager.js`, `InventoryManager.js`, `ShopManager.js`, `ZoneManager.js`, `CutsceneManager.js`, `SaveManager.js`, `UiManager.js`, `RarityEffectManager.js`).

---

## 10. Not in This Version
- Multiplayer (single-player only).
- Backend server or cloud accounts (all saves in `localStorage`).
- Zones 2+ content (zone system is extensible, only Zone 1 is built for now).
