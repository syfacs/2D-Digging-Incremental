import { reconcile_record } from "../../Core/Reconciler";
import { RarityDef, RarityTier } from "../../Core/Types";
import { RARITY_DEFAULTS } from "./defaults";

export const RARITIES: Record<RarityTier, RarityDef> = reconcile_record<
  RarityDef,
  RarityTier
>(
  {
    common: {
      id: "common",
      label: "Common",
      color: "#cbd5e1",
      chime_chord: [587.33, 880],
    },
    uncommon: {
      id: "uncommon",
      label: "Uncommon",
      color: "#4ade80",
      chime_chord: [523.25, 659.25, 987.77],
    },
    rare: {
      id: "rare",
      label: "Rare",
      color: "#60a5fa",
      chime_chord: [587.33, 739.99, 880, 1174.66],
    },
    epic: {
      id: "epic",
      label: "Epic",
      color: "#c084fc",
      chime_chord: [523.25, 659.25, 783.99, 1046.5, 1318.5],
    },
    legendary: {
      id: "legendary",
      label: "Legendary",
      color: "#fbbf24",
      chime_chord: [440, 554.37, 659.25, 880, 1108.73, 1318.5],
    },
  },
  RARITY_DEFAULTS
);
