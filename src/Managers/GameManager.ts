import { SEQUENCE_CONFIG, SequenceStep } from "@/Configs/ManagerInitSequence";
import {
  get_satchel_capacity,
  get_seismic_interval,
  get_sell_multiplier,
} from "../Configs/Economy";
import { create_initial_progress } from "../Configs/Player";
import { RENDERER_CONFIG } from "../Configs/Renderer";
import { SAVE_CONFIG } from "../Configs/Save";
import { WORLD_CONFIG } from "../Configs/World";
import { BaseManager } from "../Core/BaseManager";
import { EventBus } from "../Core/EventBus";
import { clamp_layer_length } from "../Core/Format";
import {
  ActiveToolId,
  AutoToolKey,
  CameraState,
  GameEventMap,
  GameState,
  HudSnapshot,
  MaterialId,
  PlayerProgress,
  PointerState,
  UpgradeKey,
} from "../Core/Types";
import { MATERIALS } from "../Data/Material";
import { TREASURE_BY_ID } from "../Data/Treasure";
import { AudioManager } from "./AudioManager";
import { BgmManager } from "./BgmManager";
import { EconomyManager } from "./EconomyManager";
import { EntityManager } from "./EntityManager";
import { PlayerManager } from "./PlayerManager";
import { RendererManager } from "./RendererManager";
import { SaveManager } from "./SaveManager";
import { VoxelWorldManager } from "./VoxelWorldManager";
import { ToggleRightIcon } from "lucide-react";

class Manager {
  definition : SequenceStep;
  self : unknown;

  constructor(def : SequenceStep, manager : unknown) {
    this.definition = def
    this.self = manager;
  }
}

export class GameManager extends BaseManager {
  public readonly events = new EventBus<GameEventMap>();

  private define_type<T extends BaseManager>(manager : T) {
    return manager as T;
  }

  private managers = {};
  private bgm_manager: BgmManager;
  private audio_manager: AudioManager;
  private save_manager: SaveManager;
  private world_manager: VoxelWorldManager;
  private entity_manager: EntityManager;
  private player_manager: PlayerManager;
  private economy_manager: EconomyManager;
  private renderer_manager: RendererManager;

  private canvas: HTMLCanvasElement | null = null;
  private progress: PlayerProgress = create_initial_progress();
  private game_state: GameState = "TITLE";
  private has_save = false;

  private camera: CameraState = {
    x: WORLD_CONFIG.spawn_x - 18,
    y: WORLD_CONFIG.surface_y + 6,
    scale: RENDERER_CONFIG.default_camera_scale,
  };
  private keys: Set<string> = new Set();
  private jump_queued = false;
  private pointer: PointerState = {
    down: false,
    screen_x: 0,
    screen_y: 0,
    world_x: WORLD_CONFIG.spawn_x,
    world_y: WORLD_CONFIG.surface_y + 6,
    inside: false,
  };

  private raf_id = 0;
  private last_time = 0;
  private hud_timer = 0;
  private save_timer = 0;

  constructor() {
    super();

    SEQUENCE_CONFIG.forEach(v => {
      const manager = v.create(this);
      // this.managers[v.key] = new Manager(v, manager as typeof v.m);
    })

    this.bgm_manager = new BgmManager();
    this.audio_manager = new AudioManager(this.bgm_manager);
    this.save_manager = new SaveManager();
    this.world_manager = new VoxelWorldManager(
      this.audio_manager,
      WORLD_CONFIG.default_seed,
      WORLD_CONFIG.default_layer_length_meters
    );
    this.entity_manager = new EntityManager(this.world_manager, this.audio_manager);
    this.player_manager = new PlayerManager(
      this.world_manager,
      this.entity_manager,
      this.audio_manager
    );
    this.economy_manager = new EconomyManager(
      this.world_manager,
      this.entity_manager,
      this.player_manager,
      this.audio_manager
    );
    this.renderer_manager = new RendererManager();

    this.world_manager.bind_callbacks({
      on_spawn_debris: (x, y, r, g, b, is_spark, velocity_boost) =>
        this.entity_manager.spawn_debris(x, y, r, g, b, is_spark, velocity_boost),
      on_add_floating_text: (x, y, text, subtext, color) =>
        this.entity_manager.add_floating_text(x, y, text, subtext, color),
      on_spawn_treasures_in_range: (min_y, max_y) =>
        this.entity_manager.spawn_treasures_in_range(min_y, max_y),
      on_check_treasures_near: (cx, cy, radius, touched_ids) =>
        this.entity_manager.check_treasures_near(cx, cy, radius, touched_ids),
      on_check_treasures_in_y_range: (min_y, max_y) =>
        this.entity_manager.check_treasures_in_y_range(min_y, max_y),
      has_seal_locked_notice: () => this.entity_manager.has_seal_locked_notice(),
    });
  }

