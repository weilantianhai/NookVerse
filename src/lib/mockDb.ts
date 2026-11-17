import { presetById } from "@/src/data/presets";
import {
  validatePartSpec,
  type PartSpec,
  type Rotation,
  type SceneItem,
  type SceneLayout,
  type TerrainCell,
  type WallItem,
  type WallSegment,
} from "@/src/types/scene";
import type {
  GeneratePartInput,
  PublicUser,
  SceneScope,
  SceneSummary,
} from "@/src/types/social";

const STORAGE_KEY = "xiaowu-social-v1";
const STATE_VERSION = 2;

interface FavoriteEntry {
  userId: string;
  at: string;
}

interface MockSceneRow {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerPicture: string;
  title: string;
  envId: SceneLayout["envId"];
  layout: SceneLayout;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
  likes: string[];
  favorites: FavoriteEntry[];
}

interface MockState {
  version: number;
  user: PublicUser;
  scenes: MockSceneRow[];
  parts: PartSpec[];
}

let memoryState: MockState | null = null;

function uid(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
}

function makeItem(
  sceneId: string,
  presetId: string,
  index: number,
  x: number,
  z: number,
  rotation: Rotation = 0,
): SceneItem {
  const spec = presetById(presetId);
  if (!spec) throw new Error(`Unknown preset ${presetId}`);
  return {
    instanceId: `${sceneId}-${index}-${presetId}`,
    spec,
    x,
    z,
    rotation,
  };
}

function makeLayout(
  sceneId: string,
  envId: SceneLayout["envId"],
  entries: [presetId: string, x: number, z: number, rotation?: Rotation][],
): SceneLayout {
  return {
    version: 1,
    envId,
    items: entries.map((entry, index) =>
      makeItem(sceneId, entry[0], index, entry[1], entry[2], entry[3] ?? 0),
    ),
  };
}

function layoutPieceCount(layout: SceneLayout): number {
  return (
    layout.items.length +
    (layout.wallItems?.length ?? 0) +
    (layout.terrain?.reduce((sum, cell) => sum + cell.blocks.length, 0) ?? 0) +
    (layout.walls?.length ?? 0)
  );
}

function terrainCell(
  x: number,
  z: number,
  presetIds: string[],
): TerrainCell {
  const blocks = presetIds
    .map((id) => presetById(id))
    .filter((spec): spec is PartSpec => Boolean(spec));
  return { x, z, blocks };
}

function fenceSegment(
  sceneId: string,
  index: number,
  axis: "x" | "z",
  line: number,
  start: number,
): WallSegment {
  const style = {
    id: "wall-wood",
    color: "#d9b994",
    trimColor: "#8d674a",
  };
  return {
    instanceId: `${sceneId}-wall-${index}`,
    axis,
    line,
    start,
    styleId: style.id,
    color: style.color,
    trimColor: style.trimColor,
  };
}

function fakeLikes(prefix: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => `${prefix}-fan-${index + 1}`);
}

