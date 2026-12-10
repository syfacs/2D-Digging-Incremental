import { ECONOMY_CONFIG, get_dig_radius, get_lantern_radius, get_pick_power } from "../Configs/Economy";
import { RENDERER_CONFIG } from "../Configs/Renderer";
import { WORLD_CONFIG } from "../Configs/World";
import { BaseManager } from "../Core/BaseManager";
import { fbm, hash2, smooth_noise } from "../Core/Noise";
import {
  AutoDiggerEntity,
  DynamiteEntity,
  LayerDef,
  MaterialId,
  PlayerProgress,
  SoundClass,
  TorchEntity,
} from "../Core/Types";
import { build_layers, get_world_height } from "../Data/Layer";
import { MATERIALS } from "../Data/Material";
import { AudioManager } from "./AudioManager";

export interface WorldCallbacks {
  on_spawn_debris: (
    x: number,
    y: number,
    r: number,
    g: number,
    b: number,
    is_spark?: boolean,
    velocity_boost?: number
  ) => void;
  on_add_floating_text: (
    x: number,
    y: number,
    text: string,
    subtext: string | undefined,
    color: string
  ) => void;
  on_spawn_treasures_in_range: (min_y: number, max_y: number) => void;
  on_check_treasures_near: (
    cx: number,
    cy: number,
    radius: number,
    touched_ids: Set<number>
  ) => void;
  on_check_treasures_in_y_range: (min_y: number, max_y: number) => void;
  has_seal_locked_notice: () => boolean;
}

export class VoxelWorldManager extends BaseManager {
  public readonly width = WORLD_CONFIG.world_width;
  public height: number;
  public layer_length_meters: number;
  public layers: LayerDef[];

  public mat!: Uint8Array;
  public hp!: Uint16Array;
  public max_hp!: Uint16Array;
  public color_var!: Uint8Array;
  public treasure_grid!: Int32Array;
  public light_map!: Uint8Array;
  public surface_profile!: Int16Array;

  public readonly oasis_end_x = WORLD_CONFIG.oasis_end_x;
  public camera_shake = 0;
  public tick_count = 0;
  public readonly seed: number;

  private water_step_accum = 0;
  private generated_to_y = 0;
  private treasure_generated_to_y = 0;
  private audio: AudioManager;
  private callbacks!: WorldCallbacks;

  constructor(
    audio: AudioManager,
    seed: number = WORLD_CONFIG.default_seed,
    layer_length_meters: number = WORLD_CONFIG.default_layer_length_meters
  ) {
    super();
    this.audio = audio;
    this.seed = seed;
    this.layer_length_meters = layer_length_meters;
    this.layers = build_layers(layer_length_meters);
    this.height = get_world_height(layer_length_meters);
    this.allocate_grids();
  }

  public bind_callbacks(callbacks: WorldCallbacks): void {
    this.callbacks = callbacks;
  }

  private allocate_grids(): void {
    const total = this.width * this.height;
    this.mat = new Uint8Array(total);
    this.hp = new Uint16Array(total);
    this.max_hp = new Uint16Array(total);
    this.color_var = new Uint8Array(total);
    this.treasure_grid = new Int32Array(total);
    this.light_map = new Uint8Array(total);
    this.surface_profile = new Int16Array(this.width);
  }

  public configure_layer_length(
    layer_length_meters: number,
    unlocked_layer: number
  ): void {
    this.layer_length_meters = layer_length_meters;
    this.layers = build_layers(layer_length_meters);
    this.height = get_world_height(layer_length_meters);
    this.allocate_grids();
    this.generate(unlocked_layer);
  }

  public idx(x: number, y: number): number {
    return y * this.width + x;
  }

  public in_bounds(x: number, y: number): boolean {
    return x >= 0 && x < this.width && y >= 0 && y < this.height;
  }

  public is_solid(x: number, y: number): boolean {
    if (!this.in_bounds(x, y)) return true;
    const m = this.mat[this.idx(x, y)] as MaterialId;
    return m !== MaterialId.AIR && m !== MaterialId.WATER;
  }

  public is_water(x: number, y: number): boolean {
    if (!this.in_bounds(x, y)) return false;
    return this.mat[this.idx(x, y)] === MaterialId.WATER;
  }

