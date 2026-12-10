import React, { useEffect, useRef, useState } from "react";
import { HudOverlay } from "./Components/HudOverlay";
import { ResetModal } from "./Components/ResetModal";
import { ShopDrawer } from "./Components/ShopDrawer";
import { TitleOverlay } from "./Components/TitleOverlay";
import { DrawerTab, GameState, HudSnapshot } from "./Core/Types";
import { GameManager } from "./Managers/GameManager";

export default function App() {
  const canvas_ref = useRef<HTMLCanvasElement | null>(null);
  const game_ref = useRef<GameManager | null>(null);
  if (!game_ref.current) {
    game_ref.current = new GameManager();
  }
  const game = game_ref.current;

  const [game_state, set_game_state] = useState<GameState>(() =>
    game.get_game_state()
  );
  const [has_save, set_has_save] = useState<boolean>(() => game.get_has_save());
  const [hud, set_hud] = useState<HudSnapshot>(() => game.get_hud_snapshot());
  const [drawer_open, set_drawer_open] = useState<boolean>(false);
  const [drawer_tab, set_drawer_tab] = useState<DrawerTab>("upgrades");
  const [confirm_reset, set_confirm_reset] = useState<boolean>(false);

  useEffect(() => {
    const unsub_hud = game.events.on("hud_updated", set_hud);
    const unsub_state = game.events.on("game_state_changed", set_game_state);
    const unsub_save = game.events.on("has_save_changed", set_has_save);

    game.init();
    if (canvas_ref.current) {
      game.mount_canvas(canvas_ref.current);
    }

    return () => {
      unsub_hud();
      unsub_state();
      unsub_save();
      game.unmount_canvas();
    };
  }, [game]);

  useEffect(() => {
    const on_key_down = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const res = game.handle_key_down(e.code, e.key);
      if (res.prevent_default) e.preventDefault();
      if (res.close_drawer) set_drawer_open(false);
    };

    const on_key_up = (e: KeyboardEvent) => {
      game.handle_key_up(e.code);
    };

    window.addEventListener("keydown", on_key_down);
    window.addEventListener("keyup", on_key_up);
    return () => {
      window.removeEventListener("keydown", on_key_down);
      window.removeEventListener("keyup", on_key_up);
    };
  }, [game]);

  const handle_open_tab = (tab: DrawerTab) => {
    game.unlock_audio();
    if (drawer_open && drawer_tab === tab) {
      set_drawer_open(false);
    } else {
      set_drawer_tab(tab);
      set_drawer_open(true);
    }
  };

  const handle_confirm_reset = () => {
    game.confirm_reset();
    set_confirm_reset(false);
    set_drawer_open(false);
  };

  const handle_pointer_down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const capture = game.handle_pointer_down(e.clientX, e.clientY, e.button);
    if (capture) {
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[var(--color-bg-app)] select-none">
      <canvas
        ref={canvas_ref}
        onPointerDown={handle_pointer_down}
        onPointerMove={(e) => game.handle_pointer_move(e.clientX, e.clientY)}
        onPointerUp={() => game.handle_pointer_up()}
        onPointerCancel={() => game.handle_pointer_up()}
        onPointerLeave={() => game.handle_pointer_leave()}
        onContextMenu={(e) => e.preventDefault()}
        onWheel={(e) => game.handle_wheel(e.deltaY)}
        className="w-full h-full block pixel-canvas cursor-crosshair touch-none"
      />

      {game_state === "PLAYING" && (
        <>
          <HudOverlay
            hud={hud}
            drawer_open={drawer_open}
            drawer_tab={drawer_tab}
            on_select_tool={(tool) => game.select_tool(tool)}
            on_sell_all={() => game.sell_all()}
            on_open_tab={handle_open_tab}
            on_return_surface={() => game.return_to_surface()}
            on_toggle_mute={() => game.toggle_mute()}
            on_unlock_layer={(idx) => game.unlock_layer(idx)}
          />

          <ShopDrawer
            open={drawer_open}
            tab={drawer_tab}
            on_tab_change={set_drawer_tab}
            on_close={() => set_drawer_open(false)}
            hud={hud}
            on_sell_all={() => game.sell_all()}
            on_sell_one={(id) => game.sell_one(id)}
            on_buy_upgrade={(key) => game.buy_upgrade(key)}
            on_buy_auto_tool={(key) => game.buy_auto_tool(key)}
            on_buy_dynamite={() => game.buy_dynamite()}
            on_buy_torches={() => game.buy_torches()}
            on_unlock_layer={(idx) => game.unlock_layer(idx)}
            on_change_layer_length={(m) => game.change_layer_length(m)}
            on_reset_world={() => set_confirm_reset(true)}
          />

          <ResetModal
            open={confirm_reset}
            on_cancel={() => set_confirm_reset(false)}
            on_confirm={handle_confirm_reset}
          />
        </>
      )}

      {game_state === "TITLE" && (
        <TitleOverlay
          has_save={has_save}
          layer_length_meters={hud.layer_length_meters}
          on_change_layer_length={(m) => game.change_layer_length(m)}
          on_start_playing={() => game.start_playing()}
          on_start_fresh={() => game.start_fresh_world()}
        />
      )}
    </div>
  );
}
