import { ECONOMY_CONFIG, get_dig_radius, get_lantern_radius } from "../Configs/Economy";
import { PLAYER_CONFIG } from "../Configs/Player";
import { RENDERER_CONFIG } from "../Configs/Renderer";
import { WORLD_CONFIG } from "../Configs/World";
import { BaseManager } from "../Core/BaseManager";
import { CameraState, MaterialId, PlayerProgress } from "../Core/Types";
import { MATERIALS } from "../Data/Material";
import { TREASURE_BY_ID } from "../Data/Treasure";
import { EntityManager } from "./EntityManager";
import { PlayerManager } from "./PlayerManager";
import { VoxelWorldManager } from "./VoxelWorldManager";

const TREASURE_RGB_CACHE: Record<
  string,
  Record<string, [number, number, number]>
> = {};

function get_treasure_pixel_rgb(
  def_id: string,
  ch: string
): [number, number, number] | null {
  let map = TREASURE_RGB_CACHE[def_id];
  if (!map) {
    map = {};
    const def = TREASURE_BY_ID[def_id];
    if (def) {
      for (const [k, hex] of Object.entries(def.palette)) {
        const clean = hex.replace("#", "");
        const n = parseInt(clean, 16);
        map[k] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      }
    }
    TREASURE_RGB_CACHE[def_id] = map;
  }
  return map[ch] ?? null;
}

export class RendererManager extends BaseManager {
  private bg_off_canvas: HTMLCanvasElement;
  private bg_off_ctx: CanvasRenderingContext2D;
  private bg_off_image_data: ImageData | null = null;
  private bg_off_height = 0;

  private off_canvas: HTMLCanvasElement;
  private off_ctx: CanvasRenderingContext2D;
  private off_image_data: ImageData | null = null;
  private off_height = 0;

  private water_off_canvas: HTMLCanvasElement;
  private water_off_ctx: CanvasRenderingContext2D;
  private water_off_image_data: ImageData | null = null;
  private water_off_height = 0;

  constructor() {
    super();
    this.bg_off_canvas = document.createElement("canvas");
    this.bg_off_canvas.width = WORLD_CONFIG.world_width;
    this.bg_off_canvas.height = 180;
    const bg_ctx = this.bg_off_canvas.getContext("2d", { alpha: true });
    if (!bg_ctx) throw new Error("Failed to create background terrain canvas context");
    this.bg_off_ctx = bg_ctx;

    this.off_canvas = document.createElement("canvas");
    this.off_canvas.width = WORLD_CONFIG.world_width;
    this.off_canvas.height = 180;
    const ctx = this.off_canvas.getContext("2d", { alpha: true });
    if (!ctx) throw new Error("Failed to create offscreen canvas context");
    this.off_ctx = ctx;

    this.water_off_canvas = document.createElement("canvas");
    this.water_off_canvas.width = WORLD_CONFIG.world_width;
    this.water_off_canvas.height = 180;
    const w_ctx = this.water_off_canvas.getContext("2d", { alpha: true });
    if (!w_ctx) throw new Error("Failed to create water overlay canvas context");
    this.water_off_ctx = w_ctx;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    view_w: number,
    view_h: number,
    world: VoxelWorldManager,
    entities: EntityManager,
    player: PlayerManager,
    camera: CameraState,
    progress: PlayerProgress,
    hover_world: { x: number; y: number } | null,
    time_sec: number
  ): void {
    const scale = camera.scale;
    const shake_x =
      world.camera_shake > 0.1 ? (Math.random() - 0.5) * world.camera_shake * 1.8 : 0;
    const shake_y =
      world.camera_shake > 0.1 ? (Math.random() - 0.5) * world.camera_shake * 1.8 : 0;

    const half_vw = view_w / (2 * scale);
    const half_vh = view_h / (2 * scale);

    const view_min_x = camera.x - half_vw;
    const view_min_y = camera.y - half_vh;
    const view_max_y = camera.y + half_vh;

    const to_screen_x = (wx: number) => (wx - view_min_x) * scale + shake_x;
    const to_screen_y = (wy: number) => (wy - view_min_y) * scale + shake_y;

    ctx.imageSmoothingEnabled = false;

    this.draw_sky_and_parallax(ctx, view_w, view_h, camera, time_sec);

    // Prepare both cavern back-wall/water-bg buffer and solid foreground walls buffer in one pass
    const terrain_bounds = this.prepare_terrain_buffers(
      world,
      entities,
      player,
      progress,
      view_min_y,
      view_max_y,
      to_screen_x,
      to_screen_y,
      scale,
      time_sec
    );

    // 1. Background cavern back-walls & background water base
    if (terrain_bounds) {
      ctx.drawImage(
        this.bg_off_canvas,
        0,
        0,
        WORLD_CONFIG.world_width,
        terrain_bounds.rows,
        terrain_bounds.dest_x,
        terrain_bounds.dest_y,
        terrain_bounds.dest_w,
        terrain_bounds.dest_h
      );
    }

    // 2. Surface props, flora, cattails/reeds, and falling physical objects (in front of cavern back-wall, BEHIND solid terrain walls)
    const surface_screen_y = to_screen_y(WORLD_CONFIG.surface_y);
    if (surface_screen_y > -360) {
      this.draw_surface_props(ctx, entities, to_screen_x, to_screen_y, scale, time_sec);
    }

    if (surface_screen_y > -200 && surface_screen_y < view_h + 220) {
      this.draw_oasis_water_details(
        ctx,
        entities,
        to_screen_x,
        to_screen_y,
        scale,
        time_sec
      );
    }

    this.draw_popped_treasures(
      ctx,
      world,
      entities,
      view_min_y,
      view_max_y,
      to_screen_x,
      to_screen_y,
      scale
    );

    this.draw_dynamites(ctx, entities, to_screen_x, to_screen_y, scale, time_sec);
    this.draw_particles(ctx, entities, to_screen_x, to_screen_y, scale, false);
    this.draw_water_splash_droplets(ctx, entities, to_screen_x, to_screen_y, scale);

    // 3. Solid foreground terrain walls (occludes all falling props, debris, dynamites, and popped items)
    if (terrain_bounds) {
      ctx.drawImage(
        this.off_canvas,
        0,
        0,
        WORLD_CONFIG.world_width,
        terrain_bounds.rows,
        terrain_bounds.dest_x,
        terrain_bounds.dest_y,
        terrain_bounds.dest_w,
        terrain_bounds.dest_h
      );
    }

    // 4. Embedded treasure glints, mounted torches, beams, drones & miner
    this.draw_buried_treasure_glints(
      ctx,
      world,
      entities,
      player,
      progress,
      view_min_y,
      view_max_y,
      to_screen_x,
      to_screen_y,
      scale,
      time_sec
    );

    this.draw_torches(
      ctx,
      entities,
      view_min_y,
      view_max_y,
      to_screen_x,
      to_screen_y,
      scale,
      time_sec
    );

    this.draw_seismic_beams(ctx, entities, to_screen_x, to_screen_y, scale);
    this.draw_drones(ctx, entities, to_screen_x, to_screen_y, scale, time_sec);
    this.draw_miner(ctx, player, progress, to_screen_x, to_screen_y, scale);

    // 5. Foreground translucent water veil rendered IN FRONT of player & submerged entities
    this.draw_water_foreground_overlay(
      ctx,
      world,
      entities,
      view_min_y,
      view_max_y,
      to_screen_x,
      to_screen_y,
      scale,
      time_sec
    );

    // 6. Surface ripples, underwater bubbles & bright impact sparks
    this.draw_water_ripples_and_bubbles(
      ctx,
      world,
      entities,
      to_screen_x,
      to_screen_y,
      scale,
      time_sec
    );

    this.draw_particles(ctx, entities, to_screen_x, to_screen_y, scale, true);
    this.draw_seal_banner(
      ctx,
      world,
      progress,
      view_w,
      view_min_y,
      view_max_y,
      to_screen_y,
      time_sec
    );

    if (hover_world) {
      this.draw_reticle(
        ctx,
        entities,
        player,
        hover_world,
        progress,
        to_screen_x,
        to_screen_y,
        scale
      );
    }

    this.draw_floating_texts(ctx, entities, to_screen_x, to_screen_y);
  }