  public override init(): void {
    if (this.is_initialized) return;
    super.init();

    this.bgm_manager.init();
    this.audio_manager.init();
    this.save_manager.init();
    this.world_manager.init();
    this.entity_manager.init();
    this.player_manager.init();
    this.economy_manager.init();
    this.renderer_manager.init();

    const saved = this.save_manager.load();
    if (saved) {
      this.progress = saved;
      this.has_save = saved.total_voxels_mined > 0 || saved.total_coins_earned > 0;
      this.audio_manager.set_muted(saved.muted);
    }

    this.rebuild_world(
      this.progress.layer_length_meters,
      this.progress.unlocked_layer
    );
    this.events.emit("has_save_changed", this.has_save);
    this.sync_hud_now();
  }

  public mount_canvas(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.start_loop();
  }

  public unmount_canvas(): void {
    this.stop_loop();
    this.canvas = null;
  }

  public override destroy(): void {
    this.stop_loop();
    this.bgm_manager.destroy();
    this.audio_manager.destroy();
    this.save_manager.destroy();
    this.world_manager.destroy();
    this.entity_manager.destroy();
    this.player_manager.destroy();
    this.economy_manager.destroy();
    this.renderer_manager.destroy();
    this.events.clear();
    super.destroy();
  }

  public get_game_state(): GameState {
    return this.game_state;
  }

  public get_has_save(): boolean {
    return this.has_save;
  }

  public get_hud_snapshot(): HudSnapshot {
    const hover = this.pointer.inside
      ? { x: this.pointer.world_x, y: this.pointer.world_y }
      : null;
    return this.build_hud_snapshot(hover);
  }

  public start_playing(): void {
    this.audio_manager.unlock();
    const start_layer = this.world_manager.get_layer_at_y(
      Math.max(WORLD_CONFIG.surface_y, this.player_manager.miner_y)
    ).index;
    this.audio_manager.start_bgm(start_layer);
    this.game_state = "PLAYING";
    this.events.emit("game_state_changed", this.game_state);
    this.sync_hud_now();
  }

  public start_fresh_world(): void {
    this.audio_manager.unlock();
    this.confirm_reset();
    this.audio_manager.start_bgm(0);
    this.game_state = "PLAYING";
    this.events.emit("game_state_changed", this.game_state);
    this.sync_hud_now();
  }

  public select_tool(tool: ActiveToolId): void {
    this.audio_manager.unlock();
    this.progress.active_tool = tool;
    this.sync_hud_now();
  }

  public sell_all(): void {
    if (this.economy_manager.sell_all(this.progress)) {
      this.save_now();
      this.sync_hud_now();
    }
  }

  public sell_one(treasure_id: string): void {
    if (this.economy_manager.sell_one(this.progress, treasure_id)) {
      this.save_now();
      this.sync_hud_now();
    }
  }

  public buy_upgrade(key: UpgradeKey): void {
    if (this.economy_manager.buy_upgrade(this.progress, key)) {
      this.save_now();
      this.sync_hud_now();
    }
  }

