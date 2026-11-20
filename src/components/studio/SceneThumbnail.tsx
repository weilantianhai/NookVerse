import { memo, useMemo } from "react";
import { resolveRenderSpec } from "@/src/components/scene/presetRefresh";
import { shadeColor, withAlpha } from "@/src/lib/format";
import {
  LAYER_ORDER,
  itemRect,
  resolveBaseY,
} from "@/src/lib/sceneRules";
import {
  GRID_SIZE,
  TERRAIN_HEIGHT,
  WALL_SEGMENT_HEIGHT,
  WALL_SEGMENT_THICKNESS,
  computePartBounds,
  type PartPrimitive,
  type SceneLayout,
} from "@/src/types/scene";
import { cn } from "@/lib/utils";

const ORIGIN_X = 80;
const ORIGIN_Y = 50;
const TILE_W = 62 / GRID_SIZE;
const TILE_H = 32 / GRID_SIZE;
const Y_SCALE = 10.5;
const INK = "rgba(74, 59, 46, 0.35)";

function project(x: number, y: number, z: number): [number, number] {
  return [
    ORIGIN_X + (x - z) * TILE_W,
    ORIGIN_Y + (x + z) * TILE_H - y * Y_SCALE,
  ];
}

function pts(points: [number, number][]): string {
  return points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}

function isoPrism(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
) {
  const top = pts([
    project(x0, y1, z0),
    project(x1, y1, z0),
    project(x1, y1, z1),
    project(x0, y1, z1),
  ]);
  const left = pts([
    project(x0, y1, z1),
    project(x1, y1, z1),
    project(x1, y0, z1),
    project(x0, y0, z1),
  ]);
  const right = pts([
    project(x1, y1, z1),
    project(x1, y1, z0),
    project(x1, y0, z0),
    project(x1, y0, z1),
  ]);
  return { top, left, right };
}

function parseRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [223, 211, 190];
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbChroma([r, g, b]: [number, number, number]): number {
  return (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
}

function rgbLightness([r, g, b]: [number, number, number]): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function rgbDistance(
  a: [number, number, number],
  b: [number, number, number],
): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 441.67;
}

function estimatePrimitiveVolume(primitive: PartPrimitive): number {
  switch (primitive.kind) {
    case "roundedBox":
      return (
        Math.max(0.02, primitive.size[0]) *
        Math.max(0.02, primitive.size[1]) *
        Math.max(0.02, primitive.size[2])
      );
    case "cylinder":
      return (
        Math.PI *
        Math.max(0.02, primitive.radius) ** 2 *
        Math.max(0.02, primitive.height)
      );
    case "sphere":
      return (4 / 3) * Math.PI * Math.max(0.02, primitive.radius) ** 3;
    case "torus":
      return (
        2 *
        Math.PI *
        Math.PI *
        Math.max(0.02, primitive.radius) *
        Math.max(0.01, primitive.tube) ** 2
      );
    case "capsule":
      return (
        Math.PI *
        Math.max(0.02, primitive.radius) ** 2 *
        (Math.max(0.02, primitive.length) +
          (4 / 3) * Math.max(0.02, primitive.radius))
      );
  }
}

/**
 * 按图元估算体积与色彩饱和度提取主色（body）与对比点缀色（accent），
 * 避免简单取 primitives[0] 导致缩略图全部呈浅灰白方块。
 */
