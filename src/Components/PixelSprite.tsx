import React from "react";
import { HudIconKey, TreasureDef } from "../Core/Types";
import { HUD_ICONS } from "../Data/HudIcon";

interface PixelSpriteProps {
  sprite: string[];
  palette: Record<string, string>;
  size?: number;
  class_name?: string;
}

export const PixelSprite: React.FC<PixelSpriteProps> = ({
  sprite,
  palette,
  size = 28,
  class_name = "",
}) => {
  const rows = sprite.length;
  const cols = sprite[0]?.length ?? 1;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${cols} ${rows}`}
      shapeRendering="crispEdges"
      className={`shrink-0 ${class_name}`}
      aria-hidden="true"
    >
      {sprite.map((row, y) =>
        row.split("").map((ch, x) => {
          if (ch === ".") return null;
          const fill = palette[ch];
          if (!fill) return null;
          return <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />;
        })
      )}
    </svg>
  );
};

export const TreasureIcon: React.FC<{ treasure: TreasureDef; size?: number }> = ({
  treasure,
  size = 28,
}) => <PixelSprite sprite={treasure.sprite} palette={treasure.palette} size={size} />;

export const VoxelIcon: React.FC<{
  icon_key: HudIconKey;
  size?: number;
  class_name?: string;
}> = ({ icon_key, size, class_name = "" }) => {
  const def = HUD_ICONS[icon_key];
  const dim = size ?? def.default_size;
  return (
    <img
      src={def.src}
      alt=""
      width={dim}
      height={dim}
      draggable={false}
      aria-hidden="true"
      className={`shrink-0 object-contain drop-shadow-[0_1px_1px_rgba(10,14,28,0.75)] ${class_name}`}
    />
  );
};
