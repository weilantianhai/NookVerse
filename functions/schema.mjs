// 纯 JS 校验器：函数部署包自包含，不依赖前端别名或 node_modules。
export const GRID_SIZE = 12;
export const RUG_HEIGHT = 0.06;
export const WALL_MAX_HEIGHT = 4.2;
export const WALL_SEGMENT_HEIGHT = 2.8;
export const WALL_SEGMENT_THICKNESS = 0.12;
export const TERRAIN_HEIGHT = 0.5;
export const MAX_TERRAIN_STACK = 3;
export const MAX_TERRAIN_CELLS = GRID_SIZE * GRID_SIZE;
export const MAX_WALL_SEGMENTS = 180;
export const HEIGHT_TIER_MAX = {
  flat: 0.06,
  terrain: 0.5,
  low: 0.5,
  medium: 1.0,
  high: 1.8,
};
export const MAX_ITEMS = 260;
export const MAX_WALL_ITEMS = 80;
export const MAX_PRIMITIVES = 48;
export const EPS = 1e-4;
const HEX = /^#[0-9a-fA-F]{6}$/;
const PART_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{1,79}$/;
const SURFACE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/;
const FOOTPRINTS = new Set(["1,1", "2,1", "2,2"]);
const LAYERS = new Set(["terrain", "rug", "furniture", "prop"]);
const TIERS = new Set(Object.keys(HEIGHT_TIER_MAX));
const MOUNTS = new Set(["floor", "wall"]);
const KINDS = new Set(["roundedBox", "cylinder", "sphere", "torus", "capsule"]);
const MATERIALS = new Set(["matte", "wood", "fabric", "ceramic", "foliage", "water", "stone"]);
const ENVS = new Set(["room", "station", "grassland"]);
const TERRAIN_KINDS = new Set(["grass", "water", "soil"]);
const INTERACTIONS = new Set(["toggle", "bounce"]);
const BEHAVIORS = new Set([
  "sheep",
  "haystack",
  "rover",
  "energy_pod",
  "pet_cat",
  "cat_bowl",
]);
const WALL_AXES = new Set(["x", "z"]);
const WALL_FACES = new Set(["positive", "negative"]);

const isNum = (value) => typeof value === "number" && Number.isFinite(value);
const isVec3 = (value) =>
  Array.isArray(value) && value.length === 3 && value.every(isNum);
const text = (value, max) =>
  typeof value === "string" && value.trim().length > 0 &&
  new TextEncoder().encode(value.trim()).length <= max;

function eulerXYZMatrix(deg) {
  const [x, y, z] = deg.map((value) => (value * Math.PI) / 180);
  const c1 = Math.cos(x);
  const s1 = Math.sin(x);
  const c2 = Math.cos(y);
  const s2 = Math.sin(y);
  const c3 = Math.cos(z);
  const s3 = Math.sin(z);
  return [
    c2 * c3, -c2 * s3, s2,
    c1 * s3 + s1 * s2 * c3, c1 * c3 - s1 * s2 * s3, -s1 * c2,
    s1 * s3 - c1 * s2 * c3, s1 * c3 + c1 * s2 * s3, c1 * c2,
  ];
}

