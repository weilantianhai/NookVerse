import { z } from "zod";

/** 主网格线边长 1m；12m × 12m 沙盘覆盖 [-6, 6]，放置吸附为 0.1m。 */
export const CELL_SIZE = 1;
export const GRID_SIZE = 12;
/** 部件移动/放置吸附精度：0.1m。 */
export const SNAP_STEP = 0.1;
/** 墙面可安装的垂直范围（含挂件自身高度）。 */
export const WALL_MAX_HEIGHT = 4.2;
/** 自由隔断墙的单段尺寸；1m 长、2.8m 高、12cm 厚。 */
export const WALL_SEGMENT_LENGTH = 1;
export const WALL_SEGMENT_HEIGHT = 2.8;
export const WALL_SEGMENT_THICKNESS = 0.12;
export const MAX_WALL_SEGMENTS = 180;
export const MAX_SCENE_ITEMS = 260;
/** 地形方块固定高度与最大堆叠层数。 */
export const TERRAIN_HEIGHT = 0.5;
export const MAX_TERRAIN_STACK = 3;
export const MAX_TERRAIN_CELLS = GRID_SIZE * GRID_SIZE;
/** 地毯默认厚度；家具落在整块地毯上时抬高此值。 */
export const RUG_HEIGHT = 0.06;
/** 每种高度的硬上限，预设校验与 AI 输出都以此为准。 */
export const HEIGHT_TIER_MAX = {
  flat: 0.06,
  terrain: 0.5,
  low: 0.5,
  medium: 1.0,
  high: 1.8,
} as const;
/** 没有显式 surfaceHeight 时，家具可供摆件落座的默认高度。 */
export const DEFAULT_SURFACE_HEIGHT = {
  flat: 0.04,
  terrain: 0,
  low: 0.4,
  medium: 0.8,
  high: 1.25,
} as const;

export const HEIGHT_TIER_LABEL: Record<HeightTier, string> = {
  flat: "扁平",
  terrain: "地形",
  low: "低",
  medium: "中",
  high: "高",
};

export const FOOTPRINT_LABEL: Record<string, string> = {
  "1,1": "1 × 1",
  "2,1": "2 × 1",
  "2,2": "2 × 2",
};

export type PartLayer = "terrain" | "rug" | "furniture" | "prop";
export type PartMount = "floor" | "wall";
export type WallSide = "back" | "left";
export type WallAxis = "x" | "z";
export type WallFace = "positive" | "negative";
export type TerrainKind = "grass" | "water" | "soil";
export type InteractiveType = "toggle" | "bounce";
export type PartBehavior =
  | "sheep"
  | "haystack"
  | "rover"
  | "energy_pod"
  | "pet_cat"
  | "cat_bowl";
export type HeightTier = keyof typeof HEIGHT_TIER_MAX;
export type Footprint = [1, 1] | [2, 1] | [2, 2];
export type Rotation = 0 | 90 | 180 | 270;
export type EnvId = "room" | "station" | "grassland";
export type Vec3Tuple = [number, number, number];

export interface PartSurface {
  id: string;
  label: string;
  /** 相对家具自身底面的台面高度（米）。 */
  height: number;
}

export const LAYER_META: Record<
  PartLayer,
  { label: string; short: string; description: string }
> = {
  terrain: { label: "地形", short: "TERR", description: "0.5m 地形积木，可向上堆叠三层" },
  rug: { label: "地毯", short: "RUG", description: "贴地铺陈，家具可落于其上" },
  furniture: { label: "家具", short: "FURN", description: "贴地或落在地毯顶面" },
  prop: { label: "摆件", short: "PROP", description: "优先落在同格家具台面上" },
};

export const ROTATION_STEPS: Rotation[] = [0, 90, 180, 270];

export const ENV_META: Record<
  EnvId,
  { label: string; description: string; accent: string }
> = {
  room: {
    label: "暖屋",
    description: "阳光木露台、奶油墙面与巡游小猫",
    accent: "#c9a78c",
  },
  station: {
    label: "空间站",
    description: "全景自转地球、双翼星港与星际巡游车",
    accent: "#8fa6b2",
  },
  grassland: {
    label: "青青草地",
    description: "溪流拱桥半岛、地形堆叠与绵羊牧场",
    accent: "#8fae78",
  },
};

