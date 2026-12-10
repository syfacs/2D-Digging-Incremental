import React from "react";
import { WORLD_CONFIG } from "../Configs/World";
import { build_layers, get_total_depth_meters } from "../Data/Layer";
import { TOOL_SPRITES } from "../Data/Tool";
import { TREASURES } from "../Data/Treasure";
import { PixelSprite } from "./PixelSprite";

interface TitleOverlayProps {
  has_save: boolean;
  layer_length_meters: number;
  on_change_layer_length: (meters: number) => void;
  on_start_playing: () => void;
  on_start_fresh: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  has_save,
  layer_length_meters,
  on_change_layer_length,
  on_start_playing,
  on_start_fresh,
}) => {
  const active_layers = build_layers(layer_length_meters);
  const total_depth_meters = get_total_depth_meters(active_layers);
  const has_custom_depths = active_layers.some((layer) => layer.depth !== null);

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center p-6 bg-gradient-to-b from-[#0b132b]/35 via-[#0b132b]/45 to-[#0b132b]/75">
      <div className="rpg-panel rounded-md px-8 py-7 max-w-md w-full text-center space-y-5">
        <div className="flex items-center justify-center gap-3">
          <PixelSprite
            sprite={TOOL_SPRITES.pickaxe.sprite}
            palette={TOOL_SPRITES.pickaxe.palette}
            size={34}
          />
          <h1 className="font-pixel text-3xl sm:text-4xl font-bold tracking-wide text-[#fde047] rpg-text-shadow">
            DIGGING INCREMENTAL
          </h1>
        </div>

        <p className="text-sm text-[#d4defa] leading-relaxed">
          Carve through crumbling sand, cascading gravel, and stubborn bedrock beneath
          the desert oasis. Uncover embedded treasures, sell them for coins, deploy
          clockwork auto-diggers, and descend through {active_layers.length} subterranean
          layers all the way to the Underworld.
        </p>

        <div className="grid grid-cols-3 gap-2 text-xs text-[#b7c5ec] py-2 border-y border-[#4a5c9e]/30">
          <div>
            <div className="font-pixel text-sm text-white">Voxel Physics</div>
            <div>Sand avalanches &amp; rock fractures</div>
          </div>
          <div>
            <div className="font-pixel text-sm text-white">
              {TREASURES.length} Valuables
            </div>
            <div>Visible gems, fossils &amp; relics</div>
          </div>
          <div>
            <div className="font-pixel text-sm text-white">Auto-Tools</div>
            <div>Mole drones, lasers &amp; TNT</div>
          </div>
        </div>

        <div className="space-y-1.5 text-left">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-pixel text-[#fde047] font-bold">Layer Length</span>
            <span className="font-mono-num text-[#b7c5ec]">
              {has_custom_depths
                ? `${total_depth_meters.toLocaleString()}m total (${active_layers.length} layers)`
                : `${layer_length_meters}m × ${active_layers.length} = ${total_depth_meters.toLocaleString()}m`}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {WORLD_CONFIG.layer_length_presets.map((preset) => {
              const selected = layer_length_meters === preset;
              return (
                <button
                  key={preset}
                  onClick={() => on_change_layer_length(preset)}
                  className={`py-1.5 rounded text-xs font-mono-num font-bold cursor-pointer ${
                    selected ? "rpg-slot-active text-[#2b1803]" : "rpg-btn-slate"
                  }`}
                >
                  {preset}m
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <button
            onClick={on_start_playing}
            className="rpg-btn-gold w-full py-3 rounded font-pixel text-lg font-bold tracking-wide cursor-pointer"
          >
            {has_save ? "Continue Digging" : "Start Digging"}
          </button>
          {has_save && (
            <button
              onClick={on_start_fresh}
              className="text-xs text-[#a5b4e0] hover:text-white py-1 cursor-pointer"
            >
              Start Fresh World
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