function extractPartPalette(primitives: PartPrimitive[]): {
  primary: string;
  accent: string;
} {
  if (primitives.length === 0) {
    return { primary: "#dfd3be", accent: "#c79e72" };
  }

  const map = new Map<
    string,
    { color: string; volume: number; rgb: [number, number, number]; chroma: number }
  >();

  for (const primitive of primitives) {
    const key = primitive.color.trim().toLowerCase();
    const volume = estimatePrimitiveVolume(primitive);
    const existing = map.get(key);
    if (existing) {
      existing.volume += volume;
    } else {
      const rgb = parseRgb(primitive.color);
      map.set(key, {
        color: primitive.color,
        volume,
        rgb,
        chroma: rgbChroma(rgb),
      });
    }
  }

  const entries = Array.from(map.values());
  const maxVolume = Math.max(...entries.map((entry) => entry.volume), 1e-6);

  let primaryEntry = entries[0];
  let bestPrimaryScore = -1;
  for (const entry of entries) {
    const score = entry.volume * (1 + entry.chroma * 0.25);
    if (score > bestPrimaryScore) {
      bestPrimaryScore = score;
      primaryEntry = entry;
    }
  }

  const primary = primaryEntry.color;
  const primaryLightness = rgbLightness(primaryEntry.rgb);
  const fallbackAccent = shadeColor(
    primary,
    primaryLightness > 0.84 ? -0.15 : 0.18,
  );

  let bestAccent: (typeof entries)[number] | null = null;
  let bestAccentDist = 0;
  let bestAccentScore = -1;

  for (const entry of entries) {
    if (entry === primaryEntry) continue;
    const dist = rgbDistance(entry.rgb, primaryEntry.rgb);
    const prominence = Math.pow(entry.volume / maxVolume, 0.35);
    const toneScore = dist < 0.14 ? 0.12 : 0.65 + dist;
    const chromaScore = 0.35 + entry.chroma * 2.1;
    const score = prominence * toneScore * chromaScore;
    if (score > bestAccentScore) {
      bestAccentScore = score;
      bestAccent = entry;
      bestAccentDist = dist;
    }
  }

  const accent =
    bestAccent && bestAccentDist >= 0.11 ? bestAccent.color : fallbackAccent;

  return { primary, accent };
}

/**
 * 2.5D 等轴测微缩沙盘立体缩略图：直接由布局数据绘制，
 * 与真实 3D 舞台共享三层落位与高度逻辑，无需离屏 WebGL。
 */