  private draw_sky_and_parallax(
    ctx: CanvasRenderingContext2D,
    view_w: number,
    view_h: number,
    camera: CameraState,
    time_sec: number
  ): void {
    const depth_below_surface = Math.max(0, camera.y - WORLD_CONFIG.surface_y);
    const sky_blend = Math.max(0, Math.min(1, 1 - (depth_below_surface - 18) / 48));

    ctx.fillStyle = "#0e111d";
    ctx.fillRect(0, 0, view_w, view_h);

    if (sky_blend <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = sky_blend;

    const horizon_y = Math.min(
      view_h,
      Math.max(
        0,
        (WORLD_CONFIG.surface_y - (camera.y - view_h / (2 * camera.scale))) *
          camera.scale
      )
    );
    const sky_grad = ctx.createLinearGradient(0, 0, 0, Math.max(120, horizon_y + 80));
    sky_grad.addColorStop(0, "#4a72ea");
    sky_grad.addColorStop(0.55, "#6895f5");
    sky_grad.addColorStop(1, "#a9cdff");
    ctx.fillStyle = sky_grad;
    ctx.fillRect(0, 0, view_w, Math.min(view_h, horizon_y + 140));

    const px = camera.x * camera.scale;
    const py_offset = (WORLD_CONFIG.surface_y - camera.y) * camera.scale * 0.28;

    const sun_x = view_w * 0.22 - px * 0.03;
    const sun_y = Math.max(46, horizon_y - 220 + py_offset * 0.3);
    const sun_glow = ctx.createRadialGradient(sun_x, sun_y, 8, sun_x, sun_y, 68);
    sun_glow.addColorStop(0, "rgba(255, 250, 210, 0.96)");
    sun_glow.addColorStop(0.38, "rgba(255, 236, 148, 0.52)");
    sun_glow.addColorStop(1, "rgba(255, 236, 148, 0)");
    ctx.fillStyle = sun_glow;
    ctx.beginPath();
    ctx.arc(sun_x, sun_y, 68, 0, Math.PI * 2);
    ctx.fill();

    const cloud_defs = [
      { bx: 0.12, by: -235, w: 96, h: 24, spd: 3.5 },
      { bx: 0.38, by: -265, w: 120, h: 28, spd: 2.6 },
      { bx: 0.66, by: -215, w: 88, h: 22, spd: 4.1 },
      { bx: 0.88, by: -250, w: 112, h: 26, spd: 3.0 },
    ];
    for (const c of cloud_defs) {
      const cx =
        (((c.bx * view_w + time_sec * c.spd - px * 0.05) % (view_w + 220)) +
          (view_w + 220)) %
          (view_w + 220) -
        110;
      const cy = horizon_y + c.by + py_offset * 0.25;
      if (cy > -60 && cy < view_h) {
        this.draw_pixel_cloud(ctx, Math.round(cx), Math.round(cy), c.w, c.h);
      }
    }

    const m_base_y = horizon_y - 28 + py_offset * 0.45;
    this.draw_mountain_range(
      ctx,
      view_w,
      m_base_y,
      -px * 0.08,
      "#8da0b8",
      "#7589a3",
      135,
      1.0
    );
    this.draw_mountain_range(
      ctx,
      view_w,
      m_base_y + 26,
      -px * 0.14 + 180,
      "#9fa89c",
      "#889284",
      92,
      0.85
    );

    const dune_y = horizon_y + 8 + py_offset * 0.65;
    this.draw_desert_dunes(
      ctx,
      view_w,
      view_h,
      dune_y,
      -px * 0.22,
      "#ccb970",
      "#bfa95e",
      34,
      true
    );
    this.draw_desert_dunes(
      ctx,
      view_w,
      view_h,
      dune_y + 38,
      -px * 0.34 + 90,
      "#dbca80",
      "#cbb66a",
      28,
      false
    );

    ctx.restore();
  }

  private draw_pixel_cloud(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number
  ): void {
    const p = 4;
    ctx.fillStyle = "#c5dcfb";
    ctx.fillRect(x + p * 2, y + h - p * 2, w - p * 4, p * 2);
    ctx.fillStyle = "#eaf3ff";
    ctx.fillRect(x + p, y + p * 2, w - p * 2, h - p * 3);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x + p * 4, y, w * 0.42, p * 3);
    ctx.fillRect(x + w * 0.45, y + p, w * 0.34, p * 2);
  }

  private draw_mountain_range(
    ctx: CanvasRenderingContext2D,
    view_w: number,
    base_y: number,
    scroll_x: number,
    light_col: string,
    shade_col: string,
    max_height: number,
    freq: number
  ): void {
    const peaks = [
      { x: 0.14, h: 1.0, w: 180 },
      { x: 0.31, h: 0.68, w: 150 },
      { x: 0.51, h: 0.94, w: 205 },
      { x: 0.74, h: 0.72, w: 170 },
      { x: 0.92, h: 0.82, w: 185 },
    ];
    for (const pk of peaks) {
      const cx = pk.x * view_w + ((scroll_x * freq) % view_w);
      const h = pk.h * max_height;
      const w = pk.w;
      ctx.fillStyle = light_col;
      ctx.beginPath();
      ctx.moveTo(cx - w, base_y + 120);
      ctx.lineTo(cx, base_y - h);
      ctx.lineTo(cx + w * 0.15, base_y + 120);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = shade_col;
      ctx.beginPath();
      ctx.moveTo(cx, base_y - h);
      ctx.lineTo(cx + w, base_y + 120);
      ctx.lineTo(cx + w * 0.1, base_y + 120);
      ctx.closePath();
      ctx.fill();
    }
  }

  private draw_desert_dunes(
    ctx: CanvasRenderingContext2D,
    view_w: number,
    view_h: number,
    base_y: number,
    scroll_x: number,
    fill_col: string,
    ridge_col: string,
    amp: number,
    with_cacti: boolean
  ): void {
    if (base_y > view_h + 80) return;
    ctx.fillStyle = fill_col;
    ctx.beginPath();
    ctx.moveTo(0, view_h);
    const step = 12;
    for (let sx = 0; sx <= view_w + step; sx += step) {
      const t = (sx - scroll_x) * 0.0042;
      const dy = Math.sin(t) * amp + Math.sin(t * 2.3 + 1.2) * (amp * 0.38);
      ctx.lineTo(sx, base_y + dy);
    }
    ctx.lineTo(view_w, view_h);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = ridge_col;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let sx = 0; sx <= view_w + step; sx += step) {
      const t = (sx - scroll_x) * 0.0042;
      const dy = Math.sin(t) * amp + Math.sin(t * 2.3 + 1.2) * (amp * 0.38);
      if (sx === 0) ctx.moveTo(sx, base_y + dy + 16);
      else ctx.lineTo(sx, base_y + dy + 16);
    }
    ctx.stroke();

