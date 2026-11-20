# 奇遇角落 · NookVerse — 3D 参数化建模实战指南（面向 AI 与协作者）

> 本文档是**奇遇角落（NookVerse）**当前路线 1（`PartSpec Pro`）3D 建模的独立技术规范与工作流手册，适合直接交给任意 AI 编程助手照着**新建模型**或**升级现有模型**。
>
> 全盘架构与代码接线请参阅 [ARCHITECTURE_AND_API.md](file:///d:/program/developHsienXinning/docs/ARCHITECTURE_AND_API.md)，全局不可破坏的玩法契约请参阅 [VISUAL_HANDOFF.md](file:///d:/program/developHsienXinning/docs/VISUAL_HANDOFF.md)。

---

## 1. 美术基调与三渲 2.5D 渲染原理

理解渲染器如何“画出”你写的 JSON，才能做出像粘土微缩手办一样软萌耐看的模型。当前渲染管线核心特征位于 [toonMaterials.tsx](file:///d:/program/developHsienXinning/src/components/scene/toonMaterials.tsx)、[ToyOutline.tsx](file:///d:/program/developHsienXinning/src/components/scene/ToyOutline.tsx) 与 [SceneCanvas.tsx](file:///d:/program/developHsienXinning/src/components/scene/SceneCanvas.tsx)：

- **去除了全局实心黑边（2.5D 柔和手办风）**：[ToyOutline.tsx](file:///d:/program/developHsienXinning/src/components/scene/ToyOutline.tsx#L152-L168) 仅对半透明放置幽灵（`transparent` / `opacity < 0.99`）或显式 `force` 节点渲染描边，实心模型**依靠相邻体积的明暗层次、接缝阴影和色彩对比来区分轮廓**。
- **64 级平滑过渡（`createStylizedRamp`）**：不再使用硬阶梯赛璐珞，而是平滑包裹光照（`LinearFilter`）；不要用单一大色块蒙混过关，同色系部件建议拉开 `6%–15%` 明度差。
- **着色器自带微缩氛围（`nookverse-stylized-25d-v1`）**：
  - **地面伪 AO**：`y ∈ [-0.02, 0.34]` 靠近地面的底面会自然柔暗（`mix(0.88, 1.0, ...)`），但模型**底部尽量保留干净的接地体积**。
  - **暖色暗部提亮**：阴影面自带柔和暖棕玫瑰调微光，避免高明度浅奶油色在暗部发灰发脏。
  - **奶油顶光 & 边缘轮光**：朝上表面带柔和粘土质感柔光；整个渲染器启用 `ACESFilmicToneMapping`（`toneMappingExposure: 1.03`），**避免过饱和刺眼纯色**（如 `#ff0000`、`#00ff00`）。
- **阴影细节阈值**：在 [PartRenderer.tsx](file:///d:/program/developHsienXinning/src/components/scene/PartRenderer.tsx#L194-L206) 中，缩放后最大维度 `< 0.08m` 的微型点缀（`isMicroDetail`）自动关闭 `castShadow`，可放心用花蕊、纽扣、鹅卵石、小花朵装点细节而不会产生碎影噪点。

---

## 2. 坐标系、尺度边界与不可破坏的硬契约

所有预设均存放在 `src/data/presets/` 下，且必须同时满足前端 [scene.ts](file:///d:/program/developHsienXinning/src/types/scene.ts)、后端 [schema.mjs](file:///d:/program/developHsienXinning/functions/schema.mjs) 与校验脚本 [validate-presets.mjs](file:///d:/program/developHsienXinning/scripts/validate-presets.mjs)。

### 2.1 局部坐标系与分类归属

- **局部原点**：`(0, 0, 0)` 位于部件占地（`footprint`）的水平正中心，且 **`y = 0` 是地面/台面承托平面**；`+Y` 朝上，`+Z` 朝前（正面朝向用户），`+X` 朝右。
- **旋转顺序**：`rotation: [rx, ry, rz]` 使用**角度制（degree）**，按 Three.js 默认 `XYZ` 欧拉顺序（`M = R_x * R_y * R_z`）。
- **预设存放目录**：
  - `furniture.json`：室内家具（`layer: "furniture"`）
  - `props.json`：通用小摆件、生物与交互道具（`layer: "prop"`）
  - `outdoor.json`：草地/户外植物、栅栏、风车、花丛、羊群等（`furniture` 或 `prop`）
  - `rugs.json`：地毯（`layer: "rug"`, `heightTier: "flat"`）
  - `walls.json`：墙挂件（`layer: "prop"`, `mount: "wall"`）
  - `terrain.json`：地形方块（`layer: "terrain"`, `heightTier: "terrain"`, `footprint: [1, 1]`）

### 2.2 包围盒与图元数量限制

| 规则项 | 硬性限制 | 实操建议 |
| --- | --- | --- |
| `footprint` 水平范围 | `[1, 1]` → `x,z ∈ [-0.5, 0.5]`<br>`[2, 1]` → `x ∈ [-1.0, 1.0], z ∈ [-0.5, 0.5]`<br>`[2, 2]` → `x,z ∈ [-1.0, 1.0]` | 主轮廓建议收在安全区内（如 `±0.46` / `±0.96`），只留最外缘叶片/脚座微探至 `±0.48` |
| `heightTier` 高度上限 | `flat <= 0.06` / `terrain <= 0.50`<br>`low <= 0.50` / `medium <= 1.00`<br>`high <= 1.80` | 贴地底面要求 **`minY >= 0`**（建议实测 `minY >= 0.002` 防浮点误差报错）；地毯 `maxY <= 0.10` |
| 图元数上限 (`primitives`) | **`1..48`** | 精选模型推荐 **`28–45` 个**（例：`furn-cotton-sofa` 36 个、`furn-lush-bush` 41 个、`prop-flower-patch` 45 个） |
| `scale` 缩放范围 | 三个数且每轴 **`[0.05, 6]`** | 超扁花瓣或极细配件也不可低于 `0.05` |
| `color` 格式 | 严格 6 位 `#RRGGBB` | 如 `#fff8ee`，不可用 3 位简写、透明 8 位或 `rgb()` |
| `id` 格式 | `^[A-Za-z0-9][A-Za-z0-9_-]{1,79}$` | 全 `src/data/presets/*.json` 内必须全局唯一 |

> 校验脚本 `validate-presets.mjs` 会用缩放后半轴尺寸乘 `|eulerXYZMatrix|` 计算旋转 AABB，因此斜插图元或斜放木腿需格外确认 `minY >= 0`（详见第 4 节）。

### 2.3 升级旧预设时的「无损存档刷新」契约

[presetRefresh.ts](file:///d:/program/developHsienXinning/src/components/scene/presetRefresh.ts) 会在渲染时自动将用户已有存档中 `source: "preset"` 的旧物体替换为新版预设图元，但前提是以下 **7 个契约字段必须与原预设完全一致**：

- `id`、`layer`、`footprint`、`heightTier`、`mount`（缺省为 `"floor"`）、`surfaceHeight`、`surfaces`

> 升级已有模型时**严禁改动以上字段**，否则旧存档将直接回退渲染老模型；且若原有模型包含 `interactiveType` / `behavior` / `envs` / `connectGroup` 等玩法字段，也应原样保留。

### 2.4 家具台面（`surfaceHeight` / `surfaces`）与墙面高度

- **单台面家具（`surfaceHeight`）**：摆件落于其正上方时，地面抬升高度严格等于 `surfaceHeight`。**视觉承托面最高弧面/平面必须与 `surfaceHeight` 误差 `<= 0.005m`**（例如沙发 `surfaceHeight: 0.45`，坐垫顶部设为 `y = 0.450`），且避免在正中放置高耸硬障碍物遮挡摆件。
- **多层台面家具（`surfaces`）**：如书架 `surfaces[].height` 自低向高声明，同样不得高于 `maxY`，每层上方需留出净空让书堆/花瓶安放。
- **墙挂件（`mount: "wall"`）**：必须是 `layer: "prop"`，声明非负 `wallHeight`，且满足 `wallHeight + 模型最大高度 <= 4.2`（`WALL_MAX_HEIGHT`），不能声明台面。

### 2.5 特效挂点（`PartRenderer.tsx`）与连接组（`connectGroup`）

[PartRenderer.tsx](file:///d:/program/developHsienXinning/src/components/scene/PartRenderer.tsx) 对特定 `id` 与 `connectGroup` 做了渲染期绑定，修改对应模型时**必须保留结构约定**：

| 特殊 ID / `connectGroup` | 渲染期特殊逻辑 | 建模注意事项 |
| --- | --- | --- |
| `prop-campfire` | 切掉最后 2 个图元（`slice(0, -2)`），由 `CampfireFX` 实时火焰/烟雾替代 | 最后 2 个图元仅作为 `PartGlyph` 缩略图/幽灵静态占位 |
| `prop-windmill` | 最后 4 个图元（`slice(-4)`）围绕 `[0, 1.25, 0.18]` 旋转 | 塔身轮毂中心必须对齐 `[0, 1.25, 0.18]`，最后 4 个图元专留作扇叶 |
| `prop-holo-globe` | 前 3 个图元为底座（`slice(0, 3)`），其余整体上下悬浮自转 | 所有底座细节必须收敛在前 3 个图元内 |
| `prop-flower-patch` | 不切片；叠加 `FlowerBeeFX` 双蜜蜂在 `y ≈ 0.43 ± 0.05`、`r ≈ 0.24` 盘旋 | 花朵最高点建议压在 `y <= 0.40`，为蜜蜂留出清晰飞行空间 |
| `prop-phonograph` / `prop-garden-fountain` | 叠加转盘音符粒子 / 中心涌泉水柱 | 不要在对应特效锚点上实心封死空间 |
| `connectGroup`: `rug_*` / `fence_wood` / `bush_hedge` / `terrain_*` | 相邻同组自动生成无缝桥接网格 | 相邻拼接边缘截面高度、颜色需保持连续一致 |

---

## 3. `PartSpec Pro` 图元与微纹理词典

### 3.1 五种几何体图元（[scene.ts](file:///d:/program/developHsienXinning/src/types/scene.ts#L125-L198)）

| `kind` | 专属尺寸字段 | 高阶造型字段 | 适用造型举例 |
| --- | --- | --- | --- |
| `roundedBox` | `size: [宽, 高, 深]`<br>`radius?: number` | `rotation`, `scale`, `material` | **首选大块软包**：桌面、书架、沙发大坐垫、方抱枕（`radius ≈ min边长 * 0.42..0.48` 时无球体极点伪影） |
| `cylinder` | `radius`（底面半径）, `height`<br>`radialSegments?` | **`radiusTop?: number`**（顶面半径）, `rotation`, `scale`, `material` | **锥台造型神器**：上宽下窄实木沙发腿、上收下宽花茎/菌柄、倒钟形风铃草冠、圆盘土坡底托 |
| `sphere` | `radius`, `segments?` | **`scale?: [x, y, z]`**, `rotation`, `material` | **有机曲面核心**：压扁花瓣、鹅卵石、树冠/灌木叶簇、微扁拉扣、蘑菇菌盖、舒展阔叶 |
| `capsule` | `radius`, `length`（总高 `length + 2*radius`） | `rotation`, `scale`, `material` | 圆润滚边/piping、沙发卷边扶手、同心包裹披毯、枝条、热狗式头枕卷 |
| `torus` | `radius`（环心半径）, `tube`（管半径）, `arc?` | `rotation`, `scale`, `material` | 杯耳、泳圈、星港灯环、花环、编织纹滚边 |

> **关键细节**：`roundedBox` 内置安全倒角钳位 `Math.min(radius ?? 0.035, w * 0.42, h * 0.42, d * 0.42)`（[PartRenderer.tsx](file:///d:/program/developHsienXinning/src/components/scene/PartRenderer.tsx#L114-L122)）。想做出面包/泡芙般光滑的圆角方块，可直接将 `radius` 设为最短边的一半左右（如高 `0.176` 配 `radius: 0.084`）。

### 3.2 七种程序化微纹理（`material?: PartMaterialKind`）

[getPartMaterialTexture](file:///d:/program/developHsienXinning/src/components/scene/toonMaterials.tsx#L1059-L1221) 为特定材质叠加中性高亮 256px 无缝微纹理（不会把亮奶油底色弄脏）：

| `material` 值 | 视觉表现 | 适用部位 |
| --- | --- | --- |
| `"matte"`（或省略） | 纯净无纹理柔光玩具面 | 花瓣、蛋糕糖霜、花蕊、灯罩、卡通角色皮肤 |
| `"ceramic"` | 光洁细润陶瓷感（无噪点纹理） | 瓷杯、花瓶、黄铜脚套、家具小纽扣、光泽菌盖 |
| `"fabric"` | 细腻十字布纹与编织感 | 沙发坐垫、靠背、抱枕、针织披毯、地毯织面 |
| `"wood"` | 温润波浪木纹带色层 | 实木沙发脚与底框、桌板、栅栏、书架层板、灌木小枝干 |
| `"foliage"` | 柔和手绘水彩斑驳与细腻叶芽点彩（2× 平铺） | 草皮顶面、灌木叶冠、花丛叶垫、花茎与叶萼 |
| `"stone"` | 横向沉积岩层与温和微砾石（2× 平铺） | 地形崖壁泥土、花丛土坡底、鹅卵石、石阶砖石 |
| `"water"` | 通透水波椭圆涟漪（`roughness/tint` 配合水色） | 水块表面、喷泉池水面 |

### 3.3 NookVerse 奶油微缩调色板推荐

- **温暖奶油织物/奶油面**：`#fffcf6`（高光垫面）、`#fff8ee` / `#f6e7d4`（主奶油）、`#eedbc4` / `#e9d2b5`（滚边/暗层）
- **温润实木 & 焦糖金**：`#c8956a`（浅橡木框）、`#b37d54`（实木脚）、`#7b634b`（湿润泥土）、`#f2c56e` / `#ebc06f`（柔亮黄铜/拉扣）
- **森系三阶绿植梯度**：底影深绿 `#4f8b3f` / `#548e42` → 中调草绿 `#77b658` / `#86c464` → 顶层嫩芽绿 `#9ed573` / `#b2df86`
- **糖霜马卡龙点缀**：草莓粉 `#f6a8b4`、蜜桃橘 `#f4b7a5` / `#ffab85`、鼠尾草绿 `#a8d49b`、鹅黄 `#ffe17d`、薰衣草紫 `#c8b2f5`、莓红 `#ec657c`

---

## 4. 实战打磨总结的 6 条高阶技巧与避坑指南

> 以下 6 条经验全部来自本仓库近期对标杆模型实景 Chromium 验收后的修模总结，能直接帮你避开“数学通过但画面不好看”的问题：

1. **大面积软包 & 方抱枕：优先用大圆角 `roundedBox`，慎用大面积压扁 `sphere`**
   - **坑点**：用低分段（如 16 段）的扁平 `sphere` 做沙发大坐垫或宽靠背时，顶面会出现明显的多边形极点圆环与纵向经线折痕，且抱枕用 `sphere` 容易像圆形马卡龙饼。
   - **正解**：坐垫使用 `roundedBox` + 接近半高的 `radius`（例如 `size: [0.73, 0.176, 0.65], radius: 0.084`），方圆抱枕用 `roundedBox`（`size: [0.27, 0.25, 0.125], radius: 0.055`），既有泡芙软包弧度，顶面又丝滑无极点伪影。
2. **自然绿植：拒绝“大圆盘底座 + 4 个光秃大绿球”，用小簇高叠层 + 外延叶片**
   - **坑点**：草地植物如果用宽大圆柱做底盘，看起来像“端在棕色托盘上”；只用 3–4 颗 `r >= 0.15` 的光滑大球，则像塑料气球堆。
   - **正解**：底盘土坡收窄为被叶裙半遮的矮小圆台（`radius: 0.26, radiusTop: 0.19`），上方用 **8–12+ 个尺寸渐变的 `sphere` + `scale` 叶簇**按“深绿底 → 中绿簇 → 浅绿顶芽”叠层，再在边缘探出 2–3 片压扁斜叶（`scale: [1.65, 0.20, 0.65]`）并点缀鹅卵石与侧旁小蘑菇（留足前景净空别被叶垫挡住）。
3. **垂花/锥度零件：巧用 `cylinder + radiusTop`，花萼需完全包住花冠窄颈**
   - 花茎、蘑菇柄、锥形沙发木腿均用 `radiusTop != radius` 的 `cylinder` 一次成型；若花萼叠在倒钟形花冠（如风铃草）顶部，花萼底部半径要明显大于花冠 `radiusTop`（如 `0.034 > 0.022`），防止细缝透白穿模。
   - 垂花的花茎应**向侧后方微微弯折并从下方绕开悬垂花冠接入顶部花萼**，切忌花茎垂直穿过花铃开口，否则远看像一把插在杆上的小台灯。
4. **有腿家具：在 45° 俯视视角下留足 `0.14–0.18m` 腿高净空**
   - 玩家主视角是 `35°–45°` 俯视。腿高若低于 `0.11m`，在透视下会被底框完全遮挡，整件家具像“趴在地上”；建议腿长至少 `0.14–0.16m`，搭配微撇倾角（`rotation: [±5, 0, ±5]`）与独立 `ceramic` 金属脚套。
5. **旋转圆柱/斜叶校验与 `minY` 守则**
   - `validate-presets.mjs` 对带 `rotation` 的图元按旋转包围盒校验 `minY >= 0`，其中 `cylinder` 取 `max(radius, radiusTop)` 作为水平半径参与旋转计算——因此微倾斜的木腿/脚套或斜向外延的阔叶非常容易踩到 `-0.003` 的负 `minY` 报错，建议落地贴地件至少留 `0.002m` 的安全余量（实操先算 `posY - ey >= 0.002`）。
6. **织物贴合 & 邻居布局意识**
   - **扶手披毯**：用与扶手圆卷同圆心、半径多出 `+0.006..0.008m` 的 `capsule` 作为顶部包覆弯面（如扶手 `r=0.105` → 披毯顶 `r=0.112`），绝不用方正 `roundedBox` 硬压在圆柱卷上。
   - **扣子/装饰物视觉中心**：靠垫斜插进 `surfaceHeight: 0.45` 的坐垫后，下端约 `2–4cm` 会陷入软包；正面中心纽扣需要按“坐垫以上可见部分的视觉正中”微微上移 `5–8mm`，才不会显得往下滑。
   - **邻格防穿模**：动工前先核对 [index.ts](file:///d:/program/developHsienXinning/src/data/presets/index.ts) 中 `DEFAULT_LAYOUTS_BY_ENV` 的相邻物体（例如暖屋中 `furn-side-table` 在沙发 `-X` 侧 `(1, 4)`，因此披毯特意搭在开阔的 `+X` 右侧扶手）。

---

## 5. 标准 6 步建模工作流（SOP）

1. **定契约与场景定位**：确定 `layer`、`footprint`、`heightTier`、`envs`、是否需要 `surfaceHeight`/`surfaces`、`connectGroup` 或 `interactiveType`/`behavior`；若是升级旧件，锁定 7 个不可变字段并检查 `DEFAULT_LAYOUTS_BY_ENV` 周边摆位。
2. **三段式结构拆解（预算约 `28–45` 个图元）**：
   - **主轮廓（40%）**：接地底座/四腿/地台/主体体块，确立清晰稳定的剪影与占地感；
   - **二级特征（35%）**：分层叶簇、靠背扶手、多瓣花冠、披毯抱枕等塑造软萌手办体量与层次；
   - **故事细节（25%）**：拉扣、滚边缝线、金属脚套、鹅卵石、小蘑菇、花蕊芽点（善用 `< 0.08m` 免阴影点缀）。
3. **材质与三阶配色**：按部件物理属性分配 `wood` / `fabric` / `foliage` / `stone` / `ceramic` / `matte` / `water`，保证相邻体块至少有 `6%–15%` 的明度差或暖冷/材质反差。
4. **编写 JSON 并校准几何**：先手算关键旋转图元 `minY >= 0.002`、台面 `y === surfaceHeight` 与点缀贴表偏移，再写入 `src/data/presets/*.json`（或在 `workspace-b/models/` 起草后合入）。
5. **运行四项自动校验门禁**（全部 Exit 0 后才进入目视验收）：
   ```powershell
   npm run validate:presets
   npx tsc --noEmit
   npm run check:function
   npm run build
   ```
6. **多角度实景视觉验收与精修（必须）**：
   - 启动本地服务（如 `npx vite --host 127.0.0.1 --port 5199`），分别拉近镜头 inspect：
     1) 45° 正侧近景（`晴昼` + `黄昏`，检查极点伪影、接缝、腿长净空与穿模）；
     2) 打开建造栏检查该部件在 `PartGlyph` 缩略图中的轮廓辨识度；
   - 发现哪怕 1 处小穿插/浮空/暗面沉闷，立即微调参数、重跑 `validate:presets` 并再截图复核，直到肉眼无瑕疵。

---

## 6. 仓库内 4 个精工标杆模型参考

新写或升级模型前，推荐直接对照阅读以下已通过实景验收的标杆源码：

| 标杆 ID | 中文名称 | 文件位置 | 重点学习技法 |
| --- | --- | --- | --- |
| `terrain-grass` | 草皮方块（14 图元） | [terrain.json](file:///d:/program/developHsienXinning/src/data/presets/terrain.json#L3-L134) | `stone` 崖壁叠层 + `foliage` 草帽压边 + 外凸碎石与三色野花点缀；配合 [PartRenderer.tsx](file:///d:/program/developHsienXinning/src/components/scene/PartRenderer.tsx#L455-L620) 的跨格无缝桥接 |
| `furn-lush-bush` | 森系奶油灌木丛（41 图元） | [outdoor.json](file:///d:/program/developHsienXinning/src/data/presets/outdoor.json#L1648-L2020) | 有机圆台土坡 + 三色 `foliage` 叶簇渐变叠层（深影→中调→嫩顶）+ 鹅卵石与微缩三瓣小花 + `bush_hedge` 相邻灌木融合 |
| `prop-flower-patch` | 蜜蜂奶油花丛（45 图元） | [outdoor.json](file:///d:/program/developHsienXinning/src/data/presets/outdoor.json) | 藏边矮土坡 + 四种迥异立体花型（5 瓣雏菊、高枝洋甘菊、侧绕茎悬垂风铃草、合抱郁金香）+ 并肩双朵波点小蘑菇 + 为 `FlowerBeeFX` 留白飞行区 |
| `furn-cotton-sofa` | 奶油泡芙双人沙发（36 图元） | [furniture.json](file:///d:/program/developHsienXinning/src/data/presets/furniture.json) | 细长外撇橡木腿与 `ceramic` 黄铜脚套 + 丝滑大圆角 `roundedBox` 泡芙垫（严格对齐 `surfaceHeight: 0.45`）+ 同心 `capsule` 扶手披毯 + 方圆软抱枕 |

---

## 7. 可直接复制给其他 AI 的任务指令模板

### 模板 A：新增一件预设模型

```text
请先阅读以下文档再动手建模：
1. docs/MODELING_GUIDE_FOR_AI.md
2. docs/VISUAL_HANDOFF.md
3. src/data/presets/index.ts（确认开局布局周边格位，避免穿模）

任务：为「<填写场景，如：温暖小屋 / 青青草地 / 空间站>」新增一件 3D 预设模型「<中文名称>」（id: <英文id>）。
规格要求：
- layer: "<furniture | prop | rug>"，footprint: [<w>, <d>]，heightTier: "<low | medium | high | flat>"，envs: ["<room | grassland | station>"]
- <如需放小摆件，填：surfaceHeight: 0.xx；如需点击交互，填：interactiveType: "bounce"|"toggle">
- 请严格按照 docs/MODELING_GUIDE_FOR_AI.md 的 PartSpec Pro（scale / radiusTop / 7 种 material 微纹理）与 6 步工作流雕琢 28–44 个图元，合理拆解主轮廓、二级结构与故事细节，并避开大平面压扁球体极点伪影与低矮遮挡。
- 将成品写入对应的 src/data/presets/*.json，完成后必须运行：
  1) npm run validate:presets
  2) npx tsc --noEmit
  3) npm run check:function
  4) npm run build
- 如环境支持浏览器，请拉近镜头在晴昼/黄昏与建造栏缩略图下截图检查，确认无穿模、浮空、底面透空后再交付。
```

### 模板 B：升级一件现有预设模型

```text
请先阅读 docs/MODELING_GUIDE_FOR_AI.md（特别是 2.3 节无损刷新契约与第 4、6 节实战避坑清单）。

任务：升级现有预设模型 `<填写已有 id，如：prop-ceramic-lamp / furn-tatami-bed>`（位于 `src/data/presets/<对应.json>`）。
硬约束：
1. 严禁修改 id、layer、footprint、heightTier、mount、surfaceHeight、surfaces（保证 presetRefresh.ts 自动无损刷新旧存档），并完整保留 interactiveType / behavior / envs / connectGroup 与 PartRenderer.tsx 特殊 FX 顺序约定（若有）。
2. 利用 PartSpec Pro（scale、cylinder.radiusTop、material 微纹理）全面重构造型体积、材质反差与微缩手办故事细节（图元数控制在 28–45 个，minY >= 0.002）。
3. 完成后跑通 npm run validate:presets、npx tsc --noEmit、npm run check:function、npm run build，并在浏览器拉近至 45° 近景（晴昼/黄昏）与建造栏检查 PartGlyph 缩略图，修完所有瑕疵再汇报。
```
