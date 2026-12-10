import { WORLD_CONFIG } from "../Configs/World";

export function format_coins(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}k`;
  return Math.floor(n).toLocaleString();
}

export function hex_to_rgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function clamp_layer_length(meters: number | undefined): number {
  if (typeof meters !== "number" || !Number.isFinite(meters)) {
    return WORLD_CONFIG.default_layer_length_meters;
  }
  const snapped =
    Math.round(meters / WORLD_CONFIG.layer_length_step_meters) *
    WORLD_CONFIG.layer_length_step_meters;
  return Math.max(
    WORLD_CONFIG.min_layer_length_meters,
    Math.min(WORLD_CONFIG.max_layer_length_meters, snapped)
  );
}

export function get_layer_voxel_height(layer_length_meters: number): number {
  const clamped = Math.max(
    WORLD_CONFIG.min_layer_length_meters,
    Math.min(WORLD_CONFIG.max_layer_length_meters, Math.round(layer_length_meters))
  );
  return Math.max(40, Math.round(clamped / WORLD_CONFIG.meters_per_voxel));
}

export function get_hardness_tag(hardness: number): string {
  if (hardness === 0) return "";
  if (hardness <= 4) return "Loose · Crumbles Easily";
  if (hardness <= 28) return "Soft Earth";
  if (hardness <= 180) return "Hard Rock";
  if (hardness < 99999) return "Dense Bedrock";
  return "Locked Layer Seal";
}