export const PART_MATERIAL_KINDS = [
  "matte",
  "wood",
  "fabric",
  "ceramic",
  "foliage",
  "water",
  "stone",
] as const;

export type PartMaterialKind = (typeof PART_MATERIAL_KINDS)[number];

export interface RoundedBoxPrimitive {
  kind: "roundedBox";
  /** 局部坐标（米），y 从部件底面起算。 */
  position: Vec3Tuple;
  /** [宽, 高, 深] */
  size: Vec3Tuple;
  radius?: number;
  /** 角度制，XYZ 欧拉顺序，与 three.js 一致。 */
  rotation?: Vec3Tuple;
  /** 非均匀局部缩放 [x, y, z]，用于压扁/拉长有机曲面（如灌木叶簇、靠垫）。 */
  scale?: Vec3Tuple;
  /** 可选程序化微纹理材质类型。 */
  material?: PartMaterialKind;
  color: string;
}

export interface CylinderPrimitive {
  kind: "cylinder";
  position: Vec3Tuple;
  radius: number;
  /** 可选顶面半径，省略时等于 radius；传更小值可塑造花盆/灯罩/锥形底座。 */
  radiusTop?: number;
  height: number;
  radialSegments?: number;
  rotation?: Vec3Tuple;
  scale?: Vec3Tuple;
  material?: PartMaterialKind;
  color: string;
}

export interface SpherePrimitive {
  kind: "sphere";
  position: Vec3Tuple;
  radius: number;
  segments?: number;
  rotation?: Vec3Tuple;
  scale?: Vec3Tuple;
  material?: PartMaterialKind;
  color: string;
}

export interface TorusPrimitive {
  kind: "torus";
  position: Vec3Tuple;
  /** 环心半径 */
  radius: number;
  /** 管半径 */
  tube: number;
  arc?: number;
  rotation?: Vec3Tuple;
  scale?: Vec3Tuple;
  material?: PartMaterialKind;
  color: string;
}

export interface CapsulePrimitive {
  kind: "capsule";
  position: Vec3Tuple;
  radius: number;
  /** 圆柱段长度，总高 = length + 2 × radius */
  length: number;
  rotation?: Vec3Tuple;
  scale?: Vec3Tuple;
  material?: PartMaterialKind;
  color: string;
}

export type PartPrimitive =
  | RoundedBoxPrimitive
  | CylinderPrimitive
  | SpherePrimitive
  | TorusPrimitive
  | CapsulePrimitive;

export type PrimitiveKind = PartPrimitive["kind"];

export interface PartSpec {
  id: string;
  name: string;
  /** 自由文本分类，用于侧栏筛选与展示。 */
  category: string;
  layer: PartLayer;
  footprint: Footprint;
  heightTier: HeightTier;
  /** 家具台面相对自身底面的高度；摆件据此落座。 */
  surfaceHeight?: number;
  /** 家具可承载摆件的多个台面/层板，自低向高排列。 */
  surfaces?: PartSurface[];
  /** 默认 floor；墙面挂件为 wall。 */
  mount?: PartMount;
  /** 墙面挂件底部离地高度。 */
  wallHeight?: number;
  /** 相邻同组部件自动融合的标识，例如 rug_soft / fence_wood。 */
  connectGroup?: string;
  /** 适用场景；缺省表示全场景通用。 */
  envs?: EnvId[];
  /** 地形积木的种类；仅 terrain 层使用。 */
  terrainKind?: TerrainKind;
  /** 点击交互类型；开关或果冻回弹。 */
  interactiveType?: InteractiveType;
  /** 生态行为标记；目前支持小羊与草垛。 */
  behavior?: PartBehavior;
  primitives: PartPrimitive[];
  source?: "preset" | "parametric";
  /** AI 生成时保留原始描述，便于在部件库中回顾。 */
  prompt?: string;
  createdAt?: string;
}

export interface TerrainCell {
  /** 0..11 的整数格坐标。 */
  x: number;
  z: number;
  /** 自下而上的地形积木快照，最多 3 块。 */
  blocks: PartSpec[];
}

export interface WallStyle {
  id: string;
  name: string;
  color: string;
  trimColor: string;
}

