# Workspace B — 新增场景与 3D 建模扩展区

> **定位**：为协作者 B 及其 AI 助手预留的独立工作区，推荐用于研发**全新场景舞台（`EnvId`）、环境背景与光影、新 3D 道具预设（`PartSpec` JSON）与生物动画**。
>
> 本目录**不在** `tsconfig.json` 的 `include` 范围内，可安全在此编写模型 JSON 草案、舞台原型或纹理实验。

## 1. 给 AI 助手的开局必读顺序

1. [docs/MODELING_GUIDE_FOR_AI.md](file:///d:/program/developHsienXinning/docs/MODELING_GUIDE_FOR_AI.md) — **3D 建模专项实战手册**（`PartSpec Pro` 图元/材质、2.5D 造型避坑清单、SOP 与任务指令模板）
2. [docs/ARCHITECTURE_AND_API.md](file:///d:/program/developHsienXinning/docs/ARCHITECTURE_AND_API.md) — 见「第 5 节：指南 B（新增场景舞台）与指南 C（新增 3D 建模）」
3. [docs/VISUAL_HANDOFF.md](file:///d:/program/developHsienXinning/docs/VISUAL_HANDOFF.md) — 尺寸上限、阴影、材质与不可侵占建造区硬规则
4. 重点参考源码：
   - [src/types/scene.ts](file:///d:/program/developHsienXinning/src/types/scene.ts)（`PartSpec`、`PartPrimitive`、`HEIGHT_TIER_MAX`、`computePartBounds`）
   - [src/components/scene/EnvironmentStage.tsx](file:///d:/program/developHsienXinning/src/components/scene/EnvironmentStage.tsx)（舞台底座与背景天体）
   - [src/components/scene/toonMaterials.tsx](file:///d:/program/developHsienXinning/src/components/scene/toonMaterials.tsx)（程序化纹理与卡通调色板）
   - [src/components/scene/PartRenderer.tsx](file:///d:/program/developHsienXinning/src/components/scene/PartRenderer.tsx)（图元渲染与特殊 ID 特效约定）

## 2. 推荐目录分工

- `scenes/` — 新场景舞台的布局草图、调色板方案、舞台 JSX 原型
- `models/` — 新道具的 `PartSpec` JSON 草案（可先独立设计再合入 `src/data/presets/*.json`）
- `notes/` — 美术设定、光影/相机视角参考、模型尺寸核对记录

## 3. 建模与舞台硬约束速查

- **建造区禁区**：中心 `12 × 12`（`[-6, 6]`、`y = 0`）为可建造网格，舞台外围装饰不可侵入该区域，且必须带 `raycast={NO_RAYCAST}`。
- **高度上限 (`heightTier`)**：`flat <= 0.06`、`terrain <= 0.5`、`low <= 0.5`、`medium <= 1.0`、`high <= 1.8`。
- **支撑面 (`surfaces`)**：视觉桌面高度须与 `surfaces[].y` 一致，放置区不要被装饰几何遮挡。
- **性能与精工预算**：校验上限为 `<= 48` 个图元，精选模型推荐 `28–45` 个图元，合理结合 `scale`、`cylinder.radiusTop` 与 `material` 微纹理；优先复用 `geometryCache.ts` 与 `toonMaterials.tsx`。
- **合入后必跑验证**：
  ```bash
  npm run validate:presets
  npx tsc --noEmit
  npm run check:function
  npm run build
  ```