  public find_water_surface_y(x: number, start_y: number): number | null {
    const gx = Math.max(0, Math.min(this.width - 1, Math.floor(x)));
    const gy = Math.max(1, Math.min(this.height - 1, Math.floor(start_y)));
    let scan_y = gy;
    if (!this.is_water(gx, scan_y)) {
      for (let dy = 1; dy <= 5; dy++) {
        if (this.is_water(gx, gy + dy)) {
          scan_y = gy + dy;
          break;
        }
      }
      if (!this.is_water(gx, scan_y)) return null;
    }
    while (scan_y > 1 && this.is_water(gx, scan_y - 1)) {
      scan_y--;
    }
    return scan_y;
  }

  public get_layer_at_y(y: number): LayerDef {
    for (let i = this.layers.length - 1; i >= 0; i--) {
      if (y >= this.layers[i].start_y) return this.layers[i];
    }
    return this.layers[0];
  }

  public get_seal_layer_at_y(y: number): number {
    for (let i = 1; i < this.layers.length; i++) {
      const sy = this.layers[i].start_y;
      if (y >= sy - 2 && y <= sy + 2) {
        return i;
      }
    }
    return -1;
  }

  public get_depth_meters(y: number): number {
    return Math.max(
      0,
      Math.round((y - WORLD_CONFIG.surface_y) * WORLD_CONFIG.meters_per_voxel)
    );
  }

  public get_nearest_locked_seal(
    view_center_y: number,
    miner_y: number,
    unlocked_layer: number
  ): number | null {
    const next_layer = unlocked_layer + 1;
    if (next_layer >= this.layers.length) return null;
    const seal_y = this.layers[next_layer].start_y;
    if (Math.abs(view_center_y - seal_y) < 42 || Math.abs(miner_y - seal_y) < 34) {
      return next_layer;
    }
    return null;
  }

  public set_cell(x: number, y: number, id: MaterialId, c_var?: number): void {
    const i = this.idx(x, y);
    const def = MATERIALS[id];
    this.mat[i] = id;
    this.hp[i] = def.hardness;
    this.max_hp[i] = def.hardness;
    if (c_var !== undefined) {
      this.color_var[i] = c_var % def.colors.length;
    } else {
      this.color_var[i] = Math.floor(Math.random() * def.colors.length);
    }
  }

  public generate(unlocked_layer: number): void {
    this.mat.fill(MaterialId.AIR);
    this.hp.fill(0);
    this.max_hp.fill(0);
    this.treasure_grid.fill(-1);
    this.light_map.fill(0);
    this.generated_to_y = 0;
    this.treasure_generated_to_y = WORLD_CONFIG.surface_y + 6;

    const s = this.seed;
    const water_level = WORLD_CONFIG.surface_y + WORLD_CONFIG.water_level_offset;

    for (let x = 0; x < this.width; x++) {
      let sy = WORLD_CONFIG.surface_y;
      if (x < this.oasis_end_x) {
        const t = x / this.oasis_end_x;
        const basin = Math.sin(t * Math.PI) * 16;
        const shore_slope = t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1;
        sy = Math.round(
          WORLD_CONFIG.surface_y +
            4 +
            basin * shore_slope +
            (smooth_noise(x * 0.14, 1, s) - 0.5) * 3
        );
      } else {
        const ridge = Math.sin((x - this.oasis_end_x) * 0.036) * 2.4;
        const hill = (smooth_noise(x * 0.065, 2, s) - 0.5) * 3.8;
        sy = Math.round(WORLD_CONFIG.surface_y - 1 + ridge + hill);
      }
      this.surface_profile[x] = sy;

      if (x < this.oasis_end_x) {
        for (let y = water_level; y < sy; y++) {
          const i = this.idx(x, y);
          this.mat[i] = MaterialId.WATER;
        }
      }
    }

    this.ensure_generated_up_to_y(
      WORLD_CONFIG.surface_y + WORLD_CONFIG.lazy_gen_band_rows,
      unlocked_layer
    );
  }

