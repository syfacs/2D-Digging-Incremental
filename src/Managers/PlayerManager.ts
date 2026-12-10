import { get_swing_interval } from "../Configs/Economy";
import { PLAYER_CONFIG } from "../Configs/Player";
import { WORLD_CONFIG } from "../Configs/World";
import { BaseManager } from "../Core/BaseManager";
import { PlayerProgress } from "../Core/Types";
import { AudioManager } from "./AudioManager";
import { EntityManager } from "./EntityManager";
import { VoxelWorldManager } from "./VoxelWorldManager";

export class PlayerManager extends BaseManager {
  public miner_x: number = WORLD_CONFIG.spawn_x;
  public miner_y: number = WORLD_CONFIG.surface_y;
  public miner_vx = 0;
  public miner_vy = 0;
  public miner_facing = 1;
  public miner_grounded = true;
  public miner_wall_dir: -1 | 0 | 1 = 0;
  public miner_in_water = false;
  public walk_cycle = 0;
  public swing_anim = 0;

  private coyote_timer = 0;
  private jump_buffer_timer = 0;
  private wall_coyote_timer = 0;
  private last_wall_dir: -1 | 0 | 1 = 0;
  private swing_cooldown = 0;
  private was_touching_water = false;
  private last_water_surface_y: number = WORLD_CONFIG.surface_y + WORLD_CONFIG.water_level_offset;
  private ripple_cooldown = 0;
  private bubble_cooldown = 0;

  private world: VoxelWorldManager;
  private entities: EntityManager;
  private audio: AudioManager;

  constructor(
    world: VoxelWorldManager,
    entities: EntityManager,
    audio: AudioManager
  ) {
    super();
    this.world = world;
    this.entities = entities;
    this.audio = audio;
  }

  public place_at_spawn(): void {
    this.miner_x = WORLD_CONFIG.spawn_x;
    this.miner_y = this.world.surface_profile[WORLD_CONFIG.spawn_x];
    this.miner_vx = 0;
    this.miner_vy = 0;
    this.miner_grounded = true;
    this.miner_wall_dir = 0;
    this.miner_in_water = false;
    this.was_touching_water = false;
    this.ripple_cooldown = 0;
    this.bubble_cooldown = 0;
    this.walk_cycle = 0;
    this.swing_anim = 0;
  }

  public return_to_surface(): void {
    this.place_at_spawn();
    this.audio.play_upgrade();
  }

