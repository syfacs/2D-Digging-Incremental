import { WORLD_CONFIG } from "../../Configs/World";
import { get_layer_voxel_height } from "../../Core/Format";
import { reconcile_list } from "../../Core/Reconciler";
import { LayerDef, LayerTemplateDef, MaterialId } from "../../Core/Types";
import { LAYER_DEFAULTS } from "./defaults";

export const LAYER_TEMPLATES: LayerTemplateDef[] = reconcile_list<LayerTemplateDef>(
  [
    {
      index: 0,
      name: "Sunlit Oasis Sands",
      subtitle: "Soft shifting sand, damp clay & buried desert trinkets",
      unlock_cost: 0,
      primary_materials: [
        { id: MaterialId.SAND, weight: 50 },
        { id: MaterialId.CLAY, weight: 18 },
        { id: MaterialId.GRAVEL, weight: 16 },
        { id: MaterialId.DIRT, weight: 10 },
        { id: MaterialId.SANDSTONE, weight: 6 },
      ],
      cave_frequency: 0.16,
      treasure_density: 0.9,
      bg_tint: [82, 68, 44],
      ambient_glow: 20,
      seal_color: [110, 88, 52],
      seal_rune_color: [248, 206, 78],
      depth: 250,
    },
    {
      index: 1,
      name: "Redrock Gravel Basin",
      subtitle: "Cascading gravel seams, red soil & ancient fossils",
      unlock_cost: 520,
      primary_materials: [
        { id: MaterialId.GRAVEL, weight: 30 },
        { id: MaterialId.RED_DIRT, weight: 32 },
        { id: MaterialId.SANDSTONE, weight: 22 },
        { id: MaterialId.SHALE, weight: 16 },
      ],
      cave_frequency: 0.2,
      treasure_density: 0.92,
      bg_tint: [74, 42, 34],
      ambient_glow: 16,
      seal_color: [116, 62, 46],
      seal_rune_color: [255, 166, 72],
    },
    {
      index: 2,
      name: "Limestone Caverns",
      subtitle: "Hard dirt, fractured limestone & glowing crystal geodes",
      unlock_cost: 2800,
      primary_materials: [
        { id: MaterialId.LIMESTONE, weight: 36 },
        { id: MaterialId.SHALE, weight: 24 },
        { id: MaterialId.DIRT, weight: 20 },
        { id: MaterialId.GRAVEL, weight: 12 },
        { id: MaterialId.STONE, weight: 8 },
      ],
      cave_frequency: 0.25,
      treasure_density: 0.95,
      bg_tint: [54, 58, 60],
      ambient_glow: 14,
      seal_color: [78, 86, 94],
      seal_rune_color: [188, 134, 255],
    },
    {
      index: 3,
      name: "Granite Depths",
      subtitle: "Solid stone strata, dense granite & dwarven gold",
      unlock_cost: 12500,
      primary_materials: [
        { id: MaterialId.STONE, weight: 40 },
        { id: MaterialId.GRANITE, weight: 40 },
        { id: MaterialId.LIMESTONE, weight: 12 },
        { id: MaterialId.BASALT, weight: 8 },
      ],
      cave_frequency: 0.22,
      treasure_density: 0.98,
      bg_tint: [44, 40, 54],
      ambient_glow: 12,
      seal_color: [66, 56, 82],
      seal_rune_color: [255, 108, 118],
    },
    {
      index: 4,
      name: "Obsidian Mantle",
      subtitle: "Volcanic basalt, glossy obsidian & blazing core gems",
      unlock_cost: 48000,
      primary_materials: [
        { id: MaterialId.BASALT, weight: 38 },
        { id: MaterialId.OBSIDIAN, weight: 36 },
        { id: MaterialId.MAGMA_ROCK, weight: 18 },
        { id: MaterialId.GRANITE, weight: 8 },
      ],
      cave_frequency: 0.24,
      treasure_density: 1.0,
      bg_tint: [42, 24, 34],
      ambient_glow: 26,
      seal_color: [52, 28, 56],
      seal_rune_color: [255, 132, 48],
    },
    {
      index: 5,
      name: "Celestial Core",
      subtitle: "Starlit bedrock, cosmic crystals & mythic relics",
      unlock_cost: 175000,
      primary_materials: [
        { id: MaterialId.STARSTONE, weight: 62 },
        { id: MaterialId.OBSIDIAN, weight: 26 },
        { id: MaterialId.MAGMA_ROCK, weight: 12 },
      ],
      cave_frequency: 0.26,
      treasure_density: 1.05,
      bg_tint: [20, 28, 58],
      ambient_glow: 34,
      seal_color: [38, 54, 102],
      seal_rune_color: [112, 232, 255],
    },
    {
      index: 6,
      name: "Volcanic",
      subtitle: "Molten cinder, glowing brimstone & phoenix embers",
      unlock_cost: 580000,
      primary_materials: [
        { id: MaterialId.VOLCANIC_SLAG, weight: 42 },
        { id: MaterialId.BRIMSTONE, weight: 28 },
        { id: MaterialId.MAGMA_ROCK, weight: 20 },
        { id: MaterialId.OBSIDIAN, weight: 10 },
      ],
      cave_frequency: 0.25,
      treasure_density: 1.08,
      bg_tint: [54, 22, 18],
      ambient_glow: 38,
      seal_color: [84, 30, 20],
      seal_rune_color: [255, 146, 48],
    },
    {
      index: 7,
      name: "Abyss",
      subtitle: "Crushing hadal stone, bioluminescent veins & leviathan relics",
      unlock_cost: 1850000,
      primary_materials: [
        { id: MaterialId.ABYSSAL_STONE, weight: 52 },
        { id: MaterialId.HADAL_CORAL, weight: 28 },
        { id: MaterialId.OBSIDIAN, weight: 12 },
        { id: MaterialId.STARSTONE, weight: 8 },
      ],
      cave_frequency: 0.28,
      treasure_density: 1.1,
      bg_tint: [12, 28, 44],
      ambient_glow: 28,
      seal_color: [18, 48, 72],
      seal_rune_color: [56, 236, 232],
    },
    {
      index: 8,
      name: "Void",
      subtitle: "Fractured nullstone, ultraviolet rifts & singularity shards",
      unlock_cost: 5600000,
      primary_materials: [
        { id: MaterialId.VOIDSTONE, weight: 54 },
        { id: MaterialId.RIFT_CRYSTAL, weight: 30 },
        { id: MaterialId.ABYSSAL_STONE, weight: 16 },
      ],
      cave_frequency: 0.3,
      treasure_density: 1.12,
      bg_tint: [20, 12, 36],
      ambient_glow: 30,
      seal_color: [44, 20, 74],
      seal_rune_color: [216, 118, 255],
    },
    {
      index: 9,
      name: "Unknown",
      subtitle: "Uncharted eldritch strata, shifting anomalies & paradox relics",
      unlock_cost: 16500000,
      primary_materials: [
        { id: MaterialId.ELDRITCH_SLATE, weight: 50 },
        { id: MaterialId.ANOMALY_MATTER, weight: 34 },
        { id: MaterialId.VOIDSTONE, weight: 16 },
      ],
      cave_frequency: 0.29,
      treasure_density: 1.15,
      bg_tint: [18, 34, 34],
      ambient_glow: 36,
      seal_color: [26, 62, 58],
      seal_rune_color: [110, 252, 198],
    },
    {
      index: 10,
      name: "Underworld",
      subtitle: "Scorched hellstone, cursed ash & sovereign inferno artifacts",
      unlock_cost: 48000000,
      primary_materials: [
        { id: MaterialId.HELLSTONE, weight: 52 },
        { id: MaterialId.SOUL_ASH, weight: 26 },
        { id: MaterialId.BRIMSTONE, weight: 14 },
        { id: MaterialId.MAGMA_ROCK, weight: 8 },
      ],
      cave_frequency: 0.27,
      treasure_density: 1.2,
      bg_tint: [48, 12, 16],
      ambient_glow: 42,
      seal_color: [82, 16, 22],
      seal_rune_color: [255, 86, 56],
    },
  ],
  LAYER_DEFAULTS
);