  public ensure_generated_up_to_y(
    target_y: number,
    unlocked_layer: number
  ): void {
    const clamped_target = Math.min(this.height - 1, Math.ceil(target_y));
    if (clamped_target < this.generated_to_y) return;

    const start_y = this.generated_to_y;
    const end_y = Math.min(
      this.height - 1,
      Math.max(clamped_target, start_y + WORLD_CONFIG.lazy_gen_band_rows)
    );
    const s = this.seed;

    for (let y = start_y; y <= end_y; y++) {
      const layer = this.get_layer_at_y(y);
      const is_bottom_bedrock = y >= this.height - WORLD_CONFIG.bottom_bedrock_rows;

      for (let x = 0; x < this.width; x++) {
        if (y < this.surface_profile[x]) continue;

        const i = this.idx(x, y);
        const c_var = Math.floor(hash2(x, y, s + 99) * 5);
        this.color_var[i] = c_var;

        if (is_bottom_bedrock) {
          this.set_cell(x, y, MaterialId.SEAL_BEDROCK, c_var);
          continue;
        }

        const seal_layer_idx = this.get_seal_layer_at_y(y);
        if (seal_layer_idx !== -1 && seal_layer_idx > unlocked_layer) {
          this.set_cell(x, y, MaterialId.SEAL_BEDROCK, c_var);
          continue;
        }

        const depth_from_surface = y - this.surface_profile[x];
        if (
          depth_from_surface === 0 &&
          x >= this.oasis_end_x + 2 &&
          x < this.width - 4
        ) {
          const turf_noise = smooth_noise(x * 0.18, 7, s);
          if (turf_noise > 0.52 && x < this.oasis_end_x + 180) {
            this.set_cell(x, y, MaterialId.OASIS_GRASS, c_var);
            continue;
          }
        }
        if (depth_from_surface < 7) {
          this.set_cell(x, y, MaterialId.SAND, c_var);
          continue;
        }

        const near_seal =
          seal_layer_idx !== -1 ||
          this.get_seal_layer_at_y(y + 4) !== -1 ||
          this.get_seal_layer_at_y(y - 4) !== -1;
        if (!near_seal && depth_from_surface > 14 && x > 6 && x < this.width - 6) {
          const cave_n = fbm(x * 0.055, y * 0.065, s + 313);
          if (cave_n > 1 - layer.cave_frequency * 0.62) {
            this.mat[i] = MaterialId.AIR;
            continue;
          }
        }

        const vein_noise = fbm(x * 0.065, y * 0.095, s + layer.index * 71);
        const detail_noise = smooth_noise(x * 0.16, y * 0.16, s + 501);
        const combined = Math.max(
          0,
          Math.min(0.999, vein_noise * 0.78 + detail_noise * 0.22)
        );

        const chosen_mat = this.pick_weighted_material(layer, combined);
        this.set_cell(x, y, chosen_mat, c_var);
      }
    }

    this.generated_to_y = end_y + 1;

    const band_start = this.treasure_generated_to_y;
    const band_end =
      this.generated_to_y >= this.height ? this.height - 8 : this.generated_to_y - 10;
    if (band_end > band_start && this.callbacks) {
      this.callbacks.on_spawn_treasures_in_range(band_start, band_end);
      this.treasure_generated_to_y = band_end;
    }
  }

  private pick_weighted_material(layer: LayerDef, t: number): MaterialId {
    const total = layer.primary_materials.reduce((acc, m) => acc + m.weight, 0);
    let cursor = t * total;
    for (const entry of layer.primary_materials) {
      cursor -= entry.weight;
      if (cursor <= 0) return entry.id;
    }
    return layer.primary_materials[0].id;
  }

  public unlock_layer_seal(layer_index: number, miner_x: number): void {
    if (layer_index < 1 || layer_index >= this.layers.length) return;
    const sy = this.layers[layer_index].start_y;
    const rune_col = this.layers[layer_index].seal_rune_color;

    this.ensure_generated_up_to_y(sy + 80, layer_index);

    for (let y = sy - 2; y <= sy + 2; y++) {
      for (let x = 0; x < this.width; x++) {
        const i = this.idx(x, y);
        if (this.mat[i] === MaterialId.SEAL_BEDROCK) {
          this.mat[i] = MaterialId.AIR;
          this.hp[i] = 0;
          if (Math.random() < 0.25) {
            this.callbacks?.on_spawn_debris(
              x,
              y,
              rune_col[0],
              rune_col[1],
              rune_col[2],
              true,
              1.8
            );
          } else if (Math.random() < 0.2) {
            this.callbacks?.on_spawn_debris(x, y, 76, 68, 92, false, 1.4);
          }
        }
      }
    }

    this.camera_shake = Math.max(this.camera_shake, 8);
    this.audio.play_seal_unlock();
    this.callbacks?.on_add_floating_text(
      miner_x,
      sy - 6,
      `${this.layers[layer_index].name} Unlocked!`,
      "Deeper valuables await",
      "#fde047"
    );
  }