export const WALL_STYLES: WallStyle[] = [
  {
    id: "wall-cream",
    name: "奶油隔断墙",
    color: "#f1e7d7",
    trimColor: "#c49a74",
  },
  {
    id: "wall-sage",
    name: "鼠尾草隔断墙",
    color: "#dbe3d2",
    trimColor: "#83947e",
  },
  {
    id: "wall-wood",
    name: "原木隔断墙",
    color: "#d9b994",
    trimColor: "#8d674a",
  },
];

export function wallStyleById(id: string): WallStyle | undefined {
  return WALL_STYLES.find((style) => style.id === id);
}

export interface WallSegment {
  instanceId: string;
  axis: WallAxis;
  /** 墙体所在的 0..12 网格线。 */
  line: number;
  /** 沿墙方向的 0..11 起点，每段长 1m。 */
  start: number;
  styleId: string;
  /** 保存颜色快照，保证旧场景在样式迭代后仍可复现。 */
  color: string;
  trimColor: string;
}

export interface SceneItem {
  instanceId: string;
  /** 保存完整 spec 快照，使场景在预设迭代后仍可复现。 */
  spec: PartSpec;
  /** 以占地左下角为锚点，单位米，0.1m 吸附。 */
  x: number;
  z: number;
  rotation: Rotation;
  /** 摆件选择的多层台面 id；缺省表示最高台面。 */
  supportId?: string;
}

export interface WallItem {
  instanceId: string;
  spec: PartSpec;
  /** 固定环境墙（暖屋后墙/左墙）。 */
  side?: WallSide;
  /** 自由隔断墙的安装目标。 */
  axis?: WallAxis;
  line?: number;
  face?: WallFace;
  /** 沿墙方向的左端锚点，单位米，0.1m 吸附。 */
  x: number;
}

export interface SceneLayout {
  version: 1;
  envId: EnvId;
  items: SceneItem[];
  wallItems?: WallItem[];
  terrain?: TerrainCell[];
  walls?: WallSegment[];
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const PART_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{1,79}$/;
const MAX_PRIMITIVES = 48;

const vec3 = z.tuple([z.number().finite(), z.number().finite(), z.number().finite()]);
const rotationVec = z.tuple([
  z.number().finite().min(-720).max(720),
  z.number().finite().min(-720).max(720),
  z.number().finite().min(-720).max(720),
]);
const scaleVec = z.tuple([
  z.number().finite().min(0.05).max(6),
  z.number().finite().min(0.05).max(6),
  z.number().finite().min(0.05).max(6),
]);
const materialSchema = z.enum(PART_MATERIAL_KINDS);
const color = z.string().regex(HEX_COLOR, "颜色必须是 #RRGGBB");

const base = {
  position: vec3,
  rotation: rotationVec.optional(),
  scale: scaleVec.optional(),
  material: materialSchema.optional(),
  color,
};

export const primitiveSchema = z.discriminatedUnion("kind", [
  z.object({
    ...base,
    kind: z.literal("roundedBox"),
    size: z.tuple([
      z.number().finite().positive().max(8),
      z.number().finite().positive().max(8),
      z.number().finite().positive().max(8),
    ]),
    radius: z.number().finite().min(0).max(1).optional(),
  }),
  z.object({
    ...base,
    kind: z.literal("cylinder"),
    radius: z.number().finite().positive().max(4),
    radiusTop: z.number().finite().min(0).max(4).optional(),
    height: z.number().finite().positive().max(8),
    radialSegments: z.number().int().min(3).max(64).optional(),
  }),
  z.object({
    ...base,
    kind: z.literal("sphere"),
    radius: z.number().finite().positive().max(4),
    segments: z.number().int().min(4).max(64).optional(),
  }),
  z.object({
    ...base,
    kind: z.literal("torus"),
    radius: z.number().finite().positive().max(4),
    tube: z.number().finite().positive().max(1),
    arc: z.number().finite().positive().max(Math.PI * 2).optional(),
  }),
  z.object({
    ...base,
    kind: z.literal("capsule"),
    radius: z.number().finite().positive().max(2),
    length: z.number().finite().positive().max(6),
  }),
]);

const footprintSchema = z
  .tuple([z.number().int(), z.number().int()])
  .refine(
    (value) =>
      (value[0] === 1 && value[1] === 1) ||
      (value[0] === 2 && value[1] === 1) ||
      (value[0] === 2 && value[1] === 2),
    "footprint 仅支持 [1,1]、[2,1]、[2,2]",
  );

const surfaceSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/, "台面 id 无效"),
  label: z.string().trim().min(1).max(20),
  height: z.number().finite().min(0).max(HEIGHT_TIER_MAX.high),
});

