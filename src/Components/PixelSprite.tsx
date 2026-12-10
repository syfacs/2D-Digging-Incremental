import React from "react";
import { TreasureDef } from "../Core/Types";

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
