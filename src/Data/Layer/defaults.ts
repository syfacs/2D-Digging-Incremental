import { LayerTemplateDef, MaterialId } from "../../Core/Types";

export const LAYER_DEFAULTS: LayerTemplateDef = {
  index: 0,
  name: "Unknown Stratum",
  subtitle: "",
  depth: null,
  unlock_cost: 0,
  primary_materials: [{ id: MaterialId.STONE, weight: 100 }],
  cave_frequency: 0.2,
  treasure_density: 1.0,
  bg_tint: [40, 40, 50],
  ambient_glow: 16,
  seal_color: [60, 60, 72],
  seal_rune_color: [248, 206, 78],
};
