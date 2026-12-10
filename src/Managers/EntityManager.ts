import {
  get_drone_power,
  get_magnet_radius,
  get_pick_power,
  get_satchel_capacity,
  get_seismic_interval,
  get_sell_multiplier,
} from "../Configs/Economy";
import { PLAYER_CONFIG } from "../Configs/Player";
import { RENDERER_CONFIG } from "../Configs/Renderer";
import { WORLD_CONFIG } from "../Configs/World";
import { BaseManager } from "../Core/BaseManager";
import { hex_to_rgb } from "../Core/Format";
import { hash2 } from "../Core/Noise";
import {
  AutoDiggerEntity,
  DebrisParticle,
  DynamiteEntity,
  EmbeddedTreasure,
  FloatingText,
  MaterialId,
  PalmTreeProp,
  PlayerProgress,
  SeismicBeamFx,
  SurfaceFloraProp,
  TorchEntity,
  TraderCampProp,
  TreasureDef,
  WaterDroplet,
  WaterRipple,
} from "../Core/Types";
import { RARITIES } from "../Data/Rarity";
import { TREASURES, TREASURE_BY_ID } from "../Data/Treasure";
import { AudioManager } from "./AudioManager";
import { VoxelWorldManager } from "./VoxelWorldManager";

export class EntityManager extends BaseManager {
  public treasures: EmbeddedTreasure[] = [];
  public particles: DebrisParticle[] = [];
  public floating_texts: FloatingText[] = [];
  public torches: TorchEntity[] = [];
  public dynamites: DynamiteEntity[] = [];
  public drones: AutoDiggerEntity[] = [];
  public seismic_beams: SeismicBeamFx[] = [];
  public water_ripples: WaterRipple[] = [];
  public water_droplets: WaterDroplet[] = [];
  public palms: PalmTreeProp[] = [];
  public flora: SurfaceFloraProp[] = [];
  public camp: TraderCampProp = {
    x: WORLD_CONFIG.camp_x,
    y: WORLD_CONFIG.surface_y,
    start_y: WORLD_CONFIG.surface_y,
    vy: 0,
    tilt: 0,
    tilt_vel: 0,
    falling: false,
    collapsed: false,
  };
  public seismic_timer = 0;

  private next_text_id = 1;
  private next_dynamite_id = 1;
  private next_treasure_uid = 1;
  private full_notice_cooldown = 0;

  private world: VoxelWorldManager;
  private audio: AudioManager;

  constructor(world: VoxelWorldManager, audio: AudioManager) {
    super();
    this.world = world;
    this.audio = audio;
  }

  public clear_for_world_reset(): void {
    this.treasures = [];
    this.particles = [];
    this.floating_texts = [];
    this.torches = [];
    this.dynamites = [];
    this.seismic_beams = [];
    this.water_ripples = [];
    this.water_droplets = [];
    this.palms = [];
    this.flora = [];
    this.next_treasure_uid = 1;
    this.seismic_timer = 0;
  }

  public populate_surface_and_starters(): void {
    const s = this.world.seed;
    const water_level = WORLD_CONFIG.surface_y + WORLD_CONFIG.water_level_offset;

    const camp_x = WORLD_CONFIG.camp_x;
    const camp_y = this.world.surface_profile[camp_x];
    this.camp = {
      x: camp_x,
      y: camp_y,
      start_y: camp_y,
      vy: 0,
      tilt: 0,
      tilt_vel: 0,
      falling: false,
      collapsed: false,
    };

    WORLD_CONFIG.palm_positions.forEach((px, idx) => {
      if (px < this.world.width - 6) {
        const py = this.world.surface_profile[px];
        this.palms.push({
          x: px,
          base_y: py,
          fall_y: py,
          vy: 0,
          height: 26 + (idx % 3) * 4,
          curve: idx % 2 === 0 ? 1.4 : -1.2,
          frond_seed: idx * 19 + 5,
          falling: false,
          fall_angle: 0,
          fall_angular_vel: 0,
          fall_dir: idx % 2 === 0 ? 1 : -1,
        });
      }
    });

    for (
      let x = 10;
      x < this.world.oasis_end_x - 4;
      x += 7 + Math.floor(hash2(x, 3, s) * 8)
    ) {
      const sy = this.world.surface_profile[x];
      if (sy - water_level >= 4) {
        this.flora.push({
          x,
          y: sy,
          kind: hash2(x, 8, s) > 0.35 ? "cattail" : "reed",
          height: sy - water_level + 7 + Math.floor(hash2(x, 9, s) * 5),
          falling: false,
          vy: 0,
          rot: 0,
          rot_vel: 0,
          fall_age: 0,
        });
      }
    }

    WORLD_CONFIG.bush_positions.forEach((bx, idx) => {
      if (bx < this.world.width - 4) {
        this.flora.push({
          x: bx,
          y: this.world.surface_profile[bx],
          kind: idx === 3 || idx === 6 || idx === 8 ? "lotus" : "bush",
          height: 5,
          falling: false,
          vy: 0,
          rot: 0,
          rot_vel: 0,
          fall_age: 0,
        });
      }
    });

    for (const spot of WORLD_CONFIG.starter_treasures) {
      const def = TREASURE_BY_ID[spot.def_id];
      if (def) {
        this.try_place_treasure(
          this.next_treasure_uid++,
          def,
          WORLD_CONFIG.spawn_x + spot.x_offset,
          WORLD_CONFIG.surface_y + spot.y_offset
        );
      }
    }

    this.torches.push({
      x: camp_x - 26,
      y: this.world.surface_profile[camp_x - 26] - 2,
      phase: 0,
    });
    this.torches.push({
      x: camp_x + 12,
      y: this.world.surface_profile[camp_x + 12] - 2,
      phase: 2.1,
    });
  }