export const partSpecSchema = z
  .object({
    id: z.string().regex(PART_ID, "id 仅允许字母、数字、-、_"),
    name: z.string().trim().min(1).max(40),
    category: z.string().trim().min(1).max(20),
    layer: z.enum(["terrain", "rug", "furniture", "prop"]),
    footprint: footprintSchema,
    heightTier: z.enum(["flat", "terrain", "low", "medium", "high"]),
    surfaceHeight: z.number().finite().min(0).max(HEIGHT_TIER_MAX.high).optional(),
    surfaces: z.array(surfaceSchema).min(1).max(10).optional(),
    mount: z.enum(["floor", "wall"]).optional(),
    wallHeight: z.number().finite().min(0).max(WALL_MAX_HEIGHT).optional(),
    connectGroup: z.string().trim().min(1).max(40).optional(),
    envs: z
      .array(z.enum(["room", "station", "grassland"]))
      .min(1)
      .max(5)
      .optional(),
    terrainKind: z.enum(["grass", "water", "soil"]).optional(),
    interactiveType: z.enum(["toggle", "bounce"]).optional(),
    behavior: z
      .enum(["sheep", "haystack", "rover", "energy_pod", "pet_cat", "cat_bowl"])
      .optional(),
    primitives: z.array(primitiveSchema).min(1).max(MAX_PRIMITIVES),
    source: z.enum(["preset", "parametric"]).optional(),
    prompt: z.string().trim().max(400).optional(),
    createdAt: z.string().max(40).optional(),
  })
  .superRefine((spec, ctx) => {
    if (spec.layer === "terrain") {
      if (spec.heightTier !== "terrain") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "地形方块必须使用 terrain 高度档",
          path: ["heightTier"],
        });
      }
      if (spec.footprint[0] !== 1 || spec.footprint[1] !== 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "地形方块只支持 [1,1] 占地",
          path: ["footprint"],
        });
      }
      if (!spec.terrainKind) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "地形方块必须声明 terrainKind",
          path: ["terrainKind"],
        });
      }
    } else if (spec.terrainKind !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "只有地形方块可以声明 terrainKind",
        path: ["terrainKind"],
      });
    }
    if (spec.layer !== "terrain" && spec.heightTier === "terrain") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "只有地形方块可以使用 terrain 高度档",
        path: ["heightTier"],
      });
    }
    if (spec.behavior !== undefined && spec.layer !== "prop") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "只有摆件可以声明 behavior",
        path: ["behavior"],
      });
    }
    if (spec.interactiveType !== undefined && spec.layer !== "prop") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "只有摆件可以声明 interactiveType",
        path: ["interactiveType"],
      });
    }
    if (spec.layer === "rug" && spec.heightTier !== "flat") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "地毯必须使用 flat 高度档",
        path: ["heightTier"],
      });
    }
    if (spec.layer !== "furniture" && spec.surfaceHeight !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "只有家具可以声明 surfaceHeight",
        path: ["surfaceHeight"],
      });
    }
    if (spec.surfaces !== undefined && spec.layer !== "furniture") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "只有家具可以声明 surfaces",
        path: ["surfaces"],
      });
    }

    const bounds = computePartBounds(spec);
    const [width, depth] = spec.footprint;
    const halfW = width / 2;
    const halfD = depth / 2;
    const tierMax = HEIGHT_TIER_MAX[spec.heightTier];
    const eps = 1e-4;

    if (bounds.min[0] < -halfW - eps || bounds.max[0] > halfW + eps) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `图元横向超出 footprint：x ∈ [${bounds.min[0].toFixed(3)}, ${bounds.max[0].toFixed(3)}]，允许 ±${halfW}`,
        path: ["primitives"],
      });
    }
    if (bounds.min[2] < -halfD - eps || bounds.max[2] > halfD + eps) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `图元纵向超出 footprint：z ∈ [${bounds.min[2].toFixed(3)}, ${bounds.max[2].toFixed(3)}]，允许 ±${halfD}`,
        path: ["primitives"],
      });
    }
    if (bounds.min[1] < -eps) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `图元低于地面：y 最小值 ${bounds.min[1].toFixed(3)}`,
        path: ["primitives"],
      });
    }
    if (bounds.max[1] > tierMax + eps) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `图元高度 ${bounds.max[1].toFixed(3)} 超过 ${spec.heightTier} 档上限 ${tierMax}`,
        path: ["primitives"],
      });
    }
    if (spec.layer === "rug" && bounds.max[1] > RUG_HEIGHT + 0.04 + eps) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `地毯厚度 ${bounds.max[1].toFixed(3)} 超出贴地范围`,
        path: ["primitives"],
      });
    }
    if (spec.surfaceHeight !== undefined) {
      if (spec.surfaceHeight > bounds.max[1] + eps) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "surfaceHeight 不能高于部件实际高度",
          path: ["surfaceHeight"],
        });
      }
    }
    if (spec.surfaces !== undefined) {
      const seen = new Set<string>();
      spec.surfaces.forEach((surface, index) => {
        if (seen.has(surface.id)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `台面 id 重复：${surface.id}`,
            path: ["surfaces", index, "id"],
          });
        }
        seen.add(surface.id);
        if (surface.height > bounds.max[1] + eps) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `台面「${surface.label}」高度高于部件实际高度`,
            path: ["surfaces", index, "height"],
          });
        }
      });
    }

    const wallMounted = spec.mount === "wall";
    if (wallMounted) {
      if (spec.layer !== "prop") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "墙面挂件必须是 prop 层",
          path: ["layer"],
        });
      }
      if (spec.wallHeight === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "墙面挂件必须声明 wallHeight",
          path: ["wallHeight"],
        });
      } else if (spec.wallHeight + bounds.max[1] > WALL_MAX_HEIGHT + eps) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `挂件顶部 ${(spec.wallHeight + bounds.max[1]).toFixed(2)}m 超出墙面可安装高度 ${WALL_MAX_HEIGHT}m`,
          path: ["wallHeight"],
        });
      }
    } else if (spec.wallHeight !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "只有墙面挂件可以声明 wallHeight",
        path: ["wallHeight"],
      });
    }
  });