function halfExtents(primitive) {
  const scale = Array.isArray(primitive.scale) ? primitive.scale : [1, 1, 1];
  const [sx, sy, sz] = scale;
  let baseHalf;
  switch (primitive.kind) {
    case "roundedBox":
      baseHalf = [primitive.size[0] / 2, primitive.size[1] / 2, primitive.size[2] / 2];
      break;
    case "cylinder": {
      const maxR = Math.max(
        primitive.radius,
        isNum(primitive.radiusTop) ? primitive.radiusTop : primitive.radius,
      );
      baseHalf = [maxR, primitive.height / 2, maxR];
      break;
    }
    case "sphere":
      baseHalf = [primitive.radius, primitive.radius, primitive.radius];
      break;
    case "torus": {
      const outer = primitive.radius + primitive.tube;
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
    default:
      return null;
  }
  return [
    baseHalf[0] * Math.abs(sx),
    baseHalf[1] * Math.abs(sy),
    baseHalf[2] * Math.abs(sz),
  ];
}

function primitiveBounds(primitive) {
  const half = halfExtents(primitive);
  if (!half) return null;
  const m = eulerXYZMatrix(primitive.rotation ?? [0, 0, 0]).map(Math.abs);
  const ex = m[0] * half[0] + m[1] * half[1] + m[2] * half[2];
  const ey = m[3] * half[0] + m[4] * half[1] + m[5] * half[2];
  const ez = m[6] * half[0] + m[7] * half[1] + m[8] * half[2];
  const [px, py, pz] = primitive.position;
  return {
    min: [px - ex, py - ey, pz - ez],
    max: [px + ex, py + ey, pz + ez],
  };
}

function normalizePrimitive(input, issues, at) {
  if (!input || typeof input !== "object" || !KINDS.has(input.kind)) {
    issues.push(`${at}: 不支持的图元`);
    return null;
  }
  if (!isVec3(input.position)) {
    issues.push(`${at}.position: 必须是三个有限数字`);
    return null;
  }
  if (input.rotation !== undefined && !isVec3(input.rotation)) {
    issues.push(`${at}.rotation: 必须是三个有限数字`);
    return null;
  }
  if (
    input.scale !== undefined &&
    (!isVec3(input.scale) || input.scale.some((value) => value < 0.05 || value > 6))
  ) {
    issues.push(`${at}.scale: 必须是三个 [0.05, 6] 的数字`);
    return null;
  }
  if (input.material !== undefined && !MATERIALS.has(input.material)) {
    issues.push(`${at}.material: 不支持的材质类型`);
    return null;
  }
  if (typeof input.color !== "string" || !HEX.test(input.color)) {
    issues.push(`${at}.color: 必须是 #RRGGBB`);
    return null;
  }
  const color = input.color.toUpperCase();
  const rotation = input.rotation
    ? input.rotation.map((value) => Math.max(-720, Math.min(720, value)))
    : undefined;
  const scale = input.scale ? [...input.scale] : undefined;
  const material = input.material;
  const base = {
    kind: input.kind,
    position: input.position.map((value) => Math.max(-8, Math.min(8, value))),
    color,
    ...(rotation ? { rotation } : {}),
    ...(scale ? { scale } : {}),
    ...(material ? { material } : {}),
  };

  if (input.kind === "roundedBox") {
    if (
      !isVec3(input.size) ||
      input.size.some((value) => !(value > 0 && value <= 8))
    ) {
      issues.push(`${at}.size: 必须是三个 (0, 8] 的数字`);
      return null;
    }
    return {
      ...base,
      size: input.size,
      ...(isNum(input.radius) && input.radius >= 0 && input.radius <= 1
        ? { radius: input.radius }
        : {}),
    };
  }
  if (input.kind === "cylinder") {
    if (!isNum(input.radius) || input.radius <= 0 || input.radius > 4 ||
        !isNum(input.height) || input.height <= 0 || input.height > 8) {
      issues.push(`${at}: 圆柱尺寸越界`);
      return null;
    }
    if (
      input.radiusTop !== undefined &&
      (!isNum(input.radiusTop) || input.radiusTop < 0 || input.radiusTop > 4)
    ) {
      issues.push(`${at}.radiusTop: 顶部半径越界`);
      return null;
    }
    return {
      ...base,
      radius: input.radius,
      ...(isNum(input.radiusTop) ? { radiusTop: input.radiusTop } : {}),
      height: input.height,
      ...(Number.isInteger(input.radialSegments) &&
      input.radialSegments >= 3 && input.radialSegments <= 64
        ? { radialSegments: input.radialSegments }
        : {}),
    };
  }
  if (input.kind === "sphere") {
    if (!isNum(input.radius) || input.radius <= 0 || input.radius > 4) {
      issues.push(`${at}.radius: 球体半径越界`);
      return null;
    }
    return {
      ...base,
      radius: input.radius,
      ...(Number.isInteger(input.segments) && input.segments >= 4 && input.segments <= 64
        ? { segments: input.segments }
        : {}),
    };
  }
  if (input.kind === "torus") {
    if (!isNum(input.radius) || input.radius <= 0 || input.radius > 4 ||
        !isNum(input.tube) || input.tube <= 0 || input.tube > 1) {
      issues.push(`${at}: 圆环尺寸越界`);
      return null;
    }
    return {
      ...base,
      radius: input.radius,
      tube: input.tube,
      ...(isNum(input.arc) && input.arc > 0 && input.arc <= Math.PI * 2
        ? { arc: input.arc }
        : {}),
    };
  }
  if (!isNum(input.radius) || input.radius <= 0 || input.radius > 2 ||
      !isNum(input.length) || input.length <= 0 || input.length > 6) {
    issues.push(`${at}: 胶囊尺寸越界`);
    return null;
  }
  return { ...base, radius: input.radius, length: input.length };
}

/**
 * 白名单校验并归一化 PartSpec。AI 输出、JSON 粘贴和场景保存都走这里。
 * @returns {{ok:true, spec:object} | {ok:false, issues:string[]}}
 */
export function validatePartSpec(input, { forceId } = {}) {
  const issues = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, issues: ["PartSpec 必须是对象"] };
  }
  if (!text(input.name, 40)) issues.push("name 必须为 1..40 字符");
  if (!text(input.category, 20)) issues.push("category 必须为 1..20 字符");
  if (!LAYERS.has(input.layer)) issues.push("layer 必须为 terrain/rug/furniture/prop");
  if (!TIERS.has(input.heightTier)) issues.push("heightTier 无效");
  if (!Array.isArray(input.footprint) || !FOOTPRINTS.has(input.footprint.join(","))) {
    issues.push("footprint 仅支持 [1,1]、[2,1]、[2,2]");
  }
  if (!Array.isArray(input.primitives) || input.primitives.length === 0) {
    issues.push("至少需要一个图元");
  } else if (input.primitives.length > MAX_PRIMITIVES) {
    issues.push(`图元数量不能超过 ${MAX_PRIMITIVES}`);
  }
  if (input.layer === "rug" && input.heightTier !== "flat") {
    issues.push("地毯必须使用 flat 高度档");
  }
  if (input.layer === "terrain") {
    if (input.heightTier !== "terrain") {
      issues.push("地形方块必须使用 terrain 高度档");
    }
    if (!TERRAIN_KINDS.has(input.terrainKind)) {
      issues.push("地形方块必须声明 terrainKind");
    }
    if (Array.isArray(input.footprint) &&
        (input.footprint[0] !== 1 || input.footprint[1] !== 1)) {
      issues.push("地形方块只支持 [1,1] 占地");
    }
  } else {
    if (input.heightTier === "terrain") {
      issues.push("只有地形方块可以使用 terrain 高度档");
    }
    if (input.terrainKind !== undefined) {
      issues.push("只有地形方块可以声明 terrainKind");
    }
  }
  if (input.connectGroup !== undefined && !text(input.connectGroup, 40)) {
    issues.push("connectGroup 必须为 1..40 字符");
  }
  if (input.envs !== undefined) {
    if (!Array.isArray(input.envs) || input.envs.length === 0 || input.envs.length > 5 ||
        input.envs.some((env) => !ENVS.has(env))) {
      issues.push("envs 必须是 1..5 个有效场景");
    }
  }
  if (input.interactiveType !== undefined) {
    if (!INTERACTIONS.has(input.interactiveType)) {
      issues.push("interactiveType 只能是 toggle/bounce");
    }
    if (input.layer !== "prop") {
      issues.push("只有摆件可以声明 interactiveType");
    }
  }
  if (input.behavior !== undefined) {
    if (!BEHAVIORS.has(input.behavior)) {
      issues.push("behavior 无效");
    }
    if (input.layer !== "prop") {
      issues.push("只有摆件可以声明 behavior");
    }
  }
  if (input.layer !== "furniture" && input.surfaceHeight !== undefined) {
    issues.push("只有家具可以声明 surfaceHeight");
  }
  if (input.surfaceHeight !== undefined &&
      (!isNum(input.surfaceHeight) || input.surfaceHeight < 0 || input.surfaceHeight > HEIGHT_TIER_MAX.high)) {
    issues.push("surfaceHeight 越界");
  }

  const mount = input.mount ?? "floor";
  if (!MOUNTS.has(mount)) issues.push("mount 只能是 floor 或 wall");
  if (mount === "wall") {
    if (input.layer !== "prop") issues.push("墙面挂件必须是 prop 层");
    if (!isNum(input.wallHeight) || input.wallHeight < 0 || input.wallHeight > WALL_MAX_HEIGHT) {
      issues.push("墙面挂件必须提供 0..4.2 的 wallHeight");
    }
    if (input.surfaceHeight !== undefined || input.surfaces !== undefined) {
      issues.push("墙面挂件不能声明台面");
    }
  } else if (input.wallHeight !== undefined) {
    issues.push("只有墙面挂件可以声明 wallHeight");
  }

  let normalizedSurfaces = null;
  if (input.surfaces !== undefined) {
    if (input.layer !== "furniture") {
      issues.push("只有家具可以声明 surfaces");
    } else if (!Array.isArray(input.surfaces) || input.surfaces.length === 0 || input.surfaces.length > 10) {
      issues.push("surfaces 必须是 1..10 个台面");
    } else {
      normalizedSurfaces = [];
      const ids = new Set();
      input.surfaces.forEach((surface, index) => {
        if (!surface || typeof surface !== "object") {
          issues.push(`surfaces[${index}] 必须是对象`);
          return;
        }
        if (typeof surface.id !== "string" || !SURFACE_ID.test(surface.id)) {
          issues.push(`surfaces[${index}].id 无效`);
          return;
        }
        if (ids.has(surface.id)) {
          issues.push(`surfaces[${index}].id 重复`);
          return;
        }
        ids.add(surface.id);
        if (!text(surface.label, 20)) {
          issues.push(`surfaces[${index}].label 无效`);
          return;
        }
        if (!isNum(surface.height) || surface.height < 0 || surface.height > HEIGHT_TIER_MAX.high) {
          issues.push(`surfaces[${index}].height 越界`);
          return;
        }
        normalizedSurfaces.push({
          id: surface.id,
          label: surface.label.trim().slice(0, 20),
          height: surface.height,
        });
      });
    }
  }
  if (issues.length > 0) return { ok: false, issues };

  const primitives = [];
  input.primitives.forEach((primitive, index) => {
    const normalized = normalizePrimitive(primitive, issues, `primitives[${index}]`);
    if (normalized) primitives.push(normalized);
  });
  if (issues.length > 0) return { ok: false, issues };

  const [width, depth] = input.footprint;
  const tierMax = HEIGHT_TIER_MAX[input.heightTier];
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  primitives.forEach((primitive, index) => {
    const bounds = primitiveBounds(primitive);
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], bounds.min[axis]);
      max[axis] = Math.max(max[axis], bounds.max[axis]);
    }
    const halfW = width / 2;
    const halfD = depth / 2;
    if (bounds.min[0] < -halfW - EPS || bounds.max[0] > halfW + EPS) {
      issues.push(`primitives[${index}]: x 超出 footprint`);
    }
    if (bounds.min[2] < -halfD - EPS || bounds.max[2] > halfD + EPS) {
      issues.push(`primitives[${index}]: z 超出 footprint`);
    }
    if (bounds.min[1] < -EPS) {
      issues.push(`primitives[${index}]: y 低于 0`);
    }
    if (bounds.max[1] > tierMax + EPS) {
      issues.push(`primitives[${index}]: 高度超过 ${input.heightTier} 上限 ${tierMax}`);
    }
  });
  if (input.layer === "rug" && max[1] > RUG_HEIGHT + 0.04 + EPS) {
    issues.push("地毯厚度超过贴地范围");
  }
  if (input.surfaceHeight !== undefined && input.surfaceHeight > max[1] + EPS) {
    issues.push("surfaceHeight 高于部件实际高度");
  }
  if (normalizedSurfaces) {
    normalizedSurfaces.forEach((surface, index) => {
      if (surface.height > max[1] + EPS) {
        issues.push(`surfaces[${index}].height 高于部件实际高度`);
      }
    });
  }
  if (mount === "wall" && isNum(input.wallHeight) && input.wallHeight + max[1] > WALL_MAX_HEIGHT + EPS) {
    issues.push("墙面挂件顶部超过可安装高度");
  }
  if (issues.length > 0) return { ok: false, issues };

  let id = forceId && PART_ID.test(forceId) ? forceId : null;
  if (!id) {
    id = PART_ID.test(input.id ?? "") ? input.id : null;
  }
  if (!id) id = `part-${crypto.randomUUID().slice(0, 8)}`;

  const spec = {
    id,
    name: input.name.trim().slice(0, 40),
    category: input.category.trim().slice(0, 20),
    layer: input.layer,
    footprint: [width, depth],
    heightTier: input.heightTier,
    primitives,
    ...(input.surfaceHeight !== undefined ? { surfaceHeight: input.surfaceHeight } : {}),
    ...(normalizedSurfaces ? { surfaces: normalizedSurfaces } : {}),
    ...(typeof input.connectGroup === "string" && input.connectGroup.trim()
      ? { connectGroup: input.connectGroup.trim().slice(0, 40) }
      : {}),
    ...(Array.isArray(input.envs) && input.envs.length > 0
      ? { envs: [...new Set(input.envs.filter((env) => ENVS.has(env)))] }
      : {}),
    ...(input.terrainKind !== undefined ? { terrainKind: input.terrainKind } : {}),
    ...(input.interactiveType !== undefined
      ? { interactiveType: input.interactiveType }
      : {}),
    ...(input.behavior !== undefined ? { behavior: input.behavior } : {}),
    ...(mount === "wall"
      ? { mount: "wall", wallHeight: input.wallHeight }
      : input.mount === "floor"
        ? { mount: "floor" }
        : {}),
    ...(input.source === "parametric" || input.source === "preset"
      ? { source: input.source }
      : {}),
    ...(typeof input.prompt === "string" && input.prompt.trim()
      ? { prompt: input.prompt.trim().slice(0, 300) }
      : {}),
    ...(typeof input.createdAt === "string" && input.createdAt.length <= 40
      ? { createdAt: input.createdAt }
      : {}),
  };
  return { ok: true, spec };
}

