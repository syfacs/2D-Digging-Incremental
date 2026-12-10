import React from "react";
import { Check, Lock, X } from "lucide-react";
import {
  ECONOMY_CONFIG,
  get_sell_multiplier,
  get_upgrade_cost,
} from "../Configs/Economy";
import { WORLD_CONFIG } from "../Configs/World";
import { format_coins } from "../Core/Format";
import {
  AutoToolKey,
  DrawerTab,
  HudSnapshot,
  UpgradeKey,
} from "../Core/Types";
import { AUTO_TOOLS } from "../Data/AutoTool";
import { build_layers, get_total_depth_meters } from "../Data/Layer";
import { RARITIES } from "../Data/Rarity";
import { TOOL_SPRITES } from "../Data/Tool";
import { TREASURES, TREASURE_BY_ID } from "../Data/Treasure";
import { UPGRADES } from "../Data/Upgrade";
import { PixelSprite, TreasureIcon } from "./PixelSprite";

interface ShopDrawerProps {
  open: boolean;
  tab: DrawerTab;
  on_tab_change: (tab: DrawerTab) => void;
  on_close: () => void;
  hud: HudSnapshot;
  on_sell_all: () => void;
  on_sell_one: (treasure_id: string) => void;
  on_buy_upgrade: (key: UpgradeKey) => void;
  on_buy_auto_tool: (key: AutoToolKey) => void;
  on_buy_dynamite: () => void;
  on_buy_torches: () => void;
  on_unlock_layer: (layer_index: number) => void;
  on_change_layer_length: (meters: number) => void;
  on_reset_world: () => void;
}