export const sceneItemSchema = z.object({
  instanceId: z.string().min(1).max(80),
  spec: partSpecSchema,
  x: z.number().finite().min(-1).max(GRID_SIZE),
  z: z.number().finite().min(-1).max(GRID_SIZE),
  rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
  supportId: z.string().min(1).max(40).optional(),
});

export const wallItemSchema = z
  .object({
    instanceId: z.string().min(1).max(80),
    spec: partSpecSchema,
    side: z.enum(["back", "left"]).optional(),
    axis: z.enum(["x", "z"]).optional(),
    line: z.number().int().min(0).max(GRID_SIZE).optional(),
    face: z.enum(["positive", "negative"]).optional(),
    x: z.number().finite().min(0).max(GRID_SIZE),
  })
  .superRefine((item, ctx) => {
    if (item.spec.mount !== "wall") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "墙面物品必须使用 mount: wall",
        path: ["spec", "mount"],
      });
    }
    const envMount = item.side !== undefined;
    const segmentFields = [item.axis, item.line, item.face];
    const segmentMount = segmentFields.some((value) => value !== undefined);
    if (envMount === segmentMount) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "墙面物品必须且只能指定 side 或 axis/line/face",
        path: ["side"],
      });
    } else if (segmentMount) {
      if (
        item.axis === undefined ||
        item.line === undefined ||
        item.face === undefined
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "自由墙体挂件必须同时提供 axis、line、face",
          path: ["axis"],
        });
      }
    }
  });