export function rotatedFootprint(spec, rotation) {
  return rotation === 90 || rotation === 270
    ? [spec.footprint[1], spec.footprint[0]]
    : [spec.footprint[0], spec.footprint[1]];
}

export function physicalFootprint(spec, rotation) {
  const [nomW, nomD] = spec.footprint;
  if (
    spec.layer === "terrain" ||
    spec.layer === "rug" ||
    !Array.isArray(spec.primitives) ||
    spec.primitives.length === 0
  ) {
    return rotation === 90 || rotation === 270 ? [nomD, nomW] : [nomW, nomD];
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const primitive of spec.primitives) {
    const bounds = primitiveBounds(primitive);
    if (!bounds) continue;
    minX = Math.min(minX, bounds.min[0]);
    maxX = Math.max(maxX, bounds.max[0]);
    minZ = Math.min(minZ, bounds.min[2]);
    maxZ = Math.max(maxZ, bounds.max[2]);
  }
  const halfW = Number.isFinite(minX)
    ? Math.max(Math.abs(minX), Math.abs(maxX))
    : nomW / 2;
  const halfD = Number.isFinite(minZ)
    ? Math.max(Math.abs(minZ), Math.abs(maxZ))
    : nomD / 2;
  const w = Number(Math.max(0.18, Math.min(nomW, halfW * 2 + 0.02)).toFixed(2));
  const d = Number(Math.max(0.18, Math.min(nomD, halfD * 2 + 0.02)).toFixed(2));
  return rotation === 90 || rotation === 270 ? [d, w] : [w, d];
}