function seedState(): MockState {
  const now = Date.now();
  const iso = (offsetHours: number) =>
    new Date(now - offsetHours * 3_600_000).toISOString();

  const grasslandLayout = makeLayout(
    "seed-grassland-picnic",
    "grassland",
    [
      ["prop-sheep", 4, 4],
      ["prop-haystack", 6, 4],
      ["prop-flower-patch", 3, 5],
      ["prop-sheep", 4, 6],
      ["prop-campfire", 2, 2],
      ["furn-wood-fence", 1, 9],
      ["furn-wood-fence", 3, 9],
      ["prop-windmill", 1, 6],
      ["prop-garden-fountain", 8, 2],
      ["rug-picnic", 6, 7],
      ["prop-berry-cake", 6, 7],
    ],
  );
  grasslandLayout.terrain = [
    terrainCell(4, 4, ["terrain-grass"]),
    terrainCell(5, 4, ["terrain-grass"]),
    terrainCell(4, 5, ["terrain-grass"]),
    terrainCell(2, 8, ["terrain-water"]),
    terrainCell(3, 8, ["terrain-water"]),
    terrainCell(8, 7, ["terrain-soil"]),
  ];
  grasslandLayout.walls = [
    fenceSegment("seed-grassland-picnic", 0, "x", 1, 7),
    fenceSegment("seed-grassland-picnic", 1, "x", 1, 8),
  ];
  const gardenWindow = presetById("wall-window");
  if (gardenWindow) {
    grasslandLayout.wallItems = [
      {
        instanceId: "seed-grassland-picnic-window",
        spec: gardenWindow,
        axis: "x",
        line: 1,
        face: "positive",
        x: 7,
      } satisfies WallItem,
    ];
  }

  const scenes: MockSceneRow[] = [
    {
      id: "seed-afternoon-study",
      ownerId: "seed-owner-linqin",
      ownerName: "林檎",
      ownerPicture: "",
      title: "午后奶油书房",
      envId: "room",
      createdAt: iso(96),
      updatedAt: iso(72),
      likes: fakeLikes("study", 18),
      favorites: [
        { userId: "seed-owner-ahe", at: iso(60) },
        { userId: "seed-owner-lili", at: iso(48) },
      ],
      layout: makeLayout("seed-afternoon-study", "room", [
        ["rug-dune", 2, 4],
        ["furn-cotton-sofa", 2, 4],
        ["furn-side-table", 1, 4],
        ["prop-ceramic-lamp", 1, 4],
        ["furn-long-table", 5, 6],
        ["prop-berry-cake", 5, 6],
        ["prop-phonograph", 6, 6],
        ["furn-lattice-shelf", 8, 2],
        ["prop-leaf-plant", 7, 5],
        ["prop-pet-cat", 3, 7],
      ]),
      itemCount: 10,
    },
    {
      id: "seed-station-lounge",
      ownerId: "seed-owner-ahe",
      ownerName: "阿禾",
      ownerPicture: "",
      title: "星港观测站",
      envId: "station",
      createdAt: iso(72),
      updatedAt: iso(36),
      likes: fakeLikes("station", 11),
      favorites: [{ userId: "seed-owner-shanque", at: iso(30) }],
      layout: makeLayout("seed-station-lounge", "station", [
        ["rug-holo-pad", 5, 5],
        ["prop-holo-globe", 6, 5],
        ["furn-station-console", 5, 1],
        ["prop-paper-speaker", 5, 1],
        ["prop-brass-globe", 6, 1],
        ["furn-bio-pod", 2, 2],
        ["furn-work-desk", 3, 4],
        ["prop-tea-cup", 3, 4],
        ["furn-lattice-shelf", 8, 2],
        ["prop-space-rover", 4, 5],
      ]),
      itemCount: 10,
    },
    {
      id: "seed-dinner-for-one",
      ownerId: "seed-owner-lili",
      ownerName: "里里",
      ownerPicture: "",
      title: "一人食的傍晚",
      envId: "room",
      createdAt: iso(30),
      updatedAt: iso(12),
      likes: fakeLikes("dinner", 7),
      favorites: [
        { userId: "seed-owner-linqin", at: iso(10) },
        { userId: "seed-owner-ahe", at: iso(8) },
      ],
      layout: makeLayout("seed-dinner-for-one", "room", [
        ["rug-dune", 3, 4],
        ["furn-long-table", 3, 4],
        ["furn-cloud-stool", 3, 5],
        ["prop-tea-cup", 3, 4],
        ["prop-sand-tray", 4, 4],
        ["furn-low-console", 7, 0],
        ["prop-photo-frame", 7, 0],
        ["furn-paper-floor-lamp", 6, 5],
      ]),
      itemCount: 8,
    },
    {
      id: "seed-night-garden",
      ownerId: "seed-owner-shanque",
      ownerName: "山雀",
      ownerPicture: "",
      title: "夜航温室",
      envId: "station",
      createdAt: iso(120),
      updatedAt: iso(100),
      likes: fakeLikes("garden", 4),
      favorites: [],
      layout: makeLayout("seed-night-garden", "station", [
        ["rug-ink-dot", 4, 4],
        ["furn-tatami-bed", 3, 6],
        ["prop-book-stack", 3, 6],
        ["prop-linen-cushion", 4, 6],
        ["furn-lattice-shelf", 7, 2],
        ["prop-brass-globe", 7, 2],
        ["prop-leaf-plant", 7, 4],
        ["prop-paper-speaker", 2, 7],
      ]),
      itemCount: 8,
    },
    {
      id: "seed-grassland-picnic",
      ownerId: "seed-owner-nuan",
      ownerName: "暖暖",
      ownerPicture: "",
      title: "草地上的午后",
      envId: "grassland",
      createdAt: iso(18),
      updatedAt: iso(6),
      likes: fakeLikes("grassland", 9),
      favorites: [{ userId: "seed-owner-linqin", at: iso(4) }],
      layout: grasslandLayout,
      itemCount: layoutPieceCount(grasslandLayout),
    },
  ];

  return {
    version: STATE_VERSION,
    user: {
      id: uid("local"),
      name: "本地访客",
      picture: "",
    },
    scenes,
    parts: [],
  };
}

function readStorage(): MockState {
  if (memoryState) return memoryState;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MockState;
      if (
        parsed &&
        parsed.version === STATE_VERSION &&
        parsed.user &&
        Array.isArray(parsed.scenes) &&
        Array.isArray(parsed.parts)
      ) {
        memoryState = parsed;
        return parsed;
      }
    }
  } catch {
    // 损坏数据直接重新播种，保证演示可用。
  }
  memoryState = seedState();
  writeStorage();
  return memoryState;
}