export const wallSegmentSchema = z.object({
  instanceId: z.string().min(1).max(80),
  axis: z.enum(["x", "z"]),
  line: z.number().int().min(0).max(GRID_SIZE),
  start: z.number().int().min(0).max(GRID_SIZE - 1),
  styleId: z.string().trim().min(1).max(40),
  color: z.string().regex(HEX_COLOR, "墙体颜色必须是 #RRGGBB"),
  trimColor: z.string().regex(HEX_COLOR, "墙体饰边必须是 #RRGGBB"),
});

export const terrainCellSchema = z
  .object({
    x: z.number().int().min(0).max(GRID_SIZE - 1),
    z: z.number().int().min(0).max(GRID_SIZE - 1),
    blocks: z.array(partSpecSchema).min(1).max(MAX_TERRAIN_STACK),
  })
  .superRefine((cell, ctx) => {
    cell.blocks.forEach((block, index) => {
      if (block.layer !== "terrain") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "地形格只能存放 terrain 层方块",
          path: ["blocks", index, "layer"],
        });
      }
      if (block.footprint[0] !== 1 || block.footprint[1] !== 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "地形方块占地必须为 [1,1]",
          path: ["blocks", index, "footprint"],
        });
      }
    });
  });

export const sceneLayoutSchema = z.object({
  version: z.literal(1),
  envId: z.enum(["room", "station", "grassland"]),
  items: z.array(sceneItemSchema).max(MAX_SCENE_ITEMS),
  wallItems: z.array(wallItemSchema).max(80).optional(),
  terrain: z.array(terrainCellSchema).max(MAX_TERRAIN_CELLS).optional(),
  walls: z.array(wallSegmentSchema).max(MAX_WALL_SEGMENTS).optional(),
});

export type PrimitiveBounds = {
  min: Vec3Tuple;
  max: Vec3Tuple;
};

/**
 * 每种图元在局部空间中的半尺寸。保守取包围球/包围盒，
 * 宁可让校验偏严，也不允许预设悄悄穿出 footprint。
 */
export function primitiveHalfExtents(primitive: PartPrimitive): Vec3Tuple {
  const [sx, sy, sz] = primitive.scale ?? [1, 1, 1];
  let baseHalf: Vec3Tuple;
  switch (primitive.kind) {
    case "roundedBox":
      baseHalf = [primitive.size[0] / 2, primitive.size[1] / 2, primitive.size[2] / 2];
      break;
    case "cylinder": {
      const maxR = Math.max(primitive.radius, primitive.radiusTop ?? primitive.radius);
      baseHalf = [maxR, primitive.height / 2, maxR];
      break;
    }
    case "sphere":
      baseHalf = [primitive.radius, primitive.radius, primitive.radius];
      break;
    case "torus": {
      const outer = primitive.radius + primitive.tube;
      // three.js TorusGeometry 默认位于 XY 平面，厚度沿 Z。
      baseHalf = [outer, outer, primitive.tube];
      break;
    }
    case "capsule":
      baseHalf = [
        primitive.radius,
        primitive.length / 2 + primitive.radius,
        primitive.radius,
      ];
      break;
  }
  return [
    baseHalf[0] * Math.abs(sx),
    baseHalf[1] * Math.abs(sy),
    baseHalf[2] * Math.abs(sz),
  ];
}

/** 与 three.js Euler('XYZ') 相同的旋转矩阵，压缩为 9 个数。 */
export function eulerXYZMatrix(deg: Vec3Tuple): number[] {
  const [x, y, z] = deg.map((value) => (value * Math.PI) / 180);
  const c1 = Math.cos(x);
  const s1 = Math.sin(x);
  const c2 = Math.cos(y);
  const s2 = Math.sin(y);
  const c3 = Math.cos(z);
  const s3 = Math.sin(z);
  return [
    c2 * c3,
    -c2 * s3,
    s2,
    c1 * s3 + s1 * s2 * c3,
    c1 * c3 - s1 * s2 * s3,
    -s1 * c2,
    s1 * s3 - c1 * s2 * c3,
    s1 * c3 + c1 * s2 * s3,
    c1 * c2,
  ];
}

