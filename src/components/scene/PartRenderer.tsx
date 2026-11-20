import { useFrame } from "@react-three/fiber";
import { memo, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  computePartBounds,
  type PartPrimitive,
  type PartSpec,
  type Rotation,
} from "@/src/types/scene";
import type { NeighborFlags } from "@/src/lib/sceneRules";
import {
  NO_RAYCAST,
  getBoxGeometry,
  getCapsuleGeometry,
  getConeGeometry,
  getCylinderGeometry,
  getOctahedronGeometry,
  getRoundedBoxGeometry,
  getSphereGeometry,
  getTorusGeometry,
} from "./geometryCache";
import { ToyOutline } from "./ToyOutline";
import { TOY_OUTLINE_COLOR, getToyToonMaterial } from "./toonMaterials";

/**
 * 统一卡通三渲二（Cel-Shading）部件渲染器。
 * 预设部件与 AI 参数化部件共用完全一致的材质与描边管线；
 * 仅接收 props，不依赖 Zustand 或业务状态。
 */
export interface PartRendererProps {
  spec: PartSpec;
  /** ghost 模式覆盖材质为半透明绿/红并附加状态徽标。 */
  ghost?: "valid" | "invalid";
  /** 允许外部整体调色。 */
  colorOverride?: string;
  /** false 时不参与射线检测，供幽灵预览/纯展示使用。 */
  raycastable?: boolean;
  /** connectGroup 邻接状态（世界坐标系）；由场景规则层计算。 */
  neighbors?: NeighborFlags;
  /** 部件当前朝向，用于将世界邻接转换为局部连接方向。 */
  rotation?: Rotation;
  /** 地形方块上方是否还有叠放方块。 */
  hasTop?: boolean;
  /** 地形方块相邻同层是否同样有上层叠块，用于无缝垂直峭壁融合。 */
  topNeighbors?: NeighborFlags;
  /** 交互道具（篝火/风车等）当前激活状态。 */
  isActive?: boolean;
}

const OUTLINE_BY_STATE = {
  valid: "#1e6e4a",
  invalid: "#9f281a",
  normal: TOY_OUTLINE_COLOR,
} as const;

function degreesToRadians(rotation?: [number, number, number]) {
  if (!rotation) return [0, 0, 0] as [number, number, number];
  return rotation.map((value) => (value * Math.PI) / 180) as [
    number,
    number,
    number,
  ];
}

function toLocalNeighbors(
  neighbors: NeighborFlags | undefined,
  rotation: Rotation = 0,
): NeighborFlags {
  if (!neighbors) return { n: false, e: false, s: false, w: false };
  switch (rotation) {
    case 0:
      return neighbors;
    case 90:
      return { n: neighbors.w, e: neighbors.n, s: neighbors.e, w: neighbors.s };
    case 180:
      return { n: neighbors.s, e: neighbors.w, s: neighbors.n, w: neighbors.e };
    case 270:
      return { n: neighbors.e, e: neighbors.s, s: neighbors.w, w: neighbors.n };
  }
}

interface PrimitiveMeshProps {
  primitive: PartPrimitive;
  ghost?: "valid" | "invalid";
  colorOverride?: string;
  raycastable: boolean;
  positionOverride?: [number, number, number];
}

const PrimitiveMesh = memo(function PrimitiveMesh({
  primitive,
  ghost,
  colorOverride,
  raycastable,
  positionOverride,
}: PrimitiveMeshProps) {
  const color = colorOverride ?? primitive.color;
  const position = positionOverride ?? primitive.position;
  const scale = primitive.scale ?? ([1, 1, 1] as [number, number, number]);
  const rotation = useMemo(
    () => degreesToRadians(primitive.rotation),
    [primitive.rotation],
  );
  const material = useMemo(
    () => getToyToonMaterial(color, { ghost, materialKind: primitive.material }),
    [color, ghost, primitive.material],
  );

  const { geometry, outlineAngle, maxDim } = useMemo(() => {
    const [sx, sy, sz] = primitive.scale ?? [1, 1, 1];
    switch (primitive.kind) {
      case "roundedBox": {
        const [w, h, d] = primitive.size;
        const safeRadius = Math.max(
          0.002,
          Math.min(
            primitive.radius ?? 0.035,
            w * 0.42,
            h * 0.42,
            d * 0.42,
          ),
        );
        return {
          geometry: getRoundedBoxGeometry(w, h, d, safeRadius),
          outlineAngle: 0,
          maxDim: Math.max(w * Math.abs(sx), h * Math.abs(sy), d * Math.abs(sz)),
        };
      }
      case "cylinder": {
        const rTop = primitive.radiusTop ?? primitive.radius;
        const maxR = Math.max(primitive.radius, rTop);
        return {
          geometry: getCylinderGeometry(
            rTop,
            primitive.radius,
            primitive.height,
            primitive.radialSegments ?? 24,
          ),
          outlineAngle: Math.PI,
          maxDim: Math.max(
            maxR * 2 * Math.max(Math.abs(sx), Math.abs(sz)),
            primitive.height * Math.abs(sy),
          ),
        };
      }
      case "sphere":
        return {
          geometry: getSphereGeometry(
            primitive.radius,
            primitive.segments ?? 20,
            14,
          ),
          outlineAngle: 0,
          maxDim:
            primitive.radius *
            2 *
            Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz)),
        };
      case "torus":
        return {
          geometry: getTorusGeometry(
            primitive.radius,
            primitive.tube,
            10,
            28,
            primitive.arc ?? Math.PI * 2,
          ),
          outlineAngle: 0,
          maxDim:
            (primitive.radius + primitive.tube) *
            2 *
            Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz)),
        };
      case "capsule":
        return {
          geometry: getCapsuleGeometry(
            primitive.radius,
            primitive.length,
            6,
            14,
          ),
          outlineAngle: 0,
          maxDim: Math.max(
            (primitive.length + primitive.radius * 2) * Math.abs(sy),
            primitive.radius * 2 * Math.max(Math.abs(sx), Math.abs(sz)),
          ),
        };
    }
  }, [primitive]);

  const outlineColor = ghost ? OUTLINE_BY_STATE[ghost] : OUTLINE_BY_STATE.normal;
  const outlineThickness = ghost ? 2.4 : 2.7;
  const outlineOpacity = ghost ? 0.85 : 1;
  const isMicroDetail = maxDim < 0.08;

  return (
    <mesh
      position={position}
      rotation={rotation}
      scale={scale}
      geometry={geometry}
      material={material}
      castShadow={!ghost && !isMicroDetail}
      receiveShadow={!ghost}
      raycast={raycastable ? undefined : NO_RAYCAST}
    >
      {!isMicroDetail && (
        <ToyOutline
          geometry={geometry}
          thickness={outlineThickness}
          color={outlineColor}
          angle={outlineAngle}
          transparent={Boolean(ghost)}
          opacity={outlineOpacity}
        />
      )}
    </mesh>
  );
});

