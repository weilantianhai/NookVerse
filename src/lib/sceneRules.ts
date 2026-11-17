import {
  DEFAULT_SURFACE_HEIGHT,
  GRID_SIZE,
  RUG_HEIGHT,
  SNAP_STEP,
  TERRAIN_HEIGHT,
  WALL_MAX_HEIGHT,
  WALL_SEGMENT_HEIGHT,
  WALL_SEGMENT_THICKNESS,
  computePartBounds,
  furnitureSurfaces,
  isWallPart,
  partHeight,
  partPhysicalFootprint,
  wallMountHeight,
  type Footprint,
  type PartLayer,
  type PartSpec,
  type PartSurface,
  type Rotation,
  type SceneItem,
  type TerrainCell,
  type WallAxis,
  type WallFace,
  type WallItem,
  type WallSegment,
  type WallSide,
} from "@/src/types/scene";

export type Cell = { x: number; z: number };
export type PlaceReason =
  | "out_of_bounds"
  | "layer_overlap"
  | "wall_requires_wall"
  | "terrain_water"
  | "terrain_uneven"
  | "terrain_occupied";
export interface PlaceCheck {
  ok: boolean;
  reason?: PlaceReason;
  blockedBy?: SceneItem;
}

export interface Rect {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface SupportOption {
  id: string;
  label: string;
  height: number;
  baseY: number;
  furniture: SceneItem;
}

export interface WallPlaceCheck {
  ok: boolean;
  reason?: "out_of_bounds" | "wall_overlap" | "wall_only" | "wall_missing" | "wall_height";
  blockedBy?: WallItem;
}

export type WallMountTarget =
  | { kind: "env"; side: WallSide }
  | { kind: "segment"; axis: WallAxis; line: number; face: WallFace };

export type WallSegmentCheckReason =
  | "out_of_bounds"
  | "wall_exists"
  | "floor_overlap"
  | "terrain_blocked";

export interface WallSegmentCheck {
  ok: boolean;
  reason?: WallSegmentCheckReason;
  blockedBy?: SceneItem;
  baseY?: number;
}

/** 暖屋墙面内侧的位置；跟随 GRID_SIZE 自适应扩展。 */
export const WALL_BACK_FACE_Z = -(GRID_SIZE / 2 + 0.33);
export const WALL_LEFT_FACE_X = -(GRID_SIZE / 2 + 0.33);
export const WALL_BACK_PICK_Z = -(GRID_SIZE / 2 + 0.29);
export const WALL_LEFT_PICK_X = -(GRID_SIZE / 2 + 0.29);

export const LAYER_ORDER: Record<PartLayer, number> = {
  terrain: 0,
  rug: 1,
  furniture: 2,
  prop: 3,
};

export function snapToStep(value: number): number {
  return Math.round(value * 10) / 10;
}

export function snapPoint(x: number, z: number): Cell {
  return { x: snapToStep(x), z: snapToStep(z) };
}

export function rotatedFootprint(
  footprint: Footprint,
  rotation: Rotation,
): [number, number] {
  return rotation === 90 || rotation === 270
    ? [footprint[1], footprint[0]]
    : [footprint[0], footprint[1]];
}

export function nominalRectOf(
  spec: Pick<PartSpec, "footprint">,
  x: number,
  z: number,
  rotation: Rotation,
): Rect {
  const [w, d] = rotatedFootprint(spec.footprint, rotation);
  return { x, z, w, d };
}

export function nominalItemRect(item: SceneItem): Rect {
  return nominalRectOf(item.spec, item.x, item.z, item.rotation);
}

/**
 * 部件的紧凑物理碰撞矩形：保持以名义锚点中心为原点（保障世界坐标不变），
 * 按模型真实 3D 包围盒收紧宽高，解决小摆件占用整块 1m×1m 网格的问题。
 */
export function rectOf(
  spec: Pick<PartSpec, "layer" | "footprint" | "primitives">,
  x: number,
  z: number,
  rotation: Rotation,
): Rect {
  const [nomW, nomD] = rotatedFootprint(spec.footprint, rotation);
  const [physW, physD] = partPhysicalFootprint(spec, rotation);
  const cx = x + nomW / 2;
  const cz = z + nomD / 2;
  return {
    x: cx - physW / 2,
    z: cz - physD / 2,
    w: physW,
    d: physD,
  };
}

export function itemRect(item: SceneItem): Rect {
  return rectOf(item.spec, item.x, item.z, item.rotation);
}

export function pointInRect(
  x: number,
  z: number,
  rect: Rect,
  pad = 0.0001,
): boolean {
  return (
    x >= rect.x - pad &&
    x <= rect.x + rect.w + pad &&
    z >= rect.z - pad &&
    z <= rect.z + rect.d + pad
  );
}

export function rectsOverlap(a: Rect, b: Rect, pad = 0.001): boolean {
  return (
    a.x < b.x + b.w - pad &&
    a.x + a.w > b.x + pad &&
    a.z < b.z + b.d - pad &&
    a.z + a.d > b.z + pad
  );
}

export function isPlacementInBounds(
  spec: Pick<PartSpec, "layer" | "footprint" | "primitives">,
  x: number,
  z: number,
  rotation: Rotation,
): boolean {
  const rect = rectOf(spec, x, z, rotation);
  return (
    rect.x >= -0.0001 &&
    rect.z >= -0.0001 &&
    rect.x + rect.w <= GRID_SIZE + 0.0001 &&
    rect.z + rect.d <= GRID_SIZE + 0.0001
  );
}

// ——— 地形 ———

export function terrainCellKey(x: number, z: number): string {
  return `${x},${z}`;
}

const terrainIndexCache = new WeakMap<
  TerrainCell[],
  Map<string, TerrainCell>
>();

function getTerrainIndex(terrain: TerrainCell[]): Map<string, TerrainCell> {
  let index = terrainIndexCache.get(terrain);
  if (!index) {
    index = new Map<string, TerrainCell>();
    for (const cell of terrain) {
      index.set(terrainCellKey(cell.x, cell.z), cell);
    }
    terrainIndexCache.set(terrain, index);
  }
  return index;
}

export function terrainCellAt(
  terrain: TerrainCell[] | undefined,
  x: number,
  z: number,
): TerrainCell | undefined {
  if (!terrain?.length) return undefined;
  return getTerrainIndex(terrain).get(terrainCellKey(x, z));
}

export function terrainTopKind(
  terrain: TerrainCell[] | undefined,
  x: number,
  z: number,
): PartSpec["terrainKind"] | undefined {
  const cell = terrainCellAt(terrain, x, z);
  return cell?.blocks[cell.blocks.length - 1]?.terrainKind;
}

/** 指定整数格的地形顶面高度；没有地形时返回 0。 */
export function getSurfaceY(
  gx: number,
  gz: number,
  terrain: TerrainCell[] | undefined,
): number {
  const cell = terrainCellAt(terrain, Math.floor(gx), Math.floor(gz));
  return cell ? cell.blocks.length * TERRAIN_HEIGHT : 0;
}

export interface TerrainBase {
  baseY: number;
  uniform: boolean;
  water: boolean;
  cells: number;
}

/**
 * 计算矩形覆盖到的整数格地形高度。
 * 多格占地必须落在同一高度，且顶面不能是水面。
 */
export function terrainBaseForRect(
  rect: Rect,
  terrain: TerrainCell[] | undefined,
): TerrainBase {
  if (!terrain?.length) return { baseY: 0, uniform: true, water: false, cells: 0 };
  const startX = Math.max(0, Math.floor(rect.x + 0.0001));
  const endX = Math.min(GRID_SIZE - 1, Math.ceil(rect.x + rect.w - 0.0001) - 1);
  const startZ = Math.max(0, Math.floor(rect.z + 0.0001));
  const endZ = Math.min(GRID_SIZE - 1, Math.ceil(rect.z + rect.d - 0.0001) - 1);
  let baseY = 0;
  let uniform = true;
  let water = false;
  let cells = 0;
  for (let gx = startX; gx <= endX; gx += 1) {
    for (let gz = startZ; gz <= endZ; gz += 1) {
      const cell = terrainCellAt(terrain, gx, gz);
      const top = cell ? cell.blocks.length * TERRAIN_HEIGHT : 0;
      if (cells === 0) baseY = top;
      else if (Math.abs(top - baseY) > 0.001) uniform = false;
      if (cell?.blocks[cell.blocks.length - 1]?.terrainKind === "water") {
        water = true;
      }
      cells += 1;
    }
  }
  return { baseY, uniform, water, cells };
}

/** 地形笔刷是否被已有非地形部件占用。 */
export function cellOccupiedByItem(
  gx: number,
  gz: number,
  items: SceneItem[],
): SceneItem | null {
  const cell: Rect = { x: gx, z: gz, w: 1, d: 1 };
  return (
    items.find((item) => rectsOverlap(itemRect(item), cell, 0.002)) ?? null
  );
}

/** 地形笔刷是否被已有部件或自由墙段占用。 */
export function cellBlockedForTerrain(
  gx: number,
  gz: number,
  items: SceneItem[],
  walls?: WallSegment[],
): { blocked: true; label: string } | { blocked: false } {
  const occupied = cellOccupiedByItem(gx, gz, items);
  if (occupied) {
    return { blocked: true, label: `「${occupied.spec.name}」` };
  }
  const wall = walls?.find(
    (segment) =>
      (segment.axis === "x" &&
        segment.start === gx &&
        (segment.line === gz || segment.line === gz + 1)) ||
      (segment.axis === "z" &&
        segment.start === gz &&
        (segment.line === gx || segment.line === gx + 1)),
  );
  if (wall) {
    return { blocked: true, label: "这里的自由墙段" };
  }
  return { blocked: false };
}

// ——— 地毯与家具/摆件基座 ———

/**
 * 家具完整压在地毯上时抬高。以 0.1m 采样，支持多块地毯拼接。
 */
export function hasRugUnderAll(
  spec: Pick<PartSpec, "layer" | "footprint" | "primitives">,
  x: number,
  z: number,
  rotation: Rotation,
  items: SceneItem[],
  ignoreInstanceId?: string,
): boolean {
  const rect = rectOf(spec, x, z, rotation);
  const rugs = items.filter(
    (item) =>
      item.instanceId !== ignoreInstanceId && item.spec.layer === "rug",
  );
  if (rugs.length === 0) return false;
  const rugsRects = rugs.map(itemRect);
  const half = SNAP_STEP / 2;
  for (let dx = half; dx < rect.w; dx += SNAP_STEP) {
    for (let dz = half; dz < rect.d; dz += SNAP_STEP) {
      const px = rect.x + dx;
      const pz = rect.z + dz;
      if (!rugsRects.some((rug) => pointInRect(px, pz, rug, 0))) {
        return false;
      }
    }
  }
  return true;
}

/** 家具处在地毯/地形上时的基座高度。 */
export function furnitureBaseY(
  item: SceneItem,
  items: SceneItem[],
  terrain?: TerrainCell[],
): number {
  const terrainBase = terrainBaseForRect(itemRect(item), terrain).baseY;
  return (
    terrainBase +
    (hasRugUnderAll(
      item.spec,
      item.x,
      item.z,
      item.rotation,
      items,
      item.instanceId,
    )
      ? RUG_HEIGHT
      : 0)
  );
}

function surfaceOf(spec: PartSpec): number {
  return spec.surfaceHeight ?? DEFAULT_SURFACE_HEIGHT[spec.heightTier];
}

/** 支撑点周围可承载摆件的家具；多个时选最高台面。 */
export function supportFurnitureAt(
  spec: Pick<PartSpec, "layer" | "footprint" | "primitives">,
  x: number,
  z: number,
  rotation: Rotation,
  items: SceneItem[],
  ignoreInstanceId?: string,
  terrain?: TerrainCell[],
): SceneItem | null {
  const rect = rectOf(spec, x, z, rotation);
  const cx = rect.x + rect.w / 2;
  const cz = rect.z + rect.d / 2;
  let best: SceneItem | null = null;
  let bestTop = -Infinity;
  for (const item of items) {
    if (
      item.instanceId === ignoreInstanceId ||
      item.spec.layer !== "furniture"
    ) {
      continue;
    }
    if (!pointInRect(cx, cz, itemRect(item), 0)) continue;
    const top =
      furnitureBaseY(item, items, terrain) +
      (furnitureSurfaces(item.spec)[0]?.height ?? 0);
    if (top > bestTop) {
      bestTop = top;
      best = item;
    }
  }
  return best;
}

/** 旧调用名保留：按锚点附近查找家具。 */
export function furnitureAtAnchor(
  x: number,
  z: number,
  items: SceneItem[],
  ignoreInstanceId?: string,
  terrain?: TerrainCell[],
): SceneItem | null {
  const unit: PartSpec = {
    id: "lookup",
    name: "lookup",
    category: "lookup",
    layer: "prop",
    footprint: [1, 1],
    heightTier: "flat",
    primitives: [],
  };
  return supportFurnitureAt(unit, x, z, 0, items, ignoreInstanceId, terrain);
}

export function supportOptionsFor(
  spec: PartSpec,
  x: number,
  z: number,
  rotation: Rotation,
  items: SceneItem[],
  ignoreInstanceId?: string,
  terrain?: TerrainCell[],
): SupportOption[] {
  if (spec.layer !== "prop") return [];
  const furniture = supportFurnitureAt(
    spec,
    x,
    z,
    rotation,
    items,
    ignoreInstanceId,
    terrain,
  );
  if (!furniture) return [];
  const base = furnitureBaseY(furniture, items, terrain);
  return furnitureSurfaces(furniture.spec).map((surface) => ({
    id: surface.id,
    label: surface.label,
    height: base + surface.height,
    baseY: base,
    furniture,
  }));
}

/**
 * 地面层落位规则。prop 优先选择家具台面；supportId 用于书架/柜子的多层层板。
 * 地形高度会作为地毯、家具与落地摆件的共同基座。
 */
export function resolveBaseY(
  spec: PartSpec,
  x: number,
  z: number,
  rotation: Rotation,
  items: SceneItem[],
  ignoreInstanceId?: string,
  supportId?: string,
  terrain?: TerrainCell[],
): number {
  if (spec.layer === "terrain") return 0;
  const terrainBase = terrainBaseForRect(
    rectOf(spec, x, z, rotation),
    terrain,
  ).baseY;
  if (spec.layer === "rug") return terrainBase;
  if (spec.layer === "furniture") {
    return (
      terrainBase +
      (hasRugUnderAll(spec, x, z, rotation, items, ignoreInstanceId)
        ? RUG_HEIGHT
        : 0)
    );
  }
  const options = supportOptionsFor(
    spec,
    x,
    z,
    rotation,
    items,
    ignoreInstanceId,
    terrain,
  );
  if (options.length > 0) {
    const selected = supportId
      ? options.find((option) => option.id === supportId)
      : options[0];
    return (selected ?? options[0]).height;
  }
  return (
    terrainBase +
    (hasRugUnderAll(spec, x, z, rotation, items, ignoreInstanceId)
      ? RUG_HEIGHT
      : 0)
  );
}

export function checkPlacement(
  spec: PartSpec,
  x: number,
  z: number,
  rotation: Rotation,
  items: SceneItem[],
  ignoreInstanceId?: string,
  terrain?: TerrainCell[],
): PlaceCheck {
  if (isWallPart(spec)) {
    return { ok: false, reason: "wall_requires_wall" };
  }
  if (spec.layer === "terrain") {
    return { ok: false, reason: "terrain_occupied" };
  }
  if (!isPlacementInBounds(spec, x, z, rotation)) {
    return { ok: false, reason: "out_of_bounds" };
  }
  const terrainBase = terrainBaseForRect(
    rectOf(spec, x, z, rotation),
    terrain,
  );
  if (terrainBase.water) return { ok: false, reason: "terrain_water" };
  if (!terrainBase.uniform) return { ok: false, reason: "terrain_uneven" };

  const rect = rectOf(spec, x, z, rotation);
  const blockedBy = items.find(
    (item) =>
      item.instanceId !== ignoreInstanceId &&
      item.spec.layer === spec.layer &&
      rectsOverlap(rect, itemRect(item)),
  );
  if (blockedBy) return { ok: false, reason: "layer_overlap", blockedBy };
  return { ok: true };
}

export function itemAtCell(
  x: number,
  z: number,
  items: SceneItem[],
): SceneItem | null {
  const hit = items
    .filter((item) => pointInRect(x, z, itemRect(item), 0))
    .sort((a, b) => LAYER_ORDER[b.spec.layer] - LAYER_ORDER[a.spec.layer]);
  return hit[0] ?? null;
}

export function nextRotation(rotation: Rotation): Rotation {
  return ((rotation + 90) % 360) as Rotation;
}

/** 部件渲染中心：锚点 + 旋转后占地的一半。 */
export function itemCenter(
  item: Pick<SceneItem, "spec" | "x" | "z" | "rotation">,
): [number, number, number] {
  const [width, depth] = rotatedFootprint(item.spec.footprint, item.rotation);
  return [
    item.x - GRID_SIZE / 2 + width / 2,
    0,
    item.z - GRID_SIZE / 2 + depth / 2,
  ];
}

export function sortForRender(items: SceneItem[]): SceneItem[] {
  return [...items].sort((a, b) => {
    const layer = LAYER_ORDER[a.spec.layer] - LAYER_ORDER[b.spec.layer];
    if (layer !== 0) return layer;
    return a.z - b.z || a.x - b.x;
  });
}

export function layoutItemCount(
  items: SceneItem[],
): Record<PartLayer, number> {
  return items.reduce(
    (acc, item) => {
      acc[item.spec.layer] += 1;
      return acc;
    },
    { terrain: 0, rug: 0, furniture: 0, prop: 0 },
  );
}

export function layerAtCell(
  x: number,
  z: number,
  items: SceneItem[],
): PartLayer | null {
  const hit = itemAtCell(x, z, items);
  return hit?.spec.layer ?? null;
}

// ——— connectGroup 邻接 ———

export interface NeighborFlags {
  n: boolean;
  e: boolean;
  s: boolean;
  w: boolean;
}

export function computeNeighbors(
  items: SceneItem[],
  baseYs: Map<string, number>,
  eps = 0.035,
): Map<string, NeighborFlags> {
  const result = new Map<string, NeighborFlags>();
  for (const item of items) {
    result.set(item.instanceId, { n: false, e: false, s: false, w: false });
  }
  for (let i = 0; i < items.length; i += 1) {
    const a = items[i];
    const group = a.spec.connectGroup;
    if (!group || a.spec.layer === "terrain") continue;
    const aRect = nominalItemRect(a);
    const aY = baseYs.get(a.instanceId) ?? 0;
    for (let j = 0; j < items.length; j += 1) {
      if (i === j) continue;
      const b = items[j];
      if (b.spec.connectGroup !== group) continue;
      const bRect = nominalItemRect(b);
      const bY = baseYs.get(b.instanceId) ?? 0;
      if (Math.abs(aY - bY) > 0.02) continue;
      const overlapX =
        Math.min(aRect.x + aRect.w, bRect.x + bRect.w) -
        Math.max(aRect.x, bRect.x);
      const overlapZ =
        Math.min(aRect.z + aRect.d, bRect.z + bRect.d) -
        Math.max(aRect.z, bRect.z);
      const flags = result.get(a.instanceId)!;
      if (
        Math.abs(aRect.z + aRect.d - bRect.z) <= eps &&
        overlapX > 0.02
      ) {
        flags.s = true;
      }
      if (Math.abs(bRect.z + bRect.d - aRect.z) <= eps && overlapX > 0.02) {
        flags.n = true;
      }
      if (
        Math.abs(aRect.x + aRect.w - bRect.x) <= eps &&
        overlapZ > 0.02
      ) {
        flags.e = true;
      }
      if (Math.abs(bRect.x + bRect.w - aRect.x) <= eps && overlapZ > 0.02) {
        flags.w = true;
      }
    }
  }
  return result;
}

// ——— 墙面层 ———

export function wallItemWidth(item: Pick<WallItem, "spec">): number {
  return item.spec.footprint[0];
}

export function wallItemRect(item: WallItem): Rect {
  return {
    x: item.x,
    z: wallMountHeight(item.spec),
    w: item.spec.footprint[0],
    d: partHeight(item.spec),
  };
}

export function wallItemTarget(item: WallItem): WallMountTarget | null {
  if (item.side) return { kind: "env", side: item.side };
  if (
    item.axis !== undefined &&
    item.line !== undefined &&
    item.face !== undefined
  ) {
    return {
      kind: "segment",
      axis: item.axis,
      line: item.line,
      face: item.face,
    };
  }
  return null;
}

export function wallSegmentRect(segment: Pick<WallSegment, "axis" | "line" | "start">): Rect {
  if (segment.axis === "x") {
    return {
      x: segment.start,
      z: segment.line - WALL_SEGMENT_THICKNESS / 2,
      w: 1,
      d: WALL_SEGMENT_THICKNESS,
    };
  }
  return {
    x: segment.line - WALL_SEGMENT_THICKNESS / 2,
    z: segment.start,
    w: WALL_SEGMENT_THICKNESS,
    d: 1,
  };
}

/** 墙体所在边的相邻地形最高值；让墙基随草坡抬高。 */
export function wallSegmentBaseY(
  segment: Pick<WallSegment, "axis" | "line" | "start">,
  terrain?: TerrainCell[],
): number {
  return wallLineBaseY(segment.axis, segment.line, segment.start, 1, terrain);
}

/** 墙体沿线的最高地形，保证跨段挂件与墙段使用同一基座。 */
export function wallLineBaseY(
  axis: WallAxis,
  line: number,
  start: number,
  length: number,
  terrain?: TerrainCell[],
): number {
  if (!terrain?.length) return 0;
  const heights: number[] = [];
  if (axis === "x") {
    for (const gz of [line - 1, line]) {
      if (gz < 0 || gz >= GRID_SIZE) continue;
      for (let gx = Math.floor(start); gx < Math.ceil(start + length); gx += 1) {
        if (gx < 0 || gx >= GRID_SIZE) continue;
        heights.push(getSurfaceY(gx, gz, terrain));
      }
    }
  } else {
    for (const gx of [line - 1, line]) {
      if (gx < 0 || gx >= GRID_SIZE) continue;
      for (let gz = Math.floor(start); gz < Math.ceil(start + length); gz += 1) {
        if (gz < 0 || gz >= GRID_SIZE) continue;
        heights.push(getSurfaceY(gx, gz, terrain));
      }
    }
  }
  return heights.length ? Math.max(...heights) : 0;
}

export function wallSegmentAt(
  axis: WallAxis,
  line: number,
  start: number,
  walls: WallSegment[] | undefined,
): WallSegment | undefined {
  return walls?.find(
    (segment) =>
      segment.axis === axis &&
      segment.line === line &&
      segment.start === start,
  );
}

export interface WallCoverage {
  segments: WallSegment[];
  covered: boolean;
  baseY: number;
  topY: number;
}

/** 检查 [start, start+length] 是否被同一条网格线上的墙段完整覆盖。 */
export function wallCoverage(
  target: Pick<Extract<WallMountTarget, { kind: "segment" }>, "axis" | "line">,
  start: number,
  length: number,
  walls: WallSegment[] | undefined,
  terrain?: TerrainCell[],
): WallCoverage {
  const segments = (walls ?? [])
    .filter(
      (segment) =>
        segment.axis === target.axis &&
        segment.line === target.line &&
        segment.start < start + length &&
        segment.start + 1 > start,
    )
    .sort((a, b) => a.start - b.start);
  let cursor = start;
  let covered = true;
  for (const segment of segments) {
    if (segment.start > cursor + 0.001) {
      covered = false;
      break;
    }
    cursor = Math.max(cursor, segment.start + 1);
    if (cursor >= start + length - 0.001) break;
  }
  if (cursor < start + length - 0.001) covered = false;
  if (segments.length === 0) {
    return { segments, covered: false, baseY: 0, topY: 0 };
  }
  const bases = segments.map((segment) => wallSegmentBaseY(segment, terrain));
  const baseY = Math.max(...bases);
  const topY = Math.min(
    ...segments.map(
      (segment, index) => bases[index] + WALL_SEGMENT_HEIGHT,
    ),
  );
  return { segments, covered, baseY, topY };
}

export function wallItemSupport(
  item: WallItem,
  walls: WallSegment[] | undefined,
  terrain?: TerrainCell[],
): WallCoverage | null {
  const target = wallItemTarget(item);
  if (!target || target.kind !== "segment") return null;
  return wallCoverage(target, item.x, wallItemWidth(item), walls, terrain);
}

export function checkWallSegmentPlacement(
  axis: WallAxis,
  line: number,
  start: number,
  items: SceneItem[],
  walls: WallSegment[] | undefined,
  terrain?: TerrainCell[],
): WallSegmentCheck {
  if (
    !Number.isInteger(line) ||
    !Number.isInteger(start) ||
    line < 0 ||
    line > GRID_SIZE ||
    start < 0 ||
    start > GRID_SIZE - 1
  ) {
    return { ok: false, reason: "out_of_bounds" };
  }
  if (wallSegmentAt(axis, line, start, walls)) {
    return { ok: false, reason: "wall_exists" };
  }
  const rect = wallSegmentRect({ axis, line, start });
  const blockedBy = items.find(
    (item) =>
      (item.spec.layer === "furniture" || item.spec.layer === "prop") &&
      rectsOverlap(itemRect(item), rect, 0.002),
  );
  if (blockedBy) return { ok: false, reason: "floor_overlap", blockedBy };
  const baseY = wallSegmentBaseY({ axis, line, start }, terrain);
  return { ok: true, baseY };
}

export function checkWallPlacement(
  spec: PartSpec,
  target: WallMountTarget,
  x: number,
  wallItems: WallItem[],
  walls: WallSegment[] | undefined,
  terrain: TerrainCell[] | undefined,
  ignoreInstanceId?: string,
): WallPlaceCheck {
  if (!isWallPart(spec)) return { ok: false, reason: "wall_only" };
  const width = spec.footprint[0];
  const height = partHeight(spec);
  const bottom = wallMountHeight(spec);
  if (x < 0 || x + width > GRID_SIZE + 0.0001) {
    return { ok: false, reason: "out_of_bounds" };
  }

  let baseY = 0;
  let heightLimit = WALL_MAX_HEIGHT;
  if (target.kind === "segment") {
    const coverage = wallCoverage(
      target,
      x,
      width,
      walls,
      terrain,
    );
    if (!coverage.covered) {
      return { ok: false, reason: "wall_missing" };
    }
    baseY = coverage.baseY;
    heightLimit = coverage.topY - coverage.baseY;
    if (bottom + height > heightLimit + 0.0001) {
      return { ok: false, reason: "wall_height" };
    }
  } else if (bottom + height > heightLimit + 0.0001) {
    return { ok: false, reason: "out_of_bounds" };
  }

  const candidate: WallItem = {
    instanceId: "candidate",
    spec,
    x,
    ...(target.kind === "env"
      ? { side: target.side }
      : {
          axis: target.axis,
          line: target.line,
          face: target.face,
        }),
  };
  const candidateRect = wallItemRect(candidate);
  const blockedBy = wallItems.find((item) => {
    if (item.instanceId === ignoreInstanceId) return false;
    const itemTarget = wallItemTarget(item);
    if (!itemTarget) return false;
    if (target.kind === "env") {
      return (
        itemTarget.kind === "env" &&
        itemTarget.side === target.side &&
        rectsOverlap(candidateRect, wallItemRect(item), 0.002)
      );
    }
    return (
      itemTarget.kind === "segment" &&
      itemTarget.axis === target.axis &&
      itemTarget.line === target.line &&
      itemTarget.face === target.face &&
      rectsOverlap(candidateRect, wallItemRect(item), 0.002)
    );
  });
  if (blockedBy) return { ok: false, reason: "wall_overlap", blockedBy };

  return { ok: true };
}

/** 墙面挂件的世界变换：背面朝墙，正面朝向房间。 */
export function wallItemTransform(
  item: WallItem,
  terrain?: TerrainCell[],
): {
  position: [number, number, number];
  rotationY: number;
} {
  const width = item.spec.footprint[0];
  const bounds = computePartBounds(item.spec);
  const bottom = wallMountHeight(item.spec);
  if (item.side === "back") {
    return {
      position: [
        item.x - GRID_SIZE / 2 + width / 2,
        bottom,
        WALL_BACK_FACE_Z - bounds.min[2],
      ],
      rotationY: 0,
    };
  }
  if (item.side === "left") {
    return {
      position: [
        WALL_LEFT_FACE_X - bounds.min[2],
        bottom,
        item.x - GRID_SIZE / 2 + width / 2,
      ],
      rotationY: Math.PI / 2,
    };
  }
  const target = wallItemTarget(item);
  if (!target || target.kind !== "segment") {
    return { position: [0, bottom, 0], rotationY: 0 };
  }
  const baseY = wallLineBaseY(
    target.axis,
    target.line,
    item.x,
    width,
    terrain,
  );
  const faceSign = target.face === "positive" ? 1 : -1;
  const faceCoord =
    target.line - GRID_SIZE / 2 + (faceSign * WALL_SEGMENT_THICKNESS) / 2;
  if (target.axis === "x") {
    return {
      position: [
        item.x - GRID_SIZE / 2 + width / 2,
        baseY + bottom,
        faceSign > 0
          ? faceCoord - bounds.min[2]
          : faceCoord + bounds.min[2],
      ],
      rotationY: faceSign > 0 ? 0 : Math.PI,
    };
  }
  return {
    position: [
      faceSign > 0
        ? faceCoord - bounds.min[2]
        : faceCoord + bounds.min[2],
      baseY + bottom,
      item.x - GRID_SIZE / 2 + width / 2,
    ],
    rotationY: faceSign > 0 ? Math.PI / 2 : -Math.PI / 2,
  };
}

/** 计算一面自由墙体在场景中的中心与朝向，供渲染和拾取平面使用。 */
export function wallSegmentTransform(
  segment: Pick<WallSegment, "axis" | "line" | "start">,
  terrain?: TerrainCell[],
): {
  position: [number, number, number];
  rotationY: number;
  length: number;
} {
  const baseY = wallSegmentBaseY(segment, terrain);
  if (segment.axis === "x") {
    return {
      position: [
        segment.start - GRID_SIZE / 2 + 0.5,
        baseY + WALL_SEGMENT_HEIGHT / 2,
        segment.line - GRID_SIZE / 2,
      ],
      rotationY: 0,
      length: 1,
    };
  }
  return {
    position: [
      segment.line - GRID_SIZE / 2,
      baseY + WALL_SEGMENT_HEIGHT / 2,
      segment.start - GRID_SIZE / 2 + 0.5,
    ],
    rotationY: Math.PI / 2,
    length: 1,
  };
}

export interface WallRun {
  axis: WallAxis;
  line: number;
  start: number;
  end: number;
  baseY: number;
  topY: number;
}

/** 将同一条线上的连续墙段合并成可拾取的整面墙。 */
export function wallRuns(
  walls: WallSegment[] | undefined,
  terrain?: TerrainCell[],
): WallRun[] {
  const groups = new Map<string, WallSegment[]>();
  for (const segment of walls ?? []) {
    const key = `${segment.axis}:${segment.line}`;
    const list = groups.get(key) ?? [];
    list.push(segment);
    groups.set(key, list);
  }
  const runs: WallRun[] = [];
  for (const list of groups.values()) {
    list.sort((a, b) => a.start - b.start);
    let runStart = list[0].start;
    let runEnd = runStart + 1;
    let runBase = wallSegmentBaseY(list[0], terrain);
    for (let index = 1; index < list.length; index += 1) {
      const segment = list[index];
      const base = wallSegmentBaseY(segment, terrain);
      if (
        segment.start === runEnd &&
        Math.abs(base - runBase) < 0.001
      ) {
        runEnd = segment.start + 1;
      } else {
        runs.push({
          axis: list[0].axis,
          line: list[0].line,
          start: runStart,
          end: runEnd,
          baseY: runBase,
          topY: runBase + WALL_SEGMENT_HEIGHT,
        });
        runStart = segment.start;
        runEnd = segment.start + 1;
        runBase = base;
      }
    }
    runs.push({
      axis: list[0].axis,
      line: list[0].line,
      start: runStart,
      end: runEnd,
      baseY: runBase,
      topY: runBase + WALL_SEGMENT_HEIGHT,
    });
  }
  return runs;
}

export function wallItemCount(wallItems: WallItem[] | undefined): number {
  return wallItems?.length ?? 0;
}
