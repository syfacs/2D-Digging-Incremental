import { TreasureDef } from "../../Core/Types";

export const TREASURE_DEFAULTS: TreasureDef = {
  id: "",
  name: "Unknown Relic",
  layer_index: 0,
  rarity: "common",
  base_value: 10,
  weight: 10,
  sprite: [".h.", "hhh", ".h."],
  palette: { h: "#ffffff" },
  glint_color: "#ffffff",
};
