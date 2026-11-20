import { memo, useId, useMemo } from "react";
import { resolveRenderSpec } from "@/src/components/scene/presetRefresh";
import { shadeColor, withAlpha } from "@/src/lib/format";
import {
  computePartBounds,
  type PartPrimitive,
  type PartSpec,
} from "@/src/types/scene";

const SHADOW_HEX = "#4a3b2e";
const INK = "rgba(74, 59, 46, 0.36)";
const COS30 = 0.866;
const SIN30 = 0.5;

interface RenderShape {
  key: string;
  depth: number;
  primitive: PartPrimitive;
}

function isoBoxPoints(
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  project: (x: number, y: number, z: number) => [number, number],
) {
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;

  const p000 = project(cx - hw, cy - hh, cz - hd);
  const p100 = project(cx + hw, cy - hh, cz - hd);
  const p101 = project(cx + hw, cy - hh, cz + hd);
  const p001 = project(cx - hw, cy - hh, cz + hd);

  const p010 = project(cx - hw, cy + hh, cz - hd);
  const p110 = project(cx + hw, cy + hh, cz - hd);
  const p111 = project(cx + hw, cy + hh, cz + hd);
  const p011 = project(cx - hw, cy + hh, cz + hd);

  const pts = (list: [number, number][]) =>
    list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

  return {
    top: pts([p010, p110, p111, p011]),
    left: pts([p011, p111, p101, p001]),
    right: pts([p111, p110, p100, p101]),
    boundsFallback: [p000, p101],
  };
}

/**
 * 基于真实图元的 2.5D 等轴测三渲二部件图标贴纸，
 * 预设部件与 AI 参数化部件都能呈现清晰可爱的造型轮廓。
 */