export function primitiveBounds(primitive: PartPrimitive): PrimitiveBounds {
  const half = primitiveHalfExtents(primitive);
  const m = eulerXYZMatrix(primitive.rotation ?? [0, 0, 0]);
  const abs = m.map(Math.abs);
  const ex =
    abs[0] * half[0] + abs[1] * half[1] + abs[2] * half[2];
  const ey =
    abs[3] * half[0] + abs[4] * half[1] + abs[5] * half[2];
  const ez =
    abs[6] * half[0] + abs[7] * half[1] + abs[8] * half[2];
  const [px, py, pz] = primitive.position;
  return {
    min: [px - ex, py - ey, pz - ez],
    max: [px + ex, py + ey, pz + ez],
  };
}

const partBoundsCache = new WeakMap<PartSpec["primitives"], PrimitiveBounds>();

export function computePartBounds(
  spec: Pick<PartSpec, "primitives">,
): PrimitiveBounds {
  const cached = partBoundsCache.get(spec.primitives);
  if (cached) return cached;
  const min: Vec3Tuple = [Infinity, Infinity, Infinity];
  const max: Vec3Tuple = [-Infinity, -Infinity, -Infinity];
  for (const primitive of spec.primitives) {
    const bounds = primitiveBounds(primitive);
    for (let i = 0; i < 3; i += 1) {
      min[i] = Math.min(min[i], bounds.min[i]);
      max[i] = Math.max(max[i], bounds.max[i]);
    }
  }
  const result = { min, max };
  partBoundsCache.set(spec.primitives, result);
  return result;
}

export function partHeight(spec: Pick<PartSpec, "primitives">): number {
  return computePartBounds(spec).max[1];
}

/**
 * 基于真实 3D 图元包围盒计算部件在 XZ 平面的紧凑物理占地（米）。
 * terrain 与 rug 保持完整网格步长以维持无缝拼接；家具与摆件收紧至实际模型大小。
 */
export function partPhysicalFootprint(
  spec: Pick<PartSpec, "layer" | "footprint" | "primitives">,
  rotation: Rotation = 0,
): [number, number] {
  const [nomW, nomD] = spec.footprint;
  if (spec.layer === "terrain" || spec.layer === "rug" || spec.primitives.length === 0) {
    return rotation === 90 || rotation === 270 ? [nomD, nomW] : [nomW, nomD];
  }
  const bounds = computePartBounds(spec);
  const halfW = Math.max(Math.abs(bounds.min[0]), Math.abs(bounds.max[0]));
  const halfD = Math.max(Math.abs(bounds.min[2]), Math.abs(bounds.max[2]));
  const pad = 0.02;
  const minSpan = 0.18;
  const w = Number(Math.max(minSpan, Math.min(nomW, halfW * 2 + pad)).toFixed(2));
  const d = Number(Math.max(minSpan, Math.min(nomD, halfD * 2 + pad)).toFixed(2));
  return rotation === 90 || rotation === 270 ? [d, w] : [w, d];
}

export function partSurfaceHeight(spec: PartSpec): number {
  return spec.surfaceHeight ?? DEFAULT_SURFACE_HEIGHT[spec.heightTier];
}

export function isWallPart(spec: PartSpec): boolean {
  return spec.mount === "wall";
}

export function wallMountHeight(spec: PartSpec): number {
  return spec.wallHeight ?? 1.4;
}

/** 家具可承载摆件的台面，按高度从高到低返回；最高台面是默认落点。 */
export function furnitureSurfaces(spec: PartSpec): PartSurface[] {
  if (spec.layer !== "furniture") return [];
  if (spec.surfaces?.length) {
    return [...spec.surfaces].sort((a, b) => b.height - a.height);
  }
  return [
    {
      id: "top",
      label: "台面",
      height: partSurfaceHeight(spec),
    },
  ];
}

export function createPartId(prefix = "part"): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${random}`;
}

export type ValidationResult =
  | { ok: true; spec: PartSpec }
  | { ok: false; issues: { path: string; message: string }[] };

export function validatePartSpec(input: unknown): ValidationResult {
  const parsed = partSpecSchema.safeParse(input);
  if (parsed.success) return { ok: true, spec: parsed.data as PartSpec };
  return {
    ok: false,
    issues: parsed.error.issues.map((issue) => ({
      path: issue.path.join(".") || "(root)",
      message: issue.message,
    })),
  };
}

export function formatPartJson(spec: PartSpec): string {
  return JSON.stringify(spec, null, 2);
}
