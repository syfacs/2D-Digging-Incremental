import { PlayerProgress } from "../Core/Types";
import { WORLD_CONFIG } from "./World";

export const PLAYER_CONFIG = {
  half_w: 1.45,
  height: 4.9,
  torso_offset_y: 2.6,
  max_reach: 24,
  move_speed_ground: 38,
  move_speed_water: 26,
  accel_ground: 320,
  accel_air: 195,
  accel_water: 150,
  friction_ground: 290,
  friction_air: 75,
  friction_water: 90,
  jump_velocity: -62,
  wall_jump_vy: -58,
  wall_jump_vx: 40,
  swim_up_accel: 145,
  swim_max_up_vy: -36,
  short_hop_gravity: 260,
  short_hop_threshold: -24,
  gravity_air: 172,
  gravity_water: 48,
  max_fall_air: 112,
  max_fall_wall_slide: 26,
  max_fall_water: 24,
  coyote_duration: 0.11,
  jump_buffer_duration: 0.12,
  wall_coyote_duration: 0.12,
  auto_step_ground: 2.2,
  auto_step_air: 1.1,
  initial_dynamite_count: 2,
  initial_torch_count: 6,
  dynamite_fuse_sec: 1.05,
};

export function create_initial_progress(
  layer_length_meters: number = WORLD_CONFIG.default_layer_length_meters
): PlayerProgress {
  return {
    coins: 0,
    total_coins_earned: 0,
    total_voxels_mined: 0,
    max_depth_meters: 0,
    unlocked_layer: 0,
    layer_length_meters,
    satchel: {},
    discovered: [],
    upgrades: {
      pick_power: 0,
      dig_radius: 0,
      swing_speed: 0,
      satchel_size: 0,
      appraisal: 0,
      lantern: 0,
    },
    auto_tools: {
      mole_drone: 0,
      drill_power: 0,
      seismic_thumper: 0,
      magnet_coil: 0,
    },
    dynamite_count: PLAYER_CONFIG.initial_dynamite_count,
    torch_count: PLAYER_CONFIG.initial_torch_count,
    active_tool: "pickaxe",
    muted: false,
  };
}
