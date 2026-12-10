import { UpgradeDef } from "../../Core/Types";

export const UPGRADE_DEFAULTS: UpgradeDef = {
  key: "pick_power",
  name: "Upgrade",
  description: "",
  max_level: 10,
  base_cost: 100,
  cost_mult: 1.8,
  effect_label: (lvl: number) => `Lv ${lvl}`,
};