  public step_physics(
    dt: number,
    input_x: number,
    jump_just_pressed: boolean,
    jump_held: boolean,
    unlocked_layer: number
  ): void {
    if (this.swing_anim > 0) {
      this.swing_anim = Math.max(0, this.swing_anim - dt * 5.2);
    }

    const half_w = PLAYER_CONFIG.half_w;
    const height = PLAYER_CONFIG.height;
    const max_unlocked_y =
      this.world.layers[Math.min(unlocked_layer, this.world.layers.length - 1)]
        .end_y - 2.2;

    const body_x = Math.floor(this.miner_x);
    const body_y = Math.floor(this.miner_y - 2.2);
    const feet_y = Math.floor(this.miner_y - 0.65);
    this.miner_in_water = this.world.is_water(body_x, body_y);
    const touching_water =
      this.miner_in_water || this.world.is_water(body_x, feet_y);

    if (this.ripple_cooldown > 0) this.ripple_cooldown -= dt;
    if (this.bubble_cooldown > 0) this.bubble_cooldown -= dt;

    if (touching_water) {
      const surface_y = this.world.find_water_surface_y(
        body_x,
        this.miner_in_water ? body_y : feet_y
      );
      if (surface_y !== null) {
        this.last_water_surface_y = surface_y;
      }

      if (!this.was_touching_water) {
        const impact = Math.max(
          0.4,
          Math.min(1.55, Math.abs(this.miner_vy) / 52 + Math.abs(this.miner_vx) / 70)
        );
        this.entities.spawn_water_splash(
          this.miner_x,
          this.last_water_surface_y,
          impact
        );
        this.audio.play_water_splash(impact);
        this.ripple_cooldown = 0.22;
      } else if (
        (Math.abs(this.miner_vx) > 4 || Math.abs(this.miner_vy) > 8) &&
        this.ripple_cooldown <= 0
      ) {
        const move_strength = Math.max(
          0.35,
          Math.min(0.85, (Math.abs(this.miner_vx) + Math.abs(this.miner_vy) * 0.6) / 48)
        );
        this.entities.spawn_water_ripple(
          this.miner_x,
          this.last_water_surface_y,
          move_strength
        );
        this.ripple_cooldown = 0.24;
      }

      if (this.miner_in_water && this.bubble_cooldown <= 0) {
        const active_move =
          Math.abs(this.miner_vx) > 3 || Math.abs(this.miner_vy) > 4;
        if (active_move || Math.random() < 0.35) {
          this.entities.spawn_water_bubble(
            this.miner_x + this.miner_facing * 0.6,
            this.miner_y - 3.6
          );
        }
        this.bubble_cooldown = active_move ? 0.16 : 0.42;
      }
    } else if (this.was_touching_water) {
      const exit_impact = Math.max(
        0.4,
        Math.min(1.0, Math.abs(this.miner_vy) / 56 + 0.25)
      );
      this.entities.spawn_water_splash(
        this.miner_x,
        this.last_water_surface_y,
        exit_impact
      );
      this.audio.play_water_splash(exit_impact * 0.78);
    }

    this.was_touching_water = touching_water;

    if (this.overlaps_solid(this.miner_x, this.miner_y, half_w, height)) {
      let rescued = false;
      for (let lift = 1; lift <= 5; lift++) {
        if (!this.overlaps_solid(this.miner_x, this.miner_y - lift, half_w, height)) {
          this.miner_y -= lift;
          this.miner_vy = Math.min(0, this.miner_vy);
          rescued = true;
          break;
        }
      }
      if (!rescued) {
        this.miner_vx *= 0.4;
      }
    }

    const move_speed = this.miner_in_water
      ? PLAYER_CONFIG.move_speed_water
      : PLAYER_CONFIG.move_speed_ground;
    const accel = this.miner_grounded
      ? PLAYER_CONFIG.accel_ground
      : this.miner_in_water
        ? PLAYER_CONFIG.accel_water
        : PLAYER_CONFIG.accel_air;
    const target_vx = input_x * move_speed;

    if (input_x !== 0) {
      this.miner_facing = input_x > 0 ? 1 : -1;
      const diff = target_vx - this.miner_vx;
      const max_delta = accel * dt;
      if (Math.abs(diff) <= max_delta) this.miner_vx = target_vx;
      else this.miner_vx += Math.sign(diff) * max_delta;
    } else {
      const friction = this.miner_grounded
        ? PLAYER_CONFIG.friction_ground
        : this.miner_in_water
          ? PLAYER_CONFIG.friction_water
          : PLAYER_CONFIG.friction_air;
      if (Math.abs(this.miner_vx) <= friction * dt) this.miner_vx = 0;
      else this.miner_vx -= Math.sign(this.miner_vx) * friction * dt;
    }

    if (jump_just_pressed) {
      this.jump_buffer_timer = PLAYER_CONFIG.jump_buffer_duration;
    } else if (this.jump_buffer_timer > 0) {
      this.jump_buffer_timer = Math.max(0, this.jump_buffer_timer - dt);
    }

    if (this.miner_grounded) {
      this.coyote_timer = PLAYER_CONFIG.coyote_duration;
    } else if (this.coyote_timer > 0) {
      this.coyote_timer = Math.max(0, this.coyote_timer - dt);
    }

    if (this.miner_wall_dir !== 0 && !this.miner_grounded) {
      this.wall_coyote_timer = PLAYER_CONFIG.wall_coyote_duration;
      this.last_wall_dir = this.miner_wall_dir;
    } else if (this.wall_coyote_timer > 0) {
      this.wall_coyote_timer = Math.max(0, this.wall_coyote_timer - dt);
    }

    if (this.miner_in_water) {
      if (jump_held) {
        this.miner_vy = Math.max(
          PLAYER_CONFIG.swim_max_up_vy,
          this.miner_vy - PLAYER_CONFIG.swim_up_accel * dt
        );
      }
    } else if (this.jump_buffer_timer > 0) {
      if (this.coyote_timer > 0) {
        this.miner_vy = PLAYER_CONFIG.jump_velocity;
        this.miner_grounded = false;
        this.coyote_timer = 0;
        this.jump_buffer_timer = 0;
        this.spawn_foot_dust(this.miner_x, this.miner_y, 4);
      } else if (this.wall_coyote_timer > 0 && this.last_wall_dir !== 0) {
        this.miner_vy = PLAYER_CONFIG.wall_jump_vy;
        this.miner_vx = -this.last_wall_dir * PLAYER_CONFIG.wall_jump_vx;
        this.miner_facing = -this.last_wall_dir;
        this.wall_coyote_timer = 0;
        this.jump_buffer_timer = 0;
        this.spawn_foot_dust(
          this.miner_x + this.last_wall_dir * half_w,
          this.miner_y - 2.2,
          5
        );
      }
    }

    if (
      !jump_held &&
      !this.miner_in_water &&
      this.miner_vy < PLAYER_CONFIG.short_hop_threshold
    ) {
      this.miner_vy += PLAYER_CONFIG.short_hop_gravity * dt;
    }

    const gravity = this.miner_in_water
      ? PLAYER_CONFIG.gravity_water
      : PLAYER_CONFIG.gravity_air;
    this.miner_vy += gravity * dt;

    const max_fall = this.miner_in_water
      ? PLAYER_CONFIG.max_fall_water
      : !this.miner_grounded &&
          this.miner_wall_dir !== 0 &&
          input_x === this.miner_wall_dir &&
          this.miner_vy > 0
        ? PLAYER_CONFIG.max_fall_wall_slide
        : PLAYER_CONFIG.max_fall_air;
    if (this.miner_vy > max_fall) {
      this.miner_vy = max_fall;
      if (!this.miner_in_water && this.miner_wall_dir !== 0 && Math.random() < 0.25) {
        this.entities.spawn_debris(
          this.miner_x + this.miner_wall_dir * half_w,
          this.miner_y - 2,
          195,
          180,
          148,
          false,
          0.25
        );
      }
    }

    const dx = this.miner_vx * dt;
    const h_steps = Math.max(1, Math.ceil(Math.abs(dx) / 0.45));
    const h_step = dx / h_steps;
    for (let s = 0; s < h_steps; s++) {
      const next_x = Math.max(4, Math.min(this.world.width - 5, this.miner_x + h_step));
      if (!this.overlaps_solid(next_x, this.miner_y, half_w, height)) {
        this.miner_x = next_x;
      } else {
        let stepped = false;
        const max_auto_step = this.miner_grounded
          ? PLAYER_CONFIG.auto_step_ground
          : PLAYER_CONFIG.auto_step_air;
        for (let step_up = 0.6; step_up <= max_auto_step; step_up += 0.6) {
          if (!this.overlaps_solid(next_x, this.miner_y - step_up, half_w, height)) {
            this.miner_x = next_x;
            this.miner_y -= step_up;
            stepped = true;
            break;
          }
        }
        if (!stepped) {
          this.miner_vx = 0;
          break;
        }
      }
    }

    const dy = this.miner_vy * dt;
    const v_steps = Math.max(1, Math.ceil(Math.abs(dy) / 0.45));
    const v_step = dy / v_steps;
    let landed = false;

    for (let s = 0; s < v_steps; s++) {
      const next_y = Math.max(6, Math.min(max_unlocked_y, this.miner_y + v_step));
      if (!this.overlaps_solid(this.miner_x, next_y, half_w, height)) {
        this.miner_y = next_y;
      } else {
        if (v_step > 0) {
          landed = true;
          if (this.miner_vy > 58) {
            this.spawn_foot_dust(this.miner_x, this.miner_y, 5);
          }
        }
        this.miner_vy = 0;
        break;
      }
    }

    this.miner_grounded =
      landed ||
      this.miner_y >= max_unlocked_y - 0.05 ||
      this.overlaps_solid(this.miner_x, this.miner_y + 0.35, half_w * 0.92, height);

    const touch_left = this.overlaps_solid(
      this.miner_x - 0.55,
      this.miner_y - 0.5,
      half_w,
      height - 1.0
    );
    const touch_right = this.overlaps_solid(
      this.miner_x + 0.55,
      this.miner_y - 0.5,
      half_w,
      height - 1.0
    );
    if (touch_left && !touch_right) this.miner_wall_dir = -1;
    else if (touch_right && !touch_left) this.miner_wall_dir = 1;
    else if (touch_left && touch_right) this.miner_wall_dir = input_x >= 0 ? 1 : -1;
    else this.miner_wall_dir = 0;

    if (this.miner_grounded && Math.abs(this.miner_vx) > 2) {
      this.walk_cycle += dt * Math.abs(this.miner_vx) * 0.45;
    } else if (this.miner_grounded) {
      this.walk_cycle = 0;
    }
  }

