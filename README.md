# 奇遇角落 · NookVerse

奇遇角落（NookVerse）是 Qoder Sites 上的 3D 微缩沙盘：10m × 10m 房间与 0.1m 吸附、书架多层台面、自由隔断墙、全墙面挂件、地形堆叠、草坡生态羊群、参数化 AI 家具、场景广场与收藏社交。
渲染层当前为可运行的白模阶段，材质与灯光壳子已独立封装，方便后续美术替换。

## 运行

```bash
npm ci
npm run dev          # 前端；无后端时自动使用 localStorage 演示数据
npm run dev:function # 可选：本地 Node 函数后端（内存数据库，端口 8000）
npm run validate:presets
npm run build        # 类型检查 + 预设边界校验 + 静态构建
```

打开终端输出的地址。路由：

- `/` 大厅：我的房间、场景广场、我的收藏 / 我的发布
- `/room` 我的房间编辑器
- `/room/:id` 访客只读视图

## AI 建模

编辑器侧栏「AI 建模」或工具栏入口：

1. 选择层级、占地与高度档，输入中文描述；
2. 请求 `POST /functions/v1/app/api/ai/generate-part`；
3. 后端代理 DeepSeek，输出经 PartSpec 白名单与边界校验后返回；
4. 前端实时白模预览，确认后写入个人部件库并直接进入摆放状态。

没有 `DEEPSEEK_API_KEY` 时后端返回确定性 mock 部件；完全不可达时前端也有兜底生成，便于离线演示。

本地后端使用 Key：

```bash
# 在启动 dev:function 的终端设置，密钥不要写入仓库
DEEPSEEK_API_KEY=sk-... npm run dev:function
```

部署到 Qoder Sites 时，在站点 Secret 中配置 `DEEPSEEK_API_KEY`（可选 `DEEPSEEK_BASE_URL`、`DEEPSEEK_MODEL`）。

## 数据模式

- **数据库模式**：站点启用函数后端并配置数据库后，场景、点赞、收藏、个人部件库走 Edge Function + Postgres。
- **本地演示模式**：健康检查不可用或后端报告无数据库时自动切换，数据保存在 `localStorage`（内部键仍沿用 `xiaowu-*`，以兼容已有演示数据），并预置 5 个广场房间（含青青草地地形示例）。
- 编辑器草稿与个人部件另存于 `localStorage`（`xiaowu-scene-v1`）。

数据库 schema 位于 [`db/schema.sql`](db/schema.sql)，需通过 Qoder Sites 迁移流程应用。
点赞由 `(scene_id, user_id)` 主键保证每人每场景 1 次。

## 目录

```
src/types/scene.ts        PartSpec 类型、zod 校验、图元包围盒
src/data/presets/         预设部件 JSON（构建时强制边界校验）
src/lib/sceneRules.ts     地形高度、三层落位、矩形碰撞、墙体覆盖、connectGroup 邻居
src/store/useSceneStore.ts 建造状态机（0.1m 吸附 / 地形笔刷 / 自由墙体 / 墙面挂件）
src/engine/SimulationEngine.ts 羊群 idle/walk/eating/fighting 运行时生态
src/components/scene/     EnvironmentStage / TerrainLayer / WallLayer / GrasslandCreatures / PartRenderer / SceneCanvas / PartPreview
src/components/studio/    AI 弹窗、PartGlyph、场景缩略图、设计师 JSON 抽屉
src/pages/                大厅 / 编辑器 / 访客视图
functions/                单入口 Edge Function（平台入口 index.ts + routes.mjs）
dev/local-backend.mjs     本地 Node 内存后端（与线上路由共用）
scripts/validate-presets.mjs
db/schema.sql
```

## 设计约定

- **细粒度网格**：房间为 10m × 10m，放置与移动按 0.1m 吸附；同层使用矩形包围盒防重叠。
- **地形层**：每格 1m × 1m × 0.5m，最多堆 3 层；`getSurfaceY` 自动抬高地毯、家具、摆件和羊群基座。水面顶格不能直接摆普通家具；多格部件需落在同一高度。
- **三层规则**：rug 贴地；furniture 在地毯完整覆盖时 +0.06m；prop 优先落到锚点家具的台面。
- **书架/柜体多层台面**：家具可用 `surfaces` 声明顶层与层板高度；摆放摆件时可在编辑器切换层板。
- **自由墙体**：沿 0.1m 网格边搭建/拆除 1m 墙段，墙基随相邻地形抬高；同线连续墙段可承载 2m 宽的窗/电视。
- **墙面挂件**：暖屋背墙/左墙与自建墙体都支持 `mount: wall`；独立存储在 `wallItems`，按墙面/面朝向/0.1m 横向定位与碰撞。
- **connectGroup**：同组同高相邻部件会计算 `neighbors` 四向标记；当前用于地毯接缝补面，渲染层可继续扩展栅栏/水面。
- **场景与生态**：`envs` 支持暖屋、空间站、青青草地；草地上的 `behavior: "sheep"` 羊群运行时游走、吃草、顶牛，位置不写入存档；`interactiveType` 道具可在访客视图点击切换/回弹。
- **移动端**：手机竖屏会被横屏引导层阻止，必须旋转到横屏后使用；编辑器、访客页与大厅都使用横屏布局。
- **碰撞**：同层互斥；摆件可落在家具上，家具可压在地毯上；墙体阻挡地面家具但允许地毯穿过；墙面与地面互不干扰。
- **预设校验**：`scripts/validate-presets.mjs` 使用与前端一致的欧拉旋转包围盒算法，任何图元越过 footprint / heightTier、墙面高度或台面高度都会令 `npm run build` 失败。
- **美术解耦**：`PartRenderer` 只映射 primitives → mesh，`EnvironmentStage` 只负责壳子与灯光；两者都不依赖 zustand。

## 部署提示

- 路由为浏览器 History 路由，发布时需启用 SPA fallback（`spa: true`）。
- 线上持久化需要为站点启用函数后端并应用 `db/schema.sql`；未配置时应用会保持可演示的本地模式。
- 密钥只放 Qoder Sites Secret，不写入仓库或前端产物。

## 文档

- [代码架构、可用接口与扩展指南](docs/ARCHITECTURE_AND_API.md)：模块地图、Store/Engine/API 接口清单，以及新增系统逻辑、新场景、新 3D 建模的接线指南。
- [部署与更新](docs/DEPLOYMENT.md)：代码修改为何不会自动同步、发布流程、域名与云端升级。
- [反重力视觉接管 Brief](docs/VISUAL_HANDOFF.md)：阶段二视觉重构的功能边界、验收清单与推荐提示词。

## 协作者独立工作区

- `workspace-a/`：成员 A 独立工作区（建议负责额外系统、交互逻辑、成就/UI 扩展），参见 `workspace-a/README.md`。
- `workspace-b/`：成员 B 独立工作区（建议负责新增场景舞台、3D 建模预设与环境美术），参见 `workspace-b/README.md`。