  public mine_at(
    cx: number,
    cy: number,
    progress: PlayerProgress,
    options?: {
      radius_override?: number;
      damage_override?: number;
      is_explosion?: boolean;
      is_drone?: boolean;
      tool_override?: "pickaxe" | "shovel";
    }
  ): { broken_count: number; hit_seal_layer: number | null } {
    const tool =
      options?.tool_override ??
      (progress.active_tool === "shovel" ? "shovel" : "pickaxe");
    const base_radius =
      options?.radius_override ??
      get_dig_radius(progress.upgrades.dig_radius) *
        (tool === "shovel" ? ECONOMY_CONFIG.shovel_radius_mult : 1.0);
    const base_damage =
      options?.damage_override ?? get_pick_power(progress.upgrades.pick_power);

    const r_ceil = Math.ceil(base_radius) + 1;
    const touched_treasure_ids = new Set<number>();
    let broken_count = 0;
    let damaged_count = 0;
    let hit_seal_layer: number | null = null;
    const sound_votes: Partial<Record<SoundClass, number>> = {};

    for (let dy = -r_ceil; dy <= r_ceil; dy++) {
      for (let dx = -r_ceil; dx <= r_ceil; dx++) {
        const dist = Math.hypot(dx, dy);
        const jitter =
          (hash2(Math.floor(cx + dx), Math.floor(cy + dy), 19) - 0.5) * 0.9;
        if (dist > base_radius + jitter) continue;

        const x = Math.floor(cx + dx);
        const y = Math.floor(cy + dy);
        if (!this.in_bounds(x, y)) continue;
        if (
          x < 2 ||
          x >= this.width - 2 ||
          y >= this.height - WORLD_CONFIG.bottom_bedrock_rows
        ) {
          continue;
        }

        const i = this.idx(x, y);
        const m_id = this.mat[i] as MaterialId;
        if (m_id === MaterialId.AIR || m_id === MaterialId.WATER) continue;

        if (m_id === MaterialId.SEAL_BEDROCK) {
          const sl = this.get_seal_layer_at_y(y);
          if (sl !== -1 && sl > progress.unlocked_layer) {
            hit_seal_layer = sl;
            sound_votes.seal = (sound_votes.seal ?? 0) + 1;
          }
          continue;
        }

        const def = MATERIALS[m_id];
        const tool_mult = options?.is_explosion
          ? ECONOMY_CONFIG.explosion_tool_mult
          : tool === "shovel"
            ? def.shovel_mult
            : def.pick_mult;

        const falloff = Math.max(0.4, 1.08 - (dist / (base_radius + 1)) * 0.65);
        const dmg = Math.max(1, Math.round(base_damage * tool_mult * falloff));

        sound_votes[def.sound_class] = (sound_votes[def.sound_class] ?? 0) + 1;
        damaged_count++;

        const t_idx = this.treasure_grid[i];
        if (t_idx !== -1) {
          touched_treasure_ids.add(t_idx);
        }

        if (this.hp[i] <= dmg) {
          const col = def.colors[this.color_var[i] % def.colors.length];
          this.mat[i] = MaterialId.AIR;
          this.hp[i] = 0;
          broken_count++;

          const spawn_chance = options?.is_explosion
            ? 0.35
            : broken_count < 18
              ? 0.65
              : 0.28;
          if (Math.random() < spawn_chance) {
            const boost = options?.is_explosion ? 2.4 : 1.0;
            this.callbacks?.on_spawn_debris(x, y, col[0], col[1], col[2], false, boost);
          }
        } else {
          this.hp[i] -= dmg;
          if (def.physics === "solid_hard" && Math.random() < 0.16) {
            this.callbacks?.on_spawn_debris(x, y, 255, 224, 128, true, 1.3);
          } else if (def.physics === "crumble_soft" && Math.random() < 0.18) {
            const col = def.colors[this.color_var[i] % def.colors.length];
            this.callbacks?.on_spawn_debris(x, y, col[0], col[1], col[2], false, 0.75);
          }
        }
      }
    }

    this.callbacks?.on_check_treasures_near(cx, cy, base_radius, touched_treasure_ids);

    if (broken_count > 0) {
      progress.total_voxels_mined += broken_count;
      if (!options?.is_drone) {
        this.camera_shake = Math.max(
          this.camera_shake,
          Math.min(3.5, 0.6 + broken_count * 0.04)
        );
      }
    }

    if (damaged_count > 0 && !options?.is_explosion) {
      let best_class: SoundClass = "sand";
      let best_votes = 0;
      for (const [cls, votes] of Object.entries(sound_votes)) {
        if ((votes ?? 0) > best_votes) {
          best_votes = votes ?? 0;
          best_class = cls as SoundClass;
        }
      }
      this.audio.play_block_crumble(best_class, broken_count, !!options?.is_drone);
    }

    if (
      hit_seal_layer !== null &&
      !options?.is_drone &&
      !options?.is_explosion &&
      this.callbacks &&
      !this.callbacks.has_seal_locked_notice()
    ) {
      const layer_def = this.layers[hit_seal_layer];
      this.callbacks.on_add_floating_text(
        cx,
        cy - 5,
        `Seal Locked · ${layer_def.name}`,
        `Unlock for ${layer_def.unlock_cost.toLocaleString()}g in Layers`,
        "#fbbf24"
      );
    }

    return { broken_count, hit_seal_layer };
  }

