# Workspace A — 额外系统与逻辑扩展区

> **定位**：为协作者 A 及其 AI 助手预留的独立工作区，推荐用于研发**额外系统、玩法逻辑、生态交互扩展、成就/任务/背包/UI 面板**。
>
> 本目录**不在** `tsconfig.json` 的 `include` 范围内，因此在这里起草代码、状态机或设计稿不会影响主工程构建。

## 1. 给 AI 助手的开局必读顺序

1. [docs/ARCHITECTURE_AND_API.md](file:///d:/program/developHsienXinning/docs/ARCHITECTURE_AND_API.md) — 完整目录结构、Store/Engine/API 接口清单与扩展接线表
2. [docs/VISUAL_HANDOFF.md](file:///d:/program/developHsienXinning/docs/VISUAL_HANDOFF.md) — 不可破坏的核心契约（网格、碰撞、渲染路径）
3. 重点参考源码：
   - [src/store/useSceneStore.ts](file:///d:/program/developHsienXinning/src/store/useSceneStore.ts)（场景与工具状态）
   - [src/store/useAchievementStore.ts](file:///d:/program/developHsienXinning/src/store/useAchievementStore.ts)（成就状态与解锁 API）
   - [src/engine/SimulationEngine.ts](file:///d:/program/developHsienXinning/src/engine/SimulationEngine.ts)（生态生物 AI 与交互事件）
   - [src/lib/sceneRules.ts](file:///d:/program/developHsienXinning/src/lib/sceneRules.ts)（网格占用与支撑面计算）

## 2. 推荐目录分工

- `systems/` — 新系统 Store、状态机、规则纯函数（例如天气系统、任务系统、道具联动规则）
- `ui/` — 新系统的独立 React 弹窗/悬浮面板组件（建议使用 Tailwind + 项目现有奶油/卡通风格）
- `notes/` — 需求拆解、接口草案、测试记录

## 3. 合入主工程（`src/`）时的原则

- **状态隔离**：尽量新建独立 Zustand Store 放在 `src/store/`，不要把新玩法状态硬塞进 `useSceneStore.ts`。
- **双端校验同步**：如果扩展了 `SceneLayout`、`PartBehavior` 或 `InteractiveType`，务必同步修改 [src/types/scene.ts](file:///d:/program/developHsienXinning/src/types/scene.ts) 与 [functions/schema.mjs](file:///d:/program/developHsienXinning/functions/schema.mjs)。
- **合入后必跑验证**：
  ```bash
  npm run validate:presets
  npx tsc --noEmit
  npm run check:function
  npm run build
  ```
