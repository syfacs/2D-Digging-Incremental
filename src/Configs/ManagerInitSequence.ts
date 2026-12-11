import { BgmManager } from "@/Managers/BgmManager";
import { BaseManager } from "../Core/BaseManager";
import { GameManager } from "@/Managers/GameManager";

export type SequenceStep<T extends BaseManager = BaseManager> = {
  key: string;
  create: (game : GameManager) => T;
  init: (manager: T) => void;
  destroy: (manager: T) => void;
};

function define_step<T extends BaseManager>(step: SequenceStep<T>): SequenceStep {
  return step as unknown as SequenceStep;
}

export const SEQUENCE_CONFIG: SequenceStep[] = [
  define_step({
    key: "bgm_manager",
    create: () => new BgmManager(),
    init: (manager) => { manager.init(); },
    destroy: (manager) => { manager.destroy(); },
  }),
];

// "bgm_manager" | ...
export type ManagerKey = (typeof SEQUENCE_CONFIG)[number]["key"];

// { bgm_manager: BgmManager; ... }
export type ManagerMap = {
  [S in (typeof SEQUENCE_CONFIG)[number] as S["key"]]: ReturnType<S["create"]>;
};

// { bgm_manager: { key: "bgm_manager"; create: ...; init: ...; destroy: ... } }
export type ManagerDefinitionMap = {
  [S in (typeof SEQUENCE_CONFIG)[number] as S["key"]]: S;
};  