/** 地毯 / 栅栏 / 地形块相邻无缝融合桥接体，消除拼接接缝并保留最外圈描边。 */
const ConnectBridges = memo(function ConnectBridges({
  spec,
  local,
  hasTop,
  topNeighbors,
}: {
  spec: PartSpec;
  local: NeighborFlags;
  hasTop: boolean;
  topNeighbors?: NeighborFlags;
}) {
  const [width, depth] = spec.footprint;
  const anyNeighbor = local.n || local.e || local.s || local.w;

  const baseColor = spec.primitives[0]?.color ?? "#dfd3be";
  const capColor = spec.primitives[1]?.color ?? baseColor;
  const baseMat = useMemo(() => getToyToonMaterial(baseColor), [baseColor]);
  const capMat = useMemo(() => getToyToonMaterial(capColor), [capColor]);

  if (spec.layer === "rug" && anyNeighbor) {
    const bridges: {
      pos: [number, number, number];
      size: [number, number, number];
      topPos: [number, number, number];
      topSize: [number, number, number];
    }[] = [];

    if (local.n) {
      bridges.push({
        pos: [0, 0.016, -depth / 2],
        size: [Math.max(0.4, width - 0.14), 0.032, 0.16],
        topPos: [0, 0.035, -depth / 2],
        topSize: [Math.max(0.24, width - 0.36), 0.009, 0.28],
      });
    }
    if (local.s) {
      bridges.push({
        pos: [0, 0.016, depth / 2],
        size: [Math.max(0.4, width - 0.14), 0.032, 0.16],
        topPos: [0, 0.035, depth / 2],
        topSize: [Math.max(0.24, width - 0.36), 0.009, 0.28],
      });
    }
    if (local.e) {
      bridges.push({
        pos: [width / 2, 0.016, 0],
        size: [0.16, 0.032, Math.max(0.4, depth - 0.14)],
        topPos: [width / 2, 0.035, 0],
        topSize: [0.28, 0.009, Math.max(0.24, depth - 0.36)],
      });
    }
    if (local.w) {
      bridges.push({
        pos: [-width / 2, 0.016, 0],
        size: [0.16, 0.032, Math.max(0.4, depth - 0.14)],
        topPos: [-width / 2, 0.035, 0],
        topSize: [0.28, 0.009, Math.max(0.24, depth - 0.36)],
      });
    }

    return (
      <group>
        {bridges.map((b, idx) => (
          <group key={idx}>
            <mesh
              position={b.pos}
              geometry={getBoxGeometry(...b.size)}
              material={baseMat}
              receiveShadow
              raycast={NO_RAYCAST}
            />
            <mesh
              position={b.topPos}
              geometry={getBoxGeometry(...b.topSize)}
              material={capMat}
              receiveShadow
              raycast={NO_RAYCAST}
            />
          </group>
        ))}
      </group>
    );
  }

  if (spec.connectGroup === "fence_wood" && anyNeighbor) {
    const upperMat = getToyToonMaterial("#d2a06e");
    const lowerMat = getToyToonMaterial("#c28f60");
    const xUpperGeo = getBoxGeometry(0.18, 0.088, 0.098);
    const xLowerGeo = getBoxGeometry(0.18, 0.078, 0.088);
    const zUpperGeo = getBoxGeometry(0.098, 0.088, depth / 2 + 0.14);
    const zLowerGeo = getBoxGeometry(0.088, 0.078, depth / 2 + 0.14);
    return (
      <group>
        {local.e && (
          <group position={[width / 2, 0, 0]}>
            <mesh
              position={[0, 0.36, 0]}
              geometry={xUpperGeo}
              material={upperMat}
              castShadow
              raycast={NO_RAYCAST}
            />
            <mesh
              position={[0, 0.2, 0]}
              geometry={xLowerGeo}
              material={lowerMat}
              castShadow
              raycast={NO_RAYCAST}
            />
          </group>
        )}
        {local.w && (
          <group position={[-width / 2, 0, 0]}>
            <mesh
              position={[0, 0.36, 0]}
              geometry={xUpperGeo}
              material={upperMat}
              castShadow
              raycast={NO_RAYCAST}
            />
            <mesh
              position={[0, 0.2, 0]}
              geometry={xLowerGeo}
              material={lowerMat}
              castShadow
              raycast={NO_RAYCAST}
            />
          </group>
        )}
        {local.n && (
          <group position={[0, 0, -depth / 4]}>
            <mesh
              position={[0, 0.36, 0]}
              geometry={zUpperGeo}
              material={upperMat}
              castShadow
              raycast={NO_RAYCAST}
            />
            <mesh
              position={[0, 0.2, 0]}
              geometry={zLowerGeo}
              material={lowerMat}
              castShadow
              raycast={NO_RAYCAST}
            />
          </group>
        )}
        {local.s && (
          <group position={[0, 0, depth / 4]}>
            <mesh
              position={[0, 0.36, 0]}
              geometry={zUpperGeo}
              material={upperMat}
              castShadow
              raycast={NO_RAYCAST}
            />
            <mesh
              position={[0, 0.2, 0]}
              geometry={zLowerGeo}
              material={lowerMat}
              castShadow
              raycast={NO_RAYCAST}
            />
          </group>
        )}
      </group>
    );
  }

  if (spec.connectGroup === "bush_hedge" && anyNeighbor) {
    const soilMat = getToyToonMaterial("#75563B", { materialKind: "stone" });
    const deepLeafMat = getToyToonMaterial("#4F8346", {
      materialKind: "foliage",
    });
    const midLeafMat = getToyToonMaterial("#6CA454", {
      materialKind: "foliage",
    });
    const topLeafMat = getToyToonMaterial("#8EC661", {
      materialKind: "foliage",
    });
    const lobeGeo = getSphereGeometry(0.16, 14, 10);

    const connectors: { pos: [number, number, number]; alongZ: boolean }[] = [];
    if (local.n) connectors.push({ pos: [0, 0, -0.5], alongZ: true });
    if (local.s) connectors.push({ pos: [0, 0, 0.5], alongZ: true });
    if (local.e) connectors.push({ pos: [0.5, 0, 0], alongZ: false });
    if (local.w) connectors.push({ pos: [-0.5, 0, 0], alongZ: false });

    return (
      <group>
        {connectors.map((c, idx) => (
          <group key={idx} position={c.pos}>
            <mesh
              position={[0, 0.032, 0]}
              scale={c.alongZ ? [1.75, 0.22, 1.35] : [1.35, 0.22, 1.75]}
              geometry={lobeGeo}
              material={soilMat}
              receiveShadow
              raycast={NO_RAYCAST}
            />
            <mesh
              position={[0, 0.22, 0]}
              scale={c.alongZ ? [1.85, 1.04, 1.38] : [1.38, 1.04, 1.85]}
              geometry={lobeGeo}
              material={deepLeafMat}
              castShadow
              receiveShadow
              raycast={NO_RAYCAST}
            />
            <mesh
              position={[c.alongZ ? -0.1 : 0, 0.39, c.alongZ ? 0 : -0.1]}
              scale={c.alongZ ? [1.62, 0.96, 1.25] : [1.25, 0.96, 1.62]}
              geometry={lobeGeo}
              material={midLeafMat}
              castShadow
              receiveShadow
              raycast={NO_RAYCAST}
            />
            <mesh
              position={[c.alongZ ? 0.08 : 0, 0.54, c.alongZ ? 0 : 0.08]}
              scale={c.alongZ ? [1.3, 0.85, 1.08] : [1.08, 0.85, 1.3]}
              geometry={lobeGeo}
              material={topLeafMat}
              castShadow
              receiveShadow
              raycast={NO_RAYCAST}
            />
          </group>
        ))}
      </group>
    );
  }

  if (spec.layer === "terrain") {
    const isGrass = spec.terrainKind === "grass";
    const isWater = spec.terrainKind === "water";
    const isSoil = spec.terrainKind === "soil";

    const cliffBaseMat = getToyToonMaterial(
      isGrass ? "#75533A" : baseColor,
      { materialKind: isWater ? "matte" : "stone" },
    );
    const cliffMidMat = getToyToonMaterial(
      isGrass ? "#97714F" : baseColor,
      { materialKind: isWater ? "matte" : "stone" },
    );
    const lipShadowMat = getToyToonMaterial("#684932", {
      materialKind: "stone",
    });
    const turfCapMat = getToyToonMaterial(
      isGrass ? "#89B864" : capColor,
      { materialKind: isGrass ? "foliage" : isWater ? "water" : "stone" },
    );
    const lobeMidMat = getToyToonMaterial("#89B864", { materialKind: "foliage" });
    const lobeBrightMat = getToyToonMaterial("#9ACA6D", {
      materialKind: "foliage",
    });
    const lobeDeepMat = getToyToonMaterial("#79A957", {
      materialKind: "foliage",
    });
    const pebbleMat = getToyToonMaterial("#B59879", { materialKind: "stone" });
    const turfLobeGeo = getSphereGeometry(0.14, 14, 10);
    const pebbleGeo = getSphereGeometry(0.04, 10, 8);

    // 精确对齐方块实际截面宽度（plinth 0.91 / mid 0.92 / crease 0.90 / cap 0.96），消除横向拼接竖向凹槽
    const bridges: {
      dir: "n" | "s" | "e" | "w";
      plinthPos: [number, number, number];
      plinthSize: [number, number, number];
      midPos: [number, number, number];
      midSize: [number, number, number];
      creasePos: [number, number, number];
      creaseSize: [number, number, number];
      capPos: [number, number, number];
      capSize: [number, number, number];
    }[] = [];

    if (local.n) {
      bridges.push({
        dir: "n",
        plinthPos: [0, 0.08, -0.5],
        plinthSize: [0.91, 0.16, 0.22],
        midPos: [0, 0.255, -0.5],
        midSize: [0.92, 0.25, 0.22],
        creasePos: [0, 0.385, -0.5],
        creaseSize: [0.9, 0.06, 0.22],
        capPos: [0, 0.438, -0.5],
        capSize: [0.96, 0.116, 0.22],
      });
    }
    if (local.s) {
      bridges.push({
        dir: "s",
        plinthPos: [0, 0.08, 0.5],
        plinthSize: [0.91, 0.16, 0.22],
        midPos: [0, 0.255, 0.5],
        midSize: [0.92, 0.25, 0.22],
        creasePos: [0, 0.385, 0.5],
        creaseSize: [0.9, 0.06, 0.22],
        capPos: [0, 0.438, 0.5],
        capSize: [0.96, 0.116, 0.22],
      });
    }
    if (local.e) {
      bridges.push({
        dir: "e",
        plinthPos: [0.5, 0.08, 0],
        plinthSize: [0.22, 0.16, 0.91],
        midPos: [0.5, 0.255, 0],
        midSize: [0.22, 0.25, 0.92],
        creasePos: [0.5, 0.385, 0],
        creaseSize: [0.22, 0.06, 0.9],
        capPos: [0.5, 0.438, 0],
        capSize: [0.22, 0.116, 0.96],
      });
    }
    if (local.w) {
      bridges.push({
        dir: "w",
        plinthPos: [-0.5, 0.08, 0],
        plinthSize: [0.22, 0.16, 0.91],
        midPos: [-0.5, 0.255, 0],
        midSize: [0.22, 0.25, 0.92],
        creasePos: [-0.5, 0.385, 0],
        creaseSize: [0.22, 0.06, 0.9],
        capPos: [-0.5, 0.438, 0],
        capSize: [0.22, 0.116, 0.96],
      });
    }

    return (
      <group>
        {bridges.map((b, idx) => (
          <group key={idx}>
            {isGrass ? (
              <>
                <mesh
                  position={b.plinthPos}
                  geometry={getBoxGeometry(...b.plinthSize)}
                  material={cliffBaseMat}
                  receiveShadow
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={b.midPos}
                  geometry={getBoxGeometry(...b.midSize)}
                  material={cliffMidMat}
                  receiveShadow
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={b.creasePos}
                  geometry={getBoxGeometry(...b.creaseSize)}
                  material={lipShadowMat}
                  receiveShadow
                  raycast={NO_RAYCAST}
                />
                {(!hasTop || !topNeighbors?.[b.dir]) && (
                  <mesh
                    position={b.capPos}
                    geometry={getBoxGeometry(...b.capSize)}
                    material={turfCapMat}
                    receiveShadow
                    raycast={NO_RAYCAST}
                  />
                )}
              </>
            ) : (
              <>
                <mesh
                  position={[b.midPos[0], 0.201, b.midPos[2]]}
                  geometry={getBoxGeometry(
                    b.dir === "e" || b.dir === "w" ? 0.2 : 0.92,
                    0.402,
                    b.dir === "n" || b.dir === "s" ? 0.2 : 0.92,
                  )}
                  material={cliffMidMat}
                  receiveShadow
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={[b.capPos[0], 0.431, b.capPos[2]]}
                  geometry={getBoxGeometry(
                    b.dir === "e" || b.dir === "w" ? 0.2 : 0.94,
                    0.104,
                    b.dir === "n" || b.dir === "s" ? 0.2 : 0.94,
                  )}
                  material={isSoil ? turfCapMat : capMat}
                  receiveShadow
                  raycast={NO_RAYCAST}
                />
              </>
            )}
          </group>
        ))}

        {/* 被上层草方块压住时：仅对外露陡壁与同样有二层的邻边包裹暖土岩壁，不溢出到一层的绿草地上 */}
        {isGrass && hasTop && (
          <group>
            {!local.n && (
              <mesh
                position={[0, 0.436, -0.442]}
                geometry={getBoxGeometry(0.916, 0.132, 0.044)}
                material={cliffMidMat}
                castShadow
                receiveShadow
                raycast={NO_RAYCAST}
              />
            )}
            {!local.s && (
              <mesh
                position={[0, 0.436, 0.442]}
                geometry={getBoxGeometry(0.916, 0.132, 0.044)}
                material={cliffMidMat}
                castShadow
                receiveShadow
                raycast={NO_RAYCAST}
              />
            )}
            {!local.e && (
              <mesh
                position={[0.442, 0.436, 0]}
                geometry={getBoxGeometry(0.044, 0.132, 0.916)}
                material={cliffMidMat}
                castShadow
                receiveShadow
                raycast={NO_RAYCAST}
              />
            )}
            {!local.w && (
              <mesh
                position={[-0.442, 0.436, 0]}
                geometry={getBoxGeometry(0.044, 0.132, 0.916)}
                material={cliffMidMat}
                castShadow
                receiveShadow
                raycast={NO_RAYCAST}
              />
            )}
            {local.n && topNeighbors?.n && (
              <mesh
                position={[0, 0.436, -0.5]}
                geometry={getBoxGeometry(0.92, 0.132, 0.22)}
                material={cliffMidMat}
                receiveShadow
                raycast={NO_RAYCAST}
              />
            )}
            {local.s && topNeighbors?.s && (
              <mesh
                position={[0, 0.436, 0.5]}
                geometry={getBoxGeometry(0.92, 0.132, 0.22)}
                material={cliffMidMat}
                receiveShadow
                raycast={NO_RAYCAST}
              />
            )}
            {local.e && topNeighbors?.e && (
              <mesh
                position={[0.5, 0.436, 0]}
                geometry={getBoxGeometry(0.22, 0.132, 0.92)}
                material={cliffMidMat}
                receiveShadow
                raycast={NO_RAYCAST}
              />
            )}
            {local.w && topNeighbors?.w && (
              <mesh
                position={[-0.5, 0.436, 0]}
                geometry={getBoxGeometry(0.22, 0.132, 0.92)}
                material={cliffMidMat}
                receiveShadow
                raycast={NO_RAYCAST}
              />
            )}
          </group>
        )}

        {/* 草方块外露边缘的奶油弧形草缘叶瓣（含跨缝桥接叶瓣）+ 岩壁嵌石 */}
        {isGrass && !hasTop && (
          <group>
            {!local.s && (
              <group position={[0, 0.398, 0.448]}>
                <mesh
                  position={[-0.3, -0.005, 0]}
                  scale={[1.15, 0.58, 0.38]}
                  geometry={turfLobeGeo}
                  material={lobeMidMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={[-0.08, -0.014, 0.004]}
                  scale={[1.05, 0.72, 0.4]}
                  geometry={turfLobeGeo}
                  material={lobeBrightMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={[0.14, 0.0, 0]}
                  scale={[1.12, 0.52, 0.38]}
                  geometry={turfLobeGeo}
                  material={lobeDeepMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={[0.33, -0.01, 0.002]}
                  scale={[0.92, 0.64, 0.38]}
                  geometry={turfLobeGeo}
                  material={lobeMidMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                {local.e && (
                  <mesh
                    position={[0.5, -0.006, 0.002]}
                    scale={[1.05, 0.62, 0.38]}
                    geometry={turfLobeGeo}
                    material={lobeBrightMat}
                    castShadow
                    raycast={NO_RAYCAST}
                  />
                )}
                <mesh
                  position={[-0.04, -0.22, -0.002]}
                  scale={[1.3, 0.8, 0.52]}
                  geometry={pebbleGeo}
                  material={pebbleMat}
                  raycast={NO_RAYCAST}
                />
              </group>
            )}
            {!local.n && (
              <group position={[0, 0.398, -0.448]}>
                <mesh
                  position={[-0.32, -0.008, 0]}
                  scale={[1.0, 0.62, 0.38]}
                  geometry={turfLobeGeo}
                  material={lobeBrightMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={[-0.09, 0.002, -0.002]}
                  scale={[1.14, 0.54, 0.38]}
                  geometry={turfLobeGeo}
                  material={lobeMidMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={[0.15, -0.014, -0.004]}
                  scale={[1.08, 0.7, 0.4]}
                  geometry={turfLobeGeo}
                  material={lobeDeepMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={[0.34, -0.004, 0]}
                  scale={[0.9, 0.56, 0.38]}
                  geometry={turfLobeGeo}
                  material={lobeMidMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                {local.e && (
                  <mesh
                    position={[0.5, -0.008, -0.002]}
                    scale={[1.05, 0.6, 0.38]}
                    geometry={turfLobeGeo}
                    material={lobeBrightMat}
                    castShadow
                    raycast={NO_RAYCAST}
                  />
                )}
              </group>
            )}
            {!local.e && (
              <group position={[0.448, 0.398, 0]}>
                <mesh
                  position={[0, -0.006, -0.31]}
                  scale={[0.38, 0.62, 1.05]}
                  geometry={turfLobeGeo}
                  material={lobeMidMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={[0.004, -0.014, -0.08]}
                  scale={[0.4, 0.72, 1.1]}
                  geometry={turfLobeGeo}
                  material={lobeBrightMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={[0, 0.002, 0.14]}
                  scale={[0.38, 0.54, 1.08]}
                  geometry={turfLobeGeo}
                  material={lobeDeepMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={[0.002, -0.01, 0.33]}
                  scale={[0.38, 0.64, 0.94]}
                  geometry={turfLobeGeo}
                  material={lobeMidMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                {local.s && (
                  <mesh
                    position={[0.002, -0.006, 0.5]}
                    scale={[0.38, 0.62, 1.05]}
                    geometry={turfLobeGeo}
                    material={lobeBrightMat}
                    castShadow
                    raycast={NO_RAYCAST}
                  />
                )}
                <mesh
                  position={[-0.002, -0.24, 0.14]}
                  scale={[0.52, 0.82, 1.25]}
                  geometry={pebbleGeo}
                  material={pebbleMat}
                  raycast={NO_RAYCAST}
                />
              </group>
            )}
            {!local.w && (
              <group position={[-0.448, 0.398, 0]}>
                <mesh
                  position={[0, -0.008, -0.32]}
                  scale={[0.38, 0.58, 1.02]}
                  geometry={turfLobeGeo}
                  material={lobeDeepMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={[-0.003, 0.0, -0.1]}
                  scale={[0.38, 0.54, 1.12]}
                  geometry={turfLobeGeo}
                  material={lobeMidMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={[-0.004, -0.014, 0.13]}
                  scale={[0.4, 0.7, 1.06]}
                  geometry={turfLobeGeo}
                  material={lobeBrightMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={[0, -0.005, 0.33]}
                  scale={[0.38, 0.6, 0.92]}
                  geometry={turfLobeGeo}
                  material={lobeMidMat}
                  castShadow
                  raycast={NO_RAYCAST}
                />
                {local.s && (
                  <mesh
                    position={[-0.002, -0.006, 0.5]}
                    scale={[0.38, 0.62, 1.05]}
                    geometry={turfLobeGeo}
                    material={lobeDeepMat}
                    castShadow
                    raycast={NO_RAYCAST}
                  />
                )}
              </group>
            )}
          </group>
        )}
      </group>
    );
  }

  return null;
});

/** 水方块动态水波纹高光与水沫动画 */
const WaterSurfaceFX = memo(function WaterSurfaceFX() {
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const dropRef = useRef<THREE.Mesh>(null);

  const rippleMat = useMemo(
    () =>
      getToyToonMaterial("#e9fcff", {
        emissive: "#a5f0ff",
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.72,
      }),
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ring1Ref.current) {
      const p1 = (t * 0.45) % 1;
      ring1Ref.current.scale.setScalar(0.55 + p1 * 0.9);
      ring1Ref.current.position.y = 0.486 + Math.sin(t * 2.2) * 0.004;
    }
    if (ring2Ref.current) {
      const p2 = (t * 0.45 + 0.5) % 1;
      ring2Ref.current.scale.setScalar(0.45 + p2 * 0.85);
    }
    if (dropRef.current) {
      dropRef.current.position.y = 0.492 + Math.sin(t * 2.8) * 0.01;
    }
  });

  return (
    <group>
      <mesh
        ref={ring1Ref}
        position={[0.14, 0.486, -0.1]}
        rotation={[Math.PI / 2, 0, 0]}
        geometry={getTorusGeometry(0.14, 0.012, 8, 24)}
        material={rippleMat}
        raycast={NO_RAYCAST}
      />
      <mesh
        ref={ring2Ref}
        position={[-0.18, 0.486, 0.16]}
        rotation={[Math.PI / 2, 0, 0]}
        geometry={getTorusGeometry(0.1, 0.01, 8, 20)}
        material={rippleMat}
        raycast={NO_RAYCAST}
      />
      <mesh
        ref={dropRef}
        position={[-0.02, 0.492, 0.02]}
        geometry={getSphereGeometry(0.026, 8, 6)}
        material={rippleMat}
        raycast={NO_RAYCAST}
      />
    </group>
  );
});

/** 篝火燃烧火焰、上升火星与熄灭余烟 */
const CampfireFX = memo(function CampfireFX({ active }: { active: boolean }) {
  const outerRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const sparkRefs = useRef<(THREE.Mesh | null)[]>([]);
  const smokeRefs = useRef<(THREE.Mesh | null)[]>([]);

  const flameOuterMat = useMemo(
    () =>
      getToyToonMaterial("#ff7f38", {
        emissive: "#ff6a26",
        emissiveIntensity: 0.72,
      }),
    [],
  );
  const flameInnerMat = useMemo(
    () =>
      getToyToonMaterial("#ffe473", {
        emissive: "#ffcf48",
        emissiveIntensity: 0.9,
      }),
    [],
  );
  const emberMat = useMemo(
    () =>
      getToyToonMaterial("#ffd464", {
        emissive: "#ff9d36",
        emissiveIntensity: 1.0,
      }),
    [],
  );
  const smokeMat = useMemo(
    () =>
      getToyToonMaterial("#e0dcd4", {
        transparent: true,
        opacity: 0.7,
      }),
    [],
  );

  const flameOuterGeo = useMemo(() => getConeGeometry(0.13, 0.3, 7), []);
  const flameInnerGeo = useMemo(() => getConeGeometry(0.075, 0.2, 6), []);
  const emberGeo = useMemo(() => getOctahedronGeometry(0.028, 0), []);
  const smokeGeo = useMemo(() => getSphereGeometry(0.055, 10, 8), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (active) {
      if (outerRef.current) {
        outerRef.current.scale.set(
          1 + Math.sin(t * 7.2) * 0.08,
          1 + Math.cos(t * 9.5) * 0.14,
          1 + Math.cos(t * 6.8) * 0.08,
        );
        outerRef.current.rotation.y = t * 1.4;
      }
      if (innerRef.current) {
        innerRef.current.scale.set(
          1 + Math.cos(t * 8.4) * 0.1,
          1 + Math.sin(t * 11) * 0.18,
          1 + Math.sin(t * 7.9) * 0.1,
        );
      }
      if (lightRef.current) {
        lightRef.current.intensity = 2.4 + Math.sin(t * 11.3) * 0.45;
      }
      sparkRefs.current.forEach((mesh, idx) => {
        if (!mesh) return;
        const life = (t * 0.7 + idx * 0.21) % 1;
        mesh.position.set(
          Math.sin(t * 3 + idx * 1.7) * 0.11,
          0.26 + life * 0.46,
          Math.cos(t * 2.5 + idx * 2.1) * 0.11,
        );
        mesh.scale.setScalar((1 - life) * 0.9 + 0.15);
      });
    } else {
      smokeRefs.current.forEach((mesh, idx) => {
        if (!mesh) return;
        const life = (t * 0.35 + idx * 0.33) % 1;
        mesh.position.set(
          Math.sin(t * 1.4 + idx) * 0.06,
          0.18 + life * 0.44,
          Math.cos(t * 1.2 + idx) * 0.05,
        );
        mesh.scale.setScalar(0.55 + life * 0.75);
      });
    }
  });

  if (!active) {
    return (
      <group>
        {[0, 1, 2].map((idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              smokeRefs.current[idx] = el;
            }}
            position={[0, 0.25, 0]}
            geometry={smokeGeo}
            material={smokeMat}
            raycast={NO_RAYCAST}
          />
        ))}
      </group>
    );
  }

  return (
    <group>
      <pointLight
        ref={lightRef}
        position={[0, 0.45, 0]}
        intensity={2.4}
        distance={5.5}
        color="#ff9c42"
      />
      <mesh
        ref={outerRef}
        position={[0, 0.26, 0]}
        geometry={flameOuterGeo}
        material={flameOuterMat}
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={flameOuterGeo}
          thickness={2.1}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <mesh
        ref={innerRef}
        position={[0, 0.23, 0.01]}
        geometry={flameInnerGeo}
        material={flameInnerMat}
        raycast={NO_RAYCAST}
      />
      {[0, 1, 2, 3, 4].map((idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            sparkRefs.current[idx] = el;
          }}
          position={[0, 0.3, 0]}
          geometry={emberGeo}
          material={emberMat}
          raycast={NO_RAYCAST}
        />
      ))}
    </group>
  );
});

/** 风车扇叶匀速旋转与阻尼停转 */
const WindmillBladesFX = memo(function WindmillBladesFX({
  blades,
  active,
  raycastable,
}: {
  blades: PartPrimitive[];
  active: boolean;
  raycastable: boolean;
}) {
  const rotorRef = useRef<THREE.Group>(null);
  const speedRef = useRef(active ? 1.55 : 0);

  useFrame((_, delta) => {
    if (!rotorRef.current) return;
    if (!active && speedRef.current < 0.001) {
      speedRef.current = 0;
      return;
    }
    const targetSpeed = active ? 1.55 : 0;
    speedRef.current = THREE.MathUtils.lerp(
      speedRef.current,
      targetSpeed,
      1 - Math.exp(-4.5 * Math.min(delta, 0.05)),
    );
    rotorRef.current.rotation.z += speedRef.current * delta;
  });

  return (
    <group ref={rotorRef} position={[0, 1.25, 0.18]}>
      {blades.map((primitive, index) => (
        <PrimitiveMesh
          key={`blade-${index}`}
          primitive={primitive}
          raycastable={raycastable}
          positionOverride={[0, 0, 0]}
        />
      ))}
    </group>
  );
});

/** 黑胶留声机转盘高光与漂浮三渲二音符粒子 */
const PhonographFX = memo(function PhonographFX({
  active,
}: {
  active: boolean;
}) {
  const discGroupRef = useRef<THREE.Group>(null);
  const noteRefs = useRef<(THREE.Group | null)[]>([]);
  const goldMat = useMemo(
    () =>
      getToyToonMaterial("#ffe366", {
        emissive: "#ffc436",
        emissiveIntensity: 0.65,
      }),
    [],
  );
  const pinkMat = useMemo(
    () =>
      getToyToonMaterial("#ff8ba7", {
        emissive: "#ff668c",
        emissiveIntensity: 0.55,
      }),
    [],
  );

  const discMarkerGeo = useMemo(() => getBoxGeometry(0.045, 0.006, 0.012), []);
  const noteHeadGeo = useMemo(() => getSphereGeometry(0.032, 10, 8), []);
  const noteStemGeo = useMemo(
    () => getCylinderGeometry(0.008, 0.008, 0.09, 6),
    [],
  );
  const noteFlagGeo = useMemo(() => getBoxGeometry(0.042, 0.016, 0.012), []);

  useFrame(({ clock }, delta) => {
    if (!active) return;
    const t = clock.elapsedTime;
    if (discGroupRef.current) {
      discGroupRef.current.rotation.y += Math.min(delta, 0.05) * 3.2;
    }
    noteRefs.current.forEach((group, idx) => {
      if (!group) return;
      const life = (t * 0.55 + idx * 0.33) % 1;
      group.position.set(
        0.04 + Math.sin(t * 2.5 + idx * 2) * 0.12,
        0.38 + life * 0.42,
        0.05 + Math.cos(t * 2.2 + idx * 1.7) * 0.1,
      );
      group.rotation.y = t * 1.8 + idx;
      group.scale.setScalar((1 - life * 0.35) * 0.95);
    });
  });

  return (
    <group>
      <group ref={discGroupRef} position={[0, 0.16, 0.04]}>
        <mesh
          position={[0.09, 0.005, 0]}
          geometry={discMarkerGeo}
          material={goldMat}
          raycast={NO_RAYCAST}
        />
      </group>
      {[0, 1, 2].map((idx) => (
        <group
          key={idx}
          ref={(el) => {
            noteRefs.current[idx] = el;
          }}
          visible={active}
        >
          <mesh
            geometry={noteHeadGeo}
            material={idx % 2 === 0 ? pinkMat : goldMat}
            raycast={NO_RAYCAST}
          />
          <mesh
            position={[0.022, 0.045, 0]}
            geometry={noteStemGeo}
            material={idx % 2 === 0 ? pinkMat : goldMat}
            raycast={NO_RAYCAST}
          />
          <mesh
            position={[0.042, 0.08, 0]}
            rotation={[0, 0, -0.45]}
            geometry={noteFlagGeo}
            material={idx % 2 === 0 ? pinkMat : goldMat}
            raycast={NO_RAYCAST}
          />
        </group>
      ))}
    </group>
  );
});

/** 天使奶油喷泉涌泉水柱与飞溅水珠 */
const FountainFX = memo(function FountainFX({ active }: { active: boolean }) {
  const columnRef = useRef<THREE.Mesh>(null);
  const dropRefs = useRef<(THREE.Mesh | null)[]>([]);
  const rippleRef = useRef<THREE.Mesh>(null);
  const streamMat = useMemo(
    () =>
      getToyToonMaterial("#a5f0ff", {
        emissive: "#6edcf5",
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.85,
      }),
    [],
  );
  const colGeo = useMemo(() => getCylinderGeometry(0.045, 0.065, 0.24, 12), []);
  const rippleGeo = useMemo(() => getTorusGeometry(0.45, 0.016, 8, 28), []);
  const dropGeo = useMemo(() => getSphereGeometry(0.036, 10, 8), []);

  useFrame(({ clock }) => {
    if (!active) return;
    const t = clock.elapsedTime;
    if (columnRef.current) {
      const pulse = 1 + Math.sin(t * 7.5) * 0.14;
      columnRef.current.scale.set(1, pulse, 1);
    }
    if (rippleRef.current) {
      const p = (t * 0.65) % 1;
      rippleRef.current.scale.setScalar(0.5 + p * 0.75);
    }
    dropRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const angle = (idx / 6) * Math.PI * 2 + Math.sin(t * 0.4) * 0.1;
      const life = (t * 0.9 + idx * 0.16) % 1;
      const radial = 0.08 + life * 0.46;
      const arcY = 1.32 + Math.sin(life * Math.PI) * 0.24 - life * 0.62;
      mesh.position.set(
        Math.cos(angle) * radial,
        arcY,
        Math.sin(angle) * radial,
      );
      mesh.scale.setScalar(1 - life * 0.45);
    });
  });

  return (
    <group>
      <mesh
        ref={columnRef}
        position={[0, 1.35, 0]}
        visible={active}
        geometry={colGeo}
        material={streamMat}
        raycast={NO_RAYCAST}
      />
      <mesh
        ref={rippleRef}
        position={[0, 0.265, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        visible={active}
        geometry={rippleGeo}
        material={streamMat}
        raycast={NO_RAYCAST}
      />
      {[0, 1, 2, 3, 4, 5].map((idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            dropRefs.current[idx] = el;
          }}
          visible={active}
          geometry={dropGeo}
          material={streamMat}
          raycast={NO_RAYCAST}
        />
      ))}
    </group>
  );
});

/** 全息星图仪浮动自转特效 */
const HoloGlobeFX = memo(function HoloGlobeFX({
  holoPrimitives,
  active,
  raycastable,
}: {
  holoPrimitives: PartPrimitive[];
  active: boolean;
  raycastable: boolean;
}) {
  const holoRef = useRef<THREE.Group>(null);
  const glowMat = useMemo(
    () =>
      getToyToonMaterial("#8fe8ff", {
        emissive: "#48d6f5",
        emissiveIntensity: 0.72,
        transparent: true,
        opacity: 0.88,
      }),
    [],
  );
  const glowGeo = useMemo(() => getSphereGeometry(0.175, 16, 12), []);

  useFrame(({ clock }, delta) => {
    if (!holoRef.current) return;
    if (!active) {
      if (Math.abs(holoRef.current.position.y - 0.4) < 0.001) {
        holoRef.current.position.y = 0.4;
        return;
      }
      holoRef.current.position.y = THREE.MathUtils.lerp(
        holoRef.current.position.y,
        0.4,
        0.12,
      );
      return;
    }
    const t = clock.elapsedTime;
    holoRef.current.position.y = 0.56 + Math.sin(t * 2.4) * 0.045;
    holoRef.current.rotation.y += Math.min(delta, 0.05) * 1.1;
  });

  const holoEntries = useMemo(
    () =>
      holoPrimitives.map((primitive) => ({
        primitive,
        offset: [
          primitive.position[0],
          primitive.position[1] - 0.56,
          primitive.position[2],
        ] as [number, number, number],
      })),
    [holoPrimitives],
  );

  return (
    <group ref={holoRef} position={[0, 0.56, 0]}>
      {holoEntries.map(({ primitive, offset }, index) => (
        <PrimitiveMesh
          key={`holo-${index}`}
          primitive={primitive}
          raycastable={raycastable}
          positionOverride={offset}
        />
      ))}
      {active && (
        <mesh geometry={glowGeo} material={glowMat} raycast={NO_RAYCAST} />
      )}
    </group>
  );
});

/** 蜜蜂奶油花丛上方盘旋的迷你三渲二小蜜蜂 */
const FlowerBeeFX = memo(function FlowerBeeFX() {
  const beeRefs = useRef<(THREE.Group | null)[]>([]);
  const beeBodyMat = useMemo(() => getToyToonMaterial("#ffd84d"), []);
  const wingMat = useMemo(
    () =>
      getToyToonMaterial("#ffffff", {
        transparent: true,
        opacity: 0.85,
      }),
    [],
  );
  const bodyGeo = useMemo(() => getSphereGeometry(0.026, 10, 8), []);
  const wingGeo = useMemo(() => getSphereGeometry(0.018, 8, 6), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    beeRefs.current.forEach((group, idx) => {
      if (!group) return;
      const phase = t * 1.8 + idx * Math.PI;
      group.position.set(
        Math.sin(phase) * 0.24,
        0.43 + Math.sin(phase * 2) * 0.05,
        Math.sin(phase * 2) * 0.14,
      );
      group.rotation.y = Math.cos(phase) * 0.8;
    });
  });

  return (
    <group>
      {[0, 1].map((idx) => (
        <group
          key={idx}
          ref={(el) => {
            beeRefs.current[idx] = el;
          }}
        >
          <mesh geometry={bodyGeo} material={beeBodyMat} raycast={NO_RAYCAST} />
          <mesh
            position={[0, 0.022, 0.015]}
            geometry={wingGeo}
            material={wingMat}
            raycast={NO_RAYCAST}
          />
          <mesh
            position={[0, 0.022, -0.015]}
            geometry={wingGeo}
            material={wingMat}
            raycast={NO_RAYCAST}
          />
        </group>
      ))}
    </group>
  );
});

/** 幽灵预览顶部的立体冗余标识，确保不依赖单一颜色也能辨识状态。 */
const GhostStatusBadge = memo(function GhostStatusBadge({
  y,
  valid,
}: {
  y: number;
  valid: boolean;
}) {
  const fillColor = valid ? "#37a674" : "#e25440";
  const ringMat = useMemo(
    () =>
      getToyToonMaterial(fillColor, {
        emissive: valid ? "#23734f" : "#9c2818",
        emissiveIntensity: 0.45,
      }),
    [fillColor, valid],
  );
  const barMat = useMemo(
    () =>
      getToyToonMaterial("#fffcf5", {
        emissive: "#fffcf5",
        emissiveIntensity: 0.35,
      }),
    [],
  );
  const ringGeo = useMemo(() => getTorusGeometry(0.14, 0.024, 10, 24), []);
  const diamondGeo = useMemo(() => getOctahedronGeometry(0.065, 0), []);
  const barGeo = useMemo(() => getBoxGeometry(0.16, 0.036, 0.036), []);

  return (
    <group position={[0, y, 0]}>
      <mesh
        rotation={[Math.PI / 2, 0, 0]}
        geometry={ringGeo}
        material={ringMat}
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={ringGeo}
          thickness={2}
          color={TOY_OUTLINE_COLOR}
          angle={0}
        />
      </mesh>
      {valid ? (
        <mesh
          position={[0, 0, 0]}
          geometry={diamondGeo}
          material={barMat}
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={diamondGeo}
            thickness={2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
      ) : (
        <group rotation={[0, Math.PI / 4, 0]}>
          <mesh geometry={barGeo} material={barMat} raycast={NO_RAYCAST} />
          <mesh
            rotation={[0, Math.PI / 2, 0]}
            geometry={barGeo}
            material={barMat}
            raycast={NO_RAYCAST}
          />
        </group>
      )}
    </group>
  );
});

export const PartRenderer = memo(function PartRenderer({
  spec,
  ghost,
  colorOverride,
  raycastable = true,
  neighbors,
  rotation = 0,
  hasTop = false,
  topNeighbors,
  isActive = true,
}: PartRendererProps) {
  const badgeY = useMemo(() => {
    if (!ghost) return 0;
    const bounds = computePartBounds(spec);
    return Math.max(0.32, bounds.max[1] + 0.2);
  }, [ghost, spec]);

  const localNeighbors = useMemo(
    () => toLocalNeighbors(neighbors, rotation),
    [neighbors, rotation],
  );

  const isCampfire = !ghost && spec.id === "prop-campfire";
  const isWindmill = !ghost && spec.id === "prop-windmill";
  const isPhonograph = !ghost && spec.id === "prop-phonograph";
  const isFountain = !ghost && spec.id === "prop-garden-fountain";
  const isHoloGlobe = !ghost && spec.id === "prop-holo-globe";
  const isFlowerPatch = !ghost && spec.id === "prop-flower-patch";

  const basePrimitives = useMemo(() => {
    if (isCampfire && spec.primitives.length > 2) return spec.primitives.slice(0, -2);
    if (isWindmill && spec.primitives.length > 4) return spec.primitives.slice(0, -4);
    if (isHoloGlobe && spec.primitives.length > 3) return spec.primitives.slice(0, 3);
    return spec.primitives;
  }, [isCampfire, isHoloGlobe, isWindmill, spec.primitives]);

  const windmillBlades = useMemo(
    () =>
      isWindmill && spec.primitives.length >= 4 ? spec.primitives.slice(-4) : [],
    [isWindmill, spec.primitives],
  );
  const holoPrimitives = useMemo(
    () => (isHoloGlobe && spec.primitives.length > 3 ? spec.primitives.slice(3) : []),
    [isHoloGlobe, spec.primitives],
  );

  return (
    <group name={`part-${spec.id}`}>
      {basePrimitives.map((primitive, index) => (
        <PrimitiveMesh
          key={`${spec.id}-${index}`}
          primitive={primitive}
          ghost={ghost}
          colorOverride={colorOverride}
          raycastable={raycastable}
        />
      ))}

      {isCampfire && <CampfireFX active={isActive} />}
      {isWindmill && (
        <WindmillBladesFX
          blades={windmillBlades}
          active={isActive}
          raycastable={raycastable}
        />
      )}
      {isPhonograph && <PhonographFX active={isActive} />}
      {isFountain && <FountainFX active={isActive} />}
      {isHoloGlobe && (
        <HoloGlobeFX
          holoPrimitives={holoPrimitives}
          active={isActive}
          raycastable={raycastable}
        />
      )}
      {isFlowerPatch && <FlowerBeeFX />}

      {!ghost && (neighbors || spec.layer === "terrain") && (
        <ConnectBridges
          spec={spec}
          local={localNeighbors}
          hasTop={hasTop}
          topNeighbors={topNeighbors}
        />
      )}

      {!ghost &&
        spec.layer === "terrain" &&
        spec.terrainKind === "water" &&
        !hasTop && <WaterSurfaceFX />}

      {ghost && <GhostStatusBadge y={badgeY} valid={ghost === "valid"} />}
    </group>
  );
});
