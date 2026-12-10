import React from "react";

interface ResetModalProps {
  open: boolean;
  on_cancel: () => void;
  on_confirm: () => void;
}

export const ResetModal: React.FC<ResetModalProps> = ({
  open,
  on_cancel,
  on_confirm,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="rpg-panel rounded-md p-5 max-w-sm w-full space-y-4">
        <h3 className="font-pixel text-lg font-bold text-[#fde047]">
          Start a New Expedition?
        </h3>
        <p className="text-sm text-[#c7d2f4] leading-relaxed">
          This clears your current coins, upgrades, auto-diggers, and regenerates the
          oasis underground.
        </p>
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={on_cancel}
            className="rpg-btn-slate px-4 py-2 rounded text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={on_confirm}
            className="rpg-btn-gold px-4 py-2 rounded text-xs font-bold cursor-pointer"
          >
            Reset Game
          </button>
        </div>
      </div>
    </div>
  );
};