export function get_effective_layer_voxels(
  layer_depth_override: number | null,
  fallback_layer_length_meters: number
): number {
  if (
    typeof layer_depth_override === "number" &&
    Number.isFinite(layer_depth_override) &&
    layer_depth_override > 0
  ) {
    return Math.max(
      40,
      Math.round(layer_depth_override / WORLD_CONFIG.meters_per_voxel)
    );
  }
  return get_layer_voxel_height(fallback_layer_length_meters);
}

export function build_layers(
  layer_length_meters: number = WORLD_CONFIG.default_layer_length_meters
): LayerDef[] {
  let cursor_y = WORLD_CONFIG.surface_y;
  return LAYER_TEMPLATES.map((tpl) => {
    const step_voxels = get_effective_layer_voxels(
      tpl.depth,
      layer_length_meters
    );
    const start_y = cursor_y;
    const end_y = cursor_y + step_voxels;
    cursor_y = end_y;
    return {
      ...tpl,
      start_y,
      end_y,
    };
  });
}

export function get_world_height(
  layer_length_meters: number = WORLD_CONFIG.default_layer_length_meters
): number {
  const built = build_layers(layer_length_meters);
  const deepest_y =
    built.length > 0 ? built[built.length - 1].end_y : WORLD_CONFIG.surface_y;
  return deepest_y + WORLD_CONFIG.bottom_buffer_rows;
}

export function get_total_depth_meters(layers: LayerDef[]): number {
  if (layers.length === 0) return 0;
  const last_layer = layers[layers.length - 1];
  return Math.round(
    (last_layer.end_y - WORLD_CONFIG.surface_y) * WORLD_CONFIG.meters_per_voxel
  );
}

export const LAYERS: LayerDef[] = build_layers(
  WORLD_CONFIG.default_layer_length_meters
);
