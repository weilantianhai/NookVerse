# 奇遇角落 · NookVerse — 代码架构、可用接口与扩展开发指南

> 本文档面向项目协作者及其 AI 编程助手，梳理当前仓库的模块划分、核心数据契约、可用接口（Store / Engine / Rules / Renderer / API），以及**新增系统逻辑、新增场景舞台、新增 3D 建模**的标准接线流程。
>
> 如需了解美术渲染规范与不可破坏契约，请配合阅读 [VISUAL_HANDOFF.md](file:///d:/program/developHsienXinning/docs/VISUAL_HANDOFF.md) 与 [README.md](file:///d:/program/developHsienXinning/README.md)；若专注 **3D 参数化建模**，请直接阅读 [MODELING_GUIDE_FOR_AI.md](file:///d:/program/developHsienXinning/docs/MODELING_GUIDE_FOR_AI.md)。

---

## 1. 技术栈与运行门禁

- **前端**：React 19 + TypeScript (`strict: true`) + Vite 8 + Tailwind CSS 4 + Zustand 5 + Zod 3
- **3D 渲染**：Three.js (`0.187`) + `@react-three/fiber` (`9.x`) + `@react-three/drei` (`10.x`)
- **后端 / 本地代理**：`functions/routes.mjs`（Node ESM，支持数据库模式与本地 `mock` 模式，Vite 开发服务器将 `/functions/v1/app` 代理到 `http://127.0.0.1:8000`）
- **必过校验命令**（提交或合并前务必全部通过）：
  - `npm run validate:presets` — 校验所有预设 JSON 的 schema 与旋转包围盒是否越界
  - `npx tsc --noEmit` — 全量 TypeScript 类型检查
  - `npm run check:function` — 校验 `functions/` 后端脚本语法
  - `npm run build` — 生产构建（含 Vite `rolldownOptions` 分包）

---

## 2. 仓库目录结构

```text
developHsienXinning/
├── docs/
│   ├── ARCHITECTURE_AND_API.md   # 本文档：架构、接口、扩展指南
│   ├── VISUAL_HANDOFF.md         # 视觉与玩法硬契约（必读）
│   └── nookverse.md              # 项目设计说明
├── workspace-a/                  # 【成员 A 独立工作区】建议负责额外系统/逻辑/交互
├── workspace-b/                  # 【成员 B 独立工作区】建议负责新增场景/3D 建模/道具
├── src/
│   ├── App.tsx                   # 根路由与全局 Provider（Session / Toaster / 横屏引导）
│   ├── main.tsx                  # 入口
│   ├── globals.css               # 全局样式与 Tailwind 主题变量
│   ├── types/
│   │   ├── scene.ts              # 网格常量、PartSpec、SceneLayout、Zod 校验、包围盒计算
│   │   └── social.ts             # PublicUser、SceneSummary、ApiMode、GeneratePartInput
│   ├── store/
│   │   ├── useSceneStore.ts      # 核心编辑器状态（按 envId 隔离草稿、放置/墙体/地形工具）
│   │   └── useAchievementStore.ts# 成就系统状态与解锁提示
│   ├── engine/
│   │   └── SimulationEngine.ts   # 动态生物（羊/猫/探测车等）自主漫游、觅食与交互状态机
│   ├── lib/
│   │   ├── sceneRules.ts         # 放置合法性、碰撞/支撑面、地形与墙段规则（前后端共用核心逻辑）
│   │   ├── api.ts                # 前端 HTTP 客户端（自动在 database / mock 模式间切换）
│   │   ├── mockDb.ts             # 无后端或离线时的 localStorage 模拟数据库
│   │   ├── router.tsx            # 轻量路由（/lobby, /room, /viewer/:id）
│   │   ├── brand.ts              # 品牌名称与视觉常量
│   │   └── format.ts             # 时间/数量格式化
│   ├── data/presets/
│   │   ├── index.ts              # PRESET_PARTS 汇总、presetById、DEFAULT_LAYOUTS_BY_ENV、makeStarterLayout
│   │   ├── furniture.json        # 家具预设
│   │   ├── props.json            # 小摆件、生物与交互道具预设
│   │   ├── rugs.json             # 地毯预设（layer: "rug", heightTier: "flat"）
│   │   ├── outdoor.json          # 户外/草地/空间站专属预设
│   │   ├── walls.json            # 墙挂件预设（mount: "wall"）
│   │   └── terrain.json          # 地形块预设（layer: "terrain"）
│   ├── components/
│   │   ├── scene/
│   │   │   ├── SceneCanvas.tsx       # R3F Canvas、相机控制、光照/拾取与场景总装配
│   │   │   ├── EnvironmentStage.tsx  # 三大环境（room/station/grassland）舞台底座与背景
│   │   │   ├── PartRenderer.tsx      # PartSpec 图元渲染 + 交互动画 + 特效挂点
│   │   │   ├── presetRefresh.ts      # resolveRenderSpec：渲染期刷新预设外观但不改存档数据
│   │   │   ├── TerrainLayer.tsx      # 地形网格渲染
│   │   │   ├── WallLayer.tsx         # 固定墙面与可建造墙段（WallSegment）渲染
│   │   │   ├── GrasslandCreatures.tsx# 场景内动态生物渲染与 SimulationEngine 驱动
│   │   │   ├── PartPreview.tsx       # 放置幽灵预览（Ghost）
│   │   │   ├── toonMaterials.tsx     # 卡通着色器、程序化地板/草地纹理与心情调色板
│   │   │   ├── ToyOutline.tsx        # 描边组件
│   │   │   └── geometryCache.ts      # Three.js Geometry / Material 共享缓存（防内存泄漏）
│   │   ├── studio/
│   │   │   ├── PartGlyph.tsx         # 目录卡片 3D/2D 缩略图
│   │   │   ├── SceneThumbnail.tsx    # 广场卡片缩略图
│   │   │   ├── AiPartDialog.tsx      # AI 造物弹窗
│   │   │   ├── AchievementDialog.tsx # 成就面板弹窗
│   │   │   └── DesignerJsonDrawer.tsx# JSON 导出/导入调试抽屉
│   │   ├── social/SceneCard.tsx      # 广场/我的作品卡片
│   │   └── app/                      # BrandLogo, SiteHeader, SessionProvider, HandheldOrientationGate
│   └── pages/
│       ├── LobbyPage.tsx         # 广场与作品浏览页
│       ├── EditorPage.tsx        # 沙盘编辑器主界面
│       └── ViewerPage.tsx        # 作品只读参观页
├── functions/
│   ├── index.ts                  # Edge/Serverless 入口包装
│   ├── routes.mjs                # HTTP 路由分发（/api/health, /api/me, /api/scenes, /api/parts, /api/ai/generate-part）
│   ├── schema.mjs                # 后端 Zod 校验（注意：必须与 src/types/scene.ts 保持同步！）
│   └── ai.mjs                    # DeepSeek 代理与兜底参数化生成
├── scripts/
│   ├── validate-presets.mjs      # 预设几何与边界校验脚本
│   └── check-node.mjs            # Node 版本检查
└── dev/
    └── local-backend.mjs         # 本地开发后端启动脚本
```

---

## 3. 核心数据模型与常量契约

### 3.1 网格与尺寸常量（`src/types/scene.ts`）

| 常量 | 值 | 说明 |
| --- | --- | --- |
| `GRID_SIZE` | `12` | 可建造主网格为 `12 × 12`（坐标原点在中心，X/Z 范围 `[-6, 6]`，顶面 `y = 0`） |
| `SNAP_STEP` | `0.1` | 网格吸附步长（米） |
| `TERRAIN_HEIGHT` | `0.5` | 单层地形块高度（米） |
| `MAX_TERRAIN_STACK` | `3` | 单格地形最大堆叠层数 |
| `RUG_HEIGHT` | `0.06` | 地毯厚度上限 |
| `WALL_SEGMENT_LENGTH` | `1` | 自由建造墙段长度 |
| `WALL_SEGMENT_HEIGHT` | `2.8` | 自由建造墙段高度 |
| `WALL_SEGMENT_THICKNESS` | `0.12` | 自由建造墙段厚度 |
| `WALL_MAX_HEIGHT` | `4.2` | 墙面最大高度 |
| `HEIGHT_TIER_MAX` | `flat: 0.06, terrain: 0.5, low: 0.5, medium: 1.0, high: 1.8` | 各 `heightTier` 允许的最大高度 |

### 3.2 核心类型（`src/types/scene.ts`）

- **`EnvId`**：`"room" | "station" | "grassland"`
- **`PartLayer`**：`"rug" | "terrain" | "furniture" | "prop"`
- **`PartMount`**：`"floor" | "wall"`
- **`Footprint`**：`[1, 1] | [2, 1] | [2, 2]`
- **`Rotation`**：`0 | 90 | 180 | 270`
- **`PartPrimitive`**：支持的几何体原语 `roundedBox | cylinder | sphere | torus | capsule`，带 `position`、`rotation`、`scale`（`[0.05, 6]`）、`material`（`matte | wood | fabric | ceramic | foliage | water | stone`）、`color`、`radius`（圆柱另支持 `radiusTop`）等字段。
- **`PartSpec`**：道具规格定义，关键字段包括：
  - `id`, `name`, `layer`, `footprint`, `heightTier`, `primitives`
  - 可选：`envs?: EnvId[]`（限定可出现场景）、`mount?: "floor" | "wall"`、`surfaces?: SurfaceDef[]`（可放置小摆件的桌面/架面）、`interactiveType?: InteractiveType`、`behavior?: PartBehavior`、`connectGroup?: string`、`terrainKind?: TerrainKind`、`source: "preset" | "parametric"`
- **`SceneLayout`**：完整沙盘存档结构（含 `envId`, `mood`, `items`, `wallItems`, `terrain`, `walls`）。
- **`computePartBounds(spec, rotation)`**：计算部件旋转后的精确包围盒（内置 `WeakMap` 缓存）。

> **重要双端同步提示**：修改 `EnvId`、`PartLayer`、`PartSpec` 或 `SceneLayout` 的校验规则时，**必须同时更新** [src/types/scene.ts](file:///d:/program/developHsienXinning/src/types/scene.ts) 与 [functions/schema.mjs](file:///d:/program/developHsienXinning/functions/schema.mjs)，否则后端保存接口会拒绝新字段并返回 `invalid_layout` / `invalid_part`。

---

## 4. 可用接口清单（Interfaces & APIs）

### 4.1 场景编辑状态：`useSceneStore`（[useSceneStore.ts](file:///d:/program/developHsienXinning/src/store/useSceneStore.ts)）

使用 Zustand + `persist`（按 `envId` 分别保存 `EnvSnapshot` 草稿，切换场景不会丢失原场景布置）。

- **关键状态字段**：
  - `envId: EnvId`、`mood: "day" | "sunset" | "night"`、`title: string`、`editingId: string | null`
  - `items: PlacedItem[]`、`wallItems: PlacedWallItem[]`、`terrain: TerrainCell[]`、`walls: WallSegment[]`
  - `draftsByEnv: Partial<Record<EnvId, EnvSnapshot>>`
  - `placingSpec: PartSpec | null`、`selectedId: string | null`、`selectedWallId: string | null`、`selectedWallSegmentId: string | null`
  - `terrainTool: TerrainTool`、`wallTool: WallTool`、`customParts: PartSpec[]`、`dirty: boolean`、`notice: string | null`
- **常用 Action 方法**：
  - 场景与存档：`setEnvId(envId)`、`setMood(mood)`、`setTitle(title)`、`loadLayout(layout, meta?)`、`toLayout()`、`markSaved(id?)`、`clearAll()`、`resetEnvToStarter()`
  - 工具与放置：`startPlacing(spec)`、`startWallTool(style)`、`setWallToolMode(mode)`、`setTerrainMode(mode)`、`cancelTool()`
  - 网格交互：`setGhost(gx, gz)`、`interactCell(gx, gz)`、`setWallGhost(...)`、`interactWall(...)`、`setWallSegmentGhost(...)`、`interactWallSegment(...)`
  - 选中与编辑：`selectInstance(id)`、`rotate()`、`cycleSupport()`、`deleteSelected()`
  - 自定义部件库：`addCustomPart(spec)`、`mergeCustomParts(parts)`、`removeCustomPart(id)`、`dismissNotice()`

### 4.2 成就系统：`useAchievementStore`（[useAchievementStore.ts](file:///d:/program/developHsienXinning/src/store/useAchievementStore.ts)）

- **导出定义**：`ACHIEVEMENTS`（当前共 10 项 `AchievementId`：`first_place`, `connect_fusion`, `terrain_sculptor`, `wall_architect`, `interactive_spark`, `eco_grazing`, `eco_headbutt`, `multi_scene_explorer`, `ai_creator`, `master_collector`）、`getAchievementRank(unlockedCount)`
- **Store 方法**：
  - `unlock(id: AchievementId): boolean` — 幂等解锁成就并自动弹出 `toast.success` 通知，同时递增 `unreadCount`
  - `recordEnvEdited(envId: EnvId): void` — 记录编辑过的场景，集齐全部场景后自动解锁 `multi_scene_explorer`
  - `markAllRead(): void` — 清空未读角标

### 4.3 空间规则引擎：`src/lib/sceneRules.ts`（[sceneRules.ts](file:///d:/program/developHsienXinning/src/lib/sceneRules.ts)）

所有网格占位、桌面/架面支撑高度计算、旋转坐标换算、墙面挂件贴合、地形高度查询与墙段连通逻辑均集中在此文件。UI 与画布不应自行手算碰撞，应直接调用 `sceneRules.ts` 导出的纯函数。

### 4.4 生态仿真引擎：`src/engine/SimulationEngine.ts`（[SimulationEngine.ts](file:///d:/program/developHsienXinning/src/engine/SimulationEngine.ts)）

负责处理带有 `behavior` 的动态生物/机器人运行时状态：
- **核心类型**：
  - `CreatureMode`: `"wander" | "seek_food" | "eating" | "social" | "idle"`
  - `EcosystemEventKind`: `"grazing" | "headbutt" | "charging" | "play"`
  - `CreatureRuntime`: 包含位置 `x, z`、朝向 `yaw`、目标点、状态 `mode`、`timer`、`hunger`、步态相位 `stridePhase`、气泡文本 `bubble` 等
- **核心映射与函数**：
  - `TARGET_FEEDER`: `{ sheep: "haystack", pet_cat: "cat_bowl", rover: "energy_pod" }`
  - `isMoverBehavior(behavior)`：判断部件是否为可自主移动实体

### 4.5 预设与渲染管线

- **预设注册表**（[index.ts](file:///d:/program/developHsienXinning/src/data/presets/index.ts)）：
  - `PRESET_PARTS`: 所有内置预设数组
  - `PRESET_BY_ID` / `presetById(id)`: 按 ID 查找预设
  - `DEFAULT_LAYOUTS_BY_ENV` / `makeStarterLayout(envId)`: 各环境的默认开局布局
- **渲染期预设刷新**（[presetRefresh.ts](file:///d:/program/developHsienXinning/src/components/scene/presetRefresh.ts)）：
  - `resolveRenderSpec(spec: PartSpec): PartSpec` — 若 `spec.source === "preset"` 且预设库中同 `id` 的 `layer / footprint / heightTier / mount / surfaces` 一致，则返回最新预设图元用于**纯渲染**，使旧存档自动享受新模型精度而不破坏存档数据。
- **性能与几何缓存**（[geometryCache.ts](file:///d:/program/developHsienXinning/src/components/scene/geometryCache.ts) & [toonMaterials.tsx](file:///d:/program/developHsienXinning/src/components/scene/toonMaterials.tsx)）：
  - 复用 `getToyToonMaterial` 与共享几何体缓存，避免在 `useFrame` 中分配新对象。

### 4.6 前后端 API（[api.ts](file:///d:/program/developHsienXinning/src/lib/api.ts) & [routes.mjs](file:///d:/program/developHsienXinning/functions/routes.mjs)）

前端统一通过 `src/lib/api.ts` 调用，当无后端或处于 `mock` 模式时自动降级到 `mockDb.ts`（`localStorage`）。

| 前端函数 (`src/lib/api.ts`) | 后端路由 (`functions/routes.mjs`) | 用途 |
| --- | --- | --- |
| `resolveSession(force?)` / `getSessionMode()` | `GET /api/me` | 解析当前用户身份与运行模式 (`database` / `mock`) |
| `listScenes(params)` | `GET /api/scenes` | 获取广场/收藏/我的沙盘列表 |
| `getScene(id)` | `GET /api/scenes/:id` | 获取单个公开或本人沙盘详情 |
| `saveScene(input)` | `POST /api/scenes` | 新建或更新沙盘（校验 `MAX_ITEMS` 与布局 schema） |
| `toggleLike(id)` / `toggleFavorite(id)` | `POST /api/scenes/:id/like` \| `favorite` | 点赞 / 收藏切换 |
| `generatePart(input)` | `POST /api/ai/generate-part` | 调用 AI 生成 `PartSpec` |
| `listMyParts()` / `saveMyPart(spec)` / `deleteMyPart(id)` | `GET/POST /api/parts`, `DELETE /api/parts/:id` | 管理个人自定义部件库 |
| — | `GET /api/health` | 健康检查 |

---

## 5. 三大扩展实战指南

### 指南 A：新增额外系统与逻辑（如天气、任务、背包、新交互规则）

1. **状态独立优先**：新建独立的 Zustand Store（例如 `src/store/useWeatherStore.ts`），不要把无关 UI/玩法状态塞进 `useSceneStore.ts`。
2. **订阅而非侵入**：需要响应放置、删除、切换场景或生态事件时，通过 Store Action 钩子、事件回调或独立 React Hook 连接 `useSceneStore` 与 `useAchievementStore`。
3. **新增成就**：
   - 在 `src/store/useAchievementStore.ts` 的 `AchievementId` 联合类型与 `ACHIEVEMENTS` 数组中注册新条目；
   - 在触发点调用 `useAchievementStore.getState().unlock("your_new_id")`。
4. **新增生态行为**：
   - 在 `src/types/scene.ts` 的 `PartBehavior`（及 `functions/schema.mjs`）中添加行为枚举；
   - 在 `src/engine/SimulationEngine.ts` 的 `TARGET_FEEDER` 或状态机分支中补充对应移动/交互逻辑；
   - 在 `src/components/scene/GrasslandCreatures.tsx` 中绑定模型动画表现。

### 指南 B：新增场景舞台（新增 `EnvId`）

若要增加第 4 个场景（例如 `"beach"` 或 `"cafe"`），请按以下检查表逐一接线：

1. **类型与 Schema 同步**：
   - `src/types/scene.ts`：扩展 `EnvId` 联合类型与 Zod `envId` 枚举；
   - `functions/schema.mjs`：同步扩展后端 `envId` 校验枚举。
2. **舞台渲染**：
   - `src/components/scene/EnvironmentStage.tsx`：为新 `envId` 编写地台底座、周边微缩布景、背景天空/天体，确保**不侵入**中心 `GRID_SIZE × GRID_SIZE`（`[-6, 6]`、`y=0`）建造区，且装饰网格设置 `raycast={NO_RAYCAST}`；
   - `src/components/scene/toonMaterials.tsx`：补充新环境在 `day / sunset / night` 下的地板纹理与调色板。
3. **开局默认布局与专属道具**：
   - `src/data/presets/index.ts`：在 `DEFAULT_LAYOUTS_BY_ENV` 中提供新场景的开局模板；
   - 在各预设 JSON 中为适用的道具加上新 `envId` 到 `envs` 数组（若不限制则留空）。
4. **UI 入口与成就**：
   - `src/pages/EditorPage.tsx`（及舞台切换控件）：添加新场景的名称、图标与切换按钮；
   - `src/store/useAchievementStore.ts`（可选）：更新 `recordEnvEdited` 判定。

### 指南 C：新增 / 升级 3D 建模与可放置道具（`PartSpec`）

> 详细造型规范、2.5D 避坑清单与标准 6 步工作流请直接参阅 [MODELING_GUIDE_FOR_AI.md](file:///d:/program/developHsienXinning/docs/MODELING_GUIDE_FOR_AI.md)。

1. **选择分类文件**：在 `src/data/presets/` 下选择对应 JSON（`furniture.json` / `props.json` / `rugs.json` / `outdoor.json` / `walls.json` / `terrain.json`）。
2. **遵守硬性几何约束**：
   - `heightTier` 高度上限：`flat <= 0.06`、`terrain <= 0.5`、`low <= 0.5`、`medium <= 1.0`、`high <= 1.8`；
   - 图元必须落在 `footprint`（`[1,1]` / `[2,1]` / `[2,2]`）对应的水平范围内，底部贴近 `y = 0`（建议 `minY >= 0.002`）；
   - 若定义 `surfaces`（可放物品的桌面/层板），视觉顶面高度必须与 `surfaces[].height` 严格一致，且支撑区域内不要放遮挡小摆件的装饰几何；
   - 校验硬上限为 `48` 个图元，精选模型推荐控制为 `28–45` 个并搭配 `scale`、`cylinder.radiusTop` 与 `material` 微纹理；小于 `0.08m` 的细节点缀会自动跳过投影阴影；
   - 升级已有预设时严禁改动 `id / layer / footprint / heightTier / mount / surfaceHeight / surfaces`，以确保 `resolveRenderSpec` 无损自动刷新旧存档。
3. **保留特殊 ID 的图元顺序约定**（若复用 `PartRenderer.tsx` 内置特效）：
   - `prop-campfire`：最后 2 个图元会被火焰/烟雾 FX 替代；
   - `prop-windmill`：最后 4 个图元作为绕 `[0, 1.25, 0.18]` 旋转的扇叶；
   - `prop-holo-globe`：前 3 个为底座，其余为全息旋转球体；
   - `prop-flower-patch`：在 `y ≈ 0.43 ± 0.05` 叠加 `FlowerBeeFX` 双蜜蜂盘旋特效，花朵最高点宜留在 `y <= 0.40`。
4. **验证**：每次改完 JSON 立即运行 `npm run validate:presets` 检查包围盒与格式。

---

## 6. 双人工作区（`workspace-a/` & `workspace-b/`）协作规范

根目录已预留两个隔离开发目录，**不会被主工程 `tsconfig.json` 或 Vite 打包直接编译**，适合两位成员与各自的 AI 先行原型验证、编写设计文档与独立模块代码，成熟后再按第 5 节的接线清单合入 `src/`：

- [workspace-a/README.md](file:///d:/program/developHsienXinning/workspace-a/README.md) — **成员 A 工作区**：推荐承接「额外系统、交互逻辑、成就/任务/音效/UI 扩展」
- [workspace-b/README.md](file:///d:/program/developHsienXinning/workspace-b/README.md) — **成员 B 工作区**：推荐承接「新增场景舞台（`EnvId`）、新 3D 道具预设（`PartSpec` JSON）与环境美术」

> **合入原则**：在各自 `workspace-*` 内尽量保持模块化（纯函数、独立 Store、独立预设 JSON 片段）；合入 `src/` 时严格遵守文件边界，并跑通第 1 节的四项验证命令。
