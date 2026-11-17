# 🌸 樱花火车站 · 重构版 (Sakuranohana Station)

基于 **React 19 + Three.js (@react-three/fiber) + Tailwind CSS** 的全新重构版本，位于独立隔离的 `gemini/` 目录下，完全未变动主项目原有文件。

---

## 🚀 启动与预览方式

### 方式 1：通过主项目已有的 Dev Server 打开
如果本地已经运行（或运行）开发服务器：
```bash
npm run dev
```
在浏览器中直接访问重构页面：
👉 **http://127.0.0.1:5173/gemini/index.html** 或 **http://localhost:5173/gemini/index.html**

---

### 方式 2：单独启动 gemini 目录
```bash
npx vite gemini --open
```

### 方式 3：直接构建并预览
```bash
npx vite build gemini
npx vite preview gemini
```

---

## ✨ 核心重构与亮点特色

### 1. 🎨 极致的日系三渲二动画美学 (Cel-Shading & Atmosphere)
- **4 大大师级招牌时序预设**：
  - ☀️ **明媚正午 (Spring Noon)**：春樱烂漫，翠蓝天空与纯白积云。
  - 🌇 **落日暮色 (Sunset Magic Hour)**：新海诚式暮紫金霞、暖色轮廓边缘光与平台暖灯。
  - 🌸 **樱吹雪 (Sakura Blizzard)**：千瓣樱花卷入春风漩涡，落英缤纷。
  - 🌌 **静谧星夜 (Starry Celestial Night)**：深邃靛蓝星穹，1200+ 颗微闪群星与萤火虫光斑。
  - 🌧️ **细雨微风 (Spring Drizzle)**：雨丝纷飞，雨伞微光与朦胧远山雾气。
- **全动态 24 小时天球系统**：平滑插值晨曦、正午、黄昏与深夜光影，支持随时暂停与时间倍速调节。

### 2. 🚂 复古江之电电车与电动铁道口 (Retro Train & Crossing Gate)
- **复古双编组电铁**：
  - 经典乳白 + 复古墨绿双色涂装，金色装饰腰线与车顶受电弓（菱形受电弓与绝缘子构件）。
  - 车头动态卷帘行先屏（🌸 桜ノ花 行き / 普通 LOCAL）。
  - 夜间温润车窗内透光与头尾灯光锥。
  - 列车进站平滑减速、车门自动开启、乘客上下车、鸣笛离站物理模拟。
- **经典日式铁道口（踏切）**：
  - 黑黄警示斜杠、双联红闪警示灯交替发光。
  - 遮断机机械臂在列车进出站时自动平滑升降。

### 3. 🎵 纯原生 Web Audio 沉浸音效引擎 (无外部素材依赖)
内置基于 Web Audio API 振荡器与滤波器的实时音效合成器，无需下载任何 mp3 即可发出真实空灵的声音：
- **汽笛声 (Train Whistle)**：经典复古电车双音和弦汽笛。
- **踏切警报 (Crossing Bell)**：清脆真实的“叮咚叮咚”警报音。
- **和风风铃 (Wind Chime)**：五声音阶清透金属风铃。
- **站长猫叫 (Cat Meow)**：声道共振峰模拟的软萌“喵呜~”声。
- **自贩机落币与落罐声**、**铁轨轨缝运转节奏声 (Click-Clack)**。

### 4. 🐾 趣味交互与平台彩蛋
- **站长小咪（三花猫）**：戴着深蓝站长帽在长椅上打盹，身躯轻微呼吸起伏、尾巴摇摆。点击猫咪可触发撒娇猫叫与爱心粒子！
- **自动售货机 (自贩机)**：展出樱花气泡水、宇治抹茶、皇家奶茶、炭火咖啡、波子汽水等。点击任意饮料即可投入硬币并落罐！
- **木构候车亭与时钟**：包含实时转动的秒针复古壁钟、木刻站名标牌（🌸 桜ノ花 / さくらのはな）与发车时刻表。
- **动态旅客**：晴天候车，雨天自动撑起半透明各色雨伞；车门开启时步入车厢。

### 5. 🎥 5 大多维运镜与拍照工作台
- 🕹️ **自由视角 (Free Orbit)**：支持 360° 旋转、缩放与视角平移。
- 🎬 **电影巡游 (Cinematic Director)**：新海诚动画电影镜头无缝切换（远景谷地、贴轨俯冲、站台追踪、踏切特写）。
- 🚋 **车窗视角 (Train POV)**：坐在车厢靠窗座位上，随着列车缓缓驶入小站。
- 🚶 **站台视角 (Platform POV)**：第一人称站在站台落樱树下。
- 📸 **专业拍照模式 (Photo Mode)**：支持构图九宫格、焦距 FOV 调节、日系色彩滤镜（樱粉胶片、新海诚晴空、吉卜力夏风、复古怀旧）与闪光快门快照！

---

## 📁 目录架构说明

```
gemini/
├── index.html                   # 独立多页面入口
├── main.tsx                     # 根挂载脚本
├── styles.css                   # Tailwind 样式与毛玻璃样式
├── App.tsx                      # 顶层布局与键盘快捷键
├── tsconfig.json                # 隔离的 TypeScript 配置
├── state/
│   └── stationStore.ts          # Zustand 全局时序、列车、相机与互动状态
├── audio/
│   └── soundEngine.ts           # Web Audio 实时程序化音效合成引擎
├── scene/
│   ├── StationCanvas.tsx        # Three.js Canvas 场景根节点 (含 Bloom 与 Vignette)
│   ├── toonMaterials.tsx        # 三渲二材质与日系调色板生成器
│   ├── environment/
│   │   ├── SkyAndAtmosphere.tsx # 24h 动态天球、云团、太阳/月亮、群星与萤火
│   │   ├── Landscape.tsx        # 远山、双轨铁道、碎石道床、草地与野花
│   │   └── WeatherEffects.tsx   # 细雨雨丝与轻雪粒子特效
│   ├── nature/
│   │   └── SakuraTrees.tsx      # 苍劲木质樱花树与花吹雪漩涡粒子系统
│   ├── railway/
│   │   ├── RetroTrain.tsx       # 复古双节电铁、受电弓、车门与客舱内饰
│   │   └── TrainCrossing.tsx    # 踏切警报柱、交替红灯与升降遮断机
│   ├── station/
│   │   ├── StationStructure.tsx # 木构候车站、站牌、运转挂钟、红色邮筒、自行车
│   │   ├── VendingMachine.tsx   # 可交互发光自贩机与掉落饮料
│   │   ├── StationCat.tsx       # 长椅上的站长三花猫（支持抚摸撸猫）
│   │   └── Passengers.tsx       # 候车与撑伞上下车旅客
│   └── camera/
│       └── CameraDirector.tsx   # 自由/电影/车窗/站台运镜控制器
└── ui/
    ├── OverlayUI.tsx            # 现代化日系玻璃拟态控制台
    ├── AudioControls.tsx        # 音效互动按键与静音切换
    ├── CameraSelector.tsx       # 镜头模式切换胶囊
    ├── TimetableModal.tsx       # 车站物语与详细时刻表弹窗
    ├── DrinkDispensePopup.tsx   # 自贩机掉落提示
    └── PhotoModeModal.tsx       # 拍照构图与滤镜模式
```
