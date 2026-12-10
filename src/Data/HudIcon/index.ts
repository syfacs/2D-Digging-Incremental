import backpack_icon from "../../Assets/Icons/Backpack.png";
import layers_icon from "../../Assets/Icons/Layers.png";
import sound_off_icon from "../../Assets/Icons/SoundOff.png";
import sound_on_icon from "../../Assets/Icons/SoundOn.png";
import surface_up_icon from "../../Assets/Icons/SurfaceUp.png";
import tools_icon from "../../Assets/Icons/Tools.png";
import upgrades_icon from "../../Assets/Icons/Upgrades.png";
import { reconcile_record } from "../../Core/Reconciler";
import { HudIconDef, HudIconKey } from "../../Core/Types";
import { HUD_ICON_DEFAULTS } from "./defaults";

export const HUD_ICONS: Record<HudIconKey, HudIconDef> = reconcile_record<
  HudIconDef,
  HudIconKey
>(
  {
    backpack: {
      key: "backpack",
      src: backpack_icon,
      alt: "Satchel",
      default_size: 22,
    },
    upgrades: {
      key: "upgrades",
      src: upgrades_icon,
      alt: "Upgrades",
      default_size: 22,
    },
    tools: {
      key: "tools",
      src: tools_icon,
      alt: "Tools",
      default_size: 22,
    },
    layers: {
      key: "layers",
      src: layers_icon,
      alt: "Layers",
      default_size: 22,
    },
    surface_up: {
      key: "surface_up",
      src: surface_up_icon,
      alt: "Return to Surface",
      default_size: 22,
    },
    sound_on: {
      key: "sound_on",
      src: sound_on_icon,
      alt: "Sound On",
      default_size: 22,
    },
    sound_off: {
      key: "sound_off",
      src: sound_off_icon,
      alt: "Sound Muted",
      default_size: 22,
    },
  },
  HUD_ICON_DEFAULTS
);