  public spawn_treasures_in_range(min_y: number, max_y: number): void {
    const s = this.world.seed + 777;

    for (const layer of this.world.layers) {
      const seg_start = Math.max(layer.start_y + 6, min_y);
      const seg_end = Math.min(layer.end_y - 6, max_y);
      if (seg_end <= seg_start) continue;

      const layer_treasures = TREASURES.filter((t) => t.layer_index === layer.index);
      if (layer_treasures.length === 0) continue;
      const total_weight = layer_treasures.reduce((a, b) => a + b.weight, 0);
      const seg_height = seg_end - seg_start;
      const target_count = Math.max(
        1,
        Math.round(((seg_height * this.world.width) / 960) * layer.treasure_density)
      );

      for (let n = 0; n < target_count; n++) {
        const band_seed = seg_start * 17 + layer.index * 31;
        const rx = 10 + Math.floor(hash2(n, band_seed, s) * (this.world.width - 20));
        const ry =
          seg_start + Math.floor(hash2(n, band_seed + 7, s + 13) * seg_height);

        if (ry < this.world.surface_profile[rx] + 5) continue;
        if (
          this.world.get_seal_layer_at_y(ry) !== -1 ||
          this.world.get_seal_layer_at_y(ry + 6) !== -1
        ) {
          continue;
        }

        let roll = hash2(n, band_seed + 97, s + 29) * total_weight;
        let chosen = layer_treasures[0];
        for (const t of layer_treasures) {
          roll -= t.weight;
          if (roll <= 0) {
            chosen = t;
            break;
          }
        }

        if (this.try_place_treasure(this.next_treasure_uid, chosen, rx, ry)) {
          this.next_treasure_uid++;
        }
      }
    }
  }

