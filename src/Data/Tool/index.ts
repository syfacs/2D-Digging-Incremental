import { reconcile_list, reconcile_record } from "../../Core/Reconciler";
import { HotbarToolDef, SpriteAssetDef, ToolSpriteKey } from "../../Core/Types";
import { HOTBAR_TOOL_DEFAULTS, TOOL_SPRITE_DEFAULTS } from "./defaults";

export const HOTBAR_TOOLS: HotbarToolDef[] = reconcile_list<HotbarToolDef>(
  [
    { id: "pickaxe", key_num: "1", label: "Pickaxe (Hard Rock)", has_count: false },
    { id: "shovel", key_num: "2", label: "Shovel (Fast Sand & Dirt)", has_count: false },
    { id: "dynamite", key_num: "3", label: "Dynamite (Blast Crater)", has_count: true },
    { id: "torch", key_num: "4", label: "Wall Torch (Light Cave)", has_count: true },
  ],
  HOTBAR_TOOL_DEFAULTS
);

export const TOOL_SPRITES: Record<ToolSpriteKey, SpriteAssetDef> = reconcile_record<
  SpriteAssetDef,
  ToolSpriteKey
>(
  {
    pickaxe: {
      sprite: [
        "..oooo..",
        ".ohccco.",
        "ohc..wco",
        ".o..w.o.",
        "...w....",
        "..w.....",
        ".w......",
        "w.......",
      ],
      palette: { o: "#1e293b", h: "#f8fafc", c: "#94a3b8", w: "#a16207" },
    },
    shovel: {
      sprite: [
        "....ooo.",
        "...ohcco",
        "...occco",
        "...oowo.",
        "..w..o..",
        ".w......",
        "w.......",
        "........",
      ],
      palette: { o: "#1e293b", h: "#f8fafc", c: "#cbd5e1", w: "#b45309" },
    },
    dynamite: {
      sprite: [
        ".....y..",
        "....f...",
        "...oo...",
        "..orro..",
        ".orbbo..",
        ".orro...",
        "..oo....",
        "........",
      ],
      palette: { y: "#fef08a", f: "#f97316", o: "#450a0a", r: "#ef4444", b: "#1e293b" },
    },
    torch: {
      sprite: [
        "...yy...",
        "..yffy..",
        "..offo..",
        "...wo...",
        "...w....",
        "...w....",
        "...w....",
        "........",
      ],
      palette: { y: "#fef08a", f: "#f97316", o: "#7c2d12", w: "#92400e" },
    },
    coin: {
      sprite: [
        ".oooo.",
        "ohyyyo",
        "oyhydo",
        "oydddo",
        "oddddo",
        ".oooo.",
      ],
      palette: { o: "#422006", h: "#fef9c3", y: "#facc15", d: "#ca8a04" },
    },
    drone: {
      sprite: [
        "..cccc..",
        "...oo...",
        ".oyyyyo.",
        "oyycbyos",
        "odddddos",
        ".oooooo.",
      ],
      palette: {
        c: "#cbd5e1",
        o: "#271708",
        y: "#f59e0b",
        b: "#38bdf8",
        d: "#b45309",
        s: "#e2e8f0",
      },
    },
    beam: {
      sprite: [
        "..oooo..",
        ".oyccyo.",
        "..oyyo..",
        "...hh...",
        "...hh...",
        "..yhhf..",
        ".yyhhff.",
      ],
      palette: { o: "#1e293b", y: "#f59e0b", c: "#38bdf8", h: "#fef9c3", f: "#f97316" },
    },
  },
  TOOL_SPRITE_DEFAULTS
);