  public step_cellular_physics(view_min_y: number, view_max_y: number): void {
    const min_y = Math.max(WORLD_CONFIG.surface_y - 2, Math.floor(view_min_y) - 28);
    const max_y = Math.min(this.height - 8, Math.ceil(view_max_y) + 32);
    const left_to_right = this.tick_count % 2 === 0;

    this.water_step_accum += WORLD_CONFIG.water_step_rate;
    const step_water = this.water_step_accum >= 1;
    if (step_water) {
      this.water_step_accum -= 1;
    }

    let sand_moved = 0;
    let gravel_moved = 0;
    let water_flow_active = 0;

    for (let y = max_y; y >= min_y; y--) {
      const start_x = left_to_right ? 1 : this.width - 2;
      const end_x = left_to_right ? this.width - 1 : 0;
      const step_x = left_to_right ? 1 : -1;

      for (let x = start_x; x !== end_x; x += step_x) {
        const i = this.idx(x, y);
        const m_id = this.mat[i] as MaterialId;
        if (m_id === MaterialId.AIR || m_id === MaterialId.SEAL_BEDROCK) continue;

        const below_idx = i + this.width;
        const below_mat = this.mat[below_idx] as MaterialId;

        if (m_id === MaterialId.WATER) {
          if (!step_water) continue;

          if (below_mat === MaterialId.AIR) {
            this.swap_cells(i, below_idx);
            water_flow_active++;
            continue;
          }

          const dir = ((x + y + this.tick_count) & 1) === 0 ? -1 : 1;
          const nx1 = x + dir;
          if (nx1 >= 1 && nx1 < this.width - 1) {
            const d1 = this.idx(nx1, y + 1);
            if (this.mat[d1] === MaterialId.AIR && !this.is_solid(nx1, y)) {
              this.swap_cells(i, d1);
              water_flow_active++;
              continue;
            }
          }
          const nx2 = x - dir;
          if (nx2 >= 1 && nx2 < this.width - 1) {
            const d2 = this.idx(nx2, y + 1);
            if (this.mat[d2] === MaterialId.AIR && !this.is_solid(nx2, y)) {
              this.swap_cells(i, d2);
              water_flow_active++;
              continue;
            }
          }

          const has_water_above =
            y > 0 && this.mat[i - this.width] === MaterialId.WATER;
          let flowed = false;
          for (const spread_dir of [dir, -dir]) {
            let target_idx = -1;
            let target_dist = 0;
            let leads_to_drop = false;
            for (let dist = 1; dist <= 4; dist++) {
              const sx = x + spread_dir * dist;
              if (sx < 1 || sx >= this.width - 1) break;
              const si = this.idx(sx, y);
              const sm = this.mat[si] as MaterialId;
              if (sm === MaterialId.AIR) {
                target_idx = si;
                target_dist = dist;
                if (this.mat[si + this.width] === MaterialId.AIR) {
                  leads_to_drop = true;
                  break;
                }
              } else if (sm !== MaterialId.WATER) {
                break;
              }
            }
            if (target_idx !== -1) {
              if (leads_to_drop || has_water_above) {
                this.swap_cells(i, target_idx);
                water_flow_active++;
                flowed = true;
                break;
              } else if (target_dist === 1 && Math.random() < 0.16) {
                this.swap_cells(i, target_idx);
                flowed = true;
                break;
              }
            }
          }
          if (flowed) continue;
          continue;
        }

        const def = MATERIALS[m_id];
        if (
          def.physics === "solid_hard" ||
          def.physics === "none" ||
          def.physics === "seal"
        ) {
          continue;
        }

        if (this.treasure_grid[i] !== -1) continue;

        if (def.physics === "granular_fast" || def.physics === "granular_clump") {
          if (
            below_mat === MaterialId.AIR ||
            (below_mat === MaterialId.WATER && Math.random() < 0.72)
          ) {
            this.swap_cells(i, below_idx);
            if (def.physics === "granular_fast") sand_moved++;
            else gravel_moved++;
            continue;
          }

          const slide_prob = def.physics === "granular_fast" ? 0.88 : 0.42;
          if (Math.random() < slide_prob) {
            const dir = ((x + y + this.tick_count) & 1) === 0 ? -1 : 1;
            const d1 = this.idx(x + dir, y + 1);
            const s1 = this.idx(x + dir, y);
            const can_enter_1 =
              (this.mat[d1] === MaterialId.AIR || this.mat[d1] === MaterialId.WATER) &&
              (this.mat[s1] === MaterialId.AIR || this.mat[s1] === MaterialId.WATER);
            if (can_enter_1) {
              this.swap_cells(i, d1);
              if (def.physics === "granular_fast") sand_moved++;
              else gravel_moved++;
              continue;
            }
            const d2 = this.idx(x - dir, y + 1);
            const s2 = this.idx(x - dir, y);
            const can_enter_2 =
              (this.mat[d2] === MaterialId.AIR || this.mat[d2] === MaterialId.WATER) &&
              (this.mat[s2] === MaterialId.AIR || this.mat[s2] === MaterialId.WATER);
            if (can_enter_2) {
              this.swap_cells(i, d2);
              if (def.physics === "granular_fast") sand_moved++;
              else gravel_moved++;
              continue;
            }
          }
        } else if (def.physics === "crumble_soft") {
          if (below_mat === MaterialId.AIR) {
            const left_air = this.mat[i - 1] === MaterialId.AIR ? 1 : 0;
            const right_air = this.mat[i + 1] === MaterialId.AIR ? 1 : 0;
            const top_air = this.mat[i - this.width] === MaterialId.AIR ? 1 : 0;
            const air_neighbors = left_air + right_air + top_air;
            const is_damaged = this.hp[i] < this.max_hp[i] * 0.72;

            if (air_neighbors >= 2 && Math.random() < 0.24) {
              const col = def.colors[this.color_var[i] % def.colors.length];
              this.mat[i] = MaterialId.AIR;
              this.hp[i] = 0;
              this.callbacks?.on_spawn_debris(x, y, col[0], col[1], col[2], false, 0.5);
            } else if (is_damaged && Math.random() < 0.08) {
              this.swap_cells(i, below_idx);
            }
          }
        }
      }
    }

    if (step_water && water_flow_active >= 6) {
      this.audio.play_water_flow(water_flow_active);
    }

    if (sand_moved + gravel_moved > 5) {
      this.audio.play_avalanche_trickle(
        sand_moved + gravel_moved,
        gravel_moved > sand_moved
      );
      if (this.tick_count % 6 === 0) {
        this.callbacks?.on_check_treasures_in_y_range(min_y, max_y);
      }
    }
  }

