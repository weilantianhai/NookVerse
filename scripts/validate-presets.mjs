#!/usr/bin/env node
// 预设 PartSpec 边界校验：所有图元必须收在 footprint 与 heightTier 内。
// 与 src/types/scene.ts 的规则保持一致；脚本刻意零依赖，兼容 Node 22/24。
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import process from "node:process";

const PRESET_DIR = join(process.cwd(), "src", "data", "presets");
const HEIGHT_TIER_MAX = {
  flat: 0.06,
  terrain: 0.5,
  low: 0.5,
  medium: 1.0,
  high: 1.8,
};
const RUG_HEIGHT = 0.06;
const WALL_MAX_HEIGHT = 4.2;
const EPS = 1e-4;
const HEX = /^#[0-9a-fA-F]{6}$/;
const FOOTPRINTS = new Set(["1,1", "2,1", "2,2"]);
const LAYERS = new Set(["terrain", "rug", "furniture", "prop"]);
const TIERS = new Set(Object.keys(HEIGHT_TIER_MAX));
const KINDS = new Set(["roundedBox", "cylinder", "sphere", "torus", "capsule"]);
const MATERIALS = new Set(["matte", "wood", "fabric", "ceramic", "foliage", "water", "stone"]);
const MOUNTS = new Set(["floor", "wall"]);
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

function eulerXYZMatrix(deg) {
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

function halfExtents(primitive) {
  const scale = Array.isArray(primitive.scale) ? primitive.scale : [1, 1, 1];
  const [sx, sy, sz] = scale;
  let baseHalf;
  switch (primitive.kind) {
    case "roundedBox":
      baseHalf = primitive.size.map((v) => v / 2);
      break;
    case "cylinder": {
      const maxR = Math.max(
        primitive.radius,
        isFiniteNumber(primitive.radiusTop) ? primitive.radiusTop : primitive.radius,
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

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function isVec3(value) {
  return Array.isArray(value) && value.length === 3 && value.every(isFiniteNumber);
}

function validatePrimitive(primitive, at, fail) {
  if (!primitive || typeof primitive !== "object") {
    fail(at, "必须是对象");
    return;
  }
  if (!KINDS.has(primitive.kind)) {
    fail(`${at}.kind`, `不支持的图元 ${String(primitive.kind)}`);
    return;
  }
  if (!isVec3(primitive.position)) fail(`${at}.position`, "必须是三个有限数字");
  if (primitive.rotation !== undefined && !isVec3(primitive.rotation)) {
    fail(`${at}.rotation`, "必须是三个有限数字");
  }
  if (
    primitive.scale !== undefined &&
    (!isVec3(primitive.scale) || primitive.scale.some((v) => v < 0.05 || v > 6))
  ) {
    fail(`${at}.scale`, "必须是三个 [0.05, 6] 的数字");
  }
  if (primitive.material !== undefined && !MATERIALS.has(primitive.material)) {
    fail(`${at}.material`, `不支持的材质 ${String(primitive.material)}`);
  }
  if (typeof primitive.color !== "string" || !HEX.test(primitive.color)) {
    fail(`${at}.color`, "必须是 #RRGGBB");
  }
  const positive = (key, value) => {
    if (!isFiniteNumber(value) || value <= 0) fail(`${at}.${key}`, "必须为正数");
  };
  if (primitive.kind === "roundedBox") {
    if (!isVec3(primitive.size)) fail(`${at}.size`, "必须是三个正数");
    else primitive.size.forEach((v, i) => {
      if (!(v > 0)) fail(`${at}.size[${i}]`, "必须为正数");
    });
  }
  if (primitive.kind === "cylinder") {
    positive("radius", primitive.radius);
    if (
      primitive.radiusTop !== undefined &&
      (!isFiniteNumber(primitive.radiusTop) || primitive.radiusTop < 0)
    ) {
      fail(`${at}.radiusTop`, "必须为非负数");
    }
    positive("height", primitive.height);
  }
  if (primitive.kind === "sphere") positive("radius", primitive.radius);
  if (primitive.kind === "torus") {
    positive("radius", primitive.radius);
    positive("tube", primitive.tube);
  }
  if (primitive.kind === "capsule") {
    positive("radius", primitive.radius);
    positive("length", primitive.length);
  }
}

function validatePart(spec, file, fail) {
  const where = (path) => `${file} :: ${spec?.id ?? "?"} ${path}`;
  if (!spec || typeof spec !== "object") {
    fail(where(""), "必须是对象");
    return;
  }
  if (typeof spec.id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{1,79}$/.test(spec.id)) {
    fail(where("id"), "id 仅允许字母、数字、-、_");
  }
  if (typeof spec.name !== "string" || !spec.name.trim()) fail(where("name"), "缺少名称");
  if (typeof spec.category !== "string" || !spec.category.trim()) {
    fail(where("category"), "缺少分类");
  }
  if (!LAYERS.has(spec.layer)) fail(where("layer"), `未知层级 ${String(spec.layer)}`);
  if (!TIERS.has(spec.heightTier)) {
    fail(where("heightTier"), `未知高度档 ${String(spec.heightTier)}`);
  }
  if (spec.layer === "terrain") {
    if (spec.heightTier !== "terrain") {
      fail(where("heightTier"), "地形方块必须使用 terrain 高度档");
    }
    if (!TERRAIN_KINDS.has(spec.terrainKind)) {
      fail(where("terrainKind"), "地形方块必须声明 grass/water/soil");
    }
  } else {
    if (spec.heightTier === "terrain") {
      fail(where("heightTier"), "只有地形方块可以使用 terrain 高度档");
    }
    if (spec.terrainKind !== undefined) {
      fail(where("terrainKind"), "只有地形方块可以声明 terrainKind");
    }
  }
  if (!Array.isArray(spec.footprint) || !FOOTPRINTS.has(spec.footprint.join(","))) {
    fail(where("footprint"), "仅支持 [1,1]、[2,1]、[2,2]");
    return;
  }
  if (spec.layer === "terrain" && (spec.footprint[0] !== 1 || spec.footprint[1] !== 1)) {
    fail(where("footprint"), "地形方块只支持 [1,1]");
  }
  if (spec.connectGroup !== undefined) {
    if (typeof spec.connectGroup !== "string" || !spec.connectGroup.trim() || spec.connectGroup.length > 40) {
      fail(where("connectGroup"), "必须为 1..40 字符");
    }
  }
  if (spec.envs !== undefined) {
    if (!Array.isArray(spec.envs) || spec.envs.length === 0 || spec.envs.length > 5) {
      fail(where("envs"), "必须为 1..5 个场景");
    } else {
      spec.envs.forEach((env, index) => {
        if (!ENVS.has(env)) fail(where(`envs[${index}]`), `未知场景 ${String(env)}`);
      });
    }
  }
  if (spec.interactiveType !== undefined) {
    if (!INTERACTIONS.has(spec.interactiveType)) {
      fail(where("interactiveType"), "只能是 toggle/bounce");
    }
    if (spec.layer !== "prop") {
      fail(where("interactiveType"), "只有摆件可以声明交互");
    }
  }
  if (spec.behavior !== undefined) {
    if (!BEHAVIORS.has(spec.behavior)) {
      fail(where("behavior"), "无效的生态 behavior 标识");
    }
    if (spec.layer !== "prop") {
      fail(where("behavior"), "只有摆件可以声明 behavior");
    }
  }
  if (!Array.isArray(spec.primitives) || spec.primitives.length === 0) {
    fail(where("primitives"), "至少需要一个图元");
    return;
  }
  if (spec.primitives.length > 48) {
    fail(where("primitives"), "图元数量超过 48");
  }
  if (spec.layer === "rug" && spec.heightTier !== "flat") {
    fail(where("heightTier"), "地毯必须为 flat");
  }
  if (spec.layer !== "furniture" && spec.surfaceHeight !== undefined) {
    fail(where("surfaceHeight"), "只有家具可以声明 surfaceHeight");
  }
  if (spec.surfaceHeight !== undefined) {
    if (!isFiniteNumber(spec.surfaceHeight) || spec.surfaceHeight < 0) {
      fail(where("surfaceHeight"), "必须为非负有限数字");
    }
  }
  if (spec.mount !== undefined && !MOUNTS.has(spec.mount)) {
    fail(where("mount"), "mount 只能是 floor 或 wall");
  }
  if (spec.surfaces !== undefined) {
    if (spec.layer !== "furniture") {
      fail(where("surfaces"), "只有家具可以声明 surfaces");
    } else if (!Array.isArray(spec.surfaces) || spec.surfaces.length === 0) {
      fail(where("surfaces"), "必须是非空数组");
    } else {
      const surfaceIds = new Set();
      spec.surfaces.forEach((surface, index) => {
        if (!surface || typeof surface !== "object") {
          fail(where(`surfaces[${index}]`), "必须是对象");
          return;
        }
        if (
          typeof surface.id !== "string" ||
          !/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(surface.id)
        ) {
          fail(where(`surfaces[${index}].id`), "id 无效");
        } else if (surfaceIds.has(surface.id)) {
          fail(where(`surfaces[${index}].id`), `台面 id 重复：${surface.id}`);
        } else {
          surfaceIds.add(surface.id);
        }
        if (typeof surface.label !== "string" || !surface.label.trim()) {
          fail(where(`surfaces[${index}].label`), "缺少名称");
        }
        if (!isFiniteNumber(surface.height) || surface.height < 0) {
          fail(where(`surfaces[${index}].height`), "必须为非负有限数字");
        }
      });
    }
  }
  if (spec.mount === "wall") {
    if (spec.layer !== "prop") {
      fail(where("layer"), "墙面挂件必须是 prop 层");
    }
    if (!isFiniteNumber(spec.wallHeight) || spec.wallHeight < 0) {
      fail(where("wallHeight"), "墙面挂件必须提供非负 wallHeight");
    }
    if (spec.surfaceHeight !== undefined || spec.surfaces !== undefined) {
      fail(where("mount"), "墙面挂件不能声明台面");
    }
  } else if (spec.wallHeight !== undefined) {
    fail(where("wallHeight"), "只有墙面挂件可以声明 wallHeight");
  }

  spec.primitives.forEach((primitive, index) =>
    validatePrimitive(primitive, where(`primitives[${index}]`), fail),
  );

  const [width, depth] = spec.footprint;
  const tierMax = HEIGHT_TIER_MAX[spec.heightTier];
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  spec.primitives.forEach((primitive, index) => {
    if (!primitive || !KINDS.has(primitive.kind) || !isVec3(primitive.position)) return;
    let bounds;
    try {
      bounds = primitiveBounds(primitive);
    } catch {
      fail(where(`primitives[${index}]`), "尺寸字段不完整，无法计算包围盒");
      return;
    }
    if (!bounds) return;
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], bounds.min[axis]);
      max[axis] = Math.max(max[axis], bounds.max[axis]);
    }
    const halfW = width / 2;
    const halfD = depth / 2;
    if (bounds.min[0] < -halfW - EPS || bounds.max[0] > halfW + EPS) {
      fail(where(`primitives[${index}]`), `x 超出 footprint：${bounds.min[0].toFixed(3)}..${bounds.max[0].toFixed(3)}，允许 ±${halfW}`);
    }
    if (bounds.min[2] < -halfD - EPS || bounds.max[2] > halfD + EPS) {
      fail(where(`primitives[${index}]`), `z 超出 footprint：${bounds.min[2].toFixed(3)}..${bounds.max[2].toFixed(3)}，允许 ±${halfD}`);
    }
    if (bounds.min[1] < -EPS) {
      fail(where(`primitives[${index}]`), `y 低于 0：${bounds.min[1].toFixed(3)}`);
    }
    if (bounds.max[1] > tierMax + EPS) {
      fail(where(`primitives[${index}]`), `y 超过 ${spec.heightTier} 上限 ${tierMax}：${bounds.max[1].toFixed(3)}`);
    }
  });
  if (spec.layer === "rug" && Number.isFinite(max[1]) && max[1] > RUG_HEIGHT + 0.04 + EPS) {
    fail(where("primitives"), `地毯厚度 ${max[1].toFixed(3)} 超过贴地范围`);
  }
  if (
    spec.surfaceHeight !== undefined &&
    Number.isFinite(max[1]) &&
    spec.surfaceHeight > max[1] + EPS
  ) {
    fail(where("surfaceHeight"), `surfaceHeight ${spec.surfaceHeight} 高于实际高度 ${max[1].toFixed(3)}`);
  }
  if (Array.isArray(spec.surfaces) && Number.isFinite(max[1])) {
    spec.surfaces.forEach((surface, index) => {
      if (
        surface &&
        isFiniteNumber(surface.height) &&
        surface.height > max[1] + EPS
      ) {
        fail(
          where(`surfaces[${index}].height`),
          `台面 ${surface.height} 高于实际高度 ${max[1].toFixed(3)}`,
        );
      }
    });
  }
  if (
    spec.mount === "wall" &&
    isFiniteNumber(spec.wallHeight) &&
    Number.isFinite(max[1]) &&
    spec.wallHeight + max[1] > WALL_MAX_HEIGHT + EPS
  ) {
    fail(
      where("wallHeight"),
      `挂件顶部 ${(spec.wallHeight + max[1]).toFixed(2)} 超过墙面可安装高度 ${WALL_MAX_HEIGHT}`,
    );
  }
}

async function main() {
  let files;
  try {
    files = (await readdir(PRESET_DIR)).filter((name) => name.endsWith(".json")).sort();
  } catch {
    console.error(`[presets] 找不到预设目录：${PRESET_DIR}`);
    process.exit(1);
  }
  if (files.length === 0) {
    console.error("[presets] 没有任何预设 JSON");
    process.exit(1);
  }

  const problems = [];
  const fail = (where, message) => problems.push(`${where}: ${message}`);
  const ids = new Map();

  for (const name of files) {
    const path = join(PRESET_DIR, name);
    let payload;
    try {
      payload = JSON.parse(await readFile(path, "utf8"));
    } catch (error) {
      fail(relative(process.cwd(), path), `JSON 解析失败：${error.message}`);
      continue;
    }
    const parts = Array.isArray(payload) ? payload : payload?.parts;
    if (!Array.isArray(parts)) {
      fail(relative(process.cwd(), path), "顶层必须是 PartSpec 数组或 { parts: [] }");
      continue;
    }
    for (const spec of parts) {
      validatePart(spec, relative(process.cwd(), path), fail);
      if (typeof spec?.id === "string") {
        if (ids.has(spec.id)) {
          fail(relative(process.cwd(), path), `部件 id 重复：${spec.id}（另见 ${ids.get(spec.id)}）`);
        } else {
          ids.set(spec.id, relative(process.cwd(), path));
        }
      }
    }
  }

  if (problems.length > 0) {
    console.error(`\n[presets] 校验失败，共 ${problems.length} 个问题：`);
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error("\n请修正图元坐标/尺寸，或调整 footprint 与 heightTier。\n");
    process.exit(1);
  }
  console.log(`[presets] ${files.length} 个文件、${ids.size} 个部件全部通过边界校验。`);
}

await main();