function writeStorage() {
  if (!memoryState) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryState));
  } catch {
    // 隐私模式下 localStorage 不可写时保留内存状态。
  }
}

function summaryOf(row: MockSceneRow, userId: string): SceneSummary {
  return {
    id: row.id,
    title: row.title,
    ownerId: row.ownerId,
    ownerName: row.ownerName,
    ownerPicture: row.ownerPicture,
    envId: row.envId,
    layout: row.layout,
    itemCount: row.itemCount,
    likeCount: row.likes.length,
    favoriteCount: row.favorites.length,
    liked: row.likes.includes(userId),
    favorited: row.favorites.some((entry) => entry.userId === userId),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function mockUser(): PublicUser {
  return readStorage().user;
}

export function listMockScenes(scope: SceneScope = "plaza"): SceneSummary[] {
  const state = readStorage();
  const userId = state.user.id;
  let rows = state.scenes;
  if (scope === "mine") {
    rows = rows.filter((row) => row.ownerId === userId);
  } else if (scope === "favorites") {
    rows = rows.filter((row) =>
      row.favorites.some((favorite) => favorite.userId === userId),
    );
  }
  const summaries = rows.map((row) => summaryOf(row, userId));
  if (scope === "favorites") {
    const favoriteTime = new Map(
      rows.map((row) => [
        row.id,
        row.favorites.find((favorite) => favorite.userId === userId)?.at ?? "",
      ]),
    );
    summaries.sort((a, b) =>
      (favoriteTime.get(b.id) ?? "").localeCompare(favoriteTime.get(a.id) ?? ""),
    );
  } else if (scope === "plaza") {
    summaries.sort(
      (a, b) =>
        b.likeCount - a.likeCount || b.updatedAt.localeCompare(a.updatedAt),
    );
  } else {
    summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  return summaries;
}

export function getMockScene(id: string): SceneSummary | null {
  const state = readStorage();
  const row = state.scenes.find((entry) => entry.id === id);
  return row ? summaryOf(row, state.user.id) : null;
}

export function saveMockScene(input: {
  id?: string;
  title: string;
  layout: SceneLayout;
}): SceneSummary {
  const state = readStorage();
  const now = new Date().toISOString();
  const existing = input.id
    ? state.scenes.find((row) => row.id === input.id)
    : undefined;
  // 数据库模式留下的场景 id 在本地演示仓库里不存在时，自动新建一份。
  if (existing && existing.ownerId !== state.user.id) {
    throw new Error("无法修改其他人的房间。");
  }
  if (existing) {
    existing.title = input.title;
    existing.envId = input.layout.envId;
    existing.layout = input.layout;
    existing.itemCount = layoutPieceCount(input.layout);
    existing.updatedAt = now;
    writeStorage();
    return summaryOf(existing, state.user.id);
  }
  const row: MockSceneRow = {
    id: crypto.randomUUID(),
    ownerId: state.user.id,
    ownerName: state.user.name,
    ownerPicture: state.user.picture ?? "",
    title: input.title,
    envId: input.layout.envId,
    layout: input.layout,
    itemCount: layoutPieceCount(input.layout),
    createdAt: now,
    updatedAt: now,
    likes: [],
    favorites: [],
  };
  state.scenes.unshift(row);
  writeStorage();
  return summaryOf(row, state.user.id);
}

export function toggleMockLike(sceneId: string) {
  const state = readStorage();
  const row = state.scenes.find((entry) => entry.id === sceneId);
  if (!row) throw new Error("这间房不在本地演示数据里。");
  const index = row.likes.indexOf(state.user.id);
  if (index >= 0) row.likes.splice(index, 1);
  else row.likes.push(state.user.id);
  writeStorage();
  return { liked: index < 0, likeCount: row.likes.length };
}

export function toggleMockFavorite(sceneId: string) {
  const state = readStorage();
  const row = state.scenes.find((entry) => entry.id === sceneId);
  if (!row) throw new Error("这间房不在本地演示数据里。");
  const index = row.favorites.findIndex(
    (entry) => entry.userId === state.user.id,
  );
  if (index >= 0) row.favorites.splice(index, 1);
  else
    row.favorites.push({
      userId: state.user.id,
      at: new Date().toISOString(),
    });
  writeStorage();
  return {
    favorited: index < 0,
    favoriteCount: row.favorites.length,
  };
}

export function listMockParts(): PartSpec[] {
  return readStorage().parts;
}

export function saveMockPart(spec: PartSpec): PartSpec {
  const state = readStorage();
  const saved: PartSpec = {
    ...spec,
    id: uid("lib"),
    source: "parametric",
    createdAt: new Date().toISOString(),
  };
  state.parts = [saved, ...state.parts.filter((part) => part.id !== saved.id)];
  writeStorage();
  return saved;
}

export function removeMockPart(id: string): void {
  const state = readStorage();
  state.parts = state.parts.filter((part) => part.id !== id);
  writeStorage();
}

const MOCK_WARNING = "本地演示模式：未连接数据库，生成结果由内置规则部件代替。";

/** 前端兜底生成器：后端不可达时也能体验 AI 预览 / 入库流程。 */
export function generateMockPart(input: GeneratePartInput): {
  spec: PartSpec;
  warning: string;
} {
  const [w, d] = input.footprint;
  const tier = input.layer === "rug" ? "flat" : input.heightTier;
  const palette = ["#f2ece0", "#ded2c0", "#c9a78c", "#b9c3b0"];
  const height =
    tier === "flat" ? 0.04 : tier === "low" ? 0.45 : tier === "medium" ? 0.85 : 1.5;
  const name = `AI · ${input.prompt.replace(/\s+/g, "").slice(0, 14) || "新部件"}`;

  let primitives: PartSpec["primitives"];
  if (input.layer === "rug") {
    primitives = [
      {
        kind: "roundedBox",
        position: [0, 0.015, 0],
        size: [Math.max(0.3, w - 0.08), 0.03, Math.max(0.3, d - 0.08)],
        radius: 0.04,
        color: palette[0],
      },
      {
        kind: "roundedBox",
        position: [0, 0.034, 0],
        size: [Math.max(0.2, w - 0.34), 0.008, Math.max(0.2, d - 0.34)],
        radius: 0.03,
        color: palette[1],
      },
    ];
  } else if (input.layer === "prop") {
    primitives = [
      {
        kind: "cylinder",
        position: [0, 0.02, 0],
        radius: Math.min(0.12, w / 3.4, d / 3.4),
        height: 0.04,
        color: palette[2],
      },
      {
        kind: "cylinder",
        position: [0, height * 0.35, 0],
        radius: Math.min(0.09, w / 4, d / 4),
        height: height * 0.6,
        color: palette[0],
      },
      {
        kind: "sphere",
        position: [0, height * 0.72, 0],
        radius: Math.min(0.08, height * 0.34, w / 4.6, d / 4.6),
        color: palette[3],
      },
    ];
  } else {
    const boxHeight = tier === "flat" ? 0.04 : Math.max(0.2, height * 0.9);
    const boxY = tier === "flat" ? 0.022 : height * 0.46;
    primitives = [
      {
        kind: "roundedBox",
        position: [0, boxY, 0],
        size: [Math.max(0.3, w - 0.18), boxHeight, Math.max(0.3, d - 0.18)],
        radius: 0.04,
        color: palette[0],
      },
      ...(tier === "flat"
        ? []
        : [
            {
              kind: "roundedBox" as const,
              position: [0, boxY + boxHeight / 2 + 0.0175, 0] as [
                number,
                number,
                number,
              ],
              size: [
                Math.max(0.2, w - 0.3),
                0.035,
                Math.max(0.2, d - 0.3),
              ] as [number, number, number],
              radius: 0.02,
              color: palette[1],
            },
          ]),
    ];
  }

  const spec: PartSpec = {
    id: uid("ai"),
    name,
    category: input.category || (input.layer === "rug" ? "软装" : input.layer === "prop" ? "器物" : "家具"),
    layer: input.layer,
    footprint: input.footprint,
    heightTier: tier,
    primitives,
    source: "parametric",
    prompt: input.prompt,
    createdAt: new Date().toISOString(),
    ...(input.layer === "furniture" && tier !== "flat"
      ? { surfaceHeight: height * 0.46 + Math.max(0.2, height * 0.9) / 2 + 0.035 }
      : {}),
  };
  const checked = validatePartSpec(spec);
  if (checked.ok) return { spec: checked.spec, warning: MOCK_WARNING };

  const safety: PartSpec = {
    id: uid("ai"),
    name,
    category: spec.category,
    layer: input.layer,
    footprint: input.footprint,
    heightTier: tier,
    primitives: [
      {
        kind: "roundedBox",
        position: [0, 0.01, 0],
        size: [
          Math.max(0.2, w - 0.2),
          0.02,
          Math.max(0.2, d - 0.2),
        ],
        radius: 0.02,
        color: palette[0],
      },
    ],
    source: "parametric",
    prompt: input.prompt,
    createdAt: new Date().toISOString(),
  };
  const safetyChecked = validatePartSpec(safety);
  if (!safetyChecked.ok) {
    throw new Error("本地兜底部件生成失败");
  }
  return {
    spec: safetyChecked.spec,
    warning: `${MOCK_WARNING} 已使用安全占位几何。`,
  };
}
