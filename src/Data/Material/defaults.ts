import { MaterialDef, MaterialId } from "../../Core/Types";

export const MATERIAL_DEFAULTS: MaterialDef = {
  id: MaterialId.AIR,
  name: "Unknown",
  hardness: 1,
  physics: "solid_hard",
  sound_class: "stone",
  colors: [[120, 120, 120]],
  outline: [40, 40, 40],
  shovel_mult: 1.0,
  pick_mult: 1.0,
  emissive: 0,
};