  public step_mining(
    dt: number,
    pointer_down: boolean,
    world_x: number,
    world_y: number,
    progress: PlayerProgress
  ): void {
    this.swing_cooldown = Math.max(0, this.swing_cooldown - dt);
    if (
      !pointer_down ||
      (progress.active_tool !== "pickaxe" && progress.active_tool !== "shovel")
    ) {
      return;
    }

    const body_x = this.miner_x;
    const body_y = this.miner_y - PLAYER_CONFIG.torso_offset_y;
    const dx = world_x - body_x;
    const dy = world_y - body_y;
    const dist = Math.hypot(dx, dy);
    if (Math.abs(dx) > 0.5) this.miner_facing = dx >= 0 ? 1 : -1;

    if (this.swing_cooldown <= 0) {
      const max_reach = PLAYER_CONFIG.max_reach;
      const strike_x = dist > max_reach ? body_x + (dx / dist) * max_reach : world_x;
      const strike_y = dist > max_reach ? body_y + (dy / dist) * max_reach : world_y;

      this.world.mine_at(strike_x, strike_y, progress);
      this.swing_anim = 1.0;
      this.swing_cooldown = get_swing_interval(progress.upgrades.swing_speed);
    }
  }

  public place_reach_torch(
    world_x: number,
    world_y: number,
    progress: PlayerProgress
  ): boolean {
    const bx = this.miner_x;
    const by = this.miner_y - PLAYER_CONFIG.torso_offset_y;
    const dx = world_x - bx;
    const dy = world_y - by;
    const d = Math.hypot(dx, dy);
    const max_reach = PLAYER_CONFIG.max_reach;
    const tx = d > max_reach ? bx + (dx / d) * max_reach : world_x;
    const ty = d > max_reach ? by + (dy / d) * max_reach : world_y;
    return this.entities.place_torch(tx, ty, progress);
  }

  private overlaps_solid(
    cx: number,
    feet_y: number,
    half_w: number,
    height: number
  ): boolean {
    const x0 = Math.floor(cx - half_w);
    const x1 = Math.floor(cx + half_w);
    const y0 = Math.floor(feet_y - height);
    const y1 = Math.floor(feet_y - 0.08);

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (this.world.is_solid(x, y)) return true;
      }
    }
    return false;
  }

  private spawn_foot_dust(x: number, y: number, count: number): void {
    for (let k = 0; k < count; k++) {
      this.entities.spawn_debris(
        x + (Math.random() - 0.5) * 2.5,
        y - 0.4,
        210,
        192,
        146,
        false,
        0.38
      );
    }
  }
}