    if (with_cacti) {
      const cactus_xs = [0.09, 0.24, 0.36, 0.58, 0.79, 0.91];
      for (let i = 0; i < cactus_xs.length; i++) {
        const cx = Math.round(
          ((((cactus_xs[i] * view_w + scroll_x * 0.7) % (view_w + 120)) +
            (view_w + 120)) %
            (view_w + 120)) -
            60
        );
        const t = (cx - scroll_x) * 0.0042;
        const cy = Math.round(
          base_y + Math.sin(t) * amp + Math.sin(t * 2.3 + 1.2) * (amp * 0.38) + 8
        );
        const ch = 26 + (i % 3) * 10;
        const p = 3;
        ctx.fillStyle = "#809b52";
        ctx.fillRect(cx - p, cy - ch, p * 2, ch);
        ctx.fillRect(cx - p * 4, cy - ch + p * 3, p * 3, p * 2);
        ctx.fillRect(cx - p * 4, cy - ch, p * 2, p * 4);
        ctx.fillRect(cx + p, cy - ch + p * 5, p * 3, p * 2);
        ctx.fillRect(cx + p * 2, cy - ch + p * 2, p * 2, p * 4);
        ctx.fillStyle = "#99b865";
        ctx.fillRect(cx - p, cy - ch, p, ch - p);
      }
    }
  }

  private draw_surface_props(
    ctx: CanvasRenderingContext2D,
    entities: EntityManager,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number,
    scale: number,
    time_sec: number
  ): void {
    if (!entities.camp.collapsed) {
      const cx = Math.round(to_screen_x(entities.camp.x));
      const cy = Math.round(to_screen_y(entities.camp.y));
      const p = Math.max(2, Math.round(scale * 0.85));

      ctx.save();
      ctx.translate(cx, cy);
      if (entities.camp.tilt !== 0) {
        ctx.rotate(entities.camp.tilt);
      }

      ctx.fillStyle = "#4a2b12";
      ctx.fillRect(-p * 7, -p * 10, p * 2, p * 10);
      ctx.fillRect(p * 6, -p * 10, p * 2, p * 10);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#c94c38" : "#f3e5c3";
        ctx.fillRect(-p * 8 + i * p * 2, -p * 12, p * 2, p * 3);
      }
      ctx.fillStyle = "#5e2318";
      ctx.fillRect(-p * 8, -p * 13, p * 16, p);
      ctx.fillStyle = "#7c4a21";
      ctx.fillRect(-p * 4, -p * 4, p * 7, p * 4);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(-p * 3, -p * 5, p * 5, p * 2);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(-p * 2, -p * 5, p * 2, p);

      ctx.restore();
    }

    for (const palm of entities.palms) {
      const sway = palm.falling ? 0 : Math.sin(time_sec * 1.4 + palm.frond_seed) * 0.9;
      const trunk_w = Math.max(3, Math.round(scale * 1.15));
      const base_sx = Math.round(to_screen_x(palm.x));
      const base_sy = Math.round(to_screen_y(palm.fall_y));

      ctx.save();
      ctx.translate(base_sx, base_sy);
      if (palm.fall_angle !== 0) {
        ctx.rotate(palm.fall_angle);
      }

      let top_rel_x = 0;
      let top_rel_y = 0;
      const segs = Math.floor(palm.height / 2);

      for (let s = 0; s < segs; s++) {
        const frac = s / segs;
        const rx = (palm.curve * frac * frac * 2.2 + sway * frac * frac * 0.6) * scale;
        const ry = -s * 2 * scale;
        top_rel_x = rx;
        top_rel_y = ry;

        const sx = Math.round(rx - trunk_w * 0.5);
        const sy = Math.round(ry - scale * 2);
        const sh = Math.ceil(scale * 2.1);

        ctx.fillStyle = "#2d1c0c";
        ctx.fillRect(sx - 2, sy, trunk_w + 4, sh);
        ctx.fillStyle = s % 2 === 0 ? "#a87d4b" : "#8a6236";
        ctx.fillRect(sx, sy, trunk_w, sh);
        ctx.fillStyle = s % 2 === 0 ? "#c99e67" : "#a87d4b";
        ctx.fillRect(sx, sy, Math.max(2, Math.floor(trunk_w * 0.45)), sh);
      }

      const fx = Math.round(top_rel_x);
      const fy = Math.round(top_rel_y - scale);
      const frond_angles = [-2.55, -2.05, -1.55, -1.05, -0.55, -0.15, 0.25, 2.9];
      for (let fi = 0; fi < frond_angles.length; fi++) {
        const ang = frond_angles[fi] + sway * 0.04;
        const len = (7.5 + (fi % 3) * 1.6) * scale;
        const steps = 6;
        for (let st = 0; st < steps; st++) {
          const t = st / steps;
          const droop = t * t * scale * 3.8;
          const px = Math.round(fx + Math.cos(ang) * len * t);
          const py = Math.round(fy + Math.sin(ang) * len * t * 0.72 + droop);
          const leaf_w = Math.round(scale * (2.6 - t * 1.1));
          const leaf_h = Math.round(scale * (1.8 - t * 0.4));

          ctx.fillStyle = "#18360e";
          ctx.fillRect(
            px - leaf_w * 0.5 - 1,
            py - leaf_h * 0.5 - 1,
            leaf_w + 2,
            leaf_h + 2
          );
          ctx.fillStyle = st < 3 ? "#5cb828" : "#3d8f1c";
          ctx.fillRect(px - leaf_w * 0.5, py - leaf_h * 0.5, leaf_w, leaf_h);
          if (st >= 1 && st <= 4) {
            ctx.fillStyle = "#8ee03f";
            ctx.fillRect(
              px - leaf_w * 0.4,
              py - leaf_h * 0.5,
              Math.max(2, leaf_w * 0.6),
              Math.max(2, leaf_h * 0.45)
            );
          }
        }
      }
      ctx.fillStyle = "#3d220a";
      ctx.fillRect(fx - scale, fy, scale * 2.2, scale * 1.5);
      ctx.fillStyle = "#6e4219";
      ctx.fillRect(fx - scale * 0.8, fy + 1, scale * 1.6, scale);

      ctx.restore();
    }

    for (const fl of entities.flora) {
      if (fl.kind !== "bush" && fl.kind !== "lotus") continue;
      const sx = Math.round(to_screen_x(fl.x));
      const sy = Math.round(to_screen_y(fl.y));
      const u = Math.max(2, Math.round(scale * 0.85));

      ctx.save();
      ctx.translate(sx, sy);
      if (fl.rot !== 0) {
        ctx.rotate(fl.rot);
      }

      if (fl.kind === "bush") {
        ctx.fillStyle = "#16330e";
        ctx.fillRect(-u * 3, -u * 3, u * 6, u * 3);
        ctx.fillStyle = "#3d8a22";
        ctx.fillRect(-u * 2.5, -u * 2.6, u * 5, u * 2.4);
        ctx.fillStyle = "#73c736";
        ctx.fillRect(-u * 2, -u * 3.2, u * 3, u * 1.4);
      } else if (fl.kind === "lotus") {
        ctx.fillStyle = "#183810";
        ctx.fillRect(-u * 3.5, -u * 1.8, u * 7, u * 1.8);
        ctx.fillStyle = "#4ea327";
        ctx.fillRect(-u * 3, -u * 1.5, u * 6, u * 1.2);
        ctx.fillStyle = "#5c124f";
        ctx.fillRect(-u * 2.2, -u * 3.6, u * 4.4, u * 2.2);
        ctx.fillStyle = "#d946ef";
        ctx.fillRect(-u * 1.8, -u * 3.3, u * 3.6, u * 1.8);
        ctx.fillStyle = "#f5d0fe";
        ctx.fillRect(-u * 0.8, -u * 3.5, u * 1.6, u * 1.1);
      }

      ctx.restore();
    }
  }

  private prepare_terrain_buffers(
    world: VoxelWorldManager,
    entities: EntityManager,
    player: PlayerManager,
    progress: PlayerProgress,
    view_min_y: number,
    view_max_y: number,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number,
    scale: number,
    time_sec: number
  ): { rows: number; dest_x: number; dest_y: number; dest_w: number; dest_h: number } | null {
    const start_y = Math.max(0, Math.floor(view_min_y) - 2);
    const end_y = Math.min(world.height - 1, Math.ceil(view_max_y) + 2);
    const rows = end_y - start_y + 1;
    if (rows <= 0) return null;

    if (rows > this.off_height || !this.off_image_data) {
      this.off_height = Math.max(rows + 16, 180);
      this.off_canvas.height = this.off_height;
      this.off_image_data = this.off_ctx.createImageData(
        WORLD_CONFIG.world_width,
        this.off_height
      );
    }
    if (rows > this.bg_off_height || !this.bg_off_image_data) {
      this.bg_off_height = Math.max(rows + 16, 180);
      this.bg_off_canvas.height = this.bg_off_height;
      this.bg_off_image_data = this.bg_off_ctx.createImageData(
        WORLD_CONFIG.world_width,
        this.bg_off_height
      );
    }

    const solid_data = this.off_image_data.data;
    const bg_data = this.bg_off_image_data.data;
    const w = world.width;
    const pulse = 0.72 + Math.sin(time_sec * 3.2) * 0.28;
    const lantern_x = player.miner_x;
    const lantern_y = player.miner_y - PLAYER_CONFIG.torso_offset_y;
    const lantern_r = get_lantern_radius(progress.upgrades.lantern);
    const lantern_r_sq = lantern_r * lantern_r;

    for (let ry = 0; ry < rows; ry++) {
      const y = start_y + ry;
      const layer = world.get_layer_at_y(y);
      const bg_tint = layer.bg_tint;
      const row_off = y * w;
      const out_row_off = ry * w * 4;

      for (let x = 0; x < w; x++) {
        const i = row_off + x;
        const p_idx = out_row_off + x * 4;
        const m_id = world.mat[i] as MaterialId;

        if (m_id === MaterialId.AIR) {
          solid_data[p_idx + 3] = 0;
          if (y < world.surface_profile[x]) {
            bg_data[p_idx + 3] = 0;
          } else {
            const light = world.light_map[i] / 255;
            const wall_l = Math.max(0.14, light * 0.56);
            const tex = (((x >> 1) + (y >> 1)) & 1) === 0 ? 1.0 : 0.88;
            bg_data[p_idx] = Math.min(255, Math.floor(bg_tint[0] * wall_l * tex));
            bg_data[p_idx + 1] = Math.min(255, Math.floor(bg_tint[1] * wall_l * tex));
            bg_data[p_idx + 2] = Math.min(255, Math.floor(bg_tint[2] * wall_l * tex));
            bg_data[p_idx + 3] = 255;
          }
          continue;
        }

        if (m_id === MaterialId.WATER) {
          solid_data[p_idx + 3] = 0;
          // Soft background water base behind props/miner; foreground water veil renders after miner
          const is_surface = y > 0 && world.mat[i - w] === MaterialId.AIR;
          const is_subsurface =
            y > 1 && !is_surface && world.mat[i - w * 2] === MaterialId.AIR;
          const raw_light = world.light_map[i] / 255;
          const w_light = Math.min(1, Math.max(0.18, raw_light * 0.85 + 0.15));
          const ripple = Math.sin((x + y * 2) * 0.25 - time_sec * 2.2) * 10;

          let wr: number;
          let wg: number;
          let wb: number;
          let wa: number;
          if (is_surface) {
            wr = 92 * w_light;
            wg = 212 * w_light;
            wb = 204 * w_light;
            wa = RENDERER_CONFIG.water_bg_alpha;
          } else if (is_subsurface) {
            wr = (36 + ripple * 0.35) * w_light;
            wg = (182 + ripple * 0.5) * w_light;
            wb = (168 + ripple * 0.45) * w_light;
            wa = RENDERER_CONFIG.water_bg_alpha;
          } else {
            const depth_shade = Math.max(
              0.56,
              1 - Math.max(0, y - WORLD_CONFIG.surface_y) * 0.008
            );
            wr = (18 + ripple * 0.2) * depth_shade * w_light;
            wg = (146 + ripple * 0.45) * depth_shade * w_light;
            wb = (134 + ripple * 0.35) * depth_shade * w_light;
            wa = RENDERER_CONFIG.water_bg_alpha;
          }

          if (y >= world.surface_profile[x]) {
            const wall_l = Math.max(0.12, raw_light * 0.48);
            const alpha_f = wa / 255;
            bg_data[p_idx] = Math.min(
              255,
              (wr * alpha_f + bg_tint[0] * wall_l * (1 - alpha_f)) | 0
            );
            bg_data[p_idx + 1] = Math.min(
              255,
              (wg * alpha_f + bg_tint[1] * wall_l * (1 - alpha_f)) | 0
            );
            bg_data[p_idx + 2] = Math.min(
              255,
              (wb * alpha_f + bg_tint[2] * wall_l * (1 - alpha_f)) | 0
            );
            bg_data[p_idx + 3] = 255;
          } else {
            bg_data[p_idx] = Math.min(255, wr | 0);
            bg_data[p_idx + 1] = Math.min(255, wg | 0);
            bg_data[p_idx + 2] = Math.min(255, wb | 0);
            bg_data[p_idx + 3] = wa;
          }
          continue;
        }

        // Solid foreground terrain wall (transparent in bg buffer, opaque in solid buffer)
        bg_data[p_idx + 3] = 0;

        const def = MATERIALS[m_id];
        let r: number;
        let g: number;
        let b: number;

        const t_idx = world.treasure_grid[i];
        let is_treasure_pixel = false;
        if (t_idx !== -1) {
          const dx_l = x - lantern_x;
          const dy_l = y - lantern_y;
          const dist_l_sq = dx_l * dx_l + dy_l * dy_l;
          if (
            dist_l_sq <= lantern_r_sq &&
            world.light_map[i] > RENDERER_CONFIG.treasure_reveal_min_light
          ) {
            const tr = entities.treasures[t_idx];
            if (tr && tr.state === "buried") {
              const ch = TREASURE_BY_ID[tr.def_id]?.sprite[y - tr.y]?.[x - tr.x];
              if (ch && ch !== ".") {
                const rgb = get_treasure_pixel_rgb(tr.def_id, ch);
                if (rgb) {
                  const edge_frac = Math.min(1, (lantern_r - Math.sqrt(dist_l_sq)) / 3.5);
                  const base_col = def.colors[world.color_var[i] % def.colors.length];
                  r = (base_col[0] * (1 - edge_frac) + rgb[0] * edge_frac) | 0;
                  g = (base_col[1] * (1 - edge_frac) + rgb[1] * edge_frac) | 0;
                  b = (base_col[2] * (1 - edge_frac) + rgb[2] * edge_frac) | 0;
                  is_treasure_pixel = true;
                } else {
                  const c = def.colors[world.color_var[i] % def.colors.length];
                  r = c[0];
                  g = c[1];
                  b = c[2];
                }
              } else {
                const c = def.colors[world.color_var[i] % def.colors.length];
                r = c[0];
                g = c[1];
                b = c[2];
              }
            } else {
              const c = def.colors[world.color_var[i] % def.colors.length];
              r = c[0];
              g = c[1];
              b = c[2];
            }
          } else {
            const c = def.colors[world.color_var[i] % def.colors.length];
            r = c[0];
            g = c[1];
            b = c[2];
          }
        } else if (m_id === MaterialId.SEAL_BEDROCK) {
          const is_rune =
            ((x % 10 === 4 || x % 10 === 5) && y % 2 === 0) ||
            (x % 10 === 2 && y % 3 === 0);
          if (is_rune) {
            r = Math.floor(layer.seal_rune_color[0] * pulse);
            g = Math.floor(layer.seal_rune_color[1] * pulse);
            b = Math.floor(layer.seal_rune_color[2] * pulse);
          } else {
            const c = def.colors[world.color_var[i] % def.colors.length];
            r = c[0];
            g = c[1];
            b = c[2];
          }
        } else {
          const c = def.colors[world.color_var[i] % def.colors.length];
          r = c[0];
          g = c[1];
          b = c[2];
        }

        if (!is_treasure_pixel) {
          const up_air =
            y > 0 &&
            (world.mat[i - w] === MaterialId.AIR ||
              world.mat[i - w] === MaterialId.WATER);
          const down_air =
            y < world.height - 1 && world.mat[i + w] === MaterialId.AIR;
          const left_air =
            x > 0 &&
            (world.mat[i - 1] === MaterialId.AIR ||
              world.mat[i - 1] === MaterialId.WATER);
          const right_air =
            x < w - 1 &&
            (world.mat[i + 1] === MaterialId.AIR ||
              world.mat[i + 1] === MaterialId.WATER);

          if (up_air || down_air || left_air || right_air) {
            const o = def.outline;
            r = (r * 0.45 + o[0] * 0.55) | 0;
            g = (g * 0.45 + o[1] * 0.55) | 0;
            b = (b * 0.45 + o[2] * 0.55) | 0;
          }

          if (world.max_hp[i] > 2 && world.hp[i] < world.max_hp[i]) {
            const dmg_frac = 1 - world.hp[i] / world.max_hp[i];
            const crack_pattern = ((x * 7 + y * 13) & 3) === 0 || dmg_frac > 0.6;
            if (crack_pattern) {
              const darken = 1 - dmg_frac * 0.58;
              r = (r * darken) | 0;
              g = (g * darken) | 0;
              b = (b * darken) | 0;
            }
          }
        }

        const raw_light = world.light_map[i] / 255;
        const light = raw_light * raw_light * 0.35 + raw_light * 0.65;

        solid_data[p_idx] = Math.min(255, (r * light) | 0);
        solid_data[p_idx + 1] = Math.min(255, (g * light) | 0);
        solid_data[p_idx + 2] = Math.min(255, (b * light) | 0);
        solid_data[p_idx + 3] = 255;
      }
    }

    this.bg_off_ctx.putImageData(
      this.bg_off_image_data,
      0,
      0,
      0,
      0,
      WORLD_CONFIG.world_width,
      rows
    );
    this.off_ctx.putImageData(
      this.off_image_data,
      0,
      0,
      0,
      0,
      WORLD_CONFIG.world_width,
      rows
    );

    return {
      rows,
      dest_x: Math.floor(to_screen_x(0)),
      dest_y: Math.floor(to_screen_y(start_y)),
      dest_w: Math.ceil(WORLD_CONFIG.world_width * scale),
      dest_h: Math.ceil(rows * scale),
    };
  }

  private draw_oasis_water_details(
    ctx: CanvasRenderingContext2D,
    entities: EntityManager,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number,
    scale: number,
    time_sec: number
  ): void {
    for (const fl of entities.flora) {
      if (fl.kind !== "cattail" && fl.kind !== "reed") continue;
      const sway = fl.falling ? 0 : Math.sin(time_sec * 2.1 + fl.x * 0.3) * 0.5;
      const base_x = Math.round(to_screen_x(fl.x));
      const base_y = Math.round(to_screen_y(fl.y));
      const h_px = Math.round(fl.height * scale);
      const sway_px = Math.round(sway * scale);
      const stem_w = Math.max(2, Math.round(scale * 0.48));

      ctx.save();
      ctx.translate(base_x, base_y);
      if (fl.rot !== 0) {
        ctx.rotate(fl.rot);
      }

      ctx.fillStyle = "#3f8f29";
      ctx.fillRect(Math.round(sway_px * 0.5 - stem_w * 0.5), -h_px, stem_w, h_px);

      if (fl.kind === "cattail") {
        const head_w = Math.max(4, Math.round(scale * 1.1));
        const head_h = Math.max(8, Math.round(scale * 2.4));
        ctx.fillStyle = "#2d1407";
        ctx.fillRect(sway_px - head_w * 0.5 - 1, -h_px + 2, head_w + 2, head_h + 2);
        ctx.fillStyle = "#733818";
        ctx.fillRect(sway_px - head_w * 0.5, -h_px + 3, head_w, head_h);
        ctx.fillStyle = "#9c5227";
        ctx.fillRect(
          sway_px - head_w * 0.5,
          -h_px + 3,
          Math.max(2, head_w * 0.45),
          head_h - 2
        );
      }

      ctx.restore();
    }
  }

  private draw_popped_treasures(
    ctx: CanvasRenderingContext2D,
    world: VoxelWorldManager,
    entities: EntityManager,
    view_min_y: number,
    view_max_y: number,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number,
    scale: number
  ): void {
    for (const tr of entities.treasures) {
      if (tr.state !== "popped") continue;
      if (tr.py < view_min_y - 12 || tr.py > view_max_y + 12) continue;

      const def = TREASURE_BY_ID[tr.def_id];
      if (!def) continue;

      const cx = Math.floor(tr.px);
      const cy = Math.floor(tr.py);
      const local_light = world.in_bounds(cx, cy)
        ? world.light_map[world.idx(cx, cy)] / 255
        : 1;
      if (local_light < 0.08) continue;

      const sx = Math.round(to_screen_x(tr.px - tr.width * 0.5));
      const sy = Math.round(to_screen_y(tr.py - tr.height * 0.5));
      const pix = Math.max(2, Math.round(scale * 0.96));

      ctx.save();
      ctx.globalAlpha = Math.min(1, Math.max(0.25, local_light * 1.1));
      for (let r = 0; r < def.sprite.length; r++) {
        const row = def.sprite[r];
        for (let c = 0; c < row.length; c++) {
          const ch = row[c];
          if (ch === ".") continue;
          ctx.fillStyle = def.palette[ch] ?? "#ffffff";
          ctx.fillRect(sx + c * pix, sy + r * pix, pix, pix);
        }
      }
      ctx.restore();
    }
  }

  private draw_buried_treasure_glints(
    ctx: CanvasRenderingContext2D,
    world: VoxelWorldManager,
    entities: EntityManager,
    player: PlayerManager,
    progress: PlayerProgress,
    view_min_y: number,
    view_max_y: number,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number,
    scale: number,
    time_sec: number
  ): void {
    const lantern_x = player.miner_x;
    const lantern_y = player.miner_y - PLAYER_CONFIG.torso_offset_y;
    const lantern_r = get_lantern_radius(progress.upgrades.lantern);
    const lantern_r_sq = lantern_r * lantern_r;

    for (const tr of entities.treasures) {
      if (tr.state !== "buried") continue;
      if (tr.py < view_min_y - 12 || tr.py > view_max_y + 12) continue;

      const def = TREASURE_BY_ID[tr.def_id];
      if (!def) continue;

      const dx_l = tr.px - lantern_x;
      const dy_l = tr.py - lantern_y;
      if (dx_l * dx_l + dy_l * dy_l > lantern_r_sq) continue;

      const cx = Math.floor(tr.px);
      const cy = Math.floor(tr.py);
      const light = world.in_bounds(cx, cy)
        ? world.light_map[world.idx(cx, cy)]
        : 0;
      if (light < RENDERER_CONFIG.treasure_glint_min_light) continue;

      const sparkle = Math.sin(time_sec * 3.8 + tr.glint_phase);
      if (sparkle > 0.7) {
        const sx = Math.round(to_screen_x(tr.x + tr.width * 0.4));
        const sy = Math.round(to_screen_y(tr.y + tr.height * 0.35));
        const sz = Math.max(1, Math.round(scale * 0.55 * ((sparkle - 0.7) / 0.3)));
        ctx.fillStyle = def.glint_color;
        ctx.fillRect(sx - sz * 2, sy - 1, sz * 4 + 1, 2);
        ctx.fillRect(sx - 1, sy - sz * 2, 2, sz * 4 + 1);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sx - 1, sy - 1, 2, 2);
      }
    }
  }

  private draw_torches(
    ctx: CanvasRenderingContext2D,
    entities: EntityManager,
    view_min_y: number,
    view_max_y: number,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number,
    scale: number,
    time_sec: number
  ): void {
    const p = Math.max(2, Math.round(scale * 0.75));
    for (const t of entities.torches) {
      if (t.y < view_min_y - 10 || t.y > view_max_y + 10) continue;
      const sx = Math.round(to_screen_x(t.x));
      const sy = Math.round(to_screen_y(t.y));
      const flick = Math.sin(time_sec * 14 + t.phase) * 0.5 + 0.5;

      const glow_r = scale * (5 + flick * 1.5);
      const grad = ctx.createRadialGradient(sx, sy - p * 2, 2, sx, sy - p * 2, glow_r);
      grad.addColorStop(0, "rgba(255, 198, 72, 0.36)");
      grad.addColorStop(1, "rgba(255, 145, 32, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy - p * 2, glow_r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#3b210c";
      ctx.fillRect(sx - p * 0.6, sy - p * 1.5, p * 1.2, p * 3.5);
      ctx.fillStyle = "#855024";
      ctx.fillRect(sx - p * 0.4, sy - p * 1.2, p * 0.8, p * 2.8);
      ctx.fillStyle = "#f97316";
      ctx.fillRect(sx - p, sy - p * 3.2, p * 2, p * 2);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(sx - p * 0.6, sy - p * (2.8 + flick * 0.8), p * 1.2, p * 1.5);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(sx - p * 0.3, sy - p * 2.4, p * 0.6, p * 0.7);
    }
  }

  private draw_seismic_beams(
    ctx: CanvasRenderingContext2D,
    entities: EntityManager,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number,
    scale: number
  ): void {
    for (const b of entities.seismic_beams) {
      const alpha = Math.max(0, 1 - b.age / b.max_age);
      const sx = to_screen_x(b.x);
      const y0 = to_screen_y(b.start_y);
      const y1 = to_screen_y(b.end_y);
      const w = scale * (3.2 + (1 - alpha) * 3);

      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(sx - w * 0.5, y0, w, y1 - y0);
      ctx.fillStyle = "#fef9c3";
      ctx.fillRect(sx - w * 0.22, y0, w * 0.44, y1 - y0);
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, y1, scale * (2 + b.age * 24), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private draw_dynamites(
    ctx: CanvasRenderingContext2D,
    entities: EntityManager,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number,
    scale: number,
    time_sec: number
  ): void {
    const p = Math.max(2, Math.round(scale * 0.75));
    for (const d of entities.dynamites) {
      const sx = Math.round(to_screen_x(d.x));
      const sy = Math.round(to_screen_y(d.y));
      const flash = Math.sin(time_sec * 36) > 0;

      ctx.fillStyle = "#290a0a";
      ctx.fillRect(sx - p * 1.4, sy - p * 2.2, p * 2.8, p * 4.2);
      ctx.fillStyle = flash ? "#ef4444" : "#dc2626";
      ctx.fillRect(sx - p, sy - p * 1.8, p * 2, p * 3.4);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(sx - p, sy - p * 0.4, p * 2, p * 0.8);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(sx - p * 0.4, sy - p * 3.2, p * 0.8, p * 1.2);
    }
  }

  private draw_drones(
    ctx: CanvasRenderingContext2D,
    entities: EntityManager,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number,
    scale: number,
    time_sec: number
  ): void {
    const p = Math.max(2, Math.round(scale * 0.78));
    for (const d of entities.drones) {
      const bob = Math.sin(time_sec * 6 + d.id * 2) * scale * 0.45;
      const sx = Math.round(to_screen_x(d.x));
      const sy = Math.round(to_screen_y(d.y) + bob);
      const dir = d.facing >= 0 ? 1 : -1;

      ctx.save();
      ctx.fillStyle = "rgba(254, 240, 138, 0.16)";
      ctx.beginPath();
      ctx.arc(sx, sy, scale * 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "#1f160c";
      ctx.fillRect(sx - p * 2.5, sy - p * 2, p * 5, p * 3.8);
      ctx.fillStyle = "#d98a2b";
      ctx.fillRect(sx - p * 2, sy - p * 1.6, p * 4, p * 3);
      ctx.fillStyle = "#f6c453";
      ctx.fillRect(sx - p * 1.8, sy - p * 1.6, p * 3.6, p);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(sx + (dir > 0 ? p * 0.4 : -p * 1.4), sy - p * 0.6, p, p);

      const drill_wiggle = Math.sin(d.drill_angle) > 0 ? 0 : 1;
      const nose_x = dir > 0 ? sx + p * 2.5 : sx - p * 4.5;
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(nose_x, sy - p * 1.1, p * 2, p * 2.2);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(
        nose_x + (dir > 0 ? p * 0.5 : 0),
        sy - p * 0.5 + drill_wiggle,
        p * 1.5,
        p
      );

      const prop_w = Math.sin(time_sec * 32 + d.id) > 0 ? p * 4 : p * 2;
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(sx - prop_w * 0.5, sy - p * 2.8, prop_w, Math.max(2, p * 0.55));
    }
  }

  private draw_miner(
    ctx: CanvasRenderingContext2D,
    player: PlayerManager,
    progress: PlayerProgress,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number,
    scale: number
  ): void {
    const sx = Math.round(to_screen_x(player.miner_x));
    const by = Math.round(to_screen_y(player.miner_y));
    const px = Math.max(1.5, scale * 0.42);
    const dir = player.miner_facing >= 0 ? 1 : -1;

    const aura = ctx.createRadialGradient(
      sx + dir * px * 2,
      by - px * 11,
      2,
      sx,
      by - px * 7,
      scale * 7.5
    );
    aura.addColorStop(0, "rgba(255, 224, 130, 0.24)");
    aura.addColorStop(1, "rgba(255, 190, 70, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(sx, by - px * 7, scale * 7.5, 0, Math.PI * 2);
    ctx.fill();

    const is_moving = player.miner_grounded && Math.abs(player.miner_vx) > 2;
    const step_phase = Math.floor(player.walk_cycle * 0.75) % 4;
    const legs_row_11 = !player.miner_grounded
      ? "..oDo.oDo.."
      : is_moving && step_phase === 1
        ? "..oDo..oDo."
        : is_moving && step_phase === 3
          ? "...oDo.oDo."
          : "...oDoDo...";
    const legs_row_12 = !player.miner_grounded
      ? "..oBo.oBo.."
      : is_moving && step_phase === 1
        ? ".oBBo..oBo."
        : is_moving && step_phase === 3
          ? "...oBo.oBBo"
          : "...oBoBo...";
    const legs_row_13 = !player.miner_grounded
      ? "..oo...oo.."
      : is_moving && step_phase === 1
        ? ".ooo...oo.."
        : is_moving && step_phase === 3
          ? "...oo..ooo."
          : "...oo.oo...";

    const sprite_rows = [
      "...ooooo...",
      "..oYHHYYo..",
      ".oYYYYYLLo.",
      ".ooSSSSSoo.",
      "..oSSSeSo..",
      "..oSSSSSo..",
      "..oRRRRRo..",
      ".oKoBBBBBo.",
      ".oGoBBLBBo.",
      ".oKoTTgTTo.",
      "..ooDDDDDo.",
      legs_row_11,
      legs_row_12,
      legs_row_13,
    ];

    const palette: Record<string, string> = {
      o: "#1b1624",
      Y: "#eab308",
      H: "#fef08a",
      L: "#ffffff",
      S: "#f5cba7",
      e: "#1b1624",
      R: "#dc4c3e",
      K: "#8a5024",
      G: "#facc15",
      B: "#2f74c0",
      T: "#784421",
      g: "#fbbf24",
      D: "#334155",
      b: "#6b3a19",
    };

    const fixed_rows = sprite_rows.map((row, idx) =>
      idx >= 11 ? row.replace(/B/g, "b") : row
    );

    const cols = 11;
    const rows = fixed_rows.length;
    const origin_x = -cols * 0.5;
    const origin_y = -rows;

    ctx.save();
    ctx.translate(sx, by);
    if (dir < 0) ctx.scale(-1, 1);

    for (let r = 0; r < rows; r++) {
      const row = fixed_rows[r];
      for (let c = 0; c < cols; c++) {
        const ch = row[c];
        if (ch === ".") continue;
        const fill = palette[ch];
        if (!fill) continue;
        ctx.fillStyle = fill;
        ctx.fillRect(
          Math.floor((origin_x + c) * px),
          Math.floor((origin_y + r) * px),
          Math.ceil(px),
          Math.ceil(px)
        );
      }
    }

    const swing_rad =
      player.swing_anim > 0
        ? -0.95 + Math.sin(player.swing_anim * Math.PI) * 2.15
        : 0.35;

    ctx.save();
    ctx.translate(px * 3.6, -px * 5.8);
    ctx.rotate(swing_rad);

    const tp = Math.max(1.5, px * 0.92);
    ctx.fillStyle = "#291709";
    ctx.fillRect(-tp * 0.8, -tp * 6.2, tp * 1.6, tp * 7.2);
    ctx.fillStyle = "#9a5b28";
    ctx.fillRect(-tp * 0.45, -tp * 5.8, tp * 0.9, tp * 6.4);

    if (progress.active_tool === "shovel") {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(-tp * 1.8, -tp * 8.4, tp * 3.6, tp * 3.0);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(-tp * 1.3, -tp * 7.9, tp * 2.6, tp * 2.1);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(-tp * 1.1, -tp * 7.8, tp * 1.1, tp * 1.4);
    } else if (progress.active_tool === "dynamite") {
      ctx.fillStyle = "#450a0a";
      ctx.fillRect(-tp * 1.1, -tp * 5.4, tp * 2.2, tp * 4.2);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(-tp * 0.7, -tp * 5.0, tp * 1.4, tp * 3.4);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(-tp * 0.4, -tp * 6.4, tp * 0.8, tp * 1.1);
    } else if (progress.active_tool === "torch") {
      ctx.fillStyle = "#f97316";
      ctx.fillRect(-tp * 1.1, -tp * 7.4, tp * 2.2, tp * 2.1);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(-tp * 0.6, -tp * 7.1, tp * 1.2, tp * 1.4);
    } else {
      const tier = progress.upgrades.pick_power;
      const head_col =
        tier >= 12
          ? "#38bdf8"
          : tier >= 8
            ? "#c084fc"
            : tier >= 4
              ? "#facc15"
              : "#cbd5e1";
      const shine_col =
        tier >= 12
          ? "#e0f2fe"
          : tier >= 8
            ? "#f3e8ff"
            : tier >= 4
              ? "#fef9c3"
              : "#f8fafc";
      const dark_col =
        tier >= 12
          ? "#0c4a6e"
          : tier >= 8
            ? "#4c1d95"
            : tier >= 4
              ? "#78350f"
              : "#334155";

      ctx.fillStyle = dark_col;
      ctx.fillRect(-tp * 3.0, -tp * 6.8, tp * 6.0, tp * 1.8);
      ctx.fillRect(-tp * 3.8, -tp * 5.6, tp * 1.4, tp * 1.4);
      ctx.fillRect(tp * 2.4, -tp * 5.6, tp * 1.4, tp * 1.4);

      ctx.fillStyle = head_col;
      ctx.fillRect(-tp * 2.5, -tp * 6.3, tp * 5.0, tp * 1.0);
      ctx.fillRect(-tp * 3.3, -tp * 5.4, tp * 1.0, tp * 0.9);
      ctx.fillRect(tp * 2.3, -tp * 5.4, tp * 1.0, tp * 0.9);

      ctx.fillStyle = shine_col;
      ctx.fillRect(-tp * 2.0, -tp * 6.3, tp * 4.0, tp * 0.45);
    }

    ctx.restore();
    ctx.restore();
  }

  private draw_water_foreground_overlay(
    ctx: CanvasRenderingContext2D,
    world: VoxelWorldManager,
    entities: EntityManager,
    view_min_y: number,
    view_max_y: number,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number,
    scale: number,
    time_sec: number
  ): void {
    const start_y = Math.max(0, Math.floor(view_min_y) - 2);
    const end_y = Math.min(world.height - 1, Math.ceil(view_max_y) + 2);
    const rows = end_y - start_y + 1;
    if (rows <= 0) return;

    if (rows > this.water_off_height || !this.water_off_image_data) {
      this.water_off_height = Math.max(rows + 16, 180);
      this.water_off_canvas.height = this.water_off_height;
      this.water_off_image_data = this.water_off_ctx.createImageData(
        WORLD_CONFIG.world_width,
        this.water_off_height
      );
    }

    const data = this.water_off_image_data.data;
    const w = world.width;
    const ripples = entities.water_ripples;
    let has_water = false;

    for (let ry = 0; ry < rows; ry++) {
      const y = start_y + ry;
      const row_off = y * w;
      const out_row_off = ry * w * 4;

      for (let x = 0; x < w; x++) {
        const i = row_off + x;
        const p_idx = out_row_off + x * 4;

        if (world.mat[i] !== MaterialId.WATER) {
          data[p_idx + 3] = 0;
          continue;
        }

        has_water = true;
        const is_surface = y > 0 && world.mat[i - w] === MaterialId.AIR;
        const is_subsurface =
          y > 1 && !is_surface && world.mat[i - w * 2] === MaterialId.AIR;
        const raw_light = world.light_map[i] / 255;
        const w_light = Math.min(1, Math.max(0.22, raw_light * 0.82 + 0.18));

        if (is_surface) {
          let ripple_boost = 0;
          for (let r_i = 0; r_i < ripples.length; r_i++) {
            const rp = ripples[r_i];
            if (Math.abs(y - rp.surface_y) > 2) continue;
            const t = rp.age / rp.max_age;
            const cur_r = 1 + t * rp.max_radius;
            const dx = Math.abs(x - rp.x);
            const crest = Math.exp(-Math.pow((dx - cur_r) * 0.85, 2));
            const trail = Math.exp(-Math.pow((dx - cur_r * 0.55) * 0.95, 2)) * 0.55;
            ripple_boost = Math.max(
              ripple_boost,
              (crest + trail) * (1 - t) * rp.strength
            );
          }

          const wave = Math.sin(x * 0.34 + time_sec * 3.4) * 0.5 + 0.5;
          const foam = Math.min(1, wave * 0.65 + ripple_boost * 0.95);
          data[p_idx] = Math.min(255, ((175 + foam * 80) * w_light) | 0);
          data[p_idx + 1] = Math.min(255, ((242 + foam * 13) * w_light) | 0);
          data[p_idx + 2] = Math.min(255, ((238 + foam * 17) * w_light) | 0);
          data[p_idx + 3] = Math.min(
            245,
            (RENDERER_CONFIG.water_fg_surface_alpha + ripple_boost * 48) | 0
          );
        } else {
          // Animated diagonal light-caustic shimmer in front of submerged player
          const caustic =
            Math.sin(x * 0.28 + y * 0.42 - time_sec * 2.8) * 0.5 +
            Math.sin(x * 0.16 - y * 0.3 + time_sec * 1.9) * 0.5;
          const shimmer = caustic > 0.45 ? (caustic - 0.45) * 44 : 0;

          if (is_subsurface) {
            data[p_idx] = Math.min(255, ((58 + shimmer) * w_light) | 0);
            data[p_idx + 1] = Math.min(255, ((218 + shimmer * 0.8) * w_light) | 0);
            data[p_idx + 2] = Math.min(255, ((204 + shimmer * 0.8) * w_light) | 0);
            data[p_idx + 3] = RENDERER_CONFIG.water_fg_subsurface_alpha;
          } else {
            const depth_shade = Math.max(
              0.62,
              1 - Math.max(0, y - WORLD_CONFIG.surface_y) * 0.007
            );
            data[p_idx] = Math.min(255, ((26 + shimmer * 0.7) * depth_shade * w_light) | 0);
            data[p_idx + 1] = Math.min(
              255,
              ((182 + shimmer * 0.7) * depth_shade * w_light) | 0
            );
            data[p_idx + 2] = Math.min(
              255,
              ((168 + shimmer * 0.7) * depth_shade * w_light) | 0
            );
            data[p_idx + 3] = RENDERER_CONFIG.water_fg_deep_alpha;
          }
        }
      }
    }

    if (!has_water) return;

    this.water_off_ctx.putImageData(
      this.water_off_image_data,
      0,
      0,
      0,
      0,
      WORLD_CONFIG.world_width,
      rows
    );

    const dest_x = Math.floor(to_screen_x(0));
    const dest_y = Math.floor(to_screen_y(start_y));
    const dest_w = Math.ceil(WORLD_CONFIG.world_width * scale);
    const dest_h = Math.ceil(rows * scale);

    ctx.drawImage(
      this.water_off_canvas,
      0,
      0,
      WORLD_CONFIG.world_width,
      rows,
      dest_x,
      dest_y,
      dest_w,
      dest_h
    );
  }

  private draw_water_splash_droplets(
    ctx: CanvasRenderingContext2D,
    entities: EntityManager,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number,
    scale: number
  ): void {
    for (const d of entities.water_droplets) {
      if (d.kind === "bubble") continue;
      const t = d.age / d.max_age;
      const alpha = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;
      const sx = Math.round(to_screen_x(d.x));
      const sy = Math.round(to_screen_y(d.y));
      const sz = Math.max(2, Math.round(d.size * scale));

      if (d.kind === "foam") {
        ctx.fillStyle = `rgba(236, 254, 255, ${(alpha * 0.94).toFixed(2)})`;
        ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
      } else {
        ctx.fillStyle = `rgba(72, 232, 218, ${(alpha * 0.9).toFixed(2)})`;
        ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
        ctx.fillStyle = `rgba(218, 255, 252, ${(alpha * 0.78).toFixed(2)})`;
        ctx.fillRect(
          sx - sz * 0.5,
          sy - sz * 0.5,
          Math.max(1, Math.floor(sz * 0.5)),
          Math.max(1, Math.floor(sz * 0.5))
        );
      }
    }
  }

  private draw_water_ripples_and_bubbles(
    ctx: CanvasRenderingContext2D,
    world: VoxelWorldManager,
    entities: EntityManager,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number,
    scale: number,
    time_sec: number
  ): void {
    // 1. Expanding pixel-art surface wave ripples (clipped to actual WATER cells)
    for (const rp of entities.water_ripples) {
      const t = rp.age / rp.max_age;
      const alpha = Math.max(0, (1 - t) * (1 - t * 0.35));
      if (alpha <= 0.02) continue;

      const cur_r = 1 + t * rp.max_radius;
      const inner_r = cur_r * 0.56;
      const sy = Math.floor(rp.surface_y);
      const lift_px = Math.max(1, Math.round(scale * (0.45 + rp.strength * 0.45) * (1 - t)));
      const pix = Math.max(2, Math.round(scale));

      for (const side of [-1, 1]) {
        const wx = Math.round(rp.x + side * cur_r);
        if (world.is_water(wx, sy) && !world.is_water(wx, sy - 1)) {
          const sx = Math.round(to_screen_x(wx));
          const screen_y = Math.round(to_screen_y(sy));
          ctx.fillStyle = `rgba(236, 254, 255, ${(alpha * 0.92).toFixed(2)})`;
          ctx.fillRect(sx, screen_y - lift_px, pix * 2, Math.max(2, Math.round(scale * 0.55)));
          ctx.fillStyle = `rgba(125, 249, 236, ${(alpha * 0.62).toFixed(2)})`;
          ctx.fillRect(
            sx - side * pix,
            screen_y + Math.round(scale * 0.35),
            pix * 2,
            Math.max(2, Math.round(scale * 0.45))
          );
        }

        if (inner_r >= 1.5) {
          const ix = Math.round(rp.x + side * inner_r);
          if (world.is_water(ix, sy) && !world.is_water(ix, sy - 1)) {
            const sx = Math.round(to_screen_x(ix));
            const screen_y = Math.round(to_screen_y(sy));
            ctx.fillStyle = `rgba(207, 250, 254, ${(alpha * 0.65).toFixed(2)})`;
            ctx.fillRect(
              sx,
              screen_y - Math.max(1, Math.round(lift_px * 0.55)),
              pix,
              Math.max(2, Math.round(scale * 0.4))
            );
          }
        }
      }

      const ring_w = cur_r * scale * 1.4;
      const ring_h = Math.max(2, scale * 0.45);
      const cx_grid = Math.round(rp.x);
      if (world.is_water(cx_grid, sy)) {
        let min_wx = cx_grid;
        let max_wx = cx_grid;
        const max_scan = Math.ceil(cur_r) + 2;
        while (min_wx > cx_grid - max_scan && world.is_water(min_wx - 1, sy)) {
          min_wx--;
        }
        while (max_wx < cx_grid + max_scan && world.is_water(max_wx + 1, sy)) {
          max_wx++;
        }
        const clip_x = to_screen_x(min_wx);
        const clip_w = (max_wx - min_wx + 1) * scale;
        const cx_px = Math.round(to_screen_x(rp.x));
        const cy_px = Math.round(to_screen_y(sy + 0.85));
        ctx.save();
        ctx.beginPath();
        ctx.rect(clip_x, cy_px - ring_h - 4, clip_w, ring_h * 2 + 8);
        ctx.clip();
        ctx.strokeStyle = `rgba(224, 252, 255, ${(alpha * 0.52).toFixed(2)})`;
        ctx.lineWidth = Math.max(1.5, scale * 0.28);
        ctx.beginPath();
        ctx.ellipse(cx_px, cy_px, ring_w * 0.5, ring_h, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. Rising underwater air bubbles (only inside WATER)
    for (const d of entities.water_droplets) {
      if (d.kind !== "bubble") continue;
      const t = d.age / d.max_age;
      const alpha = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;
      const sx = Math.round(to_screen_x(d.x));
      const sy = Math.round(to_screen_y(d.y));
      const sz = Math.max(2, Math.round(d.size * scale));

      const pulse = 0.85 + Math.sin(time_sec * 10 + d.x) * 0.15;
      const bsz = Math.max(2, Math.round(sz * pulse));
      ctx.fillStyle = `rgba(186, 248, 246, ${(alpha * 0.52).toFixed(2)})`;
      ctx.fillRect(sx - bsz * 0.5, sy - bsz * 0.5, bsz, bsz);
      ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.88).toFixed(2)})`;
      ctx.fillRect(
        sx - bsz * 0.5,
        sy - bsz * 0.5,
        Math.max(1, Math.floor(bsz * 0.45)),
        Math.max(1, Math.floor(bsz * 0.45))
      );
    }
  }

  private draw_particles(
    ctx: CanvasRenderingContext2D,
    entities: EntityManager,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number,
    scale: number,
    sparks_only: boolean
  ): void {
    for (const p of entities.particles) {
      if (p.is_spark !== sparks_only) continue;
      const alpha =
        p.life > p.max_life * 0.68
          ? Math.max(0, 1 - (p.life - p.max_life * 0.68) / (p.max_life * 0.32))
          : 1;
      const sx = Math.round(to_screen_x(p.x));
      const sy = Math.round(to_screen_y(p.y));
      const sz = Math.max(2, Math.round(p.size * scale));

      ctx.fillStyle = `rgba(${p.r},${p.g},${p.b},${alpha.toFixed(2)})`;
      ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
    }
  }

  private draw_seal_banner(
    ctx: CanvasRenderingContext2D,
    world: VoxelWorldManager,
    progress: PlayerProgress,
    view_w: number,
    view_min_y: number,
    view_max_y: number,
    to_screen_y: (y: number) => number,
    time_sec: number
  ): void {
    const next_idx = progress.unlocked_layer + 1;
    if (next_idx >= world.layers.length) return;
    const next_layer = world.layers[next_idx];
    const seal_y = next_layer.start_y;
    if (seal_y < view_min_y - 10 || seal_y > view_max_y + 10) return;

    const sy = Math.round(to_screen_y(seal_y));
    const pulse = 0.78 + Math.sin(time_sec * 3.5) * 0.22;

    ctx.save();
    ctx.font = '700 13px "Pixelify Sans", sans-serif';
    ctx.textAlign = "center";
    const label = `SEALED LAYER · ${next_layer.name.toUpperCase()} (${next_layer.unlock_cost.toLocaleString()}g)`;
    const tw = ctx.measureText(label).width + 24;
    ctx.fillStyle = "rgba(18, 22, 42, 0.88)";
    ctx.fillRect(view_w * 0.5 - tw * 0.5, sy - 13, tw, 26);
    ctx.strokeStyle = `rgba(245, 200, 66, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(view_w * 0.5 - tw * 0.5, sy - 13, tw, 26);
    ctx.fillStyle = "#fde047";
    ctx.fillText(label, view_w * 0.5, sy + 5);
    ctx.restore();
  }

  private draw_reticle(
    ctx: CanvasRenderingContext2D,
    entities: EntityManager,
    player: PlayerManager,
    hover: { x: number; y: number },
    progress: PlayerProgress,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number,
    scale: number
  ): void {
    const tool = progress.active_tool;
    const body_x = player.miner_x;
    const body_y = player.miner_y - PLAYER_CONFIG.torso_offset_y;
    const dx = hover.x - body_x;
    const dy = hover.y - body_y;
    const dist = Math.hypot(dx, dy);
    const max_reach = PLAYER_CONFIG.max_reach;
    const in_reach = dist <= max_reach;

    const target_x =
      in_reach || tool === "dynamite"
        ? hover.x
        : body_x + (dx / dist) * max_reach;
    const target_y =
      in_reach || tool === "dynamite"
        ? hover.y
        : body_y + (dy / dist) * max_reach;

    const sx = to_screen_x(target_x);
    const sy = to_screen_y(target_y);

    ctx.save();
    if (tool === "torch") {
      const can_place = entities.can_place_torch(target_x, target_y);
      if (can_place) {
        ctx.strokeStyle = in_reach
          ? "rgba(253, 224, 71, 0.9)"
          : "rgba(253, 224, 71, 0.45)";
      } else {
        ctx.strokeStyle = "rgba(248, 113, 113, 0.78)";
        ctx.setLineDash([4, 3]);
      }
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - scale * 1.5, sy - scale * 1.5, scale * 3, scale * 3);
    } else if (tool === "dynamite") {
      ctx.strokeStyle = "rgba(248, 113, 113, 0.85)";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(
        sx,
        sy,
        (11.5 + progress.upgrades.dig_radius * 0.9) * scale,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    } else {
      const r =
        get_dig_radius(progress.upgrades.dig_radius) *
        (tool === "shovel" ? ECONOMY_CONFIG.shovel_radius_mult : 1.0) *
        scale;
      ctx.strokeStyle = in_reach
        ? "rgba(254, 240, 138, 0.78)"
        : "rgba(254, 240, 138, 0.35)";
      if (!in_reach) ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = in_reach
        ? "rgba(255, 255, 255, 0.9)"
        : "rgba(255, 255, 255, 0.45)";
      ctx.fillRect(sx - 4, sy - 1, 8, 2);
      ctx.fillRect(sx - 1, sy - 4, 2, 8);
    }
    ctx.restore();
  }

  private draw_floating_texts(
    ctx: CanvasRenderingContext2D,
    entities: EntityManager,
    to_screen_x: (x: number) => number,
    to_screen_y: (y: number) => number
  ): void {
    ctx.save();
    ctx.textAlign = "center";
    for (const f of entities.floating_texts) {
      const alpha =
        f.age > f.max_age * 0.65
          ? Math.max(0, 1 - (f.age - f.max_age * 0.65) / (f.max_age * 0.35))
          : 1;
      const sx = Math.round(to_screen_x(f.x));
      const sy = Math.round(to_screen_y(f.y));

      ctx.globalAlpha = alpha;
      ctx.font = '700 15px "Pixelify Sans", sans-serif';
      ctx.fillStyle = "#0c1020";
      ctx.fillText(f.text, sx + 1.5, sy + 1.5);
      ctx.fillText(f.text, sx - 1, sy + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, sx, sy);

      if (f.subtext) {
        ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = "#0c1020";
        ctx.fillText(f.subtext, sx + 1, sy + 16);
        ctx.fillStyle = "#f8fafc";
        ctx.fillText(f.subtext, sx, sy + 15);
      }
    }
    ctx.restore();
  }
}