  public try_place_treasure(
    uid: number,
    def: TreasureDef,
    x: number,
    y: number
  ): boolean {
    const h = def.sprite.length;
    const w = def.sprite[0].length;
    if (
      x < 4 ||
      x + w >= this.world.width - 4 ||
      y < WORLD_CONFIG.surface_y + 3 ||
      y + h >= this.world.height - 8
    ) {
      return false;
    }

    for (let dy = -3; dy < h + 3; dy++) {
      for (let dx = -3; dx < w + 3; dx++) {
        const cx = x + dx;
        const cy = y + dy;
        if (!this.world.in_bounds(cx, cy)) return false;
        const i = this.world.idx(cx, cy);
        if (this.world.treasure_grid[i] !== -1) return false;
        if (
          this.world.mat[i] === MaterialId.SEAL_BEDROCK ||
          this.world.mat[i] === MaterialId.WATER
        ) {
          return false;
        }
      }
    }

    let total_pixels = 0;
    const t_index = this.treasures.length;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        if (def.sprite[dy][dx] !== ".") {
          const cx = x + dx;
          const cy = y + dy;
          const i = this.world.idx(cx, cy);
          this.world.treasure_grid[i] = t_index;
          if (this.world.mat[i] === MaterialId.AIR) {
            const layer = this.world.get_layer_at_y(cy);
            this.world.set_cell(cx, cy, layer.primary_materials[0].id);
          }
          total_pixels++;
        }
      }
    }

    this.treasures.push({
      uid,
      def_id: def.id,
      x,
      y,
      width: w,
      height: h,
      total_pixels,
      state: "buried",
      px: x + w / 2,
      py: y + h / 2,
      vx: 0,
      vy: 0,
      pop_age: 0,
      glint_phase: Math.random() * Math.PI * 2,
    });
    return true;
  }

  public check_treasures_near(
    cx: number,
    cy: number,
    radius: number,
    touched_ids: Set<number>
  ): void {
    for (let t_idx = 0; t_idx < this.treasures.length; t_idx++) {
      const tr = this.treasures[t_idx];
      if (tr.state !== "buried") continue;
      if (
        touched_ids.has(t_idx) ||
        (Math.abs(tr.px - cx) < radius + 8 && Math.abs(tr.py - cy) < radius + 8)
      ) {
        this.check_treasure_uncovered(t_idx);
      }
    }
  }

  public check_treasures_in_y_range(min_y: number, max_y: number): void {
    for (let t = 0; t < this.treasures.length; t++) {
      const tr = this.treasures[t];
      if (tr.state === "buried" && tr.y >= min_y && tr.y <= max_y) {
        this.check_treasure_uncovered(t);
      }
    }
  }

  public check_treasure_uncovered(t_idx: number): void {
    const tr = this.treasures[t_idx];
    if (!tr || tr.state !== "buried") return;

    let remaining_solid = 0;
    for (let dy = 0; dy < tr.height; dy++) {
      for (let dx = 0; dx < tr.width; dx++) {
        const cx = tr.x + dx;
        const cy = tr.y + dy;
        const i = this.world.idx(cx, cy);
        if (this.world.treasure_grid[i] === t_idx && this.world.mat[i] !== MaterialId.AIR) {
          remaining_solid++;
        }
      }
    }

    if (remaining_solid <= Math.floor(tr.total_pixels * 0.55)) {
      tr.state = "popped";
      tr.px = tr.x + tr.width * 0.5;
      tr.py = tr.y + tr.height * 0.5;
      tr.vx = (Math.random() - 0.5) * 18;
      tr.vy = -26 - Math.random() * 14;
      tr.pop_age = 0;

      for (let dy = 0; dy < tr.height; dy++) {
        for (let dx = 0; dx < tr.width; dx++) {
          const i = this.world.idx(tr.x + dx, tr.y + dy);
          if (this.world.treasure_grid[i] === t_idx) {
            this.world.treasure_grid[i] = -1;
            if (this.world.mat[i] !== MaterialId.SEAL_BEDROCK) {
              this.world.mat[i] = MaterialId.AIR;
              this.world.hp[i] = 0;
            }
          }
        }
      }

      const def = TREASURE_BY_ID[tr.def_id];
      if (def) {
        this.audio.play_treasure_collect(def.rarity);
        const rgb = hex_to_rgb(def.glint_color);
        for (let k = 0; k < 12; k++) {
          this.spawn_debris(tr.px, tr.py, rgb[0], rgb[1], rgb[2], true, 1.5);
        }
      }
    }
  }

  public sync_drones(count: number, miner_x: number, miner_y: number): void {
    while (this.drones.length < count) {
      const id = this.drones.length + 1;
      this.drones.push({
        id,
        x: miner_x + (id % 2 === 0 ? 10 : -10),
        y: Math.max(WORLD_CONFIG.surface_y - 4, miner_y - 4),
        vx: 0,
        vy: 0,
        target_x: miner_x,
        target_y: miner_y + 12,
        dig_cooldown: 0.2 * id,
        drill_angle: 0,
        facing: 1,
      });
    }
    if (this.drones.length > count) {
      this.drones.length = count;
    }
  }

  public throw_dynamite(
    miner_x: number,
    miner_y: number,
    target_x: number,
    target_y: number,
    progress: PlayerProgress
  ): boolean {
    if (progress.dynamite_count <= 0) return false;
    progress.dynamite_count -= 1;

    const dx = target_x - miner_x;
    const dy = target_y - miner_y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const speed = Math.min(72, Math.max(24, dist * 1.4));

    this.dynamites.push({
      id: this.next_dynamite_id++,
      x: miner_x,
      y: miner_y - 1,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed - 18,
      fuse: PLAYER_CONFIG.dynamite_fuse_sec,
      max_fuse: PLAYER_CONFIG.dynamite_fuse_sec,
    });
    this.audio.play_torch_place();
    return true;
  }

  public has_torch_support(x: number, y: number): boolean {
    // Underground cavern background wall (Terraria-style back-wall mounting)
    if (y >= this.world.surface_profile[x]) {
      return true;
    }

    // Surface ground directly beneath handle (y+1 or y+2 through open air)
    const on_ground =
      this.world.is_solid(x, y + 1) ||
      (this.world.mat[this.world.idx(x, y + 1)] === MaterialId.AIR &&
        this.world.is_solid(x, y + 2));

    // Solid side wall directly beside the torch handle (left or right)
    const on_side_wall =
      this.world.is_solid(x - 1, y) ||
      this.world.is_solid(x + 1, y) ||
      this.world.is_solid(x - 1, y + 1) ||
      this.world.is_solid(x + 1, y + 1);

    return on_ground || on_side_wall;
  }

  public can_place_torch(vx: number, vy: number): boolean {
    const x = Math.round(vx);
    const y = Math.round(vy);
    if (!this.world.in_bounds(x, y) || y < 1 || y >= this.world.height - 2) {
      return false;
    }

    // Must be open AIR (never inside solid blocks or water) and flame cell above must also be AIR
    if (
      this.world.mat[this.world.idx(x, y)] !== MaterialId.AIR ||
      this.world.mat[this.world.idx(x, y - 1)] !== MaterialId.AIR
    ) {
      return false;
    }

    if (
      this.torches.some(
        (t) => Math.hypot(t.x - x, t.y - y) < WORLD_CONFIG.torch_min_spacing
      )
    ) {
      return false;
    }

    return this.has_torch_support(x, y);
  }

  public place_torch(
    vx: number,
    vy: number,
    progress: PlayerProgress
  ): boolean {
    if (progress.torch_count <= 0) return false;
    const x = Math.round(vx);
    const y = Math.round(vy);
    if (!this.can_place_torch(x, y)) return false;

    progress.torch_count -= 1;
    this.torches.push({ x, y, phase: Math.random() * Math.PI * 2 });
    this.audio.play_torch_place();
    for (let k = 0; k < 6; k++) {
      this.spawn_debris(x, y, 255, 200, 80, true, 0.9);
    }
    return true;
  }

  public spawn_debris(
    x: number,
    y: number,
    r: number,
    g: number,
    b: number,
    is_spark = false,
    velocity_boost = 1.0
  ): void {
    if (this.particles.length >= WORLD_CONFIG.max_particles) return;
    const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
    const speed = (10 + Math.random() * 28) * velocity_boost;
    this.particles.push({
      x: x + 0.5,
      y: y + 0.5,
      vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 16 * velocity_boost,
      vy: Math.sin(angle) * speed - 6 * velocity_boost,
      size: is_spark ? 1 : Math.random() < 0.35 ? 1.6 : 1.15,
      r,
      g,
      b,
      life: 0,
      max_life: is_spark
        ? 0.32 + Math.random() * 0.25
        : 0.9 + Math.random() * 0.85,
      settled: false,
      bounces: 0,
      is_spark,
    });
  }

  public add_floating_text(
    x: number,
    y: number,
    text: string,
    subtext: string | undefined,
    color: string
  ): void {
    this.floating_texts.push({
      id: this.next_text_id++,
      x,
      y,
      text,
      subtext,
      color,
      age: 0,
      max_age: 1.55,
    });
    if (this.floating_texts.length > WORLD_CONFIG.max_floating_texts) {
      this.floating_texts.shift();
    }
  }

  public has_seal_locked_notice(): boolean {
    return this.floating_texts.some((f) => f.text.includes("Seal Locked"));
  }

  public spawn_water_ripple(
    x: number,
    surface_y: number,
    strength = 1.0
  ): void {
    const clamped = Math.max(0.25, Math.min(1.6, strength));
    this.water_ripples.push({
      x,
      surface_y,
      age: 0,
      max_age: 0.72 + clamped * 0.45,
      max_radius: 9 + clamped * 11,
      strength: clamped,
    });
    if (this.water_ripples.length > RENDERER_CONFIG.max_water_ripples) {
      this.water_ripples.shift();
    }
  }

  public spawn_water_splash(
    x: number,
    surface_y: number,
    intensity = 1.0
  ): void {
    const clamped = Math.max(0.35, Math.min(1.6, intensity));
    this.spawn_water_ripple(x, surface_y, clamped);

    const drop_count = Math.round(10 + clamped * 12);
    for (let i = 0; i < drop_count; i++) {
      if (this.water_droplets.length >= RENDERER_CONFIG.max_water_droplets) {
        this.water_droplets.shift();
      }
      const spread = (Math.random() - 0.5) * 2;
      const is_foam = i % 3 === 0;
      this.water_droplets.push({
        x: x + spread * 2.2,
        y: surface_y - 0.25,
        vx: spread * (16 + Math.random() * 20) * (0.7 + clamped * 0.45),
        vy: -(24 + Math.random() * 34) * (0.65 + clamped * 0.45),
        size: is_foam ? 1.15 : 0.85 + Math.random() * 0.55,
        age: 0,
        max_age: 0.42 + Math.random() * 0.36,
        kind: is_foam ? "foam" : "splash",
      });
    }
  }

  public spawn_water_bubble(x: number, y: number): void {
    if (this.water_droplets.length >= RENDERER_CONFIG.max_water_droplets) {
      this.water_droplets.shift();
    }
    this.water_droplets.push({
      x: x + (Math.random() - 0.5) * 2.2,
      y,
      vx: (Math.random() - 0.5) * 4,
      vy: -(10 + Math.random() * 8),
      size: 0.75 + Math.random() * 0.45,
      age: 0,
      max_age: 0.9 + Math.random() * 0.65,
      kind: "bubble",
    });
  }

  public step_all(
    dt: number,
    progress: PlayerProgress,
    miner_x: number,
    miner_y: number
  ): void {
    if (this.full_notice_cooldown > 0) this.full_notice_cooldown -= dt;

    this.step_surface_props(dt, progress, miner_x);
    this.step_particles(dt);
    this.step_water_effects(dt);
    this.step_popped_treasures(dt, progress, miner_x, miner_y);
    this.step_dynamites(dt, progress);
    this.sync_drones(progress.auto_tools.mole_drone, miner_x, miner_y);
    this.step_drones(dt, progress, miner_x, miner_y);
    this.step_seismic_beam(dt, progress, miner_x, miner_y);

    for (let i = this.floating_texts.length - 1; i >= 0; i--) {
      const f = this.floating_texts[i];
      f.age += dt;
      f.y -= dt * 7.5;
      if (f.age >= f.max_age) {
        this.floating_texts.splice(i, 1);
      }
    }
  }

  private step_surface_props(
    dt: number,
    progress: PlayerProgress,
    miner_x: number
  ): void {
    for (let i = this.palms.length - 1; i >= 0; i--) {
      const palm = this.palms[i];
      const px = Math.round(palm.x);
      const py = Math.floor(palm.base_y);

      if (!palm.falling) {
        if (!this.world.is_solid(px, py)) {
          palm.falling = true;
          palm.fall_dir =
            Math.abs(miner_x - palm.x) < 12
              ? miner_x <= palm.x
                ? 1
                : -1
              : palm.curve >= 0
                ? 1
                : -1;
          palm.fall_angular_vel = 0.72;
          this.audio.play_wood_collapse(true);
          for (let k = 0; k < 6; k++) {
            this.spawn_debris(
              palm.x + (Math.random() - 0.5) * 2,
              palm.base_y,
              168,
              125,
              75,
              false,
              0.75
            );
          }
        }
      } else {
        palm.fall_angular_vel += (3.6 + Math.sin(Math.abs(palm.fall_angle)) * 5.0) * dt;
        palm.fall_angle += palm.fall_dir * palm.fall_angular_vel * dt;

        if (!this.world.is_solid(px, Math.floor(palm.fall_y))) {
          palm.vy = Math.min(48, palm.vy + 78 * dt);
          palm.fall_y += palm.vy * dt;
        } else {
          palm.vy = 0;
        }

        const sin_a = Math.sin(palm.fall_angle);
        const cos_a = Math.cos(palm.fall_angle);
        const tip_x = palm.x + sin_a * (palm.height - 2);
        const tip_y = palm.fall_y - cos_a * (palm.height - 2);
        const mid_x = palm.x + sin_a * (palm.height * 0.55);
        const mid_y = palm.fall_y - cos_a * (palm.height * 0.55);

        const hit_ground =
          Math.abs(palm.fall_angle) > 0.35 &&
          ((this.world.in_bounds(Math.round(tip_x), Math.round(tip_y)) &&
            this.world.is_solid(Math.round(tip_x), Math.round(tip_y))) ||
            (this.world.in_bounds(Math.round(mid_x), Math.round(mid_y)) &&
              this.world.is_solid(Math.round(mid_x), Math.round(mid_y))));

        if (
          Math.abs(palm.fall_angle) >= Math.PI * 0.46 ||
          hit_ground ||
          palm.fall_y - palm.base_y > 14
        ) {
          const trunk_chunks = 14;
          for (let s = 0; s < trunk_chunks; s++) {
            const d = (s / trunk_chunks) * (palm.height - 2);
            const wx = palm.x + sin_a * d + (Math.random() - 0.5) * 1.4;
            const wy = palm.fall_y - cos_a * d + (Math.random() - 0.5) * 1.4;
            const light_bark = s % 2 === 0;
            this.spawn_debris(
              wx,
              wy,
              light_bark ? 168 : 138,
              light_bark ? 125 : 98,
              light_bark ? 75 : 54,
              false,
              1.05
            );
          }
          for (let l = 0; l < 18; l++) {
            const wx = tip_x + (Math.random() - 0.5) * 10;
            const wy = tip_y + (Math.random() - 0.5) * 7;
            const shade = l % 3;
            const r = shade === 0 ? 142 : shade === 1 ? 92 : 61;
            const g = shade === 0 ? 224 : shade === 1 ? 184 : 143;
            const b = shade === 0 ? 63 : shade === 1 ? 40 : 28;
            this.spawn_debris(wx, wy, r, g, b, false, 1.15);
          }
          for (let c = 0; c < 3; c++) {
            this.spawn_debris(
              tip_x + (Math.random() - 0.5) * 3,
              tip_y,
              110,
              66,
              25,
              false,
              0.9
            );
          }
          this.audio.play_wood_collapse(true);
          this.world.camera_shake = Math.max(this.world.camera_shake, 2.0);
          this.palms.splice(i, 1);
        }
      }
    }

    if (!this.camp.collapsed) {
      if (!this.camp.falling) {
        const cx = Math.round(this.camp.x);
        const left_sup =
          this.world.is_solid(cx - 6, this.world.surface_profile[cx - 6]) ||
          this.world.is_solid(cx - 5, this.world.surface_profile[cx - 5]) ||
          this.world.is_solid(cx - 4, this.world.surface_profile[cx - 4]);
        const right_sup =
          this.world.is_solid(cx + 4, this.world.surface_profile[cx + 4]) ||
          this.world.is_solid(cx + 5, this.world.surface_profile[cx + 5]) ||
          this.world.is_solid(cx + 6, this.world.surface_profile[cx + 6]);
        let mid_sup = 0;
        for (let x = cx - 3; x <= cx + 3; x++) {
          if (this.world.is_solid(x, this.world.surface_profile[x])) mid_sup++;
        }

        if ((!left_sup && !right_sup) || ((!left_sup || !right_sup) && mid_sup <= 3)) {
          this.camp.falling = true;
          const tilt_dir =
            !left_sup && right_sup
              ? -1
              : left_sup && !right_sup
                ? 1
                : miner_x <= this.camp.x
                  ? 1
                  : -1;
          this.camp.tilt_vel = tilt_dir * 0.95;
          this.audio.play_wood_collapse(true);
        }
      } else {
        this.camp.vy = Math.min(72, this.camp.vy + 110 * dt);
        this.camp.y += this.camp.vy * dt;
        this.camp.tilt_vel += Math.sign(this.camp.tilt_vel || 1) * 3.0 * dt;
        this.camp.tilt += this.camp.tilt_vel * dt;

        const drop_dist = this.camp.y - this.camp.start_y;
        const hit_below =
          drop_dist > 1.2 &&
          (this.world.is_solid(Math.round(this.camp.x - 4), Math.floor(this.camp.y)) ||
            this.world.is_solid(Math.round(this.camp.x), Math.floor(this.camp.y)) ||
            this.world.is_solid(Math.round(this.camp.x + 4), Math.floor(this.camp.y)));

        if (drop_dist >= 4.2 || Math.abs(this.camp.tilt) >= 0.48 || hit_below) {
          for (let k = 0; k < 14; k++) {
            const wx = this.camp.x + (Math.random() - 0.5) * 12;
            const wy = this.camp.y - Math.random() * 8;
            const dark = k % 2 === 0;
            this.spawn_debris(
              wx,
              wy,
              dark ? 74 : 124,
              dark ? 43 : 74,
              dark ? 18 : 33,
              false,
              1.1
            );
          }
          for (let k = 0; k < 12; k++) {
            const wx = this.camp.x + (Math.random() - 0.5) * 13;
            const wy = this.camp.y - 8 - Math.random() * 3;
            const red = k % 2 === 0;
            this.spawn_debris(
              wx,
              wy,
              red ? 201 : 243,
              red ? 76 : 229,
              red ? 56 : 195,
              false,
              1.15
            );
          }
          for (let k = 0; k < 8; k++) {
            this.spawn_debris(
              this.camp.x + (Math.random() - 0.5) * 5,
              this.camp.y - 3,
              250,
              204,
              21,
              true,
              1.1
            );
          }
          this.audio.play_wood_collapse(true);
          this.world.camera_shake = Math.max(this.world.camera_shake, 2.2);
          this.camp.collapsed = true;
        }
      }
    }

    for (let i = this.flora.length - 1; i >= 0; i--) {
      const fl = this.flora[i];
      const fx = Math.round(fl.x);
      const fy = Math.floor(fl.y);

      if (!fl.falling) {
        if (!this.world.is_solid(fx, fy)) {
          fl.falling = true;
          fl.vy = -8;
          fl.rot_vel = (miner_x <= fl.x ? 1 : -1) * (2.6 + Math.random() * 1.8);
          this.audio.play_wood_collapse(false);
        }
      } else {
        fl.fall_age += dt;
        fl.vy = Math.min(72, fl.vy + 140 * dt);
        fl.y += fl.vy * dt;
        fl.rot += fl.rot_vel * dt;

        const hit =
          fl.fall_age > 0.1 && this.world.is_solid(Math.round(fl.x), Math.floor(fl.y));
        if (fl.fall_age >= 0.28 || hit) {
          if (fl.kind === "lotus") {
            for (let k = 0; k < 5; k++) {
              this.spawn_debris(
                fl.x + (Math.random() - 0.5) * 4,
                fl.y - 1,
                78,
                163,
                39,
                false,
                0.85
              );
            }
            for (let k = 0; k < 6; k++) {
              const bright = k % 2 === 0;
              this.spawn_debris(
                fl.x + (Math.random() - 0.5) * 3,
                fl.y - 2,
                bright ? 217 : 245,
                bright ? 70 : 208,
                bright ? 239 : 254,
                false,
                0.95
              );
            }
          } else if (fl.kind === "cattail") {
            for (let k = 0; k < 5; k++) {
              this.spawn_debris(
                fl.x,
                fl.y - Math.random() * fl.height * 0.7,
                63,
                143,
                41,
                false,
                0.8
              );
            }
            for (let k = 0; k < 5; k++) {
              this.spawn_debris(fl.x, fl.y - fl.height * 0.85, 115, 56, 24, false, 0.9);
            }
          } else {
            for (let k = 0; k < 8; k++) {
              const light = k % 2 === 0;
              this.spawn_debris(
                fl.x + (Math.random() - 0.5) * 3,
                fl.y - 1.5 - Math.random() * 2,
                light ? 115 : 61,
                light ? 199 : 138,
                light ? 54 : 34,
                false,
                0.85
              );
            }
          }
          this.flora.splice(i, 1);
        }
      }
    }

    for (let i = this.torches.length - 1; i >= 0; i--) {
      const t = this.torches[i];
      const tx = Math.max(0, Math.min(this.world.width - 1, Math.round(t.x)));
      const ty = Math.max(1, Math.min(this.world.height - 3, Math.round(t.y)));
      const in_open_air = this.world.mat[this.world.idx(tx, ty)] === MaterialId.AIR;
      const supported = in_open_air && this.has_torch_support(tx, ty);
      if (!supported) {
        this.torches.splice(i, 1);
        progress.torch_count += 1;
        this.audio.play_wood_collapse(false);
        for (let k = 0; k < 4; k++) {
          this.spawn_debris(t.x, t.y, 133, 80, 36, false, 0.8);
        }
        for (let k = 0; k < 5; k++) {
          this.spawn_debris(t.x, t.y - 1.5, 253, 186, 60, true, 0.9);
        }
        this.add_floating_text(t.x, t.y - 3, "+1 Torch", undefined, "#fde047");
      }
    }
  }

  private step_particles(dt: number): void {
    const gravity = 148;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.max_life) {
        this.particles.splice(i, 1);
        continue;
      }

      if (!p.settled) {
        p.vy += (p.is_spark ? gravity * 0.45 : gravity) * dt;
        const nx = p.x + p.vx * dt;
        const ny = p.y + p.vy * dt;
        const gx = Math.floor(nx);
        const gy = Math.floor(ny);

        if (this.world.in_bounds(gx, gy) && this.world.is_solid(gx, gy)) {
          const cur_gx = Math.floor(p.x);
          if (this.world.in_bounds(cur_gx, gy) && this.world.is_solid(cur_gx, gy)) {
            p.vy = -p.vy * 0.34;
            p.vx *= 0.68;
            p.bounces++;
            if (Math.abs(p.vy) < 7 && p.bounces >= 2) {
              p.settled = true;
              p.vx = 0;
              p.vy = 0;
            }
          } else {
            p.vx = -p.vx * 0.45;
          }
        } else {
          p.x = nx;
          p.y = ny;
        }
      }
    }
  }

  private step_popped_treasures(
    dt: number,
    progress: PlayerProgress,
    miner_x: number,
    miner_y: number
  ): void {
    const capacity = get_satchel_capacity(progress.upgrades.satchel_size);
    const magnet_range = get_magnet_radius(progress.auto_tools.magnet_coil);
    const sell_mult = get_sell_multiplier(progress.upgrades.appraisal);

    let satchel_count = Object.values(progress.satchel).reduce((a, b) => a + b, 0);

    for (const tr of this.treasures) {
      if (tr.state !== "popped") continue;
      tr.pop_age += dt;

      const dist_to_miner = Math.hypot(miner_x - tr.px, miner_y - tr.py);
      const can_collect = satchel_count < capacity;

      if (can_collect && (tr.pop_age > 0.28 || dist_to_miner < magnet_range)) {
        const pull_range = Math.max(magnet_range, 42);
        if (dist_to_miner < pull_range || tr.pop_age > 0.55) {
          const pull_speed = 48 + Math.min(130, tr.pop_age * 95);
          const dx = miner_x - tr.px;
          const dy = miner_y - tr.py;
          const d = Math.max(0.1, dist_to_miner);
          tr.vx += ((dx / d) * pull_speed - tr.vx) * Math.min(1, dt * 11);
          tr.vy += ((dy / d) * pull_speed - tr.vy) * Math.min(1, dt * 11);
          tr.px += tr.vx * dt;
          tr.py += tr.vy * dt;

          if (d < 4.5 || tr.pop_age > 1.7) {
            tr.state = "collected";
            progress.satchel[tr.def_id] = (progress.satchel[tr.def_id] ?? 0) + 1;
            satchel_count++;
            if (!progress.discovered.includes(tr.def_id)) {
              progress.discovered.push(tr.def_id);
            }
            const def = TREASURE_BY_ID[tr.def_id];
            if (def) {
              const val = Math.round(def.base_value * sell_mult);
              this.add_floating_text(
                miner_x,
                miner_y - 6,
                `+ ${def.name}`,
                `Worth ${val.toLocaleString()}g`,
                RARITIES[def.rarity].color
              );
            }
            continue;
          }
          continue;
        }
      } else if (!can_collect && dist_to_miner < 14 && this.full_notice_cooldown <= 0) {
        this.full_notice_cooldown = 2.6;
        this.add_floating_text(
          miner_x,
          miner_y - 8,
          "Satchel Full!",
          "Sell treasures to free space",
          "#f87171"
        );
      }

      tr.vy += 120 * dt;
      const nx = tr.px + tr.vx * dt;
      const ny = tr.py + tr.vy * dt;
      const gx = Math.floor(nx);
      const gy = Math.floor(ny + 2);
      if (this.world.in_bounds(gx, gy) && this.world.is_solid(gx, gy)) {
        tr.vy = -tr.vy * 0.35;
        tr.vx *= 0.72;
        if (Math.abs(tr.vy) < 6) tr.vy = 0;
      } else {
        tr.px = nx;
        tr.py = ny;
      }
    }
  }

  private step_dynamites(dt: number, progress: PlayerProgress): void {
    for (let i = this.dynamites.length - 1; i >= 0; i--) {
      const d = this.dynamites[i];
      d.fuse -= dt;

      if (Math.random() < 0.65) {
        this.spawn_debris(d.x, d.y - 1.5, 255, 210, 80, true, 0.7);
      }

      d.vy += 135 * dt;
      const nx = d.x + d.vx * dt;
      const ny = d.y + d.vy * dt;
      const gx = Math.floor(nx);
      const gy = Math.floor(ny);

      if (this.world.in_bounds(gx, gy) && this.world.is_solid(gx, gy)) {
        if (
          this.world.in_bounds(Math.floor(d.x), gy) &&
          this.world.is_solid(Math.floor(d.x), gy)
        ) {
          d.vy = -d.vy * 0.4;
          d.vx *= 0.65;
        } else {
          d.vx = -d.vx * 0.5;
        }
      } else {
        d.x = nx;
        d.y = ny;
      }

      if (d.fuse <= 0) {
        const blast_radius = 11.5 + progress.upgrades.dig_radius * 0.9;
        const blast_damage = Math.max(
          48,
          get_pick_power(progress.upgrades.pick_power) * 4.5
        );
        this.world.mine_at(d.x, d.y, progress, {
          radius_override: blast_radius,
          damage_override: blast_damage,
          is_explosion: true,
        });
        this.audio.play_explosion();
        this.world.camera_shake = Math.max(this.world.camera_shake, 9);

        for (let k = 0; k < 28; k++) {
          const is_hot = Math.random() < 0.5;
          this.spawn_debris(
            d.x,
            d.y,
            is_hot ? 255 : 250,
            is_hot ? 185 : 100,
            is_hot ? 64 : 36,
            true,
            2.3
          );
        }
        this.dynamites.splice(i, 1);
      }
    }
  }

  private step_drones(
    dt: number,
    progress: PlayerProgress,
    miner_x: number,
    miner_y: number
  ): void {
    if (this.drones.length === 0) return;

    const drone_damage = get_drone_power(progress.auto_tools.drill_power);
    const max_unlocked_y =
      this.world.layers[Math.min(progress.unlocked_layer, this.world.layers.length - 1)]
        .end_y - 4;

    for (let idx = 0; idx < this.drones.length; idx++) {
      const drone = this.drones[idx];
      drone.drill_angle += dt * 16;
      drone.dig_cooldown -= dt;

      const dist_to_target = Math.hypot(drone.target_x - drone.x, drone.target_y - drone.y);
      const tx = Math.floor(drone.target_x);
      const ty = Math.floor(drone.target_y);
      const target_invalid =
        !this.world.in_bounds(tx, ty) ||
        !this.world.is_solid(tx, ty) ||
        this.world.mat[this.world.idx(tx, ty)] === MaterialId.SEAL_BEDROCK ||
        drone.target_y > max_unlocked_y ||
        Math.hypot(drone.target_x - miner_x, drone.target_y - miner_y) > 62;

      if (target_invalid || (dist_to_target < 2.2 && drone.dig_cooldown <= 0)) {
        const chosen = this.find_drone_target(drone, idx, max_unlocked_y, miner_x, miner_y);
        drone.target_x = chosen.x;
        drone.target_y = chosen.y;
      }

      const dx = drone.target_x - drone.x;
      const dy = drone.target_y - drone.y;
      const d = Math.max(0.1, Math.hypot(dx, dy));
      if (Math.abs(dx) > 0.5) drone.facing = dx >= 0 ? 1 : -1;

      const speed = 24 + progress.auto_tools.drill_power * 1.4;
      drone.vx += ((dx / d) * speed - drone.vx) * Math.min(1, dt * 6);
      drone.vy += ((dy / d) * speed - drone.vy) * Math.min(1, dt * 6);
      drone.x = Math.max(4, Math.min(this.world.width - 5, drone.x + drone.vx * dt));
      drone.y = Math.max(
        WORLD_CONFIG.surface_y - 12,
        Math.min(max_unlocked_y, drone.y + drone.vy * dt)
      );

      if (d < 5.5 && drone.dig_cooldown <= 0) {
        drone.dig_cooldown = Math.max(0.24, 0.44 - progress.auto_tools.drill_power * 0.014);
        this.world.mine_at(drone.target_x, drone.target_y, progress, {
          radius_override: 2.9 + progress.auto_tools.drill_power * 0.12,
          damage_override: drone_damage,
          is_drone: true,
          tool_override: "pickaxe",
        });
        this.spawn_debris(drone.target_x, drone.target_y, 255, 226, 122, true, 1.0);
      }
    }
  }

  private find_drone_target(
    drone: AutoDiggerEntity,
    slot_idx: number,
    max_unlocked_y: number,
    miner_x: number,
    miner_y: number
  ): { x: number; y: number } {
    let best_t: EmbeddedTreasure | null = null;
    let best_score = Infinity;
    for (const tr of this.treasures) {
      if (tr.state !== "buried" || tr.py > max_unlocked_y) continue;
      const dist = Math.hypot(tr.px - miner_x, tr.py - miner_y);
      if (dist < 42) {
        const score = dist + Math.abs(tr.px - drone.x) * 0.35;
        if (score < best_score) {
          best_score = score;
          best_t = tr;
        }
      }
    }
    if (best_t) {
      return { x: best_t.px, y: best_t.py };
    }

    const spread_x = (slot_idx - 2) * 7;
    for (let attempt = 0; attempt < 18; attempt++) {
      const tx = Math.round(miner_x + spread_x + (Math.random() - 0.5) * 32);
      const ty = Math.round(miner_y + 4 + Math.random() * 24);
      if (
        tx > 6 &&
        tx < this.world.width - 6 &&
        ty >= WORLD_CONFIG.surface_y &&
        ty <= max_unlocked_y &&
        this.world.is_solid(tx, ty) &&
        this.world.mat[this.world.idx(tx, ty)] !== MaterialId.SEAL_BEDROCK
      ) {
        return { x: tx, y: ty };
      }
    }

    return {
      x: Math.max(12, Math.min(this.world.width - 12, miner_x + spread_x)),
      y: Math.min(max_unlocked_y, miner_y + 10),
    };
  }

  private step_seismic_beam(
    dt: number,
    progress: PlayerProgress,
    miner_x: number,
    miner_y: number
  ): void {
    for (let i = this.seismic_beams.length - 1; i >= 0; i--) {
      this.seismic_beams[i].age += dt;
      if (this.seismic_beams[i].age >= this.seismic_beams[i].max_age) {
        this.seismic_beams.splice(i, 1);
      }
    }

    const level = progress.auto_tools.seismic_thumper;
    if (level <= 0) return;

    const interval = get_seismic_interval(level);
    this.seismic_timer += dt;
    if (this.seismic_timer < interval) return;
    this.seismic_timer = 0;

    const bx = Math.max(
      10,
      Math.min(this.world.width - 10, Math.round(miner_x + (Math.random() - 0.5) * 14))
    );
    const start_y = Math.max(WORLD_CONFIG.surface_y, Math.floor(miner_y));
    const max_unlocked_y =
      this.world.layers[Math.min(progress.unlocked_layer, this.world.layers.length - 1)]
        .end_y - 3;
    const beam_depth = 18 + level * 5;
    let end_y = start_y;

    const beam_dmg = Math.round(
      get_pick_power(progress.upgrades.pick_power) * (1.25 + level * 0.45)
    );

    for (
      let step_y = start_y;
      step_y <= Math.min(max_unlocked_y, start_y + beam_depth);
      step_y += 3
    ) {
      end_y = step_y;
      const res = this.world.mine_at(bx, step_y, progress, {
        radius_override: 3.4 + level * 0.25,
        damage_override: beam_dmg,
        is_drone: true,
        tool_override: "pickaxe",
      });
      if (res.hit_seal_layer !== null) break;
    }

    this.seismic_beams.push({
      x: bx,
      start_y: Math.max(WORLD_CONFIG.surface_y - 14, start_y - 12),
      end_y,
      age: 0,
      max_age: 0.42,
    });
    this.audio.play_seismic_beam();
    this.world.camera_shake = Math.max(this.world.camera_shake, 2.5);
  }

  private step_water_effects(dt: number): void {
    for (let i = this.water_ripples.length - 1; i >= 0; i--) {
      const r = this.water_ripples[i];
      r.age += dt;
      if (r.age >= r.max_age) {
        this.water_ripples.splice(i, 1);
      }
    }

    for (let i = this.water_droplets.length - 1; i >= 0; i--) {
      const d = this.water_droplets[i];
      d.age += dt;
      if (d.age >= d.max_age) {
        this.water_droplets.splice(i, 1);
        continue;
      }

      if (d.kind === "bubble") {
        d.x += (d.vx + Math.sin(d.age * 9 + i) * 3.5) * dt;
        d.y += d.vy * dt;
        const gx = Math.floor(d.x);
        const gy = Math.floor(d.y);
        if (!this.world.is_water(gx, gy)) {
          if (this.world.is_water(gx, gy + 1) && Math.random() < 0.45) {
            this.spawn_water_ripple(d.x, gy + 1, 0.3);
          }
          this.water_droplets.splice(i, 1);
        }
        continue;
      }

      d.vy += 155 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.985;

      const gx = Math.floor(d.x);
      const gy = Math.floor(d.y);
      if (!this.world.in_bounds(gx, gy) || this.world.is_solid(gx, gy)) {
        this.water_droplets.splice(i, 1);
        continue;
      }
      if (d.vy > 0 && d.age > 0.12 && this.world.is_water(gx, gy)) {
        this.water_droplets.splice(i, 1);
      }
    }
  }
}
