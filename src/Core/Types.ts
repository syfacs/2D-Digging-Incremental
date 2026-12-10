export enum MaterialId {
  AIR = 0,
  SAND = 1,
  GRAVEL = 2,
  CLAY = 3,
  DIRT = 4,
  RED_DIRT = 5,
  SANDSTONE = 6,
  SHALE = 7,
  LIMESTONE = 8,
  STONE = 9,
  GRANITE = 10,
  BASALT = 11,
  OBSIDIAN = 12,
  STARSTONE = 13,
  SEAL_BEDROCK = 14,
  WATER = 15,
  OASIS_GRASS = 16,
  MAGMA_ROCK = 17,
  VOLCANIC_SLAG = 18,
  BRIMSTONE = 19,
  ABYSSAL_STONE = 20,
  HADAL_CORAL = 21,
  VOIDSTONE = 22,
  RIFT_CRYSTAL = 23,
  ELDRITCH_SLATE = 24,
  ANOMALY_MATTER = 25,
  SOUL_ASH = 26,
  HELLSTONE = 27,
}

export type PhysicsBehavior =
  | "none"
  | "granular_fast"
  | "granular_clump"
  | "crumble_soft"
  | "solid_hard"
  | "seal";

export type SoundClass = "sand" | "gravel" | "dirt" | "stone" | "obsidian" | "seal";

export interface MaterialDef extends Record<string, unknown> {
  id: MaterialId;
  name: string;
  hardness: number;
  physics: PhysicsBehavior;
  sound_class: SoundClass;
  colors: [number, number, number][];
  outline: [number, number, number];
  shovel_mult: number;
  pick_mult: number;
  emissive: number;
}

export type RarityTier = "common" | "uncommon" | "rare" | "epic" | "legendary";

export interface RarityDef extends Record<string, unknown> {
  id: RarityTier;
  label: string;
  color: string;
  chime_chord: number[];
}

export interface TreasureDef extends Record<string, unknown> {
  id: string;
  name: string;
  layer_index: number;
  rarity: RarityTier;
  base_value: number;
  weight: number;
  sprite: string[];
  palette: Record<string, string>;
  glint_color: string;
}

export interface LayerTemplateDef extends Record<string, unknown> {
  index: number;
  name: string;
  subtitle: string;
  depth: number | null;
  unlock_cost: number;
  primary_materials: { id: MaterialId; weight: number }[];
  cave_frequency: number;
  treasure_density: number;
  bg_tint: [number, number, number];
  ambient_glow: number;
  seal_color: [number, number, number];
  seal_rune_color: [number, number, number];
}

export interface LayerDef extends LayerTemplateDef {
  start_y: number;
  end_y: number;
}

export interface EmbeddedTreasure {
  uid: number;
  def_id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  total_pixels: number;
  state: "buried" | "popped" | "collected";
  px: number;
  py: number;
  vx: number;
  vy: number;
  pop_age: number;
  glint_phase: number;
}

export interface DebrisParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  r: number;
  g: number;
  b: number;
  life: number;
  max_life: number;
  settled: boolean;
  bounces: number;
  is_spark: boolean;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  subtext?: string;
  color: string;
  age: number;
  max_age: number;
}

export interface TorchEntity {
  x: number;
  y: number;
  phase: number;
}

export interface DynamiteEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuse: number;
  max_fuse: number;
}

export interface AutoDiggerEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  target_x: number;
  target_y: number;
  dig_cooldown: number;
  drill_angle: number;
  facing: number;
}

export interface SeismicBeamFx {
  x: number;
  start_y: number;
  end_y: number;
  age: number;
  max_age: number;
}

export interface WaterRipple {
  x: number;
  surface_y: number;
  age: number;
  max_age: number;
  max_radius: number;
  strength: number;
}

export interface WaterDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  max_age: number;
  kind: "splash" | "foam" | "bubble";
}

export interface PalmTreeProp {
  x: number;
  base_y: number;
  fall_y: number;
  vy: number;
  height: number;
  curve: number;
  frond_seed: number;
  falling: boolean;
  fall_angle: number;
  fall_angular_vel: number;
  fall_dir: -1 | 1;
}

export interface SurfaceFloraProp {
  x: number;
  y: number;
  kind: "bush" | "lotus" | "cattail" | "reed" | "grass";
  height: number;
  falling: boolean;
  vy: number;
  rot: number;
  rot_vel: number;
  fall_age: number;
}

