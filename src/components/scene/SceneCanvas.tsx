import { OrbitControls } from "@react-three/drei";
import {
  Canvas,
  useFrame,
  useThree,
  type ThreeEvent,
} from "@react-three/fiber";
import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import * as THREE from "three";
import {
  computeNeighbors,
  itemCenter,
  resolveBaseY,
  rotatedFootprint,
  snapToStep,
  sortForRender,
  wallItemTransform,
  wallItemWidth,
  wallRuns,
  WALL_BACK_PICK_Z,
  WALL_LEFT_PICK_X,
  type Cell,
  type NeighborFlags,
  type WallMountTarget,
} from "@/src/lib/sceneRules";
import {
  GRID_SIZE,
  TERRAIN_HEIGHT,
  WALL_SEGMENT_HEIGHT,
  WALL_SEGMENT_THICKNESS,
  partHeight,
  partPhysicalFootprint,
  type EnvId,
  type PartSpec,
  type Rotation,
  type SceneItem,
  type TerrainCell,
  type WallAxis,
  type WallItem,
  type WallSegment,
  type WallSide,
} from "@/src/types/scene";
import { isMoverBehavior } from "@/src/engine/SimulationEngine";
import { useAchievementStore } from "@/src/store/useAchievementStore";
import { EnvironmentStage } from "./EnvironmentStage";
import { GrasslandCreatures } from "./GrasslandCreatures";
import { PartRenderer } from "./PartRenderer";
import { resolveRenderSpec } from "./presetRefresh";
import { TerrainLayer, type TerrainGhostPreview } from "./TerrainLayer";
import { OutlineResolutionSync } from "./ToyOutline";
import { WallLayer, type WallSegmentGhostPreview } from "./WallLayer";
import { NO_RAYCAST, getBoxGeometry, getPlaneGeometry } from "./geometryCache";
import {
  CAMERA_PRESETS,
  INVISIBLE_HIT_MATERIAL,
  getCachedBasicMaterial,
  type CameraPreset,
  type StageMood,
} from "./toonMaterials";

export interface GhostPreview {
  spec: PartSpec;
  x: number;
  z: number;
  rotation: Rotation;
  baseY: number;
  valid: boolean;
}

export interface WallGhostPreview {
  spec: PartSpec;
  target: WallMountTarget;
  x: number;
  baseY: number;
  valid: boolean;
}

export interface WallSegmentTarget {
  axis: WallAxis;
  line: number;
  start: number;
}

export interface SceneCanvasHandle {
  /** 屏幕坐标 → 地面锚点（米，0.1m 吸附）。 */
  pickCell: (
    clientX: number,
    clientY: number,
    footprint?: [number, number],
  ) => Cell | null;
}

export interface SceneCanvasProps {
  envId: EnvId;
  items: SceneItem[];
  wallItems?: WallItem[];
  terrain?: TerrainCell[];
  walls?: WallSegment[];
  mood?: StageMood;
  cameraPreset?: CameraPreset;
  cameraResetNonce?: number;
  interactive?: boolean;
  /** 摆放/移动进行中时关闭部件命中，让地面接收所有指针事件。 */
  selectable?: boolean;
  showGrid?: boolean;
  selectedInstanceId?: string | null;
  ghost?: GhostPreview | null;
  wallGhost?: WallGhostPreview | null;
  terrainGhost?: TerrainGhostPreview | null;
  wallSegmentGhost?: WallSegmentGhostPreview | null;
  /** 地面放置时用于将指针居中到 footprint。 */
  anchorFootprint?: [number, number] | null;
  /** 'wall' 时只显示墙面落点。 */
  placementMode?: "floor" | "wall" | null;
  wallSpec?: PartSpec | null;
  /** 构建墙体时隐藏普通落点，改用最近网格边。 */
  wallBuildActive?: boolean;
  playMode?: boolean;
  simRunning?: boolean;
  interactTrigger?: { instanceId: string; nonce: number } | null;
  onHoverCell?: (cell: Cell | null) => void;
  onPickCell?: (cell: Cell) => void;
  onHoverWall?: (target: WallMountTarget, x: number) => void;
  onLeaveWall?: () => void;
  onPickWall?: (target: WallMountTarget, x: number) => void;
  onHoverWallSegment?: (target: WallSegmentTarget | null) => void;
  onPickWallSegment?: (target: WallSegmentTarget) => void;
  /** 返回 true 表示已处理并阻止事件继续传递到地面。 */
  onSelectItem?: (instanceId: string) => boolean;
  className?: string;
}

const EMPTY_TERRAIN: TerrainCell[] = [];
const EMPTY_WALLS: WallSegment[] = [];
const EMPTY_WALL_ITEMS: WallItem[] = [];

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function worldToAnchor(
  point: THREE.Vector3,
  footprint?: [number, number] | null,
): Cell {
  const width = footprint?.[0] ?? 0;
  const depth = footprint?.[1] ?? 0;
  return {
    x: snapToStep(point.x + GRID_SIZE / 2 - width / 2),
    z: snapToStep(point.z + GRID_SIZE / 2 - depth / 2),
  };
}

function wallAlongForTarget(
  target: WallMountTarget,
  point: THREE.Vector3,
  width: number,
): number {
  const axis =
    target.kind === "env"
      ? target.side === "back"
        ? "x"
        : "z"
      : target.axis;
  const along =
    axis === "x"
      ? point.x + GRID_SIZE / 2
      : point.z + GRID_SIZE / 2;
  return snapToStep(along - width / 2);
}