export function itemPhysicalRect(spec, x, z, rotation) {
  const [nomW, nomD] = rotatedFootprint(spec, rotation);
  const [physW, physD] = physicalFootprint(spec, rotation);
  const cx = x + nomW / 2;
  const cz = z + nomD / 2;
  return {
    x: cx - physW / 2,
    z: cz - physD / 2,
    w: physW,
    d: physD,
  };
}

function specHeight(spec) {
  let top = 0;
  for (const primitive of spec.primitives) {
    const bounds = primitiveBounds(primitive);
    if (bounds) top = Math.max(top, bounds.max[1]);
  }
  return top;
}

function rectsOverlap(a, b, pad = 0.001) {
  return (
    a.x < b.x + b.w - pad &&
    a.x + a.w > b.x + pad &&
    a.z < b.z + b.d - pad &&
    a.z + a.d > b.z + pad
  );
}

function terrainTopHeight(terrain, x, z) {
  const cell = terrain.find((entry) => entry.x === x && entry.z === z);
  return cell ? cell.blocks.length * TERRAIN_HEIGHT : 0;
}

function terrainBaseForRect(rect, terrain) {
  if (terrain.length === 0) {
    return { baseY: 0, uniform: true, water: false };
  }
  const startX = Math.max(0, Math.floor(rect.x + 0.0001));
  const endX = Math.min(
    GRID_SIZE - 1,
    Math.ceil(rect.x + rect.w - 0.0001) - 1,
  );
  const startZ = Math.max(0, Math.floor(rect.z + 0.0001));
  const endZ = Math.min(
    GRID_SIZE - 1,
    Math.ceil(rect.z + rect.d - 0.0001) - 1,
  );
  let baseY = 0;
  let uniform = true;
  let water = false;
  let cells = 0;
  for (let gx = startX; gx <= endX; gx += 1) {
    for (let gz = startZ; gz <= endZ; gz += 1) {
      const cell = terrain.find((entry) => entry.x === gx && entry.z === gz);
      const top = cell ? cell.blocks.length * TERRAIN_HEIGHT : 0;
      if (cells === 0) baseY = top;
      else if (Math.abs(top - baseY) > 0.001) uniform = false;
      if (cell?.blocks[cell.blocks.length - 1]?.terrainKind === "water") {
        water = true;
      }
      cells += 1;
    }
  }
  return { baseY, uniform, water };
}

