import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  DEFAULT_LAYOUTS_BY_ENV,
  cloneSceneSnapshot,
  makeStarterLayout,
} from "@/src/data/presets";
import {
  cellBlockedForTerrain,
  checkPlacement,
  checkWallPlacement,
  checkWallSegmentPlacement,
  computeNeighbors,
  itemAtCell,
  nextRotation,
  resolveBaseY,
  snapToStep,
  supportOptionsFor,
  terrainCellAt,
  wallCoverage,
  wallItemTarget,
  wallItemWidth,
  wallSegmentAt,
  wallSegmentBaseY,
  type Cell,
  type PlaceCheck,
  type WallMountTarget,
  type WallPlaceCheck,
  type WallSegmentCheck,
} from "@/src/lib/sceneRules";
import { useAchievementStore } from "@/src/store/useAchievementStore";
import {
  GRID_SIZE,
  MAX_TERRAIN_STACK,
  TERRAIN_HEIGHT,
  createPartId,
  isWallPart,
  sceneLayoutSchema,
  type EnvId,
  type PartSpec,
  type Rotation,
  type SceneItem,
  type SceneLayout,
  type TerrainCell,
  type WallItem,
  type WallSegment,
  type WallStyle,
} from "@/src/types/scene";

type NoticeTone = "error" | "info";

export interface SceneNotice {
  nonce: number;
  message: string;
  tone: NoticeTone;
}

export interface EnvSnapshot {
  items: SceneItem[];
  wallItems: WallItem[];
  terrain: TerrainCell[];
  walls: WallSegment[];
}

interface Draft {
  spec: PartSpec;
  /** 移动现有部件时存在；放置新部件时为 null。 */
  instanceId?: string;
  rotation: Rotation;
  /** prop 落在多层家具时选择的台面 id。 */
  supportId?: string;
}

export interface WallGhost {
  target: WallMountTarget;
  x: number;
  check: WallPlaceCheck;
}

export interface WallSegmentGhost {
  axis: "x" | "z";
  line: number;
  start: number;
  mode: "add" | "remove";
  valid: boolean;
  baseY: number;
  reason?: WallSegmentCheck["reason"];
}

export interface TerrainGhost {
  x: number;
  z: number;
  baseY: number;
  valid: boolean;
  mode: "raise" | "lower";
  spec: PartSpec;
}

export interface TerrainTool {
  spec: PartSpec;
  mode: "raise" | "lower";
}

export interface WallTool {
  style: WallStyle;
  mode: "add" | "remove";
}

export interface SceneState {
  envId: EnvId;
  items: SceneItem[];
  wallItems: WallItem[];
  terrain: TerrainCell[];
  walls: WallSegment[];
  envLayouts: Record<EnvId, EnvSnapshot>;
  customParts: PartSpec[];
  draft: Draft | null;
  ghost: Cell | null;
  ghostCheck: PlaceCheck | null;
  wallGhost: WallGhost | null;
  wallSegmentGhost: WallSegmentGhost | null;
  terrainGhost: TerrainGhost | null;
  terrainTool: TerrainTool | null;
  wallTool: WallTool | null;
  selectedInstanceId: string | null;
  notice: SceneNotice | null;
  dirty: boolean;

  setEnvId: (envId: EnvId) => void;
  loadLayout: (layout: SceneLayout) => boolean;
  toLayout: () => SceneLayout;
  markSaved: () => void;

  startPlacing: (spec: PartSpec) => void;
  startWallTool: (style: WallStyle) => void;
  setWallToolMode: (mode: "add" | "remove") => void;
  setTerrainMode: (mode: "raise" | "lower") => void;
  selectInstance: (instanceId: string) => void;
  interactCell: (x: number, z: number) => boolean;
  setGhost: (cell: Cell | null) => void;
  setWallGhost: (target: WallMountTarget, x: number) => void;
  clearWallGhost: () => void;
  setWallSegmentGhost: (
    target: Pick<WallSegment, "axis" | "line" | "start"> | null,
  ) => void;
  interactWall: (target: WallMountTarget, x: number) => boolean;
  interactWallSegment: (
    target: Pick<WallSegment, "axis" | "line" | "start">,
  ) => boolean;
  rotate: () => void;
  cycleSupport: () => void;
  deleteSelected: () => void;
  clearAll: () => void;
  resetEnvToStarter: () => void;
  cancelTool: () => void;