export const PartGlyph = memo(function PartGlyph({
  spec,
  className,
}: {
  spec: PartSpec;
  className?: string;
}) {
  const gradId = useId();

  const resolvedSpec = useMemo(() => resolveRenderSpec(spec), [spec]);

  const { ordered, project, scale, bgTone } = useMemo(() => {
    const bounds = computePartBounds(resolvedSpec);
    const minY = Math.min(0, bounds.min[1]);
    const centerX = (bounds.min[0] + bounds.max[0]) / 2;
    const centerY = (minY + bounds.max[1]) / 2;
    const centerZ = (bounds.min[2] + bounds.max[2]) / 2;

    const spanX = Math.max(0.35, bounds.max[0] - bounds.min[0]);
    const spanZ = Math.max(0.35, bounds.max[2] - bounds.min[2]);
    const spanY = Math.max(0.14, bounds.max[1] - minY);

    const projectedW = (spanX + spanZ) * COS30;
    const projectedH = (spanX + spanZ) * SIN30 + spanY;
    const s = Math.min(44 / projectedW, 44 / projectedH);

    const proj = (px: number, py: number, pz: number): [number, number] => {
      const dx = px - centerX;
      const dy = py - centerY;
      const dz = pz - centerZ;
      const sx = 36 + (dx - dz) * COS30 * s;
      const sy = 37 + ((dx + dz) * SIN30 - dy) * s;
      return [sx, sy];
    };

    const shapes: RenderShape[] = resolvedSpec.primitives.map((primitive, index) => {
      const [px, py, pz] = primitive.position;
      return {
        key: `${index}`,
        depth: (px + pz) * 10 + py * 6 + index * 0.01,
        primitive,
      };
    });
    shapes.sort((a, b) => a.depth - b.depth);

    const layerBg =
      resolvedSpec.layer === "terrain"
        ? ["#eef6e8", "#d8e7cd"]
        : resolvedSpec.layer === "rug"
          ? ["#fff9ee", "#f3e5cf"]
          : resolvedSpec.layer === "furniture"
            ? ["#fdfbf5", "#ece4d4"]
            : ["#f7fbf6", "#e1ede3"];

    return { ordered: shapes, project: proj, scale: s, bgTone: layerBg };
  }, [resolvedSpec]);

  return (
    <svg
      viewBox="0 0 72 72"
      className={className}
      aria-hidden="true"
      role="img"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={bgTone[0]} />
          <stop offset="100%" stopColor={bgTone[1]} />
        </linearGradient>
      </defs>

      <rect width="72" height="72" rx="14" fill={`url(#${gradId})`} />
      {/* 柔和地面落影 */}
      <ellipse
        cx="36"
        cy="56"
        rx={spec.footprint[0] === 2 ? 20 : 14}
        ry="5.5"
        fill={withAlpha(SHADOW_HEX, 0.11)}
      />

      {ordered.map(({ key, primitive }) => {
        const [px, py, pz] = primitive.position;
        const [sx, sy, sz] = primitive.scale ?? [1, 1, 1];
        const base = primitive.color;
        const topColor = shadeColor(base, 0.16);
        const leftColor = shadeColor(base, -0.08);
        const rightColor = shadeColor(base, -0.22);

        switch (primitive.kind) {
          case "roundedBox": {
            const [w, h, d] = primitive.size;
            const faces = isoBoxPoints(
              px,
              py,
              pz,
              w * sx,
              Math.max(h * sy, 0.03),
              d * sz,
              project,
            );
            return (
              <g key={key} stroke={INK} strokeWidth="0.65" strokeLinejoin="round">
                <polygon points={faces.left} fill={leftColor} />
                <polygon points={faces.right} fill={rightColor} />
                <polygon points={faces.top} fill={topColor} />
              </g>
            );
          }

          case "cylinder": {
            const avgR =
              ((primitive.radiusTop ?? primitive.radius) + primitive.radius) *
              0.5;
            const rx = Math.max(
              1.8,
              avgR * Math.max(sx, sz) * scale * 0.92,
            );
            const topRx = Math.max(
              1.2,
              (primitive.radiusTop ?? primitive.radius) *
                Math.max(sx, sz) *
                scale *
                0.92,
            );
            const ry = Math.max(1.1, rx * 0.52);
            const topRy = Math.max(0.9, topRx * 0.52);
            const hPx = Math.max(1.6, primitive.height * sy * scale);
            const [cx, cy] = project(px, py, pz);
            const topY = cy - hPx / 2;
            const botY = cy + hPx / 2;
            return (
              <g key={key} stroke={INK} strokeWidth="0.65" strokeLinejoin="round">
                <path
                  d={`M ${(cx - topRx).toFixed(1)} ${topY.toFixed(1)} L ${(cx - rx).toFixed(1)} ${botY.toFixed(1)} A ${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 0 ${(cx + rx).toFixed(1)} ${botY.toFixed(1)} L ${(cx + topRx).toFixed(1)} ${topY.toFixed(1)} Z`}
                  fill={leftColor}
                />
                <ellipse
                  cx={cx}
                  cy={topY}
                  rx={topRx}
                  ry={topRy}
                  fill={topColor}
                />
              </g>
            );
          }

          case "sphere": {
            const rx = Math.max(2.0, primitive.radius * Math.max(sx, sz) * scale * 0.95);
            const ry = Math.max(2.0, primitive.radius * sy * scale * 0.95);
            const [cx, cy] = project(px, py, pz);
            return (
              <g key={key}>
                <ellipse
                  cx={cx}
                  cy={cy}
                  rx={rx}
                  ry={ry}
                  fill={base}
                  stroke={INK}
                  strokeWidth="0.65"
                />
                <ellipse
                  cx={cx - rx * 0.25}
                  cy={cy - ry * 0.25}
                  rx={Math.max(0.8, rx * 0.28)}
                  ry={Math.max(0.8, ry * 0.28)}
                  fill={topColor}
                />
              </g>
            );
          }

          case "torus": {
            const r = Math.max(2.5, primitive.radius * Math.max(sx, sz) * scale * 0.9);
            const tubeW = Math.max(1.4, primitive.tube * sy * scale * 1.6);
            const [cx, cy] = project(px, py, pz);
            const isFlat =
              Math.abs(primitive.rotation?.[0] ?? 0) > 45;
            return (
              <g key={key}>
                <ellipse
                  cx={cx}
                  cy={cy}
                  rx={r}
                  ry={isFlat ? r * 0.56 : r}
                  fill="none"
                  stroke={INK}
                  strokeWidth={tubeW + 1.1}
                />
                <ellipse
                  cx={cx}
                  cy={cy}
                  rx={r}
                  ry={isFlat ? r * 0.56 : r}
                  fill="none"
                  stroke={topColor}
                  strokeWidth={tubeW}
                />
              </g>
            );
          }

          case "capsule": {
            const r = Math.max(2, primitive.radius * Math.max(sx, sz) * scale * 0.9);
            const totalH = Math.max(
              r * 2,
              (primitive.length + primitive.radius * 2) * sy * scale,
            );
            const [cx, cy] = project(px, py, pz);
            return (
              <rect
                key={key}
                x={cx - r}
                y={cy - totalH / 2}
                width={r * 2}
                height={totalH}
                rx={r}
                fill={base}
                stroke={INK}
                strokeWidth="0.65"
              />
            );
          }
        }
      })}
    </svg>
  );
});