function wallLineBaseY(axis, line, start, length, terrain) {
  const heights = [];
  if (axis === "x") {
    for (const gz of [line - 1, line]) {
      if (gz < 0 || gz >= GRID_SIZE) continue;
      for (let gx = Math.floor(start); gx < Math.ceil(start + length); gx += 1) {
        if (gx < 0 || gx >= GRID_SIZE) continue;
        heights.push(terrainTopHeight(terrain, gx, gz));
      }
    }
  } else {
    for (const gx of [line - 1, line]) {
      if (gx < 0 || gx >= GRID_SIZE) continue;
      for (let gz = Math.floor(start); gz < Math.ceil(start + length); gz += 1) {
        if (gz < 0 || gz >= GRID_SIZE) continue;
        heights.push(terrainTopHeight(terrain, gx, gz));
      }
    }
  }
  return heights.length ? Math.max(...heights) : 0;
}

function segmentCoverage(axis, line, start, length, walls, terrain) {
  const segments = walls
    .filter(
      (segment) =>
        segment.axis === axis &&
        segment.line === line &&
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
    return { covered: false, baseY: 0, topY: 0 };
  }
  const bases = segments.map((segment) =>
    wallLineBaseY(segment.axis, segment.line, segment.start, 1, terrain),
  );
  return {
    covered,
    baseY: Math.max(...bases),
    topY: Math.min(...bases) + WALL_SEGMENT_HEIGHT,
  };
}

