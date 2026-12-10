import { create_initial_progress } from "../Configs/Player";
import { SAVE_CONFIG } from "../Configs/Save";
import { BaseManager } from "../Core/BaseManager";
import { clamp_layer_length } from "../Core/Format";
import { PlayerProgress } from "../Core/Types";

export class SaveManager extends BaseManager {
  public load(): PlayerProgress | null {
    try {
      const raw = localStorage.getItem(SAVE_CONFIG.save_key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
      const layer_len = clamp_layer_length(parsed.layer_length_meters);
      const base = create_initial_progress(layer_len);
      return {
        ...base,
        ...parsed,
        layer_length_meters: layer_len,
        upgrades: { ...base.upgrades, ...(parsed.upgrades ?? {}) },
        auto_tools: { ...base.auto_tools, ...(parsed.auto_tools ?? {}) },
        satchel: { ...(parsed.satchel ?? {}) },
        discovered: Array.isArray(parsed.discovered) ? parsed.discovered : [],
      };
    } catch {
      return null;
    }
  }

  public save(progress: PlayerProgress): void {
    try {
      localStorage.setItem(SAVE_CONFIG.save_key, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors
    }
  }

  public clear(): void {
    try {
      localStorage.removeItem(SAVE_CONFIG.save_key);
    } catch {
      // Ignore storage errors
    }
  }
}
