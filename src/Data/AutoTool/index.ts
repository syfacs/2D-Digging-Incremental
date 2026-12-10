import {
  get_drone_power,
  get_magnet_radius,
  get_seismic_interval,
} from "../../Configs/Economy";
import { reconcile_list } from "../../Core/Reconciler";
import { AutoToolDef } from "../../Core/Types";
import { AUTO_TOOL_DEFAULTS } from "./defaults";

export const AUTO_TOOLS: AutoToolDef[] = reconcile_list<AutoToolDef>(
  [
    {
      key: "mole_drone",
      name: "Clockwork Mole Drone",
      description:
        "Autonomous brass drill-bot that mines blocks & gathers treasures.",
      max_level: 8,
      base_cost: 420,
      cost_mult: 2.75,
      sprite_key: "drone",
      effect_label: (lvl) => (lvl === 0 ? "None" : `${lvl} active`),
    },
    {
      key: "drill_power",
      name: "Drone Diamond Bits",
      description: "Boosts mining power and speed of all Clockwork Mole Drones.",
      max_level: 22,
      base_cost: 550,
      cost_mult: 1.85,
      sprite_key: "drone",
      effect_label: (lvl) => `${get_drone_power(lvl)} DMG`,
    },
    {
      key: "seismic_thumper",
      name: "Seismic Bore Beam",
      description: "Periodically fires a kinetic drill beam straight down your shaft.",
      max_level: 12,
      base_cost: 1200,
      cost_mult: 2.15,
      sprite_key: "beam",
      effect_label: (lvl) =>
        lvl === 0 ? "Inactive" : `Every ${get_seismic_interval(lvl).toFixed(1)}s`,
    },
    {
      key: "magnet_coil",
      name: "Relic Magnet Field",
      description: "Pulls popped valuables across caves & widens treasure reach.",
      max_level: 12,
      base_cost: 480,
      cost_mult: 1.95,
      sprite_key: "drone",
      effect_label: (lvl) => `${get_magnet_radius(lvl)} range`,
    },
  ],
  AUTO_TOOL_DEFAULTS
);