/** 指针在地面附近时，吸附到最近的 1m 网格边。 */
function nearestWallSegment(point: THREE.Vector3): WallSegmentTarget | null {
  const gx = point.x + GRID_SIZE / 2;
  const gz = point.z + GRID_SIZE / 2;
  if (gx < 0 || gz < 0 || gx > GRID_SIZE || gz > GRID_SIZE) return null;
  const cellX = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(gx)));
  const cellZ = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(gz)));
  const distances = [
    { axis: "z" as const, line: cellX, start: cellZ, d: gx - cellX },
    {
      axis: "z" as const,
      line: cellX + 1,
      start: cellZ,
      d: cellX + 1 - gx,
    },
    { axis: "x" as const, line: cellZ, start: cellX, d: gz - cellZ },
    {
      axis: "x" as const,
      line: cellZ + 1,
      start: cellX,
      d: cellZ + 1 - gz,
    },
  ];
  distances.sort((a, b) => a.d - b.d);
  const best = distances[0];
  return { axis: best.axis, line: best.line, start: best.start };
}

const FootprintGrid = memo(function FootprintGrid({
  envId,
  mood,
  precision,
}: {
  envId: EnvId;
  mood: StageMood;
  precision?: boolean;
}) {
  const { geometry, boundary, tickGeo, fineGeometry } = useMemo(() => {
    const points: number[] = [];
    for (let i = 0; i <= GRID_SIZE; i += 1) {
      const offset = -GRID_SIZE / 2 + i;
      points.push(-GRID_SIZE / 2, 0, offset, GRID_SIZE / 2, 0, offset);
      points.push(offset, 0, -GRID_SIZE / 2, offset, 0, GRID_SIZE / 2);
    }
    const lines = new THREE.BufferGeometry();
    lines.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(points, 3),
    );

    const half = GRID_SIZE / 2;
    const edges = new THREE.BufferGeometry();
    edges.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [
          -half, 0, -half,
          half, 0, -half,
          half, 0, half,
          -half, 0, half,
        ],
        3,
      ),
    );

    // 交点处小十字刻度
    const ticks: number[] = [];
    const s = 0.08;
    for (let gx = 1; gx < GRID_SIZE; gx += 1) {
      for (let gz = 1; gz < GRID_SIZE; gz += 1) {
        const cx = -half + gx;
        const cz = -half + gz;
        ticks.push(cx - s, 0.002, cz, cx + s, 0.002, cz);
        ticks.push(cx, 0.002, cz - s, cx, 0.002, cz + s);
      }
    }
    const tickGeometry = new THREE.BufferGeometry();
    tickGeometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(ticks, 3),
    );

    const fine: number[] = [];
    const tenths = GRID_SIZE * 10;
    for (let i = 0; i <= tenths; i += 1) {
      const offset = -half + i / 10;
      fine.push(-half, 0, offset, half, 0, offset);
      fine.push(offset, 0, -half, offset, 0, half);
    }
    const fineLineGeometry = new THREE.BufferGeometry();
    fineLineGeometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(fine, 3),
    );

    return {
      geometry: lines,
      boundary: edges,
      tickGeo: tickGeometry,
      fineGeometry: fineLineGeometry,
    };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      boundary.dispose();
      tickGeo.dispose();
      fineGeometry.dispose();
    };
  }, [geometry, boundary, tickGeo, fineGeometry]);

  const colors =
    envId === "room"
      ? mood === "night"
        ? { line: "#b9ab94", boundary: "#e2c89c", lineOpacity: 0.22 }
        : { line: "#9e8669", boundary: "#6b4f35", lineOpacity: 0.24 }
      : envId === "grassland"
        ? mood === "night"
          ? { line: "#9fb894", boundary: "#d8e6c4", lineOpacity: 0.20 }
          : { line: "#78956a", boundary: "#4e6f47", lineOpacity: 0.24 }
        : { line: "#a8c7db", boundary: "#7fe0f8", lineOpacity: 0.22 };

  return (
    <group position={[0, 0.007, 0]}>
      {precision && (
        <lineSegments geometry={fineGeometry} raycast={NO_RAYCAST}>
          <lineBasicMaterial
            color={colors.line}
            transparent
            opacity={0.08}
            depthWrite={false}
          />
        </lineSegments>
      )}
      <lineSegments geometry={geometry} raycast={NO_RAYCAST}>
        <lineBasicMaterial
          color={colors.line}
          transparent
          opacity={colors.lineOpacity}
          depthWrite={false}
        />
      </lineSegments>
      <lineSegments geometry={tickGeo} raycast={NO_RAYCAST}>
        <lineBasicMaterial
          color={colors.boundary}
          transparent
          opacity={0.34}
          depthWrite={false}
        />
      </lineSegments>
      <lineLoop geometry={boundary} raycast={NO_RAYCAST}>
        <lineBasicMaterial color={colors.boundary} transparent opacity={0.62} />
      </lineLoop>
    </group>
  );
});

