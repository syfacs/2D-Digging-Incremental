import { AutoToolDef } from "../../Core/Types";

export const AUTO_TOOL_DEFAULTS: AutoToolDef = {
  key: "mole_drone",
  name: "Auto-Tool",
  description: "",
  max_level: 10,
  base_cost: 500,
  cost_mult: 2.0,
  sprite_key: "drone",
  effect_label: (lvl: number) => `Lv ${lvl}`,
};
