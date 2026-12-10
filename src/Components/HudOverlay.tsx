import React from "react";
import {
  ArrowUp,
  Backpack,
  Layers,
  Sparkles,
  Volume2,
  VolumeX,
  Wrench,
} from "lucide-react";
import { format_coins, get_hardness_tag } from "../Core/Format";
import { ActiveToolId, DrawerTab, HudSnapshot } from "../Core/Types";
import { build_layers } from "../Data/Layer";
import { HOTBAR_TOOLS, TOOL_SPRITES } from "../Data/Tool";
import { PixelSprite } from "./PixelSprite";

interface HudOverlayProps {
  hud: HudSnapshot;
  drawer_open: boolean;
  drawer_tab: DrawerTab;
  on_select_tool: (tool: ActiveToolId) => void;
  on_sell_all: () => void;
  on_open_tab: (tab: DrawerTab) => void;
  on_return_surface: () => void;
  on_toggle_mute: () => void;
  on_unlock_layer: (layer_index: number) => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  drawer_open,
  drawer_tab,
  on_select_tool,
  on_sell_all,
  on_open_tab,
  on_return_surface,
  on_toggle_mute,
  on_unlock_layer,
}) => {
  const active_layers = build_layers(hud.layer_length_meters);
  const current_layer = active_layers[hud.current_layer_index] ?? active_layers[0];
  const next_locked_layer =
    hud.near_locked_seal !== null ? active_layers[hud.near_locked_seal] : null;
  const can_unlock_near_seal =
    next_locked_layer !== null &&
    hud.unlocked_layer + 1 === next_locked_layer.index &&
    hud.coins >= next_locked_layer.unlock_cost;
  const hardness_tag = get_hardness_tag(hud.hovered_hardness);

  return (
    <>
      <div className="fixed top-0 inset-x-0 z-20 p-3 flex items-start justify-between gap-3 pointer-events-none">
        <div className="flex flex-col items-start gap-1.5 shrink-0 pointer-events-auto">
          <div className="flex items-center gap-1.5" role="toolbar" aria-label="Mining Tools">
            {HOTBAR_TOOLS.map((item) => {
              const active = hud.active_tool === item.id;
              const sprite = TOOL_SPRITES[item.id];
              const count =
                item.id === "dynamite"
                  ? hud.dynamite_count
                  : item.id === "torch"
                    ? hud.torch_count
                    : undefined;
              return (
                <button
                  key={item.id}
                  onClick={() => on_select_tool(item.id)}
                  title={`${item.label} [${item.key_num}]`}
                  className={`relative w-11 h-11 rounded flex items-center justify-center cursor-pointer transition-transform active:scale-95 ${
                    active ? "rpg-slot-active" : "rpg-slot"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-1 font-pixel text-[10px] leading-none font-bold ${
                      active ? "text-[#422006]" : "text-[#a5b4e0]"
                    }`}
                  >
                    {item.key_num}
                  </span>
                  <PixelSprite
                    sprite={sprite.sprite}
                    palette={sprite.palette}
                    size={24}
                  />
                  {count !== undefined && (
                    <span
                      className={`absolute bottom-0.5 right-1 font-mono-num text-[11px] leading-none font-bold ${
                        active
                          ? "text-[#3b1c03]"
                          : count > 0
                            ? "text-white"
                            : "text-[#f87171]"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="px-2.5 py-1 rounded bg-[#141a33]/84 border border-[#3a4a82]/45 max-w-[260px]">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-pixel font-bold text-[#fde047] truncate">
                {current_layer.name}
              </span>
              <span className="text-[#697db8]" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-num font-bold text-white shrink-0">
                {hud.current_depth_meters}m
              </span>
            </div>
            {hud.hovered_material && (
              <div className="text-[11px] text-[#b5c2ea] flex items-center gap-1 mt-0.5 truncate">
                <span className="text-white font-medium">{hud.hovered_material}</span>
                <span className="text-[#697db8]" aria-hidden="true">
                  ·
                </span>
                <span className="truncate">{hardness_tag}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5 pointer-events-auto">
          <div className="rpg-slot h-10 px-2.5 rounded flex items-center gap-1.5 shrink-0">
            <PixelSprite
              sprite={TOOL_SPRITES.coin.sprite}
              palette={TOOL_SPRITES.coin.palette}
              size={18}
            />
            <span className="font-mono-num text-xs sm:text-sm font-bold text-[#fde047] whitespace-nowrap">
              {format_coins(hud.coins)}g
            </span>
          </div>

          {hud.satchel_count > 0 && (
            <button
              onClick={on_sell_all}
              className="rpg-btn-gold h-10 px-2.5 rounded text-xs font-bold whitespace-nowrap cursor-pointer flex items-center gap-1 shrink-0"
              title="Sell all treasures in your satchel"
            >
              <span>Sell</span>
              <span className="font-mono-num">+{format_coins(hud.satchel_value)}g</span>
            </button>
          )}

          <button
            onClick={() => on_open_tab("satchel")}
            className={`h-10 px-2.5 rounded text-xs font-semibold whitespace-nowrap cursor-pointer flex items-center gap-1.5 shrink-0 ${
              drawer_open && drawer_tab === "satchel"
                ? "rpg-slot-active text-[#2b1803]"
                : "rpg-btn-slate"
            }`}
            title="Open Satchel & Field Guide"
          >
            <Backpack className="w-4 h-4 shrink-0" />
            <span className="font-mono-num">
              {hud.satchel_count}/{hud.satchel_capacity}
            </span>
          </button>

          <button
            onClick={() => on_open_tab("upgrades")}
            className={`h-10 px-2.5 rounded text-xs font-semibold whitespace-nowrap cursor-pointer flex items-center gap-1.5 shrink-0 ${
              drawer_open && drawer_tab === "upgrades"
                ? "rpg-slot-active text-[#2b1803]"
                : "rpg-btn-slate"
            }`}
            title="Stat Upgrades"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline">Upgrades</span>
          </button>

          <button
            onClick={() => on_open_tab("tools")}
            className={`h-10 px-2.5 rounded text-xs font-semibold whitespace-nowrap cursor-pointer flex items-center gap-1.5 shrink-0 ${
              drawer_open && drawer_tab === "tools"
                ? "rpg-slot-active text-[#2b1803]"
                : "rpg-btn-slate"
            }`}
            title="Auto-Diggers & Tools"
          >
            <Wrench className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline">Tools</span>
          </button>

          <button
            onClick={() => on_open_tab("layers")}
            className={`h-10 px-2.5 rounded text-xs font-semibold whitespace-nowrap cursor-pointer flex items-center gap-1.5 shrink-0 ${
              drawer_open && drawer_tab === "layers"
                ? "rpg-slot-active text-[#2b1803]"
                : "rpg-btn-slate"
            }`}
            title="Unlock Deeper Earth Layers"
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline">Layers</span>
          </button>

          {hud.current_depth_meters > 8 && (
            <button
              onClick={on_return_surface}
              className="rpg-btn-slate h-10 w-9 rounded flex items-center justify-center cursor-pointer shrink-0"
              title="Return to Oasis Surface"
              aria-label="Return to Oasis Surface"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={on_toggle_mute}
            className="rpg-btn-slate h-10 w-9 rounded flex items-center justify-center cursor-pointer shrink-0"
            title={hud.muted ? "Unmute Sound" : "Mute Sound"}
            aria-label={hud.muted ? "Unmute Sound" : "Mute Sound"}
          >
            {hud.muted ? (
              <VolumeX className="w-4 h-4 text-[#f87171]" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {next_locked_layer && !drawer_open && (
        <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-20 rpg-panel px-4 py-2.5 rounded flex items-center gap-3">
          <div>
            <div className="font-pixel text-sm font-bold text-[#fde047]">
              {next_locked_layer.name} Sealed
            </div>
            <div className="text-xs text-[#b5c2ea]">
              Shatter bedrock seal to mine rarer valuables
            </div>
          </div>
          <button
            onClick={() =>
              can_unlock_near_seal
                ? on_unlock_layer(next_locked_layer.index)
                : on_open_tab("layers")
            }
            className={`px-3.5 py-2 rounded text-xs font-bold whitespace-nowrap cursor-pointer ${
              can_unlock_near_seal ? "rpg-btn-gold" : "rpg-btn-slate"
            }`}
          >
            {can_unlock_near_seal
              ? `Unlock (${format_coins(next_locked_layer.unlock_cost)}g)`
              : `Need ${format_coins(next_locked_layer.unlock_cost)}g`}
          </button>
        </div>
      )}

      <div className="fixed bottom-3 left-3 z-20 pointer-events-none text-xs text-[#d6dff7]/85 rpg-text-shadow flex items-center gap-2">
        <span>A/D Move</span>
        <span aria-hidden="true">·</span>
        <span>Space/W Jump &amp; Wall-Jump</span>
        <span aria-hidden="true">·</span>
        <span>Hold Click Dig</span>
        <span aria-hidden="true">·</span>
        <span>F / Right-Click Torch</span>
        {hud.auto_tools.mole_drone > 0 && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-[#fde047] font-medium">
              {hud.auto_tools.mole_drone} Auto-Drone
              {hud.auto_tools.mole_drone > 1 ? "s" : ""}
            </span>
          </>
        )}
      </div>
    </>
  );
};
