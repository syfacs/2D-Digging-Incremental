import { BgmManager } from "@/Managers/BgmManager";
import { BaseManager } from "../Core/BaseManager";

type SequenceStep<T extends BaseManager = BaseManager> = {
  key: string;
  create: () => T;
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