/** 校验并归一化整份场景布局；支持 0.1m 浮点坐标与墙面挂件。 */
export function validateLayout(input) {
  const issues = [];
  if (!input || typeof input !== "object") {
    return { ok: false, issues: ["layout 必须是对象"] };
  }
  if (input.version !== 1) issues.push("layout.version 必须为 1");
  if (!ENVS.has(input.envId)) {
    issues.push("envId 必须为 room/station/grassland");
  }
  if (!Array.isArray(input.items)) {
    return { ok: false, issues: [...issues, "items 必须是数组"] };
  }
  if (input.items.length > MAX_ITEMS) issues.push(`部件数量不能超过 ${MAX_ITEMS}`);
  if (input.wallItems !== undefined && !Array.isArray(input.wallItems)) {
    issues.push("wallItems 必须是数组");
  }
  if (Array.isArray(input.wallItems) && input.wallItems.length > MAX_WALL_ITEMS) {
    issues.push(`墙面挂件数量不能超过 ${MAX_WALL_ITEMS}`);
  }
  if (input.terrain !== undefined && !Array.isArray(input.terrain)) {
    issues.push("terrain 必须是数组");
  }
  if (Array.isArray(input.terrain) && input.terrain.length > MAX_TERRAIN_CELLS) {
    issues.push(`地形格数量不能超过 ${MAX_TERRAIN_CELLS}`);
  }
  if (input.walls !== undefined && !Array.isArray(input.walls)) {
    issues.push("walls 必须是数组");
  }
  if (Array.isArray(input.walls) && input.walls.length > MAX_WALL_SEGMENTS) {
    issues.push(`墙段数量不能超过 ${MAX_WALL_SEGMENTS}`);
  }

  const normalized = [];
  const floorRects = new Map();
  input.items.forEach((item, index) => {
    if (!item || typeof item !== "object") {
      issues.push(`items[${index}] 必须是对象`);
      return;
    }
    if (typeof item.instanceId !== "string" || !item.instanceId || item.instanceId.length > 80) {
      issues.push(`items[${index}].instanceId 无效`);
      return;
    }
    if (!isNum(item.x) || !isNum(item.z)) {
      issues.push(`items[${index}] 坐标必须是有限数字`);
      return;
    }
    if (![0, 90, 180, 270].includes(item.rotation)) {
      issues.push(`items[${index}].rotation 无效`);
      return;
    }
    if (item.supportId !== undefined && !text(item.supportId, 40)) {
      issues.push(`items[${index}].supportId 无效`);
      return;
    }
    const checked = validatePartSpec(item.spec, { forceId: item.spec?.id });
    if (!checked.ok) {
      issues.push(...checked.issues.map((issue) => `items[${index}].spec.${issue}`));
      return;
    }
    if (checked.spec.mount === "wall") {
      issues.push(`items[${index}] 墙面挂件必须放入 wallItems`);
      return;
    }
    if (checked.spec.layer === "terrain") {
      issues.push(`items[${index}] 地形方块必须放入 terrain`);
      return;
    }
    const rect = itemPhysicalRect(checked.spec, item.x, item.z, item.rotation);
    if (
      rect.x < -EPS ||
      rect.z < -EPS ||
      rect.x + rect.w > GRID_SIZE + EPS ||
      rect.z + rect.d > GRID_SIZE + EPS
    ) {
      issues.push(`items[${index}] 超出房间范围`);
      return;
    }
    const layer = checked.spec.layer;
    const existing = floorRects.get(layer) ?? [];
    if (existing.some((entry) => rectsOverlap(rect, entry.rect))) {
      issues.push(`items[${index}] 与同层部件重叠`);
      return;
    }
    existing.push({ rect, index });
    floorRects.set(layer, existing);
    normalized.push({
      instanceId: item.instanceId,
      spec: checked.spec,
      x: item.x,
      z: item.z,
      rotation: item.rotation,
      ...(item.supportId ? { supportId: item.supportId } : {}),
    });
  });

  const normalizedTerrain = [];
  const terrainKeys = new Set();
  (Array.isArray(input.terrain) ? input.terrain : []).forEach((cell, index) => {
    if (!cell || typeof cell !== "object") {
      issues.push(`terrain[${index}] 必须是对象`);
      return;
    }
    if (
      !Number.isInteger(cell.x) ||
      !Number.isInteger(cell.z) ||
      cell.x < 0 ||
      cell.x >= GRID_SIZE ||
      cell.z < 0 ||
      cell.z >= GRID_SIZE
    ) {
      issues.push(`terrain[${index}] 坐标必须是 0..${GRID_SIZE - 1} 的整数`);
      return;
    }
    const key = `${cell.x},${cell.z}`;
    if (terrainKeys.has(key)) {
      issues.push(`terrain[${index}] 有重复格子`);
      return;
    }
    if (!Array.isArray(cell.blocks) || cell.blocks.length === 0 ||
        cell.blocks.length > MAX_TERRAIN_STACK) {
      issues.push(`terrain[${index}].blocks 必须是 1..${MAX_TERRAIN_STACK} 块`);
      return;
    }
    const blocks = [];
    for (let blockIndex = 0; blockIndex < cell.blocks.length; blockIndex += 1) {
      const checked = validatePartSpec(cell.blocks[blockIndex], {
        forceId: cell.blocks[blockIndex]?.id,
      });
      if (!checked.ok) {
        issues.push(
          ...checked.issues.map(
            (issue) => `terrain[${index}].blocks[${blockIndex}].${issue}`,
          ),
        );
        return;
      }
      if (checked.spec.layer !== "terrain") {
        issues.push(`terrain[${index}].blocks[${blockIndex}] 必须是地形方块`);
        return;
      }
      blocks.push(checked.spec);
    }
    terrainKeys.add(key);
    normalizedTerrain.push({ x: cell.x, z: cell.z, blocks });
  });

  normalized.forEach((item, index) => {
    const terrainBase = terrainBaseForRect(
      itemPhysicalRect(item.spec, item.x, item.z, item.rotation),
      normalizedTerrain,
    );
    if (terrainBase.water) {
      issues.push(`items[${index}] 落在水面上，不能直接摆放`);
    } else if (!terrainBase.uniform) {
      issues.push(`items[${index}] 跨越了高低不同的地形`);
    }
  });

  const normalizedSegments = [];
  const segmentKeys = new Set();
  (Array.isArray(input.walls) ? input.walls : []).forEach((wall, index) => {
    if (!wall || typeof wall !== "object") {
      issues.push(`walls[${index}] 必须是对象`);
      return;
    }
    if (typeof wall.instanceId !== "string" || !wall.instanceId || wall.instanceId.length > 80) {
      issues.push(`walls[${index}].instanceId 无效`);
      return;
    }
    if (!WALL_AXES.has(wall.axis)) {
      issues.push(`walls[${index}].axis 无效`);
      return;
    }
    if (
      !Number.isInteger(wall.line) ||
      wall.line < 0 ||
      wall.line > GRID_SIZE ||
      !Number.isInteger(wall.start) ||
      wall.start < 0 ||
      wall.start > GRID_SIZE - 1
    ) {
      issues.push(`walls[${index}] 位置越界`);
      return;
    }
    const key = `${wall.axis}:${wall.line}:${wall.start}`;
    if (segmentKeys.has(key)) {
      issues.push(`walls[${index}] 与已有墙段重叠`);
      return;
    }
    if (!text(wall.styleId, 40) || typeof wall.color !== "string" ||
        !HEX.test(wall.color) || typeof wall.trimColor !== "string" ||
        !HEX.test(wall.trimColor)) {
      issues.push(`walls[${index}] 样式无效`);
      return;
    }
    segmentKeys.add(key);
    normalizedSegments.push({
      instanceId: wall.instanceId,
      axis: wall.axis,
      line: wall.line,
      start: wall.start,
      styleId: wall.styleId.trim().slice(0, 40),
      color: wall.color.toUpperCase(),
      trimColor: wall.trimColor.toUpperCase(),
    });
  });

  const normalizedWallItems = [];
  const wallRects = new Map();
  (Array.isArray(input.wallItems) ? input.wallItems : []).forEach((item, index) => {
    if (!item || typeof item !== "object") {
      issues.push(`wallItems[${index}] 必须是对象`);
      return;
    }
    if (typeof item.instanceId !== "string" || !item.instanceId || item.instanceId.length > 80) {
      issues.push(`wallItems[${index}].instanceId 无效`);
      return;
    }
    if (!isNum(item.x) || item.x < 0 || item.x > GRID_SIZE) {
      issues.push(`wallItems[${index}].x 必须是 0..${GRID_SIZE} 的有限数字`);
      return;
    }
    const checked = validatePartSpec(item.spec, { forceId: item.spec?.id });
    if (!checked.ok) {
      issues.push(...checked.issues.map((issue) => `wallItems[${index}].spec.${issue}`));
      return;
    }
    if (checked.spec.mount !== "wall") {
      issues.push(`wallItems[${index}] 必须是墙面挂件`);
      return;
    }
    const width = checked.spec.footprint[0];
    const height = specHeight(checked.spec);
    const bottom = checked.spec.wallHeight;
    if (!isNum(bottom)) {
      issues.push(`wallItems[${index}].spec.wallHeight 无效`);
      return;
    }
    if (item.x + width > GRID_SIZE + EPS) {
      issues.push(`wallItems[${index}] 超出墙面范围`);
      return;
    }

    const envMount = item.side !== undefined;
    const segmentMount =
      item.axis !== undefined ||
      item.line !== undefined ||
      item.face !== undefined;
    if (envMount === segmentMount) {
      issues.push(`wallItems[${index}] 必须且只能指定 side 或 axis/line/face`);
      return;
    }

    let mountKey;
    let heightLimit = WALL_MAX_HEIGHT;
    if (envMount) {
      if (item.side !== "back" && item.side !== "left") {
        issues.push(`wallItems[${index}].side 无效`);
        return;
      }
      mountKey = `env:${item.side}`;
    } else {
      if (
        !WALL_AXES.has(item.axis) ||
        !WALL_FACES.has(item.face) ||
        !Number.isInteger(item.line) ||
        item.line < 0 ||
        item.line > GRID_SIZE
      ) {
        issues.push(`wallItems[${index}] 自由墙体安装目标无效`);
        return;
      }
      const coverage = segmentCoverage(
        item.axis,
        item.line,
        item.x,
        width,
        normalizedSegments,
        normalizedTerrain,
      );
      if (!coverage.covered) {
        issues.push(`wallItems[${index}] 下方没有连续墙段`);
        return;
      }
      heightLimit = coverage.topY - coverage.baseY;
      mountKey = `seg:${item.axis}:${item.line}:${item.face}`;
    }

    if (
      bottom < -EPS ||
      bottom + height > heightLimit + EPS
    ) {
      issues.push(`wallItems[${index}] 超出墙面高度`);
      return;
    }
    const rect = { x: item.x, z: bottom, w: width, d: height };
    const existing = wallRects.get(mountKey) ?? [];
    if (existing.some((entry) => rectsOverlap(rect, entry.rect, 0.002))) {
      issues.push(`wallItems[${index}] 与同面墙面挂件重叠`);
      return;
    }
    existing.push({ rect, index });
    wallRects.set(mountKey, existing);
    normalizedWallItems.push({
      instanceId: item.instanceId,
      spec: checked.spec,
      x: item.x,
      ...(envMount
        ? { side: item.side }
        : { axis: item.axis, line: item.line, face: item.face }),
    });
  });

  if (issues.length > 0) return { ok: false, issues };
  return {
    ok: true,
    layout: {
      version: 1,
      envId: input.envId,
      items: normalized,
      ...(normalizedWallItems.length > 0
        ? { wallItems: normalizedWallItems }
        : {}),
      ...(normalizedTerrain.length > 0 ? { terrain: normalizedTerrain } : {}),
      ...(normalizedSegments.length > 0 ? { walls: normalizedSegments } : {}),
    },
  };
}

export function validatePrompt(input) {
  if (typeof input !== "string") return { ok: false };
  const value = input.trim();
  if (!value || new TextEncoder().encode(value).length > 300) return { ok: false };
  return { ok: true, value };
}

export function normalizeTitle(input) {
  if (typeof input !== "string") return null;
  const value = input.trim();
  if (!value || new TextEncoder().encode(value).length > 60) return null;
  return value;
}