  private swap_cells(a: number, b: number): void {
    const tmp_m = this.mat[b];
    const tmp_h = this.hp[b];
    const tmp_mh = this.max_hp[b];
    const tmp_c = this.color_var[b];

    this.mat[b] = this.mat[a];
    this.hp[b] = this.hp[a];
    this.max_hp[b] = this.max_hp[a];
    this.color_var[b] = this.color_var[a];

    this.mat[a] = tmp_m;
    this.hp[a] = tmp_h;
    this.max_hp[a] = tmp_mh;
    this.color_var[a] = tmp_c;
  }

  public update_lighting(
    view_min_y: number,
    view_max_y: number,
    progress: PlayerProgress,
    miner_x: number,
    miner_y: number,
    torches: TorchEntity[],
    drones: AutoDiggerEntity[],
    dynamites: DynamiteEntity[]
  ): void {
    const min_y = Math.max(0, Math.floor(view_min_y) - 10);
    const max_y = Math.min(this.height - 1, Math.ceil(view_max_y) + 12);
    const w = this.width;

    for (let y = min_y; y <= max_y; y++) {
      const layer = this.get_layer_at_y(y);
      const ambient = layer.ambient_glow;
      const row_off = y * w;
      for (let x = 0; x < w; x++) {
        const i = row_off + x;
        const m_id = this.mat[i] as MaterialId;

        if (y <= this.surface_profile[x] + 1) {
          this.light_map[i] = 255;
        } else if (m_id === MaterialId.AIR) {
          const sky_decay = Math.max(
            Math.min(34, ambient + 16),
            245 - (y - this.surface_profile[x]) * 3.4
          );
          this.light_map[i] = Math.min(255, Math.floor(sky_decay));
        } else {
          const em = MATERIALS[m_id].emissive;
          this.light_map[i] = Math.min(255, em);
        }
      }
    }

    const lantern_r = get_lantern_radius(progress.upgrades.lantern);
    const flicker = Math.sin(this.tick_count * 0.17) * 0.8;
    this.inject_light(miner_x, miner_y - 2.6, lantern_r + flicker, 255, min_y, max_y);

    for (const t of torches) {
      if (t.y + 30 < min_y || t.y - 30 > max_y) continue;
      const tf = Math.sin(this.tick_count * 0.21 + t.phase) * 1.2;
      this.inject_light(
        t.x,
        t.y,
        RENDERER_CONFIG.torch_light_radius + tf,
        RENDERER_CONFIG.torch_light_intensity,
        min_y,
        max_y
      );
    }

    for (const d of drones) {
      if (d.y + 18 < min_y || d.y - 18 > max_y) continue;
      this.inject_light(
        d.x,
        d.y,
        RENDERER_CONFIG.drone_light_radius,
        RENDERER_CONFIG.drone_light_intensity,
        min_y,
        max_y
      );
    }

    for (const dyn of dynamites) {
      this.inject_light(
        dyn.x,
        dyn.y,
        RENDERER_CONFIG.dynamite_light_radius,
        RENDERER_CONFIG.dynamite_light_intensity,
        min_y,
        max_y
      );
    }

    const solid_atten = RENDERER_CONFIG.solid_light_atten;
    const air_atten = RENDERER_CONFIG.air_light_atten;

    for (let y = min_y + 1; y <= max_y; y++) {
      const row_off = y * w;
      for (let x = 1; x < w - 1; x++) {
        const i = row_off + x;
        const atten =
          this.mat[i] === MaterialId.AIR || this.mat[i] === MaterialId.WATER
            ? air_atten
            : solid_atten;
        const from_up = this.light_map[i - w] - atten;
        const from_left = this.light_map[i - 1] - atten;
        const best = from_up > from_left ? from_up : from_left;
        if (best > this.light_map[i]) this.light_map[i] = best;
      }
    }

    for (let y = max_y - 1; y >= min_y; y--) {
      const row_off = y * w;
      for (let x = w - 2; x >= 1; x--) {
        const i = row_off + x;
        const atten =
          this.mat[i] === MaterialId.AIR || this.mat[i] === MaterialId.WATER
            ? air_atten
            : solid_atten;
        const from_down = this.light_map[i + w] - atten;
        const from_right = this.light_map[i + 1] - atten;
        const best = from_down > from_right ? from_down : from_right;
        if (best > this.light_map[i]) this.light_map[i] = best;
      }
    }
  }

  private inject_light(
    cx: number,
    cy: number,
    radius: number,
    intensity: number,
    min_y: number,
    max_y: number
  ): void {
    const r = Math.ceil(radius);
    const x0 = Math.max(0, Math.floor(cx) - r);
    const x1 = Math.min(this.width - 1, Math.ceil(cx) + r);
    const y0 = Math.max(min_y, Math.floor(cy) - r);
    const y1 = Math.min(max_y, Math.ceil(cy) + r);
    const r_sq = radius * radius;

    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      const dy_sq = dy * dy;
      const row_off = y * this.width;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const d_sq = dx * dx + dy_sq;
        if (d_sq >= r_sq) continue;
        const falloff = 1 - Math.sqrt(d_sq) / radius;
        const val = Math.floor(intensity * Math.pow(falloff, 0.85));
        const i = row_off + x;
        if (val > this.light_map[i]) this.light_map[i] = val;
      }
    }
  }
}