  public buy_auto_tool(key: AutoToolKey): void {
    if (this.economy_manager.buy_auto_tool(this.progress, key)) {
      this.save_now();
      this.sync_hud_now();
    }
  }

  public buy_dynamite(): void {
    if (this.economy_manager.buy_dynamite(this.progress)) {
      this.save_now();
      this.sync_hud_now();
    }
  }

  public buy_torches(): void {
    if (this.economy_manager.buy_torches(this.progress)) {
      this.save_now();
      this.sync_hud_now();
    }
  }

  public unlock_layer(layer_index: number): void {
    if (this.economy_manager.unlock_layer(this.progress, layer_index)) {
      this.save_now();
      this.sync_hud_now();
    }
  }

  public change_layer_length(meters: number): void {
    const clamped = clamp_layer_length(meters);
    if (this.progress.layer_length_meters === clamped) return;

    this.progress.layer_length_meters = clamped;
    this.rebuild_world(clamped, this.progress.unlocked_layer);
    this.camera.x = WORLD_CONFIG.spawn_x - 18;
    this.camera.y = WORLD_CONFIG.surface_y + 6;
    this.audio_manager.play_upgrade();
    this.save_now();
    this.sync_hud_now();
  }

  public return_to_surface(): void {
    this.player_manager.return_to_surface();
    this.sync_hud_now();
  }

  public toggle_mute(): void {
    const next = !this.progress.muted;
    this.progress.muted = next;
    this.audio_manager.set_muted(next);
    this.save_now();
    this.sync_hud_now();
  }

  public unlock_audio(): void {
    this.audio_manager.unlock();
  }

  public confirm_reset(): void {
    this.save_manager.clear();
    const keep_length = this.progress.layer_length_meters;
    this.progress = create_initial_progress(keep_length);
    this.audio_manager.set_muted(false);
    this.rebuild_world(keep_length, 0);
    this.has_save = false;
    this.events.emit("has_save_changed", false);
    this.sync_hud_now();
  }

  public handle_key_down(code: string, key: string): { prevent_default: boolean; close_drawer: boolean } {
    const already_down = this.keys.has(code);
    this.keys.add(code);

    if (this.game_state !== "PLAYING") {
      return { prevent_default: false, close_drawer: false };
    }

    let prevent_default = false;
    let close_drawer = false;

    if ((code === "Space" || code === "KeyW" || code === "ArrowUp") && !already_down) {
      if (code === "Space") prevent_default = true;
      this.jump_queued = true;
    }

    if (key === "1") {
      this.progress.active_tool = "pickaxe";
      this.sync_hud_now();
    } else if (key === "2") {
      this.progress.active_tool = "shovel";
      this.sync_hud_now();
    } else if (key === "3") {
      this.progress.active_tool = "dynamite";
      this.sync_hud_now();
    } else if (key === "4") {
      this.progress.active_tool = "torch";
      this.sync_hud_now();
    } else if (code === "KeyF") {
      prevent_default = true;
      const placed =
        this.entity_manager.place_torch(
          this.player_manager.miner_x,
          this.player_manager.miner_y - 1.5,
          this.progress
        ) ||
        this.entity_manager.place_torch(
          this.player_manager.miner_x,
          this.player_manager.miner_y - 2.5,
          this.progress
        );
      if (placed) {
        this.sync_hud_now();
      }
    } else if (code === "Escape") {
      close_drawer = true;
    }

    return { prevent_default, close_drawer };
  }

  public handle_key_up(code: string): void {
    this.keys.delete(code);
  }

