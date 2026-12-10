import { AutoToolDef, UpgradeDef } from "../Core/Types";

export const ECONOMY_CONFIG = {
  treasure_value_scale: 0.52,
  treasure_min_value: 4,
  consumable_costs: {
    dynamite_5: 160,
    torch_10: 70,
  },
  consumable_bundle_sizes: {
    dynamite_5: 5,
    torch_10: 10,
  },
  shovel_radius_mult: 1.24,
  explosion_tool_mult: 2.6,
};

export function get_upgrade_cost(
  def: UpgradeDef | AutoToolDef,
  current_level: number
): number {
  return Math.round(def.base_cost * Math.pow(def.cost_mult, current_level));
}

export function get_pick_power(level: number): number {
  return Math.round(2 + level * 2.2 + Math.pow(level, 2.28) * 1.15);
}

export function get_dig_radius(level: number): number {
  return 3.3 + level * 0.65;
}

export function get_swing_interval(level: number): number {
  return Math.max(0.065, 0.28 * Math.pow(0.9, level));
}

export function get_satchel_capacity(level: number): number {
  return 12 + level * 6;
}

export function get_sell_multiplier(level: number): number {
  return 1 + level * 0.16;
}

export function get_lantern_radius(level: number): number {
  return 20 + level * 6;
}

export function get_drone_power(level: number): number {
  return Math.round(4 + level * 4.5 + Math.pow(level, 2.22) * 1.5);
}

export function get_seismic_interval(level: number): number {
  if (level <= 0) return 999;
  return Math.max(3.0, 14.0 - level * 0.95);
}

export function get_magnet_radius(level: number): number {
  return 20 + level * 9;
}