  addCustomPart: (spec: PartSpec) => void;
  mergeCustomParts: (specs: PartSpec[]) => void;
  removeCustomPart: (id: string) => void;

  dismissNotice: () => void;
}

function initialEnvLayouts(): Record<EnvId, EnvSnapshot> {
  return {
    room: cloneSceneSnapshot(DEFAULT_LAYOUTS_BY_ENV.room),
    station: cloneSceneSnapshot(DEFAULT_LAYOUTS_BY_ENV.station),
    grassland: cloneSceneSnapshot(DEFAULT_LAYOUTS_BY_ENV.grassland),
  };
}

function legacyCustomParts(): PartSpec[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("xiaowu-scene-v1");
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { state?: { customParts?: PartSpec[] } };
    return Array.isArray(parsed?.state?.customParts)
      ? parsed.state.customParts
      : [];
  } catch {
    return [];
  }
}

const starter = makeStarterLayout("room");
let noticeNonce = 0;

function placementError(check: PlaceCheck): string {
  if (check.reason === "out_of_bounds") {
    return `超出 ${GRID_SIZE}m × ${GRID_SIZE}m 沙盘范围`;
  }
  if (check.reason === "layer_overlap") {
    return check.blockedBy
      ? `与同层「${check.blockedBy.spec.name}」重叠`
      : "与同层部件重叠";
  }
  if (check.reason === "wall_requires_wall") return "墙面挂件需要安装到墙上";
  if (check.reason === "terrain_water") return "水面不能直接摆家具";
  if (check.reason === "terrain_uneven") return "这块地跨越高低差，需要平整地形";
  if (check.reason === "terrain_occupied") return "这里需要用地形笔刷";
  return "此处不可放置";
}

function wallPlacementError(check: WallPlaceCheck): string {
  if (check.reason === "out_of_bounds") return "超出墙面可安装范围";
  if (check.reason === "wall_missing") return "这段墙面还没有连续墙段";
  if (check.reason === "wall_height") return "挂件超出这面墙的高度";
  if (check.reason === "wall_overlap") {
    return check.blockedBy
      ? `与墙面「${check.blockedBy.spec.name}」重叠`
      : "墙面位置已占用";
  }
  return "此处不能安装墙面挂件";
}

function wallSegmentError(check: WallSegmentCheck): string {
  if (check.reason === "out_of_bounds") return "超出沙盘网格";
  if (check.reason === "wall_exists") return "这里已经有一段墙了";
  if (check.reason === "floor_overlap") {
    return check.blockedBy
      ? `家具「${check.blockedBy.spec.name}」挡住了墙体`
      : "地面部件挡住了墙体";
  }
  if (check.reason === "terrain_blocked") return "这里的地形挡住墙体";
  return "这里不能搭建墙体";
}

function normalizeGridCell(x: number, z: number): Cell {
  return {
    x: Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(x + 0.0001))),
    z: Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(z + 0.0001))),
  };
}

function mountFields(target: WallMountTarget): Partial<WallItem> {
  if (target.kind === "env") {
    return {
      side: target.side,
      axis: undefined,
      line: undefined,
      face: undefined,
    };
  }
  return {
    side: undefined,
    axis: target.axis,
    line: target.line,
    face: target.face,
  };
}

function checkItemConnectAchievement(
  targetId: string,
  items: SceneItem[],
  terrain: TerrainCell[],
) {
  const baseYs = new Map(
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
  );
  const neighbors = computeNeighbors(items, baseYs).get(targetId);
  if (neighbors && (neighbors.n || neighbors.e || neighbors.s || neighbors.w)) {
    useAchievementStore.getState().unlock("connect_fusion");
  }
}