const SelectionPlate = memo(function SelectionPlate({
  width,
  depth,
}: {
  width: number;
  depth: number;
}) {
  const plateRef = useRef<THREE.Group>(null);
  const reduced = useMemo(() => prefersReducedMotion(), []);

  useFrame(({ clock }) => {
    if (!plateRef.current || reduced) return;
    const pulse = 1 + Math.sin(clock.elapsedTime * 4) * 0.025;
    plateRef.current.scale.set(pulse, 1, pulse);
  });

  const w = width + 0.08;
  const d = depth + 0.08;
  const hw = w / 2;
  const hd = d / 2;
  const bracket = Math.min(0.16, Math.min(w, d) * 0.34);

  const plateMat = useMemo(
    () =>
      getCachedBasicMaterial("#3ba375", {
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const cornerMat = useMemo(() => getCachedBasicMaterial("#278259"), []);
  const plateGeo = useMemo(() => getPlaneGeometry(w, d), [w, d]);
  const barXGeo = useMemo(() => getBoxGeometry(bracket, 0.016, 0.032), [bracket]);
  const barZGeo = useMemo(() => getBoxGeometry(0.032, 0.016, bracket), [bracket]);

  return (
    <group ref={plateRef} position={[0, 0.03, 0]}>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={plateGeo}
        material={plateMat}
        raycast={NO_RAYCAST}
      />
      {/* 四角手办定位卡扣 */}
      {[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([sx, sz], index) => (
        <group
          key={index}
          position={[sx * (hw - 0.02), 0.008, sz * (hd - 0.02)]}
        >
          <mesh
            position={[-sx * (bracket / 2), 0, 0]}
            geometry={barXGeo}
            material={cornerMat}
            raycast={NO_RAYCAST}
          />
          <mesh
            position={[0, 0, -sz * (bracket / 2)]}
            geometry={barZGeo}
            material={cornerMat}
            raycast={NO_RAYCAST}
          />
        </group>
      ))}
    </group>
  );
});

const SceneItemView = memo(function SceneItemView({
  item,
  baseY,
  selected,
  interactive,
  neighbors,
  playMode,
  active,
  interactNonce,
  onSelectItem,
  onInteractItem,
}: {
  item: SceneItem;
  baseY: number;
  selected: boolean;
  interactive: boolean;
  neighbors?: NeighborFlags;
  playMode?: boolean;
  active?: boolean;
  interactNonce?: number;
  onSelectItem?: (instanceId: string) => boolean;
  onInteractItem?: (instanceId: string) => void;
}) {
  const [targetX, , targetZ] = itemCenter(item);
  const targetRot = (item.rotation * Math.PI) / 180;
  const renderSpec = useMemo(() => resolveRenderSpec(item.spec), [item.spec]);
  const [width, depth] = partPhysicalFootprint(item.spec, item.rotation);
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const spawnOffsetRef = useRef(reduced ? 0 : 0.22);
  const initializedRef = useRef(false);
  const bounceRef = useRef(reduced ? 0 : 0.42);
  const prevSelectedRef = useRef(selected);
  const settledRef = useRef(false);

  useEffect(() => {
    settledRef.current = false;
  }, [baseY, targetRot, targetX, targetZ, selected]);

  useEffect(() => {
    if (selected && !prevSelectedRef.current && !reduced) {
      bounceRef.current = 0.42;
      settledRef.current = false;
    }
    prevSelectedRef.current = selected;
  }, [selected, reduced]);

  useEffect(() => {
    if (interactNonce && !reduced) {
      bounceRef.current = 0.52;
      settledRef.current = false;
    }
  }, [interactNonce, reduced]);

  useEffect(() => {
    if (!groupRef.current) return;
    if (!initializedRef.current) {
      groupRef.current.position.set(
        targetX,
        baseY + spawnOffsetRef.current,
        targetZ,
      );
      groupRef.current.rotation.set(0, targetRot, 0);
      initializedRef.current = true;
    }
  }, [baseY, targetRot, targetX, targetZ]);

  useFrame(({ clock }, delta) => {
    if (!groupRef.current || settledRef.current) return;
    const step = reduced ? 1 : 1 - Math.exp(-16 * Math.min(delta, 0.05));
    const hoverLift =
      selected && !reduced
        ? 0.04 + Math.sin(clock.elapsedTime * 3.4) * 0.012
        : selected
          ? 0.035
          : 0;

    groupRef.current.position.x = THREE.MathUtils.lerp(
      groupRef.current.position.x,
      targetX,
      step,
    );
    groupRef.current.position.z = THREE.MathUtils.lerp(
      groupRef.current.position.z,
      targetZ,
      step,
    );
    groupRef.current.position.y = THREE.MathUtils.lerp(
      groupRef.current.position.y,
      baseY + hoverLift,
      step,
    );

    // 最短路径旋转插值，避免 270° → 0° 反转
    const currentY = groupRef.current.rotation.y;
    let diff = ((targetRot - currentY + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    if (Math.abs(diff) < 0.001) diff = 0;
    groupRef.current.rotation.y = currentY + diff * step;

    if (bodyRef.current && !reduced) {
      bounceRef.current = Math.max(0, bounceRef.current - delta);
      const p = 1 - bounceRef.current / 0.52;
      const wave =
        bounceRef.current > 0
          ? Math.sin(p * Math.PI * 3) * (1 - p) * 0.22
          : 0;
      const baseScale = selected ? 1.025 : 1;
      const targetY = baseScale * (1 + wave);
      const targetXZ = baseScale * (1 - wave * 0.55);
      bodyRef.current.scale.set(
        THREE.MathUtils.lerp(bodyRef.current.scale.x, targetXZ, step),
        THREE.MathUtils.lerp(bodyRef.current.scale.y, targetY, step),
        THREE.MathUtils.lerp(bodyRef.current.scale.z, targetXZ, step),
      );
    }

    if (!selected && bounceRef.current <= 0) {
      const posErr =
        Math.abs(groupRef.current.position.x - targetX) +
        Math.abs(groupRef.current.position.y - baseY) +
        Math.abs(groupRef.current.position.z - targetZ);
      const rotErr = Math.abs(
        ((targetRot - groupRef.current.rotation.y + Math.PI * 3) %
          (Math.PI * 2)) -
          Math.PI,
      );
      const scaleErr =
        bodyRef.current && !reduced
          ? Math.abs(bodyRef.current.scale.x - 1) +
            Math.abs(bodyRef.current.scale.y - 1) +
            Math.abs(bodyRef.current.scale.z - 1)
          : 0;
      if (posErr < 0.0005 && rotErr < 0.0005 && scaleErr < 0.0005) {
        groupRef.current.position.set(targetX, baseY, targetZ);
        groupRef.current.rotation.y = targetRot;
        bodyRef.current?.scale.set(1, 1, 1);
        settledRef.current = true;
      }
    }
  });

  const handleClick = useCallback(
    (event: ThreeEvent<MouseEvent>) => {
      if (!interactive || event.delta > 6) return;
      if (playMode && item.spec.interactiveType && onInteractItem) {
        event.stopPropagation();
        bounceRef.current = 0.52;
        settledRef.current = false;
        onInteractItem(item.instanceId);
        return;
      }
      if (selected && item.spec.interactiveType && onInteractItem) {
        event.stopPropagation();
        bounceRef.current = 0.52;
        settledRef.current = false;
        onInteractItem(item.instanceId);
        return;
      }
      if (!onSelectItem) return;
      const handled = onSelectItem(item.instanceId);
      if (handled) event.stopPropagation();
    },
    [
      interactive,
      item.instanceId,
      item.spec.interactiveType,
      onInteractItem,
      onSelectItem,
      playMode,
      selected,
    ],
  );

  return (
    <group
      ref={groupRef}
      onClick={interactive ? handleClick : undefined}
      onPointerOver={
        interactive
          ? (event) => {
              event.stopPropagation();
              document.body.style.cursor = "pointer";
            }
          : undefined
      }
      onPointerOut={
        interactive
          ? () => {
              document.body.style.cursor = "auto";
            }
          : undefined
      }
    >
      <group ref={bodyRef}>
        <PartRenderer
          spec={renderSpec}
          raycastable={interactive}
          neighbors={neighbors}
          rotation={item.rotation}
          isActive={active}
        />
      </group>
      {selected && <SelectionPlate width={width} depth={depth} />}
    </group>
  );
});

const GhostPart = memo(function GhostPart({ ghost }: { ghost: GhostPreview }) {
  const renderSpec = useMemo(() => resolveRenderSpec(ghost.spec), [ghost.spec]);
  const [x, , z] = itemCenter({
    spec: ghost.spec,
    x: ghost.x,
    z: ghost.z,
    rotation: ghost.rotation,
  });
  const rotationRad = (ghost.rotation * Math.PI) / 180;
  const [width, depth] = partPhysicalFootprint(ghost.spec, ghost.rotation);
  const color = ghost.valid ? "#39a273" : "#df513e";
  const borderColor = ghost.valid ? "#1f6b49" : "#a3291b";
  const bodyRef = useRef<THREE.Group>(null);
  const reduced = useMemo(() => prefersReducedMotion(), []);

  const borderMat = useMemo(
    () =>
      getCachedBasicMaterial(borderColor, {
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [borderColor],
  );
  const fillMat = useMemo(
    () =>
      getCachedBasicMaterial(color, {
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [color],
  );
  const crossMat = useMemo(
    () => getCachedBasicMaterial("#fff8f5", { side: THREE.DoubleSide }),
    [],
  );
  const outerGeo = useMemo(
    () => getPlaneGeometry(width + 0.08, depth + 0.08),
    [width, depth],
  );
  const innerGeo = useMemo(() => getPlaneGeometry(width, depth), [width, depth]);
  const crossGeo = useMemo(
    () => getPlaneGeometry(Math.min(width, depth) * 0.68, 0.06),
    [width, depth],
  );

  useFrame(({ clock }) => {
    if (!bodyRef.current || reduced) return;
    bodyRef.current.position.y =
      ghost.baseY + 0.025 + Math.sin(clock.elapsedTime * 4.2) * 0.014;
  });

  return (
    <group>
      <group
        position={[x, ghost.baseY + 0.014, z]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <mesh geometry={outerGeo} material={borderMat} raycast={NO_RAYCAST} />
        <mesh
          position={[0, 0, 0.003]}
          geometry={innerGeo}
          material={fillMat}
          raycast={NO_RAYCAST}
        />
        {!ghost.valid && (
          <group position={[0, 0, 0.006]}>
            <mesh
              rotation={[0, 0, Math.PI / 4]}
              geometry={crossGeo}
              material={crossMat}
              raycast={NO_RAYCAST}
            />
            <mesh
              rotation={[0, 0, -Math.PI / 4]}
              geometry={crossGeo}
              material={crossMat}
              raycast={NO_RAYCAST}
            />
          </group>
        )}
      </group>
      <group
        ref={bodyRef}
        position={[x, ghost.baseY + 0.025, z]}
        rotation={[0, rotationRad, 0]}
      >
        <PartRenderer
          spec={renderSpec}
          ghost={ghost.valid ? "valid" : "invalid"}
          raycastable={false}
        />
      </group>
    </group>
  );
});

const HIT_PLANE_16_GEO = getPlaneGeometry(16, 16);

const PlacementPlane = memo(function PlacementPlane({
  onHoverCell,
  onPickCell,
  anchorFootprint,
}: {
  onHoverCell?: (cell: Cell | null) => void;
  onPickCell?: (cell: Cell) => void;
  anchorFootprint?: [number, number] | null;
}) {
  const lastCell = useRef<string>("");

  const emitHover = useCallback(
    (cell: Cell | null) => {
      const key = cell ? `${cell.x},${cell.z}` : "";
      if (key === lastCell.current) return;
      lastCell.current = key;
      onHoverCell?.(cell);
    },
    [onHoverCell],
  );

  const handleMove = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      emitHover(worldToAnchor(event.point, anchorFootprint));
    },
    [emitHover, anchorFootprint],
  );

  const handleClick = useCallback(
    (event: ThreeEvent<MouseEvent>) => {
      if (event.delta > 6) return;
      event.stopPropagation();
      onPickCell?.(worldToAnchor(event.point, anchorFootprint));
    },
    [onPickCell, anchorFootprint],
  );

  return (
    <mesh
      position={[0, 0.02, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      geometry={HIT_PLANE_16_GEO}
      material={INVISIBLE_HIT_MATERIAL}
      onPointerMove={handleMove}
      onPointerOut={() => emitHover(null)}
      onClick={handleClick}
    />
  );
});

const WallItemView = memo(function WallItemView({
  item,
  selected,
  interactive,
  terrain,
  onSelectItem,
}: {
  item: WallItem;
  selected: boolean;
  interactive: boolean;
  terrain?: TerrainCell[];
  onSelectItem?: (instanceId: string) => boolean;
}) {
  const renderSpec = useMemo(() => resolveRenderSpec(item.spec), [item.spec]);
  const { position, rotationY } = wallItemTransform(item, terrain);
  const width = wallItemWidth(item);
  const height = partHeight(item.spec);
  const selGeo = useMemo(
    () => getPlaneGeometry(width + 0.14, height + 0.14),
    [width, height],
  );
  const selMat = useMemo(
    () =>
      getCachedBasicMaterial("#3ba375", {
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );

  const handleClick = useCallback(
    (event: ThreeEvent<MouseEvent>) => {
      if (!interactive || !onSelectItem || event.delta > 6) return;
      const handled = onSelectItem(item.instanceId);
      if (handled) event.stopPropagation();
    },
    [interactive, item.instanceId, onSelectItem],
  );

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      onClick={interactive ? handleClick : undefined}
      onPointerOver={
        interactive
          ? (event) => {
              event.stopPropagation();
              document.body.style.cursor = "pointer";
            }
          : undefined
      }
      onPointerOut={
        interactive
          ? () => {
              document.body.style.cursor = "auto";
            }
          : undefined
      }
    >
      {selected && (
        <mesh
          position={[0, height / 2, -0.018]}
          geometry={selGeo}
          material={selMat}
          raycast={NO_RAYCAST}
        />
      )}
      <PartRenderer spec={renderSpec} raycastable={interactive} />
    </group>
  );
});

const WallGhostPart = memo(function WallGhostPart({
  ghost,
  terrain,
}: {
  ghost: WallGhostPreview;
  terrain?: TerrainCell[];
}) {
  const renderSpec = useMemo(() => resolveRenderSpec(ghost.spec), [ghost.spec]);
  const fake: WallItem = {
    instanceId: "wall-ghost",
    spec: ghost.spec,
    x: ghost.x,
    ...(ghost.target.kind === "env"
      ? { side: ghost.target.side }
      : {
          axis: ghost.target.axis,
          line: ghost.target.line,
          face: ghost.target.face,
        }),
  };
  const { position, rotationY } = wallItemTransform(fake, terrain);
  const width = wallItemWidth(fake);
  const height = partHeight(ghost.spec);
  const color = ghost.valid ? "#39a273" : "#df513e";
  const borderColor = ghost.valid ? "#1f6b49" : "#a3291b";

  const borderMat = useMemo(
    () =>
      getCachedBasicMaterial(borderColor, {
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [borderColor],
  );
  const fillMat = useMemo(
    () =>
      getCachedBasicMaterial(color, {
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [color],
  );
  const crossMat = useMemo(
    () => getCachedBasicMaterial("#fff8f5", { side: THREE.DoubleSide }),
    [],
  );
  const outerGeo = useMemo(
    () => getPlaneGeometry(width + 0.1, height + 0.1),
    [width, height],
  );
  const innerGeo = useMemo(
    () => getPlaneGeometry(width, height),
    [width, height],
  );
  const crossGeo = useMemo(
    () => getPlaneGeometry(Math.min(width, height) * 0.65, 0.06),
    [width, height],
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh
        position={[0, height / 2, -0.016]}
        geometry={outerGeo}
        material={borderMat}
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[0, height / 2, -0.013]}
        geometry={innerGeo}
        material={fillMat}
        raycast={NO_RAYCAST}
      />
      {!ghost.valid && (
        <group position={[0, height / 2, -0.01]}>
          <mesh
            rotation={[0, 0, Math.PI / 4]}
            geometry={crossGeo}
            material={crossMat}
            raycast={NO_RAYCAST}
          />
          <mesh
            rotation={[0, 0, -Math.PI / 4]}
            geometry={crossGeo}
            material={crossMat}
            raycast={NO_RAYCAST}
          />
        </group>
      )}
      <PartRenderer
        spec={renderSpec}
        ghost={ghost.valid ? "valid" : "invalid"}
        raycastable={false}
      />
    </group>
  );
});

const WallPlacementPlane = memo(function WallPlacementPlane({
  spec,
  walls,
  terrain,
  showEnvWalls,
  onHoverWall,
  onLeaveWall,
  onPickWall,
}: {
  spec: PartSpec;
  walls?: WallSegment[];
  terrain?: TerrainCell[];
  showEnvWalls: boolean;
  onHoverWall?: (target: WallMountTarget, x: number) => void;
  onLeaveWall?: () => void;
  onPickWall?: (target: WallMountTarget, x: number) => void;
}) {
  const width = spec.footprint[0];
  const lastKey = useRef("");
  const runs = useMemo(() => wallRuns(walls, terrain), [walls, terrain]);

  const envWallGeo = useMemo(() => getPlaneGeometry(GRID_SIZE, 4.2), []);
  const envTintMat = useMemo(
    () =>
      getCachedBasicMaterial("#3ba375", {
        transparent: true,
        opacity: 0.055,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const envHitMat = useMemo(
    () =>
      getCachedBasicMaterial("#000000", {
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const segHitMat = useMemo(
    () =>
      getCachedBasicMaterial("#3ba375", {
        transparent: true,
        opacity: 0.035,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );

  const emitHover = useCallback(
    (target: WallMountTarget, point: THREE.Vector3) => {
      const along = wallAlongForTarget(target, point, width);
      const key =
        target.kind === "env"
          ? `env:${target.side}:${along}`
          : `segment:${target.axis}:${target.line}:${target.face}:${along}`;
      if (key === lastKey.current) return;
      lastKey.current = key;
      onHoverWall?.(target, along);
    },
    [onHoverWall, width],
  );

  const makeHandlers = useCallback(
    (target: WallMountTarget) => ({
      onPointerMove: (event: ThreeEvent<PointerEvent>) => {
        emitHover(target, event.point);
      },
      onPointerOut: () => {
        lastKey.current = "";
        onLeaveWall?.();
      },
      onClick: (event: ThreeEvent<MouseEvent>) => {
        if (event.delta > 6) return;
        event.stopPropagation();
        onPickWall?.(target, wallAlongForTarget(target, event.point, width));
      },
    }),
    [emitHover, onLeaveWall, onPickWall, width],
  );

  return (
    <>
      {showEnvWalls && (
        <>
          <mesh
            position={[0, 2.1, WALL_BACK_PICK_Z - 0.006]}
            geometry={envWallGeo}
            material={envTintMat}
            raycast={NO_RAYCAST}
          />
          <mesh
            position={[WALL_LEFT_PICK_X - 0.006, 2.1, 0]}
            rotation={[0, Math.PI / 2, 0]}
            geometry={envWallGeo}
            material={envTintMat}
            raycast={NO_RAYCAST}
          />
          <mesh
            position={[0, 2.1, WALL_BACK_PICK_Z]}
            geometry={envWallGeo}
            material={envHitMat}
            {...makeHandlers({ kind: "env", side: "back" })}
          />
          <mesh
            position={[WALL_LEFT_PICK_X, 2.1, 0]}
            rotation={[0, Math.PI / 2, 0]}
            geometry={envWallGeo}
            material={envHitMat}
            {...makeHandlers({ kind: "env", side: "left" })}
          />
        </>
      )}
      {runs.flatMap((run) =>
        (["positive", "negative"] as const).map((face) => {
          const sign = face === "positive" ? 1 : -1;
          const length = run.end - run.start;
          const offset = (sign * WALL_SEGMENT_THICKNESS) / 2;
          const centerX =
            run.axis === "x"
              ? (run.start + run.end) / 2 - GRID_SIZE / 2
              : run.line - GRID_SIZE / 2 + offset;
          const centerZ =
            run.axis === "x"
              ? run.line - GRID_SIZE / 2 + offset
              : (run.start + run.end) / 2 - GRID_SIZE / 2;
          const rotationY =
            run.axis === "x"
              ? face === "positive"
                ? 0
                : Math.PI
              : face === "positive"
                ? Math.PI / 2
                : -Math.PI / 2;
          const target: WallMountTarget = {
            kind: "segment",
            axis: run.axis,
            line: run.line,
            face,
          };
          return (
            <mesh
              key={`${run.axis}-${run.line}-${run.start}-${face}`}
              position={[centerX, run.baseY + WALL_SEGMENT_HEIGHT / 2, centerZ]}
              rotation={[0, rotationY, 0]}
              geometry={getPlaneGeometry(length, WALL_SEGMENT_HEIGHT)}
              material={segHitMat}
              {...makeHandlers(target)}
            />
          );
        }),
      )}
    </>
  );
});

const WallSegmentPlacementPlane = memo(function WallSegmentPlacementPlane({
  onHoverSegment,
  onPickSegment,
}: {
  onHoverSegment?: (target: WallSegmentTarget | null) => void;
  onPickSegment?: (target: WallSegmentTarget) => void;
}) {
  const lastKey = useRef("");

  const handleMove = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      const target = nearestWallSegment(event.point);
      const key = target
        ? `${target.axis}:${target.line}:${target.start}`
        : "";
      if (key === lastKey.current) return;
      lastKey.current = key;
      onHoverSegment?.(target);
    },
    [onHoverSegment],
  );

  return (
    <mesh
      position={[0, 0.02, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      geometry={HIT_PLANE_16_GEO}
      material={INVISIBLE_HIT_MATERIAL}
      onPointerMove={handleMove}
      onPointerOut={() => {
        lastKey.current = "";
        onHoverSegment?.(null);
      }}
      onClick={(event) => {
        if (event.delta > 6) return;
        event.stopPropagation();
        const target = nearestWallSegment(event.point);
        if (target) onPickSegment?.(target);
      }}
    />
  );
});

const CAM_PAN_KEYS = new Set([
  "w",
  "a",
  "s",
  "d",
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
]);

function clampCameraRig(
  camera: THREE.Camera,
  controls: ComponentRef<typeof OrbitControls>,
) {
  const tx = THREE.MathUtils.clamp(controls.target.x, -7.5, 7.5);
  const ty = THREE.MathUtils.clamp(controls.target.y, -0.2, 3.6);
  const tz = THREE.MathUtils.clamp(controls.target.z, -7.5, 7.5);
  const dx = tx - controls.target.x;
  const dy = ty - controls.target.y;
  const dz = tz - controls.target.z;
  if (Math.abs(dx) > 1e-5 || Math.abs(dy) > 1e-5 || Math.abs(dz) > 1e-5) {
    controls.target.set(tx, ty, tz);
    camera.position.x += dx;
    camera.position.y += dy;
    camera.position.z += dz;
  }
}

function CameraRig({
  cameraPreset = "iso",
  cameraResetNonce = 0,
}: {
  cameraPreset?: CameraPreset;
  cameraResetNonce?: number;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const animatingRef = useRef(false);
  const progressRef = useRef(1);
  const startPosRef = useRef(new THREE.Vector3());
  const startTargetRef = useRef(new THREE.Vector3(0, 0.72, 0));
  const goalPosRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.iso.position));
  const goalTargetRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.iso.target));
  const mountedRef = useRef(false);
  const keysRef = useRef<Set<string>>(new Set());
  const forwardVec = useMemo(() => new THREE.Vector3(), []);
  const rightVec = useMemo(() => new THREE.Vector3(), []);
  const upAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const reduced = useMemo(() => prefersReducedMotion(), []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) {
        return;
      }
      const key = event.key.toLowerCase();
      if (!CAM_PAN_KEYS.has(key)) return;
      if (key.startsWith("arrow")) event.preventDefault();
      animatingRef.current = false;
      keysRef.current.add(key);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keysRef.current.delete(event.key.toLowerCase());
    };
    const clearKeys = () => keysRef.current.clear();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearKeys);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearKeys);
    };
  }, []);

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset];
    goalPosRef.current.set(...preset.position);
    goalTargetRef.current.set(...preset.target);

    if (!mountedRef.current) {
      mountedRef.current = true;
      camera.position.copy(goalPosRef.current);
      if (controlsRef.current) {
        controlsRef.current.target.copy(goalTargetRef.current);
        controlsRef.current.update();
      }
      return;
    }

    if (reduced) {
      camera.position.copy(goalPosRef.current);
      if (controlsRef.current) {
        controlsRef.current.target.copy(goalTargetRef.current);
        controlsRef.current.update();
      }
      return;
    }

    startPosRef.current.copy(camera.position);
    if (controlsRef.current) {
      startTargetRef.current.copy(controlsRef.current.target);
    }
    progressRef.current = 0;
    animatingRef.current = true;
  }, [camera, cameraPreset, cameraResetNonce, reduced]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const dt = Math.min(delta, 0.05);

    if (animatingRef.current) {
      progressRef.current = Math.min(1, progressRef.current + dt * 2.5);
      const t = 1 - Math.pow(1 - progressRef.current, 3);
      camera.position.lerpVectors(startPosRef.current, goalPosRef.current, t);
      controls.target.lerpVectors(
        startTargetRef.current,
        goalTargetRef.current,
        t,
      );
      controls.update();
      if (progressRef.current >= 1) {
        animatingRef.current = false;
      }
      return;
    }

    const keys = keysRef.current;
    if (keys.size > 0) {
      const axisZ =
        (keys.has("w") || keys.has("arrowup") ? 1 : 0) -
        (keys.has("s") || keys.has("arrowdown") ? 1 : 0);
      const axisX =
        (keys.has("d") || keys.has("arrowright") ? 1 : 0) -
        (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
      if (axisX !== 0 || axisZ !== 0) {
        camera.getWorldDirection(forwardVec);
        forwardVec.y = 0;
        if (forwardVec.lengthSq() < 1e-4) forwardVec.set(0, 0, -1);
        forwardVec.normalize();
        rightVec.crossVectors(forwardVec, upAxis).normalize();

        const dist = camera.position.distanceTo(controls.target);
        const speed = THREE.MathUtils.clamp(dist * 0.65, 5.5, 14);
        const len = Math.hypot(axisX, axisZ);
        const mx =
          ((rightVec.x * axisX + forwardVec.x * axisZ) / len) * speed * dt;
        const mz =
          ((rightVec.z * axisX + forwardVec.z * axisZ) / len) * speed * dt;

        controls.target.x += mx;
        controls.target.z += mz;
        camera.position.x += mx;
        camera.position.z += mz;
      }
    }

    clampCameraRig(camera, controls);
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={[0, 0.72, 0]}
      enablePan
      screenSpacePanning
      panSpeed={0.85}
      minDistance={3.2}
      maxDistance={38}
      minPolarAngle={Math.PI / 16}
      maxPolarAngle={Math.PI / 2.04}
      dampingFactor={0.08}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}

function SceneContents({
  envId,
  items,
  wallItems = EMPTY_WALL_ITEMS,
  terrain = EMPTY_TERRAIN,
  walls = EMPTY_WALLS,
  mood = "day",
  cameraPreset = "iso",
  cameraResetNonce = 0,
  interactive,
  selectable = true,
  showGrid,
  selectedInstanceId,
  ghost,
  wallGhost,
  terrainGhost,
  wallSegmentGhost,
  anchorFootprint,
  placementMode,
  wallSpec,
  wallBuildActive,
  playMode,
  simRunning,
  interactTrigger,
  onHoverCell,
  onPickCell,
  onHoverWall,
  onLeaveWall,
  onPickWall,
  onHoverWallSegment,
  onPickWallSegment,
  onSelectItem,
  onReady,
}: SceneCanvasProps & { onReady: (handle: SceneCanvasHandle | null) => void }) {
  const { camera, gl } = useThree();
  const wallEnabled = envId === "room" || envId === "grassland";
  const [activeInteractions, setActiveInteractions] = useState<Set<string>>(
    () => new Set(),
  );
  const lastTriggerNonceRef = useRef(0);

  useEffect(() => {
    if (!interactive || !selectable) {
      document.body.style.cursor = "auto";
    }
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [interactive, selectable]);

  const sorted = useMemo(
    () =>
      sortForRender(
        items.filter((item) => !isMoverBehavior(item.spec.behavior)),
      ),
    [items],
  );
  const baseYs = useMemo(
    () =>
      new Map(
        items.map((item) => [
          item.instanceId,
          resolveBaseY(
            item.spec,
            item.x,
            item.z,
            item.rotation,
            items,
            item.instanceId,
            item.supportId,
            terrain,
          ),
        ]),
      ),
    [items, terrain],
  );
  const neighbors = useMemo(
    () => computeNeighbors(items, baseYs),
    [items, baseYs],
  );
  const handleInteractItem = useCallback((instanceId: string) => {
    setActiveInteractions((previous) => {
      const next = new Set(previous);
      if (next.has(instanceId)) next.delete(instanceId);
      else next.add(instanceId);
      return next;
    });
    useAchievementStore.getState().unlock("interactive_spark");
  }, []);

  useEffect(() => {
    if (!interactTrigger || interactTrigger.nonce === lastTriggerNonceRef.current) {
      return;
    }
    lastTriggerNonceRef.current = interactTrigger.nonce;
    handleInteractItem(interactTrigger.instanceId);
  }, [handleInteractItem, interactTrigger]);

  useEffect(() => {
    const raycaster = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const point = new THREE.Vector3();
    const boxHit = new THREE.Vector3();
    const box = new THREE.Box3();
    const ndc = new THREE.Vector2();

    onReady({
      pickCell(clientX, clientY, footprint) {
        const rect = gl.domElement.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return null;
        ndc.set(
          ((clientX - rect.left) / rect.width) * 2 - 1,
          -((clientY - rect.top) / rect.height) * 2 + 1,
        );
        raycaster.setFromCamera(ndc, camera);
        let bestHit: THREE.Vector3 | null = null;
        let bestDist = Infinity;

        for (const cell of terrain) {
          if (cell.blocks.length === 0) continue;
          const x0 = cell.x - GRID_SIZE / 2;
          const z0 = cell.z - GRID_SIZE / 2;
          box.min.set(x0, 0, z0);
          box.max.set(x0 + 1, cell.blocks.length * TERRAIN_HEIGHT, z0 + 1);
          const hit = raycaster.ray.intersectBox(box, boxHit);
          if (hit) {
            const dist = camera.position.distanceToSquared(hit);
            if (dist < bestDist) {
              bestDist = dist;
              bestHit = hit.clone();
            }
          }
        }

        const planeHit = raycaster.ray.intersectPlane(plane, point);
        if (planeHit) {
          const dist = camera.position.distanceToSquared(planeHit);
          if (dist < bestDist) {
            bestHit = planeHit.clone();
          }
        }

        return bestHit ? worldToAnchor(bestHit, footprint) : null;
      },
    });

    return () => onReady(null);
  }, [camera, gl, onReady, terrain]);

  const handleTerrainHoverPoint = useCallback(
    (pt: THREE.Vector3 | null) => {
      onHoverCell?.(pt ? worldToAnchor(pt, anchorFootprint) : null);
    },
    [anchorFootprint, onHoverCell],
  );

  const handleTerrainPickPoint = useCallback(
    (pt: THREE.Vector3) => {
      onPickCell?.(worldToAnchor(pt, anchorFootprint));
    },
    [anchorFootprint, onPickCell],
  );

  return (
    <>
      <OutlineResolutionSync />
      <EnvironmentStage envId={envId} mood={mood}>
        {showGrid && (
          <FootprintGrid
            envId={envId}
            mood={mood}
            precision={Boolean(
              ghost ||
                wallGhost ||
                terrainGhost ||
                wallSegmentGhost ||
                placementMode ||
                wallBuildActive,
            )}
          />
        )}
        <TerrainLayer
          terrain={terrain}
          ghost={terrainGhost}
          interactive={Boolean(interactive && !wallBuildActive && placementMode !== "wall")}
          onHoverPoint={handleTerrainHoverPoint}
          onPickPoint={handleTerrainPickPoint}
        />
        {wallEnabled && (
          <WallLayer
            walls={walls}
            terrain={terrain}
            ghost={wallSegmentGhost}
          />
        )}
        {sorted.map((item) => {
          const toggled = activeInteractions.has(item.instanceId);
          const isActive =
            item.spec.interactiveType === "toggle" ? !toggled : toggled;
          return (
            <SceneItemView
              key={item.instanceId}
              item={item}
              baseY={baseYs.get(item.instanceId) ?? 0}
              selected={item.instanceId === selectedInstanceId}
              interactive={Boolean(interactive && (selectable || playMode))}
              neighbors={neighbors.get(item.instanceId)}
              playMode={playMode}
              active={isActive}
              interactNonce={
                interactTrigger?.instanceId === item.instanceId
                  ? interactTrigger.nonce
                  : undefined
              }
              onSelectItem={selectable ? onSelectItem : undefined}
              onInteractItem={handleInteractItem}
            />
          );
        })}
        {wallEnabled &&
          wallItems
            .filter((item) => (item.side ? envId === "room" : true))
            .map((item) => (
              <WallItemView
                key={item.instanceId}
                item={item}
                selected={item.instanceId === selectedInstanceId}
                interactive={Boolean(interactive && selectable)}
                terrain={terrain}
                onSelectItem={selectable ? onSelectItem : undefined}
              />
            ))}
        <GrasslandCreatures
          items={items}
          terrain={terrain}
          walls={walls}
          running={Boolean(simRunning)}
          interactive={Boolean(interactive && (selectable || playMode))}
          onSelectCreature={selectable ? onSelectItem : undefined}
        />
        {ghost && placementMode !== "wall" && (
          <GhostPart ghost={ghost} />
        )}
        {wallEnabled && wallGhost && (
          <WallGhostPart ghost={wallGhost} terrain={terrain} />
        )}
        {interactive && !wallBuildActive && placementMode !== "wall" && (
          <PlacementPlane
            onHoverCell={onHoverCell}
            onPickCell={onPickCell}
            anchorFootprint={anchorFootprint}
          />
        )}
        {interactive && wallBuildActive && (
          <WallSegmentPlacementPlane
            onHoverSegment={onHoverWallSegment}
            onPickSegment={onPickWallSegment}
          />
        )}
        {interactive &&
          wallEnabled &&
          placementMode === "wall" &&
          wallSpec && (
            <WallPlacementPlane
              spec={wallSpec}
              walls={walls}
              terrain={terrain}
              showEnvWalls={envId === "room"}
              onHoverWall={onHoverWall}
              onLeaveWall={onLeaveWall}
              onPickWall={onPickWall}
            />
          )}
      </EnvironmentStage>
      <CameraRig
        cameraPreset={cameraPreset}
        cameraResetNonce={cameraResetNonce}
      />
    </>
  );
}

/**
 * 展示与编辑共用 3D 沙盘画布：纯 props 驱动，不依赖 zustand。
 */
export const SceneCanvas = forwardRef<SceneCanvasHandle, SceneCanvasProps>(
  function SceneCanvas(props, ref) {
    const handleRef = useRef<SceneCanvasHandle | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        pickCell: (clientX, clientY, footprint) =>
          handleRef.current?.pickCell(clientX, clientY, footprint) ?? null,
      }),
      [],
    );

    const handleReady = useCallback((handle: SceneCanvasHandle | null) => {
      handleRef.current = handle;
    }, []);

    const maxDpr =
      typeof window !== "undefined" && window.innerWidth < 768 ? 1.25 : 1.5;

    return (
      <Canvas
        className={props.className}
        shadows="soft"
        dpr={[1, maxDpr]}
        camera={{
          position: CAMERA_PRESETS.iso.position,
          fov: 35,
          near: 0.1,
          far: 220,
        }}
        gl={{
          antialias: true,
          alpha: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.03,
        }}
      >
        <SceneContents {...props} onReady={handleReady} />
      </Canvas>
    );
  },
);