export const SceneThumbnail = memo(function SceneThumbnail({
  layout,
  className,
}: {
  layout: SceneLayout;
  className?: string;
}) {
  const station = layout.envId === "station";
  const grassland = layout.envId === "grassland";

  const blocks = useMemo(() => {
    const withBase = layout.items.map((item) => {
      const renderSpec = resolveRenderSpec(item.spec);
      const baseY = resolveBaseY(
        item.spec,
        item.x,
        item.z,
        item.rotation,
        layout.items,
        item.instanceId,
        item.supportId,
        layout.terrain,
      );
      const rect = itemRect(item);
      const bounds = computePartBounds(renderSpec);
      const height = Math.max(
        renderSpec.layer === "rug" ? 0.055 : 0.24,
        bounds.max[1] - Math.min(0, bounds.min[1]),
      );
      const { primary, accent } = extractPartPalette(renderSpec.primitives);
      const hasMultiPrimitive = renderSpec.primitives.length > 1;
      const centerDepth = rect.x + rect.w * 0.5 + (rect.z + rect.d * 0.5);
      return {
        item,
        rect,
        baseY,
        height,
        primary,
        accent,
        hasMultiPrimitive,
        centerDepth,
      };
    });

    withBase.sort((a, b) => {
      const layerDiff =
        LAYER_ORDER[a.item.spec.layer] - LAYER_ORDER[b.item.spec.layer];
      if (layerDiff !== 0) return layerDiff;
      if (Math.abs(a.centerDepth - b.centerDepth) > 0.05) {
        return a.centerDepth - b.centerDepth;
      }
      return a.baseY - b.baseY;
    });

    return withBase;
  }, [layout.items, layout.terrain]);

  const terrainBlocks = useMemo(
    () =>
      (layout.terrain ?? []).flatMap((cell) =>
        cell.blocks.map((block, index) => ({
          key: `${cell.x}-${cell.z}-${index}`,
          cell,
          index,
          color: block.primitives[0]?.color ?? "#8dba6c",
          accent: block.primitives[1]?.color ?? "#a77a52",
        })),
      ),
    [layout.terrain],
  );

  const floorPoly = pts([
    project(0, 0, 0),
    project(GRID_SIZE, 0, 0),
    project(GRID_SIZE, 0, GRID_SIZE),
    project(0, 0, GRID_SIZE),
  ]);
  const plinthLeft = pts([
    project(0, 0, GRID_SIZE),
    project(GRID_SIZE, 0, GRID_SIZE),
    project(GRID_SIZE, -0.85, GRID_SIZE),
    project(0, -0.85, GRID_SIZE),
  ]);
  const plinthRight = pts([
    project(GRID_SIZE, 0, GRID_SIZE),
    project(GRID_SIZE, 0, 0),
    project(GRID_SIZE, -0.85, 0),
    project(GRID_SIZE, -0.85, GRID_SIZE),
  ]);
  const wallLeft = pts([
    project(0, 3.1, 0),
    project(0, 3.1, GRID_SIZE),
    project(0, 0, GRID_SIZE),
    project(0, 0, 0),
  ]);
  const wallBack = pts([
    project(0, 3.1, 0),
    project(GRID_SIZE, 3.1, 0),
    project(GRID_SIZE, 0, 0),
    project(0, 0, 0),
  ]);
  const winStart = GRID_SIZE * 0.33;
  const winEnd = GRID_SIZE * 0.71;
  const winMid = (winStart + winEnd) / 2;
  const windowFrame = pts([
    project(winStart, 2.35, 0),
    project(winEnd, 2.35, 0),
    project(winEnd, 1.0, 0),
    project(winStart, 1.0, 0),
  ]);
  const [portholeCx, portholeCy] = project(GRID_SIZE * 0.51, 1.65, 0);

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border-2 border-[#322720]",
        station
          ? "bg-[#1a2530]"
          : grassland
            ? "bg-[#dcebd3]"
            : "bg-[#f5ebd9]",
        className,
      )}
    >
      <svg viewBox="0 0 160 136" className="block size-full">
        {/* 背景氛围 */}
        <rect
          width="160"
          height="136"
          fill={
            station ? "#1b2733" : grassland ? "#e8f2df" : "#f5ead6"
          }
        />
        {station ? (
          <g fill="#d8f0ff" opacity="0.65">
            <circle cx="22" cy="20" r="1" />
            <circle cx="42" cy="14" r="0.8" />
            <circle cx="132" cy="18" r="1.1" />
            <circle cx="144" cy="36" r="0.8" />
            <circle cx="18" cy="112" r="0.9" />
            <circle cx="142" cy="116" r="1" />
          </g>
        ) : (
          <circle
            cx="132"
            cy="24"
            r="18"
            fill={grassland ? "#f6e2a3" : "#fce8bf"}
            opacity="0.55"
          />
        )}
        {grassland && (
          <g fill="#ffffff" opacity="0.72">
            <ellipse cx="28" cy="24" rx="8" ry="3.4" />
            <ellipse cx="35" cy="23" rx="5" ry="2.8" />
            <ellipse cx="118" cy="42" rx="7" ry="3" />
          </g>
        )}

        {/* 墙面（草地为开放沙盘） */}
        {!grassland && (
          <>
            <polygon
              points={wallLeft}
              fill={station ? "#344452" : "#efe2cc"}
              stroke={INK}
              strokeWidth="0.8"
              strokeLinejoin="round"
            />
            <polygon
              points={wallBack}
              fill={station ? "#2b3946" : "#f8f0e2"}
              stroke={INK}
              strokeWidth="0.8"
              strokeLinejoin="round"
            />
          </>
        )}

        {/* 窗 / 舷窗叙事 */}
        {grassland ? null : station ? (
          <g>
            <ellipse
              cx={portholeCx}
              cy={portholeCy}
              rx="10.5"
              ry="9.5"
              fill="#19334a"
              stroke="#9eb6c7"
              strokeWidth="2.4"
            />
            <ellipse
              cx={portholeCx}
              cy={portholeCy}
              rx="8.2"
              ry="7.4"
              fill="none"
              stroke="#68d6f0"
              strokeWidth="0.9"
            />
            <circle cx={portholeCx + 2.5} cy={portholeCy - 1.5} r="2.6" fill="#f09e75" />
          </g>
        ) : (
          <g>
            <polygon
              points={windowFrame}
              fill="#a8dbf7"
              stroke="#9e7452"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <line
              x1={project(winMid, 2.35, 0)[0]}
              y1={project(winMid, 2.35, 0)[1]}
              x2={project(winMid, 1.0, 0)[0]}
              y2={project(winMid, 1.0, 0)[1]}
              stroke="#9e7452"
              strokeWidth="1.1"
            />
          </g>
        )}

        {/* 沙盘厚底座 */}
        <polygon
          points={plinthLeft}
          fill={station ? "#4d6070" : grassland ? "#8d7352" : "#9c7350"}
          stroke={INK}
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
        <polygon
          points={plinthRight}
          fill={station ? "#374654" : grassland ? "#72593f" : "#785538"}
          stroke={INK}
          strokeWidth="0.8"
          strokeLinejoin="round"
        />

        {/* 地面与 10×10 网格 */}
        <polygon
          points={floorPoly}
          fill={
            station ? "#798c9c" : grassland ? "#9cc57c" : "#e7cfab"
          }
          stroke={INK}
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
        <g
          stroke={withAlpha(
            station ? "#cce6f7" : grassland ? "#6b8d55" : "#8b6948",
            0.28,
          )}
          strokeWidth="0.55"
        >
          {Array.from({ length: GRID_SIZE - 1 }, (_, i) => {
            const idx = i + 1;
            const [ax, ay] = project(idx, 0, 0);
            const [bx, by] = project(idx, 0, GRID_SIZE);
            const [cx, cy] = project(0, 0, idx);
            const [dx, dy] = project(GRID_SIZE, 0, idx);
            return (
              <g key={idx}>
                <line x1={ax} y1={ay} x2={bx} y2={by} />
                <line x1={cx} y1={cy} x2={dx} y2={dy} />
              </g>
            );
          })}
        </g>

        {/* 地形积木 */}
        {terrainBlocks.map(({ key, cell, index, color, accent }) => {
          const prism = isoPrism(
            cell.x + 0.06,
            cell.x + 0.94,
            index * TERRAIN_HEIGHT,
            (index + 1) * TERRAIN_HEIGHT,
            cell.z + 0.06,
            cell.z + 0.94,
          );
          return (
            <g key={key} stroke={INK} strokeWidth="0.6" strokeLinejoin="round">
              <polygon points={prism.left} fill={shadeColor(accent, -0.08)} />
              <polygon points={prism.right} fill={shadeColor(accent, -0.22)} />
              <polygon points={prism.top} fill={shadeColor(color, 0.04)} />
            </g>
          );
        })}

        {/* 自由墙体 */}
        {(layout.walls ?? []).map((wall) => {
          const half = WALL_SEGMENT_THICKNESS / 2;
          const prism =
            wall.axis === "x"
              ? isoPrism(
                  wall.start,
                  wall.start + 1,
                  0,
                  WALL_SEGMENT_HEIGHT,
                  wall.line - half,
                  wall.line + half,
                )
              : isoPrism(
                  wall.line - half,
                  wall.line + half,
                  0,
                  WALL_SEGMENT_HEIGHT,
                  wall.start,
                  wall.start + 1,
                );
          return (
            <g
              key={wall.instanceId}
              stroke={INK}
              strokeWidth="0.75"
              strokeLinejoin="round"
            >
              <polygon points={prism.left} fill={shadeColor(wall.color, -0.08)} />
              <polygon points={prism.right} fill={shadeColor(wall.color, -0.2)} />
              <polygon points={prism.top} fill={shadeColor(wall.trimColor, 0.06)} />
            </g>
          );
        })}

        {/* 墙面挂件：暖屋使用固定墙面，草地使用自由墙体 */}
        {!station &&
          (layout.wallItems ?? [])
            .filter((item) => (item.side ? !grassland : true))
            .map((item) => {
              const width = item.spec.footprint[0];
              const height = computePartBounds(item.spec).max[1];
              const y0 = item.spec.wallHeight ?? 1.4;
              const y1 = y0 + height;
              const x0 = item.x;
              const x1 = x0 + width;
              const points = item.side
                ? item.side === "back"
                  ? [
                      project(x0, y1, 0),
                      project(x1, y1, 0),
                      project(x1, y0, 0),
                      project(x0, y0, 0),
                    ]
                  : [
                      project(0, y1, x0),
                      project(0, y1, x1),
                      project(0, y0, x1),
                      project(0, y0, x0),
                    ]
                : item.axis === "x"
                  ? [
                      project(
                        x0,
                        y1,
                        (item.line ?? 0) +
                          (item.face === "positive" ? 0.08 : -0.08),
                      ),
                      project(
                        x1,
                        y1,
                        (item.line ?? 0) +
                          (item.face === "positive" ? 0.08 : -0.08),
                      ),
                      project(
                        x1,
                        y0,
                        (item.line ?? 0) +
                          (item.face === "positive" ? 0.08 : -0.08),
                      ),
                      project(
                        x0,
                        y0,
                        (item.line ?? 0) +
                          (item.face === "positive" ? 0.08 : -0.08),
                      ),
                    ]
                  : [
                      project(
                        (item.line ?? 0) +
                          (item.face === "positive" ? 0.08 : -0.08),
                        y1,
                        x0,
                      ),
                      project(
                        (item.line ?? 0) +
                          (item.face === "positive" ? 0.08 : -0.08),
                        y1,
                        x1,
                      ),
                      project(
                        (item.line ?? 0) +
                          (item.face === "positive" ? 0.08 : -0.08),
                        y0,
                        x1,
                      ),
                      project(
                        (item.line ?? 0) +
                          (item.face === "positive" ? 0.08 : -0.08),
                        y0,
                        x0,
                      ),
                    ];
              const { primary: wallPrimary } = extractPartPalette(
                resolveRenderSpec(item.spec).primitives,
              );
              return (
                <polygon
                  key={item.instanceId}
                  points={pts(points)}
                  fill={shadeColor(wallPrimary, 0.05)}
                  stroke={INK}
                  strokeWidth="0.8"
                  strokeLinejoin="round"
                />
              );
            })}

        {/* 等轴测立体部件 */}
        {blocks.map(
          ({ item, rect, baseY, height, primary, accent, hasMultiPrimitive }) => {
            const isRug = item.spec.layer === "rug";
            const pad = isRug ? 0.06 : 0.02;
            const x0 = rect.x + pad;
            const x1 = rect.x + rect.w - pad;
            const y0 = baseY;
            const y1 = baseY + height;
            const z0 = rect.z + pad;
            const z1 = rect.z + rect.d - pad;
            const prism = isoPrism(x0, x1, y0, y1, z0, z1);

            if (isRug) {
              const inset = Math.min(x1 - x0, z1 - z0) * 0.22;
              const rugCenter =
                hasMultiPrimitive && inset > 0.08
                  ? pts([
                      project(x0 + inset, y1, z0 + inset),
                      project(x1 - inset, y1, z0 + inset),
                      project(x1 - inset, y1, z1 - inset),
                      project(x0 + inset, y1, z1 - inset),
                    ])
                  : null;
              return (
                <g key={item.instanceId}>
                  <polygon points={prism.left} fill={shadeColor(primary, -0.1)} />
                  <polygon points={prism.right} fill={shadeColor(primary, -0.22)} />
                  <polygon points={prism.top} fill={primary} />
                  {rugCenter && (
                    <polygon
                      points={rugCenter}
                      fill={shadeColor(accent, 0.04)}
                      opacity="0.92"
                    />
                  )}
                  <g
                    fill="none"
                    stroke={INK}
                    strokeWidth="0.55"
                    strokeLinejoin="round"
                  >
                    <polygon points={prism.left} />
                    <polygon points={prism.right} />
                    <polygon points={prism.top} />
                  </g>
                </g>
              );
            }

            const bandY0 = y0 + height * 0.66;
            const bandY1 = y0 + height * 0.92;
            const band = hasMultiPrimitive
              ? isoPrism(x0, x1, bandY0, bandY1, z0, z1)
              : null;
            const topInset = Math.min(x1 - x0, z1 - z0) * 0.2;
            const topCap =
              hasMultiPrimitive && topInset > 0.05
                ? pts([
                    project(x0 + topInset, y1, z0 + topInset),
                    project(x1 - topInset, y1, z0 + topInset),
                    project(x1 - topInset, y1, z1 - topInset),
                    project(x0 + topInset, y1, z1 - topInset),
                  ])
                : null;

            return (
              <g key={item.instanceId}>
                <polygon points={prism.left} fill={shadeColor(primary, -0.08)} />
                <polygon points={prism.right} fill={shadeColor(primary, -0.22)} />
                <polygon
                  points={prism.top}
                  fill={shadeColor(hasMultiPrimitive ? primary : accent, 0.1)}
                />
                {band && (
                  <>
                    <polygon
                      points={band.left}
                      fill={shadeColor(accent, -0.04)}
                    />
                    <polygon
                      points={band.right}
                      fill={shadeColor(accent, -0.18)}
                    />
                  </>
                )}
                {topCap && (
                  <polygon points={topCap} fill={shadeColor(accent, 0.14)} />
                )}
                <g
                  fill="none"
                  stroke={INK}
                  strokeWidth="0.55"
                  strokeLinejoin="round"
                >
                  <polygon points={prism.left} />
                  <polygon points={prism.right} />
                  <polygon points={prism.top} />
                </g>
              </g>
            );
          },
        )}
      </svg>
    </div>
  );
});