function syncCurrentSnapshot(state: SceneState): Record<EnvId, EnvSnapshot> {
  return {
    ...state.envLayouts,
    [state.envId]: {
      items: state.items,
      wallItems: state.wallItems,
      terrain: state.terrain,
      walls: state.walls,
    },
  };
}

export const useSceneStore = create<SceneState>()(
  persist(
    (set, get) => ({
      envId: starter.envId,
      items: starter.items,
      wallItems: starter.wallItems ?? [],
      terrain: starter.terrain ?? [],
      walls: starter.walls ?? [],
      envLayouts: initialEnvLayouts(),
      customParts: legacyCustomParts(),
      draft: null,
      ghost: null,
      ghostCheck: null,
      wallGhost: null,
      wallSegmentGhost: null,
      terrainGhost: null,
      terrainTool: null,
      wallTool: null,
      selectedInstanceId: null,
      notice: null,
      dirty: false,

      setEnvId: (nextEnv) => {
        const state = get();
        if (nextEnv === state.envId) return;
        const savedLayouts = syncCurrentSnapshot(state);
        const nextSnapshot =
          savedLayouts[nextEnv] ??
          cloneSceneSnapshot(DEFAULT_LAYOUTS_BY_ENV[nextEnv]);
        set({
          envId: nextEnv,
          items: nextSnapshot.items,
          wallItems: nextSnapshot.wallItems,
          terrain: nextSnapshot.terrain,
          walls: nextSnapshot.walls,
          envLayouts: {
            ...savedLayouts,
            [nextEnv]: nextSnapshot,
          },
          dirty: false,
          draft: null,
          selectedInstanceId: null,
          ghost: null,
          ghostCheck: null,
          wallGhost: null,
          wallSegmentGhost: null,
          terrainGhost: null,
          terrainTool: null,
          wallTool: null,
        });
      },

      loadLayout: (layout) => {
        const parsed = sceneLayoutSchema.safeParse(layout);
        if (!parsed.success) {
          set({
            notice: {
              nonce: ++noticeNonce,
              message: "场景数据格式不完整，无法载入",
              tone: "error",
            },
          });
          return false;
        }
        const nextSnapshot: EnvSnapshot = {
          items: parsed.data.items as SceneItem[],
          wallItems: (parsed.data.wallItems ?? []) as WallItem[],
          terrain: (parsed.data.terrain ?? []) as TerrainCell[],
          walls: (parsed.data.walls ?? []) as WallSegment[],
        };
        const state = get();
        const savedLayouts = syncCurrentSnapshot(state);
        set({
          envId: parsed.data.envId,
          ...nextSnapshot,
          envLayouts: {
            ...savedLayouts,
            [parsed.data.envId]: nextSnapshot,
          },
          draft: null,
          ghost: null,
          ghostCheck: null,
          wallGhost: null,
          wallSegmentGhost: null,
          terrainGhost: null,
          terrainTool: null,
          wallTool: null,
          selectedInstanceId: null,
          dirty: false,
        });
        return true;
      },

      toLayout: () => ({
        version: 1,
        envId: get().envId,
        items: get().items,
        wallItems: get().wallItems,
        ...(get().terrain.length > 0 ? { terrain: get().terrain } : {}),
        ...(get().walls.length > 0 ? { walls: get().walls } : {}),
      }),

      markSaved: () => set({ dirty: false }),

      startPlacing: (spec) => {
        if (spec.layer === "terrain") {
          if (get().envId !== "grassland") {
            set({
              notice: {
                nonce: ++noticeNonce,
                message: "地形积木仅可在青青草地场景塑造山坡与溪流",
                tone: "info",
              },
            });
            return;
          }
          set({
            terrainTool: { spec, mode: "raise" },
            wallTool: null,
            draft: null,
            selectedInstanceId: null,
            ghost: null,
            ghostCheck: null,
            wallGhost: null,
            wallSegmentGhost: null,
            terrainGhost: null,
          });
          return;
        }
        if (
          isWallPart(spec) &&
          get().envId !== "room" &&
          get().envId !== "grassland"
        ) {
          set({
            notice: {
              nonce: ++noticeNonce,
              message: "墙面挂件目前只支持暖屋和草地场景",
              tone: "info",
            },
          });
          return;
        }
        set({
          draft: { spec, rotation: 0 },
          terrainTool: null,
          wallTool: null,
          selectedInstanceId: null,
          ghost: null,
          ghostCheck: null,
          wallGhost: null,
          wallSegmentGhost: null,
          terrainGhost: null,
        });
      },

      startWallTool: (style) => {
        if (get().envId === "station") {
          set({
            notice: {
              nonce: ++noticeNonce,
              message: "空间站舱壁暂不支持自由墙体，去暖屋或草地搭建吧",
              tone: "info",
            },
          });
          return;
        }
        set({
          wallTool: { style, mode: "add" },
          terrainTool: null,
          draft: null,
          selectedInstanceId: null,
          ghost: null,
          ghostCheck: null,
          wallGhost: null,
          wallSegmentGhost: null,
          terrainGhost: null,
        });
      },

      setWallToolMode: (mode) =>
        set({
          wallTool: get().wallTool ? { ...get().wallTool!, mode } : null,
          wallSegmentGhost: null,
        }),

      setTerrainMode: (mode) =>
        set({
          terrainTool: get().terrainTool
            ? { ...get().terrainTool!, mode }
            : null,
          terrainGhost: null,
        }),

      selectInstance: (instanceId) => {
        const state = get();
        const item = state.items.find((entry) => entry.instanceId === instanceId);
        if (item) {
          set({
            draft: {
              spec: item.spec,
              instanceId,
              rotation: item.rotation,
              supportId: item.supportId,
            },
            selectedInstanceId: instanceId,
            ghost: null,
            ghostCheck: null,
            wallGhost: null,
            wallSegmentGhost: null,
            terrainGhost: null,
            terrainTool: null,
            wallTool: null,
          });
          return;
        }
        const wallItem = state.wallItems.find(
          (entry) => entry.instanceId === instanceId,
        );
        if (!wallItem) return;
        set({
          draft: {
            spec: wallItem.spec,
            instanceId,
            rotation: 0,
          },
          selectedInstanceId: instanceId,
          ghost: null,
          ghostCheck: null,
          wallGhost: null,
          wallSegmentGhost: null,
          terrainGhost: null,
          terrainTool: null,
          wallTool: null,
        });
      },

      setGhost: (cell) => {
        const { draft, items, terrain, walls, terrainTool } = get();
        if (!cell) {
          set({ ghost: null, ghostCheck: null, terrainGhost: null });
          return;
        }
        if (terrainTool) {
          const grid = normalizeGridCell(cell.x, cell.z);
          const cellData = terrainCellAt(terrain, grid.x, grid.z);
          const count = cellData?.blocks.length ?? 0;
          const blocker = cellBlockedForTerrain(grid.x, grid.z, items, walls);
          const valid =
            !blocker.blocked &&
            (terrainTool.mode === "raise"
              ? count < MAX_TERRAIN_STACK
              : count > 0);
          const baseY =
            terrainTool.mode === "raise"
              ? count * TERRAIN_HEIGHT
              : Math.max(0, (count - 1) * TERRAIN_HEIGHT);
          set({
            ghost: null,
            ghostCheck: null,
            terrainGhost: {
              x: grid.x,
              z: grid.z,
              baseY,
              valid,
              mode: terrainTool.mode,
              spec: terrainTool.spec,
            },
          });
          return;
        }
        if (!draft || isWallPart(draft.spec)) {
          set({ ghost: null, ghostCheck: null });
          return;
        }
        const anchor = {
          x: snapToStep(cell.x),
          z: snapToStep(cell.z),
        };
        const check = checkPlacement(
          draft.spec,
          anchor.x,
          anchor.z,
          draft.rotation,
          items,
          draft.instanceId,
          terrain,
        );
        set({ ghost: anchor, ghostCheck: check });
      },

      setWallGhost: (target, x) => {
        const { draft, wallItems, walls, terrain } = get();
        if (!draft || !isWallPart(draft.spec)) {
          set({ wallGhost: null });
          return;
        }
        const along = snapToStep(x);
        const check = checkWallPlacement(
          draft.spec,
          target,
          along,
          wallItems,
          walls,
          terrain,
          draft.instanceId,
        );
        set({ wallGhost: { target, x: along, check } });
      },

      clearWallGhost: () => set({ wallGhost: null }),

      setWallSegmentGhost: (target) => {
        const { wallTool, walls, items, terrain } = get();
        if (!wallTool || !target) {
          set({ wallSegmentGhost: null });
          return;
        }
        const existing = wallSegmentAt(
          target.axis,
          target.line,
          target.start,
          walls,
        );
        if (wallTool.mode === "remove") {
          set({
            wallSegmentGhost: {
              ...target,
              mode: "remove",
              valid: Boolean(existing),
              baseY: existing ? wallSegmentBaseY(existing, terrain) : 0,
            },
          });
          return;
        }
        const check = checkWallSegmentPlacement(
          target.axis,
          target.line,
          target.start,
          items,
          walls,
          terrain,
        );
        set({
          wallSegmentGhost: {
            ...target,
            mode: "add",
            valid: check.ok,
            baseY: check.baseY ?? 0,
            reason: check.reason,
          },
        });
      },

      interactCell: (x, z) => {
        const state = get();
        if (state.terrainTool) {
          const grid = normalizeGridCell(x, z);
          const blocker = cellBlockedForTerrain(
            grid.x,
            grid.z,
            state.items,
            state.walls,
          );
          if (blocker.blocked) {
            set({
              notice: {
                nonce: ++noticeNonce,
                message: `${blocker.label}占着这一格，先移走再改地形`,
                tone: "error",
              },
            });
            return false;
          }
          const cellData = terrainCellAt(state.terrain, grid.x, grid.z);
          const count = cellData?.blocks.length ?? 0;
          if (state.terrainTool.mode === "raise") {
            if (count >= MAX_TERRAIN_STACK) {
              set({
                notice: {
                  nonce: ++noticeNonce,
                  message: `一格最多堆 ${MAX_TERRAIN_STACK} 层地形`,
                  tone: "error",
                },
              });
              return false;
            }
            const blocks = cellData
              ? [...cellData.blocks, state.terrainTool.spec]
              : [state.terrainTool.spec];
            const terrain = [
              ...state.terrain.filter(
                (cell) => cell.x !== grid.x || cell.z !== grid.z,
              ),
              { x: grid.x, z: grid.z, blocks },
            ];
            set({
              terrain,
              terrainGhost: null,
              dirty: true,
            });

            const achievements = useAchievementStore.getState();
            achievements.unlock("first_place");
            achievements.recordEnvEdited(state.envId);
            if (blocks.length >= MAX_TERRAIN_STACK) {
              achievements.unlock("terrain_sculptor");
            }
            const placedGroup = state.terrainTool.spec.connectGroup;
            if (placedGroup) {
              const level = blocks.length - 1;
              const adjOffsets = [
                [0, -1],
                [1, 0],
                [0, 1],
                [-1, 0],
              ];
              const connected = adjOffsets.some(([dx, dz]) => {
                const adj = terrainCellAt(terrain, grid.x + dx, grid.z + dz);
                return adj?.blocks[level]?.connectGroup === placedGroup;
              });
              if (connected) achievements.unlock("connect_fusion");
            }
            return true;
          }
          if (!cellData) {
            set({
              notice: {
                nonce: ++noticeNonce,
                message: "这里还没有地形可以削低",
                tone: "info",
              },
            });
            return false;
          }
          const blocks = cellData.blocks.slice(0, -1);
          const terrain = [
            ...state.terrain.filter(
              (cell) => cell.x !== grid.x || cell.z !== grid.z,
            ),
            ...(blocks.length > 0 ? [{ x: grid.x, z: grid.z, blocks }] : []),
          ];
          set({
            terrain,
            terrainGhost: null,
            dirty: true,
          });
          return true;
        }

        if (!state.draft) {
          const hit = itemAtCell(x, z, state.items);
          if (hit) state.selectInstance(hit.instanceId);
          return false;
        }
        if (isWallPart(state.draft.spec)) return false;

        const { draft, items, terrain } = state;
        const anchor = { x: snapToStep(x), z: snapToStep(z) };
        const check = checkPlacement(
          draft.spec,
          anchor.x,
          anchor.z,
          draft.rotation,
          items,
          draft.instanceId,
          terrain,
        );
        if (!check.ok) {
          set({
            notice: {
              nonce: ++noticeNonce,
              message: placementError(check),
              tone: "error",
            },
            ghost: anchor,
            ghostCheck: check,
          });
          return false;
        }

        const options =
          draft.spec.layer === "prop"
            ? supportOptionsFor(
                draft.spec,
                anchor.x,
                anchor.z,
                draft.rotation,
                items,
                draft.instanceId,
                terrain,
              )
            : [];
        const supportId = options.length
          ? options.some((option) => option.id === draft.supportId)
            ? draft.supportId
            : options[0].id
          : undefined;

        if (draft.instanceId) {
          const current = items.find(
            (item) => item.instanceId === draft.instanceId,
          );
          if (!current) {
            set({ draft: null, selectedInstanceId: null });
            return false;
          }
          if (
            current.x === anchor.x &&
            current.z === anchor.z &&
            current.rotation === draft.rotation &&
            current.supportId === supportId
          ) {
            return true;
          }
          const nextItems = items.map((item) =>
            item.instanceId === draft.instanceId
              ? {
                  ...item,
                  x: anchor.x,
                  z: anchor.z,
                  rotation: draft.rotation,
                  ...(supportId ? { supportId } : { supportId: undefined }),
                }
              : item,
          );
          set({
            items: nextItems,
            ghost: null,
            ghostCheck: null,
            dirty: true,
          });
          useAchievementStore.getState().recordEnvEdited(state.envId);
          if (draft.spec.connectGroup) {
            checkItemConnectAchievement(draft.instanceId, nextItems, terrain);
          }
          return true;
        }

        const newItem: SceneItem = {
          instanceId: createPartId("item"),
          spec: draft.spec,
          x: anchor.x,
          z: anchor.z,
          rotation: draft.rotation,
          ...(supportId ? { supportId } : {}),
        };
        const nextItems = [...items, newItem];
        set({
          items: nextItems,
          ghost: null,
          ghostCheck: null,
          dirty: true,
        });
        const achievements = useAchievementStore.getState();
        achievements.unlock("first_place");
        achievements.recordEnvEdited(state.envId);
        if (draft.spec.connectGroup) {
          checkItemConnectAchievement(newItem.instanceId, nextItems, terrain);
        }
        return true;
      },

      interactWall: (target, x) => {
        const state = get();
        const { draft, wallItems, walls, terrain } = state;
        if (!draft || !isWallPart(draft.spec)) return false;
        const along = snapToStep(x);
        const check = checkWallPlacement(
          draft.spec,
          target,
          along,
          wallItems,
          walls,
          terrain,
          draft.instanceId,
        );
        if (!check.ok) {
          set({
            notice: {
              nonce: ++noticeNonce,
              message: wallPlacementError(check),
              tone: "error",
            },
            wallGhost: { target, x: along, check },
          });
          return false;
        }

        const mount = mountFields(target);
        if (draft.instanceId) {
          const exists = wallItems.some(
            (item) => item.instanceId === draft.instanceId,
          );
          if (!exists) {
            set({ draft: null, selectedInstanceId: null, wallGhost: null });
            return false;
          }
          set({
            wallItems: wallItems.map((item) =>
              item.instanceId === draft.instanceId
                ? { ...item, ...mount, x: along }
                : item,
            ),
            wallGhost: null,
            dirty: true,
          });
          useAchievementStore.getState().recordEnvEdited(state.envId);
          return true;
        }

        set({
          wallItems: [
            ...wallItems,
            {
              instanceId: createPartId("wall"),
              spec: draft.spec,
              ...mount,
              x: along,
            } as WallItem,
          ],
          wallGhost: null,
          dirty: true,
        });
        const achievements = useAchievementStore.getState();
        achievements.unlock("first_place");
        achievements.recordEnvEdited(state.envId);
        return true;
      },

      interactWallSegment: (target) => {
        const state = get();
        const { wallTool, walls, wallItems, items, terrain } = state;
        if (!wallTool) return false;
        const existing = wallSegmentAt(
          target.axis,
          target.line,
          target.start,
          walls,
        );
        if (wallTool.mode === "remove") {
          if (!existing) {
            set({
              notice: {
                nonce: ++noticeNonce,
                message: "这里没有墙体可以拆除",
                tone: "info",
              },
            });
            return false;
          }
          const nextWalls = walls.filter(
            (wall) => wall.instanceId !== existing.instanceId,
          );
          const nextWallItems = wallItems.filter((item) => {
            const mount = wallItemTarget(item);
            if (!mount || mount.kind !== "segment") return true;
            return wallCoverage(
              mount,
              item.x,
              wallItemWidth(item),
              nextWalls,
              terrain,
            ).covered;
          });
          set({
            walls: nextWalls,
            wallItems: nextWallItems,
            wallSegmentGhost: null,
            dirty: true,
          });
          return true;
        }
        const check = checkWallSegmentPlacement(
          target.axis,
          target.line,
          target.start,
          items,
          walls,
          terrain,
        );
        if (!check.ok) {
          set({
            notice: {
              nonce: ++noticeNonce,
              message: wallSegmentError(check),
              tone: "error",
            },
          });
          return false;
        }
        const segment: WallSegment = {
          instanceId: createPartId("wallseg"),
          axis: target.axis,
          line: target.line,
          start: target.start,
          styleId: wallTool.style.id,
          color: wallTool.style.color,
          trimColor: wallTool.style.trimColor,
        };
        const nextWalls = [...walls, segment];
        set({
          walls: nextWalls,
          wallSegmentGhost: null,
          dirty: true,
        });
        const achievements = useAchievementStore.getState();
        achievements.unlock("first_place");
        achievements.recordEnvEdited(state.envId);
        if (nextWalls.length >= 4) {
          achievements.unlock("wall_architect");
        }
        return true;
      },

      rotate: () => {
        const { draft, items, ghost, terrain } = get();
        if (!draft) return;
        if (isWallPart(draft.spec)) return;
        const rotation = nextRotation(draft.rotation);

        if (draft.instanceId) {
          const instance = items.find(
            (item) => item.instanceId === draft.instanceId,
          );
          if (!instance) return;
          const check = checkPlacement(
            draft.spec,
            instance.x,
            instance.z,
            rotation,
            items,
            draft.instanceId,
            terrain,
          );
          if (!check.ok) {
            set({
              notice: {
                nonce: ++noticeNonce,
                message: `旋转失败：${placementError(check)}`,
                tone: "error",
              },
            });
            return;
          }
          const nextGhostCheck = ghost
            ? checkPlacement(
                draft.spec,
                ghost.x,
                ghost.z,
                rotation,
                items,
                draft.instanceId,
                terrain,
              )
            : null;
          set({
            draft: { ...draft, rotation },
            items: items.map((item) =>
              item.instanceId === draft.instanceId
                ? { ...item, rotation }
                : item,
            ),
            ghostCheck: nextGhostCheck,
            dirty: true,
          });
          return;
        }

        const nextGhostCheck = ghost
          ? checkPlacement(
              draft.spec,
              ghost.x,
              ghost.z,
              rotation,
              items,
              undefined,
              terrain,
            )
          : null;
        set({
          draft: { ...draft, rotation },
          ghostCheck: nextGhostCheck,
        });
      },

      cycleSupport: () => {
        const { draft, items, ghost, terrain } = get();
        if (!draft || draft.spec.layer !== "prop" || isWallPart(draft.spec)) {
          return;
        }
        const instance = draft.instanceId
          ? items.find((item) => item.instanceId === draft.instanceId)
          : null;
        const anchor = ghost
          ? ghost
          : instance
            ? { x: instance.x, z: instance.z }
            : null;
        if (!anchor) return;
        const options = supportOptionsFor(
          draft.spec,
          anchor.x,
          anchor.z,
          draft.rotation,
          items,
          draft.instanceId,
          terrain,
        );
        if (options.length < 2) return;
        const currentId = draft.supportId ?? options[0].id;
        const currentIndex = options.findIndex(
          (option) => option.id === currentId,
        );
        const next = options[(currentIndex + 1) % options.length];
        if (draft.instanceId && instance) {
          set({
            draft: { ...draft, supportId: next.id },
            items: items.map((item) =>
              item.instanceId === draft.instanceId
                ? { ...item, supportId: next.id }
                : item,
            ),
            dirty: true,
          });
          return;
        }
        set({ draft: { ...draft, supportId: next.id } });
      },

      deleteSelected: () => {
        const { selectedInstanceId, items, wallItems } = get();
        if (!selectedInstanceId) return;
        set({
          items: items.filter(
            (item) => item.instanceId !== selectedInstanceId,
          ),
          wallItems: wallItems.filter(
            (item) => item.instanceId !== selectedInstanceId,
          ),
          draft: null,
          selectedInstanceId: null,
          ghost: null,
          ghostCheck: null,
          wallGhost: null,
          wallSegmentGhost: null,
          terrainGhost: null,
          dirty: true,
        });
      },

      clearAll: () => {
        const state = get();
        const empty: EnvSnapshot = {
          items: [],
          wallItems: [],
          terrain: [],
          walls: [],
        };
        set({
          ...empty,
          envLayouts: {
            ...state.envLayouts,
            [state.envId]: empty,
          },
          draft: null,
          selectedInstanceId: null,
          ghost: null,
          ghostCheck: null,
          wallGhost: null,
          wallSegmentGhost: null,
          terrainGhost: null,
          terrainTool: null,
          wallTool: null,
          dirty: true,
        });
      },

      resetEnvToStarter: () => {
        const state = get();
        const fresh = cloneSceneSnapshot(DEFAULT_LAYOUTS_BY_ENV[state.envId]);
        set({
          ...fresh,
          envLayouts: {
            ...state.envLayouts,
            [state.envId]: fresh,
          },
          draft: null,
          selectedInstanceId: null,
          ghost: null,
          ghostCheck: null,
          wallGhost: null,
          wallSegmentGhost: null,
          terrainGhost: null,
          terrainTool: null,
          wallTool: null,
          dirty: true,
        });
      },

      cancelTool: () =>
        set({
          draft: null,
          selectedInstanceId: null,
          ghost: null,
          ghostCheck: null,
          wallGhost: null,
          wallSegmentGhost: null,
          terrainGhost: null,
          terrainTool: null,
          wallTool: null,
        }),

      addCustomPart: (spec) => {
        set((state) => ({
          customParts: [
            spec,
            ...state.customParts.filter((part) => part.id !== spec.id),
          ],
        }));
        useAchievementStore.getState().unlock("ai_creator");
      },

      mergeCustomParts: (specs) =>
        set((state) => {
          const existing = new Map(
            state.customParts.map((part) => [part.id, part]),
          );
          for (const spec of specs) existing.set(spec.id, spec);
          return { customParts: [...existing.values()] };
        }),

      removeCustomPart: (id) =>
        set((state) => ({
          customParts: state.customParts.filter((part) => part.id !== id),
          draft:
            state.draft && state.draft.spec.id === id && !state.draft.instanceId
              ? null
              : state.draft,
        })),

      dismissNotice: () => set({ notice: null }),
    }),
    {
      name: "xiaowu-scene-v2",
      version: 2,
      partialize: (state) => ({
        envId: state.envId,
        items: state.items,
        wallItems: state.wallItems,
        terrain: state.terrain,
        walls: state.walls,
        envLayouts: {
          ...state.envLayouts,
          [state.envId]: {
            items: state.items,
            wallItems: state.wallItems,
            terrain: state.terrain,
            walls: state.walls,
          },
        },
        customParts: state.customParts,
      }),
    },
  ),
);