export interface TraderCampProp {
  x: number;
  y: number;
  start_y: number;
  vy: number;
  tilt: number;
  tilt_vel: number;
  falling: boolean;
  collapsed: boolean;
}

export type ActiveToolId = "pickaxe" | "shovel" | "dynamite" | "torch";

export type ToolSpriteKey =
  | "pickaxe"
  | "shovel"
  | "dynamite"
  | "torch"
  | "coin"
  | "drone"
  | "beam";

export type HudIconKey =
  | "backpack"
  | "upgrades"
  | "tools"
  | "layers"
  | "surface_up"
  | "sound_on"
  | "sound_off";

export interface HudIconDef extends Record<string, unknown> {
  key: HudIconKey;
  src: string;
  alt: string;
  default_size: number;
}

export interface SpriteAssetDef extends Record<string, unknown> {
  sprite: string[];
  palette: Record<string, string>;
}

export interface HotbarToolDef extends Record<string, unknown> {
  id: ActiveToolId;
  key_num: string;
  label: string;
  has_count: boolean;
}

export type UpgradeKey =
  | "pick_power"
  | "dig_radius"
  | "swing_speed"
  | "satchel_size"
  | "appraisal"
  | "lantern";

export type AutoToolKey =
  | "mole_drone"
  | "drill_power"
  | "seismic_thumper"
  | "magnet_coil";

export interface UpgradeDef extends Record<string, unknown> {
  key: UpgradeKey;
  name: string;
  description: string;
  max_level: number;
  base_cost: number;
  cost_mult: number;
  effect_label: (level: number) => string;
}

export interface AutoToolDef extends Record<string, unknown> {
  key: AutoToolKey;
  name: string;
  description: string;
  max_level: number;
  base_cost: number;
  cost_mult: number;
  sprite_key: ToolSpriteKey;
  effect_label: (level: number) => string;
}

export type LeadVoice =
  | "oud"
  | "marimba"
  | "crystal"
  | "stone_organ"
  | "volcanic"
  | "celestial"
  | "sonar"
  | "void_bell"
  | "anomaly"
  | "hell_organ";

export interface BgmThemeDef extends Record<string, unknown> {
  name: string;
  bpm: number;
  lead_voice: LeadVoice;
  filter_freq: number;
  delay_wet: number;
  delay_time: number;
  lead: (number | null)[];
  arp: (number | null)[];
  bass: (number | null)[];
  chords: number[][];
  pulse: number[];
}

export interface PlayerProgress {
  coins: number;
  total_coins_earned: number;
  total_voxels_mined: number;
  max_depth_meters: number;
  unlocked_layer: number;
  layer_length_meters: number;
  satchel: Record<string, number>;
  discovered: string[];
  upgrades: Record<UpgradeKey, number>;
  auto_tools: Record<AutoToolKey, number>;
  dynamite_count: number;
  torch_count: number;
  active_tool: ActiveToolId;
  muted: boolean;
}

export interface HudSnapshot {
  coins: number;
  total_coins_earned: number;
  total_voxels_mined: number;
  current_depth_meters: number;
  max_depth_meters: number;
  current_layer_index: number;
  unlocked_layer: number;
  layer_length_meters: number;
  satchel: Record<string, number>;
  satchel_count: number;
  satchel_capacity: number;
  satchel_value: number;
  discovered: string[];
  upgrades: Record<UpgradeKey, number>;
  auto_tools: Record<AutoToolKey, number>;
  dynamite_count: number;
  torch_count: number;
  active_tool: ActiveToolId;
  muted: boolean;
  near_locked_seal: number | null;
  hovered_material: string | null;
  hovered_hardness: number;
  seismic_cooldown_frac: number;
}

export interface CameraState {
  x: number;
  y: number;
  scale: number;
}

export interface PointerState {
  down: boolean;
  screen_x: number;
  screen_y: number;
  world_x: number;
  world_y: number;
  inside: boolean;
}

export type GameState = "TITLE" | "PLAYING";

export type DrawerTab = "satchel" | "upgrades" | "tools" | "layers";

export interface GameEventMap extends Record<string, unknown> {
  hud_updated: HudSnapshot;
  game_state_changed: GameState;
  has_save_changed: boolean;
}
