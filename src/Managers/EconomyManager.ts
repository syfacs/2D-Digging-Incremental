import {
  ECONOMY_CONFIG,
  get_sell_multiplier,
  get_upgrade_cost,
} from "../Configs/Economy";
import { BaseManager } from "../Core/BaseManager";
import { format_coins } from "../Core/Format";
import { AutoToolKey, PlayerProgress, UpgradeKey } from "../Core/Types";
import { AUTO_TOOLS } from "../Data/AutoTool";
import { TREASURE_BY_ID } from "../Data/Treasure";
import { UPGRADES } from "../Data/Upgrade";
import { AudioManager } from "./AudioManager";
import { EntityManager } from "./EntityManager";
import { PlayerManager } from "./PlayerManager";
import { VoxelWorldManager } from "./VoxelWorldManager";

export class EconomyManager extends BaseManager {
  private world: VoxelWorldManager;
  private entities: EntityManager;
  private player: PlayerManager;
  private audio: AudioManager;

  constructor(
    world: VoxelWorldManager,
    entities: EntityManager,
    player: PlayerManager,
    audio: AudioManager
  ) {
    super();
    this.world = world;
    this.entities = entities;
    this.player = player;
    this.audio = audio;
  }

  public sell_all(progress: PlayerProgress): boolean {
    const sell_mult = get_sell_multiplier(progress.upgrades.appraisal);
    let earned = 0;
    let sold_count = 0;

    for (const [id, qty] of Object.entries(progress.satchel)) {
      if (qty <= 0) continue;
      const def = TREASURE_BY_ID[id];
      if (!def) continue;
      earned += Math.round(def.base_value * sell_mult) * qty;
      sold_count += qty;
    }

    if (sold_count === 0) return false;
    progress.satchel = {};
    progress.coins += earned;
    progress.total_coins_earned += earned;
    this.audio.play_sell_coins(sold_count);
    this.entities.add_floating_text(
      this.player.miner_x,
      this.player.miner_y - 8,
      `+${format_coins(earned)}g`,
      `Sold ${sold_count} valuable${sold_count === 1 ? "" : "s"}`,
      "#fde047"
    );
    return true;
  }

  public sell_one(progress: PlayerProgress, treasure_id: string): boolean {
    const qty = progress.satchel[treasure_id] ?? 0;
    const def = TREASURE_BY_ID[treasure_id];
    if (qty <= 0 || !def) return false;

    const earned =
      Math.round(def.base_value * get_sell_multiplier(progress.upgrades.appraisal)) *
      qty;
    delete progress.satchel[treasure_id];
    progress.coins += earned;
    progress.total_coins_earned += earned;
    this.audio.play_sell_coins(qty);
    return true;
  }

  public buy_upgrade(progress: PlayerProgress, key: UpgradeKey): boolean {
    const def = UPGRADES.find((u) => u.key === key);
    if (!def) return false;
    const lvl = progress.upgrades[key];
    if (lvl >= def.max_level) return false;
    const cost = get_upgrade_cost(def, lvl);
    if (progress.coins < cost) return false;

    progress.coins -= cost;
    progress.upgrades[key] = lvl + 1;
    this.audio.play_upgrade();
    return true;
  }

  public buy_auto_tool(progress: PlayerProgress, key: AutoToolKey): boolean {
    const def = AUTO_TOOLS.find((t) => t.key === key);
    if (!def) return false;
    const lvl = progress.auto_tools[key];
    if (lvl >= def.max_level) return false;
    const cost = get_upgrade_cost(def, lvl);
    if (progress.coins < cost) return false;

    progress.coins -= cost;
    progress.auto_tools[key] = lvl + 1;
    if (key === "mole_drone") {
      this.entities.sync_drones(
        progress.auto_tools.mole_drone,
        this.player.miner_x,
        this.player.miner_y
      );
      this.entities.add_floating_text(
        this.player.miner_x,
        this.player.miner_y - 8,
        "Mole Drone Deployed!",
        "Auto-digging active",
        "#38bdf8"
      );
    }
    this.audio.play_upgrade();
    return true;
  }

  public buy_dynamite(progress: PlayerProgress): boolean {
    const cost = ECONOMY_CONFIG.consumable_costs.dynamite_5;
    if (progress.coins < cost) return false;
    progress.coins -= cost;
    progress.dynamite_count += ECONOMY_CONFIG.consumable_bundle_sizes.dynamite_5;
    this.audio.play_upgrade();
    return true;
  }

  public buy_torches(progress: PlayerProgress): boolean {
    const cost = ECONOMY_CONFIG.consumable_costs.torch_10;
    if (progress.coins < cost) return false;
    progress.coins -= cost;
    progress.torch_count += ECONOMY_CONFIG.consumable_bundle_sizes.torch_10;
    this.audio.play_upgrade();
    return true;
  }

  public unlock_layer(progress: PlayerProgress, layer_index: number): boolean {
    const layer = this.world.layers[layer_index];
    if (!layer) return false;
    if (progress.unlocked_layer + 1 !== layer_index) return false;
    if (progress.coins < layer.unlock_cost) return false;

    progress.coins -= layer.unlock_cost;
    progress.unlocked_layer = layer_index;
    this.world.unlock_layer_seal(layer_index, this.player.miner_x);
    return true;
  }
}