  public handle_pointer_down(
    client_x: number,
    client_y: number,
    button: number
  ): boolean {
    if (this.game_state !== "PLAYING") return false;
    this.audio_manager.unlock();
    this.update_pointer_world(client_x, client_y);
    this.pointer.inside = true;

    if (button === 2) {
      this.player_manager.place_reach_torch(
        this.pointer.world_x,
        this.pointer.world_y,
        this.progress
      );
      this.sync_hud_now();
      return false;
    }

    if (button !== 0) return false;

    const tool = this.progress.active_tool;
    if (tool === "dynamite") {
      const ok = this.entity_manager.throw_dynamite(
        this.player_manager.miner_x,
        this.player_manager.miner_y,
        this.pointer.world_x,
        this.pointer.world_y,
        this.progress
      );
      if (!ok) {
        this.entity_manager.add_floating_text(
          this.player_manager.miner_x,
          this.player_manager.miner_y - 6,
          "Out of Dynamite!",
          "Buy more in Auto-Tools",
          "#f87171"
        );
      }
      this.sync_hud_now();
      return false;
    }

    if (tool === "torch") {
      const ok = this.player_manager.place_reach_torch(
        this.pointer.world_x,
        this.pointer.world_y,
        this.progress
      );
      if (!ok && this.progress.torch_count <= 0) {
        this.entity_manager.add_floating_text(
          this.player_manager.miner_x,
          this.player_manager.miner_y - 6,
          "Out of Torches!",
          "Buy more in Auto-Tools",
          "#f87171"
        );
      }
      this.sync_hud_now();
      return false;
    }

    this.pointer.down = true;
    return true;
  }

  public handle_pointer_move(client_x: number, client_y: number): void {
    this.pointer.inside = true;
    this.update_pointer_world(client_x, client_y);
  }

  public handle_pointer_up(): void {
    this.pointer.down = false;
  }

  public handle_pointer_leave(): void {
    this.pointer.inside = false;
    this.pointer.down = false;
  }

  public handle_wheel(delta_y: number): void {
    if (this.game_state !== "PLAYING") return;
    const delta =
      delta_y > 0
        ? -RENDERER_CONFIG.wheel_zoom_step
        : RENDERER_CONFIG.wheel_zoom_step;
    const min_scale = this.canvas
      ? Math.max(
          RENDERER_CONFIG.min_camera_scale,
          this.canvas.clientWidth / (WORLD_CONFIG.world_width - 8)
        )
      : 4.2;
    this.camera.scale = Math.max(
      min_scale,
      Math.min(RENDERER_CONFIG.max_camera_scale, this.camera.scale + delta)
    );
  }

  private rebuild_world(layer_length_meters: number, unlocked_layer: number): void {
    this.entity_manager.clear_for_world_reset();
    this.world_manager.configure_layer_length(layer_length_meters, unlocked_layer);
    this.entity_manager.populate_surface_and_starters();
    this.player_manager.place_at_spawn();
    this.entity_manager.sync_drones(
      this.progress.auto_tools.mole_drone,
      this.player_manager.miner_x,
      this.player_manager.miner_y
    );
  }

  private update_pointer_world(client_x: number, client_y: number): void {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const sx = client_x - rect.left;
    const sy = client_y - rect.top;
    this.pointer.screen_x = sx;
    this.pointer.screen_y = sy;
    this.pointer.world_x =
      this.camera.x + (sx - rect.width * 0.5) / this.camera.scale;
    this.pointer.world_y =
      this.camera.y + (sy - rect.height * 0.5) / this.camera.scale;
  }