export const ShopDrawer: React.FC<ShopDrawerProps> = ({
  open,
  tab,
  on_tab_change,
  on_close,
  hud,
  on_sell_all,
  on_sell_one,
  on_buy_upgrade,
  on_buy_auto_tool,
  on_buy_dynamite,
  on_buy_torches,
  on_unlock_layer,
  on_change_layer_length,
  on_reset_world,
}) => {
  const [draft_length, set_draft_length] = React.useState(hud.layer_length_meters);

  React.useEffect(() => {
    set_draft_length(hud.layer_length_meters);
  }, [hud.layer_length_meters]);

  if (!open) return null;

  const layers = build_layers(hud.layer_length_meters);
  const draft_layers = build_layers(draft_length);
  const draft_total_depth = get_total_depth_meters(draft_layers);
  const sell_mult = get_sell_multiplier(hud.upgrades.appraisal);
  const satchel_entries = Object.entries(hud.satchel)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({
      def: TREASURE_BY_ID[id],
      qty,
      unit_val: Math.round((TREASURE_BY_ID[id]?.base_value ?? 0) * sell_mult),
    }))
    .filter((e) => Boolean(e.def))
    .sort((a, b) => b.unit_val - a.unit_val);

  const tabs: { id: DrawerTab; label: string }[] = [
    { id: "satchel", label: "Satchel" },
    { id: "upgrades", label: "Upgrades" },
    { id: "tools", label: "Auto-Tools" },
    { id: "layers", label: "Layers" },
  ];

  const dynamite_cost = ECONOMY_CONFIG.consumable_costs.dynamite_5;
  const torch_cost = ECONOMY_CONFIG.consumable_costs.torch_10;

  return (
    <aside
      className="fixed top-16 right-3 bottom-3 z-30 w-[348px] max-w-[calc(100vw-24px)] rpg-panel rounded-md flex flex-col overflow-hidden text-[#eef2ff]"
      aria-label="Expedition Outpost"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#4a5c9e]/30 bg-[#171e3a]/80">
        <div>
          <h2 className="font-pixel text-lg font-bold tracking-wide text-[#fde047] leading-none">
            Oasis Outpost
          </h2>
          <p className="text-xs text-[#a5b4e0] mt-1">
            Coins:{" "}
            <span className="font-mono-num text-[#fde047] font-bold">
              {format_coins(hud.coins)}g
            </span>
            <span className="mx-1.5 text-[#5b6ea8]">·</span>
            Satchel:{" "}
            <span className="font-mono-num text-white">
              {hud.satchel_count}/{hud.satchel_capacity}
            </span>
          </p>
        </div>
        <button
          onClick={on_close}
          className="rpg-btn-slate w-8 h-8 rounded flex items-center justify-center cursor-pointer"
          aria-label="Close Outpost"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1 p-2 bg-[#141a33] border-b border-[#4a5c9e]/25">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => on_tab_change(t.id)}
              className={`py-1.5 px-1 text-xs font-semibold rounded whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? "rpg-btn-gold font-bold"
                  : "text-[#b5c2ea] hover:text-white hover:bg-[#27325e]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto rpg-scroll p-3 space-y-3">
        {tab === "satchel" && (
          <>
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#4a5c9e]/25">
              <div>
                <div className="text-xs text-[#a5b4e0]">Carried Valuables</div>
                <div className="font-mono-num text-sm font-bold text-[#fde047]">
                  Total Value: {format_coins(hud.satchel_value)}g
                </div>
              </div>
              <button
                onClick={on_sell_all}
                disabled={hud.satchel_count === 0}
                className="rpg-btn-gold px-3.5 py-2 rounded text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Sell All
              </button>
            </div>

            {satchel_entries.length === 0 ? (
              <div className="py-6 text-center text-sm text-[#95a4d4]">
                Your satchel is empty. Dig beneath the oasis sand to uncover glittering
                treasures!
              </div>
            ) : (
              <div className="space-y-1.5">
                {satchel_entries.map(({ def, qty, unit_val }) => (
                  <div
                    key={def.id}
                    className="flex items-center justify-between gap-2.5 p-2 rounded bg-[#182040]/90 border border-[#3d4d88]/40"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rpg-slot rounded flex items-center justify-center shrink-0">
                        <TreasureIcon treasure={def} size={24} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {def.name}
                        </div>
                        <div className="text-xs text-[#9fb0df] flex items-center gap-1.5">
                          <span style={{ color: RARITIES[def.rarity].color }}>
                            {RARITIES[def.rarity].label}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">×{qty}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num text-[#fde047]">
                            {format_coins(unit_val)}g ea
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => on_sell_one(def.id)}
                      className="rpg-btn-slate px-2.5 py-1.5 rounded text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      +{format_coins(unit_val * qty)}g
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-[#4a5c9e]/25">
              <div className="flex items-center justify-between mb-2">
                <span className="font-pixel text-sm font-semibold text-[#d7e0fc]">
                  Treasure Field Guide
                </span>
                <span className="text-xs font-mono-num text-[#95a4d4]">
                  {hud.discovered.length}/{TREASURES.length} found
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {TREASURES.map((tr) => {
                  const found = hud.discovered.includes(tr.id);
                  return (
                    <div
                      key={tr.id}
                      title={
                        found
                          ? `${tr.name} · ${layers[tr.layer_index]?.name ?? ""} (${tr.base_value}g base)`
                          : `Undiscovered · ${layers[tr.layer_index]?.name ?? ""}`
                      }
                      className={`aspect-square rounded flex items-center justify-center border ${
                        found
                          ? "bg-[#25305c] border-[#5b6fb5]/60"
                          : "bg-[#12172e] border-[#29345e]/60 opacity-45"
                      }`}
                    >
                      {found ? (
                        <TreasureIcon treasure={tr} size={22} />
                      ) : (
                        <span className="font-pixel text-xs text-[#5d6ea6]">?</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {tab === "upgrades" && (
          <div className="space-y-2.5">
            {UPGRADES.map((up) => {
              const lvl = hud.upgrades[up.key];
              const maxed = lvl >= up.max_level;
              const cost = get_upgrade_cost(up, lvl);
              const can_afford = hud.coins >= cost && !maxed;

              return (
                <div
                  key={up.key}
                  className="p-2.5 rounded bg-[#182040]/90 border border-[#3d4d88]/45"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span className="font-pixel text-sm font-bold text-white">
                          {up.name}
                        </span>
                        <span className="text-xs font-mono-num text-[#8fa2db]">
                          Lv {lvl}/{up.max_level}
                        </span>
                      </div>
                      <p className="text-xs text-[#a5b4e0] mt-0.5 leading-snug">
                        {up.description}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-2.5">
                    <div className="text-xs font-mono-num text-[#cbd5f5]">
                      {up.effect_label(lvl)}
                      {!maxed && (
                        <span className="text-[#4ade80]">
                          {" "}
                          → {up.effect_label(lvl + 1)}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => on_buy_upgrade(up.key)}
                      disabled={!can_afford}
                      className={`px-3 py-1.5 rounded text-xs font-bold whitespace-nowrap cursor-pointer ${
                        maxed
                          ? "bg-[#1e294a] text-[#6d7eb5] border border-[#344270] cursor-default"
                          : can_afford
                            ? "rpg-btn-gold"
                            : "rpg-btn-slate opacity-50 cursor-not-allowed"
                      }`}
                    >
                      {maxed ? "Maxed" : `${format_coins(cost)}g`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === "tools" && (
          <div className="space-y-2.5">
            {AUTO_TOOLS.map((tool) => {
              const lvl = hud.auto_tools[tool.key];
              const maxed = lvl >= tool.max_level;
              const cost = get_upgrade_cost(tool, lvl);
              const can_afford = hud.coins >= cost && !maxed;
              const sprite = TOOL_SPRITES[tool.sprite_key];

              return (
                <div
                  key={tool.key}
                  className="p-2.5 rounded bg-[#182040]/90 border border-[#3d4d88]/45"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="w-10 h-10 rpg-slot rounded flex items-center justify-center shrink-0 mt-0.5">
                      <PixelSprite
                        sprite={sprite.sprite}
                        palette={sprite.palette}
                        size={24}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="font-pixel text-sm font-bold text-white truncate">
                          {tool.name}
                        </span>
                        <span className="text-xs font-mono-num text-[#8fa2db] shrink-0">
                          Lv {lvl}/{tool.max_level}
                        </span>
                      </div>
                      <p className="text-xs text-[#a5b4e0] mt-0.5 leading-snug">
                        {tool.description}
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-2">
                        <span className="text-xs font-mono-num text-[#cbd5f5]">
                          {tool.effect_label(lvl)}
                          {!maxed && (
                            <span className="text-[#4ade80]">
                              {" "}
                              → {tool.effect_label(lvl + 1)}
                            </span>
                          )}
                        </span>
                        <button
                          onClick={() => on_buy_auto_tool(tool.key)}
                          disabled={!can_afford}
                          className={`px-3 py-1.5 rounded text-xs font-bold whitespace-nowrap cursor-pointer ${
                            maxed
                              ? "bg-[#1e294a] text-[#6d7eb5] border border-[#344270] cursor-default"
                              : can_afford
                                ? "rpg-btn-gold"
                                : "rpg-btn-slate opacity-50 cursor-not-allowed"
                          }`}
                        >
                          {maxed ? "Maxed" : `${format_coins(cost)}g`}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="pt-2 border-t border-[#4a5c9e]/25 space-y-2">
              <div className="font-pixel text-sm font-semibold text-[#d7e0fc]">
                Field Supplies
              </div>
              <div className="flex items-center justify-between gap-2 p-2.5 rounded bg-[#182040]/90 border border-[#3d4d88]/45">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rpg-slot rounded flex items-center justify-center shrink-0">
                    <PixelSprite
                      sprite={TOOL_SPRITES.dynamite.sprite}
                      palette={TOOL_SPRITES.dynamite.palette}
                      size={22}
                    />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">Dynamite ×5</div>
                    <div className="text-xs text-[#a5b4e0]">
                      Owned:{" "}
                      <span className="font-mono-num text-white">
                        {hud.dynamite_count}
                      </span>{" "}
                      · Blasts wide craters
                    </div>
                  </div>
                </div>
                <button
                  onClick={on_buy_dynamite}
                  disabled={hud.coins < dynamite_cost}
                  className={`px-3 py-1.5 rounded text-xs font-bold whitespace-nowrap cursor-pointer ${
                    hud.coins >= dynamite_cost
                      ? "rpg-btn-gold"
                      : "rpg-btn-slate opacity-50 cursor-not-allowed"
                  }`}
                >
                  {dynamite_cost}g
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 p-2.5 rounded bg-[#182040]/90 border border-[#3d4d88]/45">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rpg-slot rounded flex items-center justify-center shrink-0">
                    <PixelSprite
                      sprite={TOOL_SPRITES.torch.sprite}
                      palette={TOOL_SPRITES.torch.palette}
                      size={22}
                    />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">
                      Wall Torches ×10
                    </div>
                    <div className="text-xs text-[#a5b4e0]">
                      Owned:{" "}
                      <span className="font-mono-num text-white">{hud.torch_count}</span>{" "}
                      · Lights dark shafts
                    </div>
                  </div>
                </div>
                <button
                  onClick={on_buy_torches}
                  disabled={hud.coins < torch_cost}
                  className={`px-3 py-1.5 rounded text-xs font-bold whitespace-nowrap cursor-pointer ${
                    hud.coins >= torch_cost
                      ? "rpg-btn-gold"
                      : "rpg-btn-slate opacity-50 cursor-not-allowed"
                  }`}
                >
                  {torch_cost}g
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === "layers" && (
          <div className="space-y-2.5">
            <div className="p-3 rounded bg-[#161e3d]/95 border border-[#4c61ab]/50 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-pixel text-sm font-bold text-[#fde047]">
                  Layer Length
                </span>
                <span className="font-mono-num text-xs text-[#cbd5f5]">
                  {draft_length}m / layer ·{" "}
                  {draft_total_depth.toLocaleString()}m total
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1">
                {WORLD_CONFIG.layer_length_presets.map((preset) => {
                  const selected = draft_length === preset;
                  return (
                    <button
                      key={preset}
                      onClick={() => set_draft_length(preset)}
                      className={`py-1 rounded text-[11px] font-mono-num font-bold cursor-pointer ${
                        selected ? "rpg-slot-active text-[#2b1803]" : "rpg-btn-slate"
                      }`}
                    >
                      {preset}m
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1">
                <input
                  type="range"
                  min={WORLD_CONFIG.min_layer_length_meters}
                  max={WORLD_CONFIG.max_layer_length_meters}
                  step={WORLD_CONFIG.layer_length_step_meters}
                  value={draft_length}
                  onChange={(e) => set_draft_length(Number(e.target.value))}
                  aria-label="Custom layer length in meters"
                  className="w-full accent-[#eab308] cursor-pointer h-1.5 bg-[#0f1429] rounded"
                />
                <div className="flex items-center justify-between text-[10px] font-mono-num text-[#8fa2db]">
                  <span>{WORLD_CONFIG.min_layer_length_meters}m</span>
                  <span>500m (Default)</span>
                  <span>{WORLD_CONFIG.max_layer_length_meters}m</span>
                </div>
              </div>

              {draft_length !== hud.layer_length_meters && (
                <div className="pt-1 space-y-1.5">
                  <button
                    onClick={() => on_change_layer_length(draft_length)}
                    className="rpg-btn-gold w-full py-1.5 rounded text-xs font-bold cursor-pointer"
                  >
                    Apply {draft_length}m &amp; Rebuild Shaft
                  </button>
                  <p className="text-[11px] text-[#9fb0df] leading-snug">
                    Resets terrain depth while keeping your coins, upgrades, tools, and
                    unlocked layers.
                  </p>
                </div>
              )}
            </div>

            {layers.map((layer) => {
              const unlocked = hud.unlocked_layer >= layer.index;
              const is_next = hud.unlocked_layer + 1 === layer.index;
              const can_afford = is_next && hud.coins >= layer.unlock_cost;
              const start_m = Math.round(
                (layer.start_y - WORLD_CONFIG.surface_y) *
                  WORLD_CONFIG.meters_per_voxel
              );
              const end_m = Math.round(
                (layer.end_y - WORLD_CONFIG.surface_y) * WORLD_CONFIG.meters_per_voxel
              );
              const layer_valuables = TREASURES.filter(
                (t) => t.layer_index === layer.index
              );

              return (
                <div
                  key={layer.index}
                  className={`p-3 rounded border ${
                    unlocked
                      ? "bg-[#1a2346]/95 border-[#4c61ab]/55"
                      : is_next
                        ? "bg-[#221f3a]/95 border-[#eab308]/55"
                        : "bg-[#141930]/80 border-[#2b355e]/45 opacity-75"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-pixel text-sm font-bold text-white flex items-center gap-1.5">
                        {unlocked ? (
                          <Check className="w-3.5 h-3.5 text-[#4ade80] shrink-0" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
                        )}
                        <span>{layer.name}</span>
                      </div>
                      <div className="text-xs text-[#9fb0df] mt-0.5">
                        <span className="font-mono-num">
                          {start_m}m – {end_m}m
                        </span>
                        <span className="mx-1.5">·</span>
                        <span>{layer.subtitle}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-2.5">
                    <div className="flex items-center gap-1">
                      {layer_valuables.map((tr) => (
                        <div
                          key={tr.id}
                          title={`${tr.name} (${tr.base_value}g base)`}
                          className="w-7 h-7 rounded bg-[#121730] border border-[#3a4a82]/50 flex items-center justify-center"
                        >
                          <TreasureIcon treasure={tr} size={18} />
                        </div>
                      ))}
                    </div>

                    {unlocked ? (
                      <span className="text-xs font-semibold text-[#4ade80] whitespace-nowrap">
                        Unlocked
                      </span>
                    ) : is_next ? (
                      <button
                        onClick={() => on_unlock_layer(layer.index)}
                        disabled={!can_afford}
                        className={`px-3 py-1.5 rounded text-xs font-bold whitespace-nowrap cursor-pointer ${
                          can_afford
                            ? "rpg-btn-gold"
                            : "rpg-btn-slate opacity-55 cursor-not-allowed"
                        }`}
                      >
                        Unlock {format_coins(layer.unlock_cost)}g
                      </button>
                    ) : (
                      <span className="text-xs font-mono-num text-[#7f8ec2] whitespace-nowrap">
                        {format_coins(layer.unlock_cost)}g
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            <div className="pt-3 border-t border-[#4a5c9e]/25 flex items-center justify-between">
              <span className="text-xs text-[#8f9fd4]">
                Mined:{" "}
                <span className="font-mono-num text-white">
                  {hud.total_voxels_mined.toLocaleString()}
                </span>{" "}
                px
              </span>
              <button
                onClick={on_reset_world}
                className="text-xs text-[#f87171] hover:text-[#fca5a5] underline cursor-pointer"
              >
                New Expedition
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
