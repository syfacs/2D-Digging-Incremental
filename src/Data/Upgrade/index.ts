import {
  get_dig_radius,
  get_lantern_radius,
  get_pick_power,
  get_satchel_capacity,
  get_sell_multiplier,
  get_swing_interval,
} from "../../Configs/Economy";
import { reconcile_list } from "../../Core/Reconciler";
import { UpgradeDef } from "../../Core/Types";
import { UPGRADE_DEFAULTS } from "./defaults";

export const UPGRADES: UpgradeDef[] = reconcile_list<UpgradeDef>(
  [
    {
      key: "pick_power",
      name: "Tool Strength",
      description:
        "Increases voxel damage per strike to crack deep stone, voidstone & hellstone.",
      max_level: 30,
      base_cost: 75,
      cost_mult: 1.72,
      effect_label: (lvl) => `${get_pick_power(lvl)} DMG`,
    },
    {
      key: "dig_radius",
      name: "Excavation Radius",
      description: "Carves a wider radius of micro-voxels on every swing.",
      max_level: 12,
      base_cost: 125,
      cost_mult: 2.05,
      effect_label: (lvl) => `${get_dig_radius(lvl).toFixed(1)} px`,
    },
    {
      key: "swing_speed",
      name: "Swing Cadence",
      description: "Faster continuous mining rate when holding click.",
      max_level: 14,
      base_cost: 110,
      cost_mult: 1.9,
      effect_label: (lvl) => `${(1 / get_swing_interval(lvl)).toFixed(1)}/s`,
    },
    {
      key: "satchel_size",
      name: "Satchel Capacity",
      description: "Carry more uncovered treasures before heading back to sell.",
      max_level: 18,
      base_cost: 90,
      cost_mult: 1.85,
      effect_label: (lvl) => `${get_satchel_capacity(lvl)} items`,
    },
    {
      key: "appraisal",
      name: "Merchant Appraisal",
      description: "Earn higher coin payouts for every treasure you sell.",
      max_level: 18,
      base_cost: 180,
      cost_mult: 1.95,
      effect_label: (lvl) => `×${get_sell_multiplier(lvl).toFixed(2)}`,
    },
    {
      key: "lantern",
      name: "Lantern Brilliance",
      description: "Illuminates deeper through rock so buried valuables shine clearly.",
      max_level: 12,
      base_cost: 120,
      cost_mult: 1.95,
      effect_label: (lvl) => `${get_lantern_radius(lvl)} radius`,
    },
  ],
  UPGRADE_DEFAULTS
);