  private start_loop(): void {
    this.stop_loop();
    this.last_time = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.last_time) / 1000));
      this.last_time = now;
      this.step_frame(dt, now);
      this.raf_id = requestAnimationFrame(tick);
    };
    this.raf_id = requestAnimationFrame(tick);
  }

  private stop_loop(): void {
    if (this.raf_id !== 0) {
      cancelAnimationFrame(this.raf_id);
      this.raf_id = 0;
    }
  }

  private step_frame(dt: number, now_ms: number): void {
    if (!this.canvas) return;

    const dpr = Math.min(RENDERER_CONFIG.max_dpr, window.devicePixelRatio || 1);
    const view_w = this.canvas.clientWidth;
    const view_h = this.canvas.clientHeight;
    if (
      this.canvas.width !== Math.floor(view_w * dpr) ||
      this.canvas.height !== Math.floor(view_h * dpr)
    ) {
      this.canvas.width = Math.floor(view_w * dpr);
      this.canvas.height = Math.floor(view_h * dpr);
    }

    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const min_scale = Math.max(
      RENDERER_CONFIG.min_camera_scale,
      view_w / (WORLD_CONFIG.world_width - 8)
    );
    if (this.camera.scale < min_scale) this.camera.scale = min_scale;

    if (this.game_state === "PLAYING") {
      if (this.pointer.inside) {
        this.pointer.world_x =
          this.camera.x + (this.pointer.screen_x - view_w * 0.5) / this.camera.scale;
        this.pointer.world_y =
          this.camera.y + (this.pointer.screen_y - view_h * 0.5) / this.camera.scale;
      }

      let input_x = 0;
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) input_x -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) input_x += 1;

      const jump_held =
        this.keys.has("Space") ||
        this.keys.has("KeyW") ||
        this.keys.has("ArrowUp");
      const jump_just_pressed = this.jump_queued;
      this.jump_queued = false;

      this.player_manager.step_physics(
        dt,
        input_x,
        jump_just_pressed,
        jump_held,
        this.progress.unlocked_layer
      );

      this.player_manager.step_mining(
        dt,
        this.pointer.down,
        this.pointer.world_x,
        this.pointer.world_y,
        this.progress
      );

      const cur_depth = this.world_manager.get_depth_meters(
        this.player_manager.miner_y
      );
      if (cur_depth > this.progress.max_depth_meters) {
        this.progress.max_depth_meters = cur_depth;
      }

      const target_cam_x = this.player_manager.miner_x;
      const target_cam_y =
        this.player_manager.miner_y + RENDERER_CONFIG.camera_target_y_offset;
      const lerp = Math.min(1, dt * RENDERER_CONFIG.camera_follow_lerp);
      this.camera.x += (target_cam_x - this.camera.x) * lerp;
      this.camera.y += (target_cam_y - this.camera.y) * lerp;
    } else {
      this.camera.x =
        RENDERER_CONFIG.title_camera_base_x +
        Math.sin(now_ms * RENDERER_CONFIG.title_camera_sway_speed) *
          RENDERER_CONFIG.title_camera_sway_amp;
      this.camera.y = WORLD_CONFIG.surface_y + 4;
    }

    const half_vw = view_w / (2 * this.camera.scale);
    const half_vh = view_h / (2 * this.camera.scale);
    this.camera.x = Math.max(
      half_vw,
      Math.min(WORLD_CONFIG.world_width - half_vw, this.camera.x)
    );
    this.camera.y = Math.max(
      Math.min(WORLD_CONFIG.surface_y - 4, half_vh - 12),
      Math.min(this.world_manager.height - half_vh, this.camera.y)
    );

    const view_min_y = this.camera.y - half_vh;
    const view_max_y = this.camera.y + half_vh;

    this.world_manager.tick_count++;
    if (this.world_manager.camera_shake > 0) {
      this.world_manager.camera_shake = Math.max(
        0,
        this.world_manager.camera_shake - dt * 16
      );
    }

    this.world_manager.ensure_generated_up_to_y(
      Math.max(view_max_y + 64, this.player_manager.miner_y + 80),
      this.progress.unlocked_layer
    );
    this.world_manager.step_cellular_physics(view_min_y, view_max_y);
    this.entity_manager.step_all(
      dt,
      this.progress,
      this.player_manager.miner_x,
      this.player_manager.miner_y
    );
    this.world_manager.update_lighting(
      view_min_y,
      view_max_y,
      this.progress,
      this.player_manager.miner_x,
      this.player_manager.miner_y,
      this.entity_manager.torches,
      this.entity_manager.drones,
      this.entity_manager.dynamites
    );

    const hover =
      this.game_state === "PLAYING" && this.pointer.inside
        ? { x: this.pointer.world_x, y: this.pointer.world_y }
        : null;

    this.renderer_manager.render(
      ctx,
      view_w,
      view_h,
      this.world_manager,
      this.entity_manager,
      this.player_manager,
      this.camera,
      this.progress,
      hover,
      now_ms / 1000
    );

    this.hud_timer += dt;
    if (this.hud_timer >= RENDERER_CONFIG.hud_sync_interval_sec) {
      this.hud_timer = 0;
      const snap = this.build_hud_snapshot(hover);
      this.events.emit("hud_updated", snap);
      if (this.game_state === "PLAYING") {
        this.audio_manager.set_bgm_layer(snap.current_layer_index);
      }
    }

    this.save_timer += dt;
    if (
      this.save_timer >= SAVE_CONFIG.autosave_interval_sec &&
      this.game_state === "PLAYING"
    ) {
      this.save_timer = 0;
      this.save_now();
    }
  }

  private save_now(): void {
    this.save_manager.save(this.progress);
  }

  private sync_hud_now(): void {
    const hover = this.pointer.inside
      ? { x: this.pointer.world_x, y: this.pointer.world_y }
      : null;
    this.events.emit("hud_updated", this.build_hud_snapshot(hover));
  }

  private build_hud_snapshot(
    hover_world: { x: number; y: number } | null
  ): HudSnapshot {
    const sell_mult = get_sell_multiplier(this.progress.upgrades.appraisal);
    let satchel_count = 0;
    let satchel_value = 0;
    for (const [id, qty] of Object.entries(this.progress.satchel)) {
      if (qty <= 0) continue;
      satchel_count += qty;
      const def = TREASURE_BY_ID[id];
      if (def) satchel_value += Math.round(def.base_value * sell_mult) * qty;
    }

    let hovered_material: string | null = null;
    let hovered_hardness = 0;
    if (hover_world) {
      const gx = Math.floor(hover_world.x);
      const gy = Math.floor(hover_world.y);
      if (this.world_manager.in_bounds(gx, gy)) {
        const m_id = this.world_manager.mat[
          this.world_manager.idx(gx, gy)
        ] as MaterialId;
        if (m_id !== MaterialId.AIR && m_id !== MaterialId.WATER) {
          const def = MATERIALS[m_id];
          hovered_material = def.name;
          hovered_hardness = def.hardness;
        }
      }
    }

    const cur_layer = this.world_manager.get_layer_at_y(
      Math.max(WORLD_CONFIG.surface_y, this.player_manager.miner_y)
    );
    const seismic_lvl = this.progress.auto_tools.seismic_thumper;
    const seismic_frac =
      seismic_lvl > 0
        ? Math.min(
            1,
            this.entity_manager.seismic_timer / get_seismic_interval(seismic_lvl)
          )
        : 0;

    return {
      coins: this.progress.coins,
      total_coins_earned: this.progress.total_coins_earned,
      total_voxels_mined: this.progress.total_voxels_mined,
      current_depth_meters: this.world_manager.get_depth_meters(
        this.player_manager.miner_y
      ),
      max_depth_meters: this.progress.max_depth_meters,
      current_layer_index: cur_layer.index,
      unlocked_layer: this.progress.unlocked_layer,
      layer_length_meters: this.progress.layer_length_meters,
      satchel: { ...this.progress.satchel },
      satchel_count,
      satchel_capacity: get_satchel_capacity(this.progress.upgrades.satchel_size),
      satchel_value,
      discovered: [...this.progress.discovered],
      upgrades: { ...this.progress.upgrades },
      auto_tools: { ...this.progress.auto_tools },
      dynamite_count: this.progress.dynamite_count,
      torch_count: this.progress.torch_count,
      active_tool: this.progress.active_tool,
      muted: this.progress.muted,
      near_locked_seal: this.world_manager.get_nearest_locked_seal(
        this.camera.y,
        this.player_manager.miner_y,
        this.progress.unlocked_layer
      ),
      hovered_material,
      hovered_hardness,
      seismic_cooldown_frac: seismic_frac,
    };
  }
}
