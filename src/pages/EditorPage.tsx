import {
  BookmarkIcon,
  CameraIcon,
  CheckCircle2Icon,
  CheckIcon,
  ChevronDownIcon,
  CompassIcon,
  DicesIcon,
  EyeOffIcon,
  FlameIcon,
  FrameIcon,
  GripVerticalIcon,
  GridIcon,
  HammerIcon,
  HeartIcon,
  HomeIcon,
  LayersIcon,
  LayoutGridIcon,
  Loader2Icon,
  MoonIcon,
  MountainIcon,
  RocketIcon,
  RotateCwIcon,
  SaveIcon,
  SearchIcon,
  ShuffleIcon,
  SparklesIcon,
  SunIcon,
  SunriseIcon,
  Trash2Icon,
  TrophyIcon,
  WandSparklesIcon,
  XCircleIcon,
  XIcon,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import {
  OnboardingOverlay,
  shouldShowOnboarding,
} from "@/src/components/game/OnboardingOverlay";
import { PocketMenuPopover } from "@/src/components/game/PocketMenuPopover";
import { WorldPlazaModal } from "@/src/components/game/WorldPlazaModal";
import {
  SceneCanvas,
  type GhostPreview,
  type SceneCanvasHandle,
} from "@/src/components/scene/SceneCanvas";
import {
  CAMERA_PRESETS,
  STAGE_MOOD_META,
  type CameraPreset,
  type StageMood,
} from "@/src/components/scene/toonMaterials";
import { AchievementDialog } from "@/src/components/studio/AchievementDialog";
import { AiPartDialog } from "@/src/components/studio/AiPartDialog";
import { DesignerJsonDrawer } from "@/src/components/studio/DesignerJsonDrawer";
import { PartGlyph } from "@/src/components/studio/PartGlyph";
import { PRESET_PARTS } from "@/src/data/presets";
import {
  HANDHELD_LANDSCAPE_QUERY,
  useMediaQuery,
} from "@/src/hooks/use-media-query";
import {
  ApiError,
  deleteMyPart,
  getScene,
  listMyParts,
  listScenes,
  saveScene as saveSceneApi,
  toggleFavorite,
  toggleLike,
} from "@/src/lib/api";
import { DEFAULT_SCENE_TITLE } from "@/src/lib/brand";
import { navigate, useDocumentTitle } from "@/src/lib/router";
import {
  resolveBaseY,
  rotatedFootprint,
  supportOptionsFor,
  type PlaceCheck,
  type WallPlaceCheck,
} from "@/src/lib/sceneRules";
import {
  ACHIEVEMENTS,
  useAchievementStore,
} from "@/src/store/useAchievementStore";
import { useSceneStore } from "@/src/store/useSceneStore";
import {
  ENV_META,
  FOOTPRINT_LABEL,
  GRID_SIZE,
  HEIGHT_TIER_LABEL,
  WALL_SEGMENT_HEIGHT,
  WALL_STYLES,
  isWallPart,
  partPhysicalFootprint,
  wallMountHeight,
  type EnvId,
  type PartLayer,
  type PartSpec,
} from "@/src/types/scene";
import type { SceneSummary } from "@/src/types/social";
import { cn } from "@/lib/utils";

type LibraryTab = "preset" | "mine";
type LayerFilter = "all" | PartLayer | "wall" | "wallBuild";

const MOOD_ICONS: Record<StageMood, typeof SunIcon> = {
  day: SunIcon,
  sunset: SunriseIcon,
  night: MoonIcon,
};

const MOOD_ORDER: StageMood[] = ["day", "sunset", "night"];

const CAMERA_SHORT_LABEL: Record<CameraPreset, string> = {
  iso: "等轴",
  front: "平视",
  top: "俯瞰",
  close: "特写",
};

const CATEGORY_META: Record<
  LayerFilter,
  { label: string; short: string; icon: typeof LayoutGridIcon }
> = {
  all: { label: "全部", short: "全部", icon: LayoutGridIcon },
  terrain: { label: "地形", short: "地形", icon: MountainIcon },
  wallBuild: { label: "墙体", short: "墙体", icon: HammerIcon },
  furniture: { label: "家具", short: "家具", icon: HomeIcon },
  prop: { label: "摆件", short: "摆件", icon: SparklesIcon },
  rug: { label: "地毯", short: "地毯", icon: LayersIcon },
  wall: { label: "墙饰", short: "墙饰", icon: FrameIcon },
};

function baseLabel(layer: PartLayer, baseY: number): string {
  if (layer === "rug") return "贴地 · y = 0";
  if (layer === "furniture") {
    return baseY > 0.05 ? "地毯之上 · +0.06m" : "地面 · y = 0";
  }
  if (baseY > 0.05) return `台面之上 · +${baseY.toFixed(2)}m`;
  return "地面 · y = 0";
}

function placementReason(check: PlaceCheck | null): string {
  if (!check) return "移动指针到网格预览落点";
  if (check.reason === "out_of_bounds") {
    return `超出 ${GRID_SIZE}m × ${GRID_SIZE}m 沙盘范围`;
  }
  if (check.reason === "layer_overlap") {
    return check.blockedBy
      ? `与「${check.blockedBy.spec.name}」位置重叠`
      : "与同层部件重叠";
  }
  if (check.reason === "wall_requires_wall") return "墙饰需要安装到墙面上";
  return "此处不可放置";
}

function wallPlacementReason(check: WallPlaceCheck | null): string {
  if (!check) return "移动到墙面预览安装位置";
  if (check.reason === "out_of_bounds") return "超出墙面可安装范围";
  if (check.reason === "wall_overlap") {
    return check.blockedBy
      ? `与墙面「${check.blockedBy.spec.name}」重叠`
      : "这段墙面已被占用";
  }
  return "此处不能安装墙饰";
}

function formatSpecFootprint(
  spec: PartSpec,
  rotation: 0 | 90 | 180 | 270 = 0,
): string {
  if (spec.layer === "rug" || spec.layer === "terrain") {
    return FOOTPRINT_LABEL[spec.footprint.join(",")] ?? spec.footprint.join(" × ");
  }
  const [w, d] = partPhysicalFootprint(spec, rotation);
  const fw = Number(w.toFixed(2));
  const fd = Number(d.toFixed(2));
  return `${fw} × ${fd}m`;
}

function isBuildUiTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest("[data-build-ui]"));
}

function EnvIcon({
  envId,
  className,
}: {
  envId: EnvId;
  className?: string;
}) {
  if (envId === "station") return <RocketIcon className={className} />;
  if (envId === "grassland") return <MountainIcon className={className} />;
  return <HomeIcon className={className} />;
}

export function EditorPage({
  initialVisitSceneId,
}: {
  initialVisitSceneId?: string;
} = {}) {
  const isHandheldLandscape = useMediaQuery(HANDHELD_LANDSCAPE_QUERY);
  const items = useSceneStore((state) => state.items);
  const wallItems = useSceneStore((state) => state.wallItems);
  const terrain = useSceneStore((state) => state.terrain);
  const walls = useSceneStore((state) => state.walls);
  const envId = useSceneStore((state) => state.envId);
  const customParts = useSceneStore((state) => state.customParts);
  const draft = useSceneStore((state) => state.draft);
  const ghost = useSceneStore((state) => state.ghost);
  const ghostCheck = useSceneStore((state) => state.ghostCheck);
  const wallGhost = useSceneStore((state) => state.wallGhost);
  const terrainGhost = useSceneStore((state) => state.terrainGhost);
  const wallSegmentGhost = useSceneStore((state) => state.wallSegmentGhost);
  const terrainTool = useSceneStore((state) => state.terrainTool);
  const wallTool = useSceneStore((state) => state.wallTool);
  const selectedInstanceId = useSceneStore((state) => state.selectedInstanceId);
  const notice = useSceneStore((state) => state.notice);
  const dirty = useSceneStore((state) => state.dirty);
  const setEnvId = useSceneStore((state) => state.setEnvId);
  const startPlacing = useSceneStore((state) => state.startPlacing);
  const startWallTool = useSceneStore((state) => state.startWallTool);
  const setWallToolMode = useSceneStore((state) => state.setWallToolMode);
  const setTerrainMode = useSceneStore((state) => state.setTerrainMode);
  const setGhost = useSceneStore((state) => state.setGhost);
  const setWallGhost = useSceneStore((state) => state.setWallGhost);
  const clearWallGhost = useSceneStore((state) => state.clearWallGhost);
  const setWallSegmentGhost = useSceneStore((state) => state.setWallSegmentGhost);
  const interactCell = useSceneStore((state) => state.interactCell);
  const interactWall = useSceneStore((state) => state.interactWall);
  const interactWallSegment = useSceneStore((state) => state.interactWallSegment);
  const rotate = useSceneStore((state) => state.rotate);
  const cycleSupport = useSceneStore((state) => state.cycleSupport);
  const deleteSelected = useSceneStore((state) => state.deleteSelected);
  const clearAll = useSceneStore((state) => state.clearAll);
  const cancelTool = useSceneStore((state) => state.cancelTool);
  const mergeCustomParts = useSceneStore((state) => state.mergeCustomParts);
  const removeCustomPart = useSceneStore((state) => state.removeCustomPart);
  const markSaved = useSceneStore((state) => state.markSaved);
  const toLayout = useSceneStore((state) => state.toLayout);
  const dismissNotice = useSceneStore((state) => state.dismissNotice);

  const canvasRef = useRef<SceneCanvasHandle>(null);
  const trayScrollRef = useRef<HTMLDivElement>(null);
  const trayPointerRef = useRef<{
    pointerId: number;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
    captured: boolean;
  } | null>(null);
  const suppressTrayClickRef = useRef(false);
  const [title, setTitle] = useState(() => {
    if (typeof window === "undefined") return DEFAULT_SCENE_TITLE;
    return localStorage.getItem("xiaowu-scene-title") || DEFAULT_SCENE_TITLE;
  });
  const [sceneId, setSceneId] = useState<string | undefined>(() => {
    if (typeof window === "undefined") return undefined;
    return localStorage.getItem("xiaowu-scene-id") || undefined;
  });
  const [saving, setSaving] = useState(false);

  // 游戏 UI 状态：探索态 / 建造态 / 拜访他人世界态 / 纯净拍照态
  const [buildMode, setBuildMode] = useState(false);
  const [photoMode, setPhotoMode] = useState(false);
  const [visitingScene, setVisitingScene] = useState<SceneSummary | null>(null);
  const [visitLoading, setVisitLoading] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  const [randomBusy, setRandomBusy] = useState(false);

  // 浮层与弹出页开关
  const [worldMenuOpen, setWorldMenuOpen] = useState(false);
  const [pocketOpen, setPocketOpen] = useState(false);
  const [cameraMenuOpen, setCameraMenuOpen] = useState(false);
  const [plazaOpen, setPlazaOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [designerOpen, setDesignerOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(
    () => !initialVisitSceneId && shouldShowOnboarding(),
  );

  // 建造面板状态
  const [libraryTab, setLibraryTab] = useState<LibraryTab>("preset");
  const [layerFilter, setLayerFilter] = useState<LayerFilter>("all");
  const [crossEnvMix, setCrossEnvMix] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [interactTrigger, setInteractTrigger] = useState<{
    instanceId: string;
    nonce: number;
  } | null>(null);

  const unlockedMap = useAchievementStore((state) => state.unlocked);
  const unreadAchievements = useAchievementStore((state) => state.unreadCount);
  const unlockedCount = Object.keys(unlockedMap).length;

  // 纯表现层舞台参数（不写入存档）
  const [mood, setMood] = useState<StageMood>("day");
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("iso");
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [showGrid, setShowGrid] = useState(false);
  const [simRunning, setSimRunning] = useState(true);

  useDocumentTitle(
    visitingScene
      ? `拜访 ${visitingScene.title}`
      : buildMode
        ? `建造中 · ${title}`
        : title,
  );

  // 深链直达（例如直接打开 /room/:id）自动进入游戏内拜访模式
  useEffect(() => {
    if (!initialVisitSceneId) {
      setVisitingScene(null);
      return;
    }
    let ignore = false;
    setVisitLoading(true);
    cancelTool();
    setBuildMode(false);
    getScene(initialVisitSceneId)
      .then((res) => {
        if (ignore) return;
        setVisitingScene(res.scene);
      })
      .catch((err) => {
        if (ignore) return;
        toast.error(
          err instanceof Error ? err.message : "未能打开该世界，已回到自己的角落",
        );
        navigate("/", { replace: true });
      })
      .finally(() => {
        if (!ignore) setVisitLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [initialVisitSceneId, cancelTool]);

  useEffect(() => {
    let ignore = false;
    listMyParts()
      .then((parts) => {
        if (!ignore) mergeCustomParts(parts);
      })
      .catch(() => {
        // 个人部件库不可用时不打扰主流程；预设仍然可用。
      });
    return () => {
      ignore = true;
    };
  }, [mergeCustomParts]);

  useEffect(() => {
    if (!notice) return;
    const id = String(notice.nonce);
    if (notice.tone === "error") toast.error(notice.message, { id });
    else toast.info(notice.message, { id });
    dismissNotice();
  }, [notice, dismissNotice]);

  const enterBuildMode = useCallback(() => {
    setVisitingScene(null);
    setWorldMenuOpen(false);
    setPocketOpen(false);
    setCameraMenuOpen(false);
    setPlazaOpen(false);
    setBuildMode(true);
    setShowGrid(true);
  }, []);

  const exitBuildMode = useCallback(() => {
    cancelTool();
    setBuildMode(false);
    setShowGrid(false);
    setSearchOpen(false);
  }, [cancelTool]);

  const handleVisitScene = useCallback(
    (scene: SceneSummary) => {
      cancelTool();
      setBuildMode(false);
      setShowGrid(false);
      setWorldMenuOpen(false);
      setPocketOpen(false);
      setCameraMenuOpen(false);
      setPlazaOpen(false);
      setVisitingScene(scene);
      toast.success(`正在拜访「${scene.title}」`);
    },
    [cancelTool],
  );

  const handleExitVisit = useCallback(() => {
    setVisitingScene(null);
    if (initialVisitSceneId) {
      navigate("/", { replace: true });
    }
  }, [initialVisitSceneId]);

  const handleGoRandomWorld = useCallback(async () => {
    if (randomBusy) return;
    setRandomBusy(true);
    try {
      const res = await listScenes("plaza");
      const list = res.scenes;
      if (list.length === 0) {
        toast.info("广场暂时没有其他世界可传送");
        return;
      }
      const withoutCurrent = list.filter(
        (s) => s.id !== visitingScene?.id && s.id !== sceneId,
      );
      const pool =
        withoutCurrent.length > 0
          ? withoutCurrent
          : list.filter((s) => s.id !== visitingScene?.id);
      const finalPool = pool.length > 0 ? pool : list;
      const picked = finalPool[Math.floor(Math.random() * finalPool.length)];
      handleVisitScene(picked);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "随机传送失败，请重试");
    } finally {
      setRandomBusy(false);
    }
  }, [handleVisitScene, randomBusy, sceneId, visitingScene?.id]);

  const handleVisitLike = async () => {
    if (!visitingScene || likeBusy) return;
    setLikeBusy(true);
    try {
      const res = await toggleLike(visitingScene.id);
      setVisitingScene({
        ...visitingScene,
        liked: res.liked,
        likeCount: res.likeCount,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "点赞失败");
    } finally {
      setLikeBusy(false);
    }
  };

  const handleVisitFavorite = async () => {
    if (!visitingScene || favoriteBusy) return;
    setFavoriteBusy(true);
    try {
      const res = await toggleFavorite(visitingScene.id);
      setVisitingScene({
        ...visitingScene,
        favorited: res.favorited,
        favoriteCount: res.favoriteCount,
      });
      toast.success(res.favorited ? "已收藏该世界" : "已取消收藏");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "收藏失败");
    } finally {
      setFavoriteBusy(false);
    }
  };

  const handlePickCell = useCallback(
    (cell: { x: number; z: number }) => interactCell(cell.x, cell.z),
    [interactCell],
  );

  const handleSelectItem = useCallback((instanceId: string) => {
    const state = useSceneStore.getState();
    if (state.draft) return false;
    state.selectInstance(instanceId);
    return true;
  }, []);

  const ghostPreview = useMemo<GhostPreview | null>(() => {
    if (!draft || isWallPart(draft.spec) || !ghost) return null;
    const baseY = resolveBaseY(
      draft.spec,
      ghost.x,
      ghost.z,
      draft.rotation,
      items,
      draft.instanceId,
      draft.supportId,
      terrain,
    );
    return {
      spec: draft.spec,
      x: ghost.x,
      z: ghost.z,
      rotation: draft.rotation,
      baseY,
      valid: Boolean(ghostCheck?.ok),
    };
  }, [draft, ghost, ghostCheck, items, terrain]);

  const wallGhostPreview = useMemo(() => {
    if (!draft || !isWallPart(draft.spec) || !wallGhost) return null;
    return {
      spec: draft.spec,
      target: wallGhost.target,
      x: wallGhost.x,
      baseY: wallMountHeight(draft.spec),
      valid: wallGhost.check.ok,
    };
  }, [draft, wallGhost]);

  const catalog = libraryTab === "preset" ? PRESET_PARTS : customParts;
  const visibleLayerFilters = useMemo(() => {
    const all: [LayerFilter, string][] = [
      ["all", "全部"],
      ["terrain", "地形"],
      ["wallBuild", "墙体"],
      ["furniture", "家具"],
      ["prop", "摆件"],
      ["rug", "地毯"],
      ["wall", "墙饰"],
    ];
    return all.filter(([val]) => {
      if (val === "terrain") return envId === "grassland" || crossEnvMix;
      if (val === "wall" || val === "wallBuild") {
        return envId === "room" || envId === "grassland";
      }
      return true;
    });
  }, [crossEnvMix, envId]);

  useEffect(() => {
    if (!visibleLayerFilters.some(([val]) => val === layerFilter)) {
      setLayerFilter("all");
    }
  }, [layerFilter, visibleLayerFilters]);

  const envPresetCount = useMemo(
    () =>
      PRESET_PARTS.filter((part) => {
        if (crossEnvMix) return true;
        return !part.envs?.length || part.envs.includes(envId);
      }).length,
    [crossEnvMix, envId],
  );

  const filteredParts = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    const envRank = (part: PartSpec) =>
      part.envs?.length
        ? part.envs.includes(envId)
          ? 0
          : 2
        : 1;
    return catalog
      .filter((part) => {
        if (layerFilter === "wallBuild") return false;
        if (libraryTab === "preset" && !crossEnvMix) {
          if (part.envs?.length && !part.envs.includes(envId)) return false;
        }
        const wall = isWallPart(part);
        if (layerFilter === "wall") {
          if (!wall) return false;
        } else {
          if (wall) return false;
          if (layerFilter !== "all" && part.layer !== layerFilter) return false;
        }
        if (!keyword) return true;
        return (
          part.name.toLowerCase().includes(keyword) ||
          part.category.toLowerCase().includes(keyword) ||
          (part.prompt ?? "").toLowerCase().includes(keyword)
        );
      })
      .sort((a, b) => envRank(a) - envRank(b) || a.name.localeCompare(b.name));
  }, [catalog, crossEnvMix, envId, layerFilter, libraryTab, query]);

  const terrainBlockCount = useMemo(
    () => terrain.reduce((sum, cell) => sum + cell.blocks.length, 0),
    [terrain],
  );
  const totalCount =
    items.length + wallItems.length + terrainBlockCount + walls.length;
  const activeItem = draft?.instanceId
    ? items.find((item) => item.instanceId === draft.instanceId)
    : null;
  const supportAnchor = ghostPreview
    ? { x: ghostPreview.x, z: ghostPreview.z }
    : activeItem
      ? { x: activeItem.x, z: activeItem.z }
      : null;
  const supportOptions =
    draft &&
    draft.spec.layer === "prop" &&
    !isWallPart(draft.spec) &&
    supportAnchor
      ? supportOptionsFor(
          draft.spec,
          supportAnchor.x,
          supportAnchor.z,
          draft.rotation,
          items,
          draft.instanceId,
          terrain,
        )
      : [];
  const activeSupport =
    supportOptions.find((option) => option.id === draft?.supportId) ??
    supportOptions[0] ??
    null;

  const isWallDraft = Boolean(draft && isWallPart(draft.spec));
  const isTerrainTool = Boolean(terrainTool);
  const isWallBuild = Boolean(wallTool);
  const isFloorDraft = Boolean(draft && !isWallPart(draft.spec));
  const draftFootprint = draft?.spec.footprint;
  const draftRotation = draft?.rotation;
  const anchorFootprint = useMemo<[number, number] | null>(() => {
    if (!isFloorDraft || !draftFootprint || draftRotation == null) {
      return null;
    }
    return rotatedFootprint(draftFootprint, draftRotation);
  }, [isFloorDraft, draftFootprint, draftRotation]);

  const ghostInvalid = isWallBuild
    ? Boolean(wallSegmentGhost && !wallSegmentGhost.valid)
    : isTerrainTool
      ? Boolean(terrainGhost && !terrainGhost.valid)
      : isWallDraft
        ? Boolean(wallGhost && !wallGhost.check.ok)
        : Boolean(draft && ghostCheck && !ghostCheck.ok);
  const ghostValid = isWallBuild
    ? Boolean(wallSegmentGhost?.valid)
    : isTerrainTool
      ? Boolean(terrainGhost?.valid)
      : isWallDraft
        ? Boolean(wallGhost?.check.ok)
        : Boolean(draft && ghostCheck?.ok);

  const supportSuffix = activeSupport ? ` · ${activeSupport.label}` : "";
  const placementHintText = isWallBuild
    ? wallTool?.mode === "remove"
      ? "拆除模式 · 点击已有墙段"
      : wallSegmentGhost
        ? wallSegmentGhost.valid
          ? "可搭建 · 点击放置 1m 墙段"
          : wallSegmentGhost.reason === "wall_exists"
            ? "这里已有墙段 · 切到拆除模式可移除"
            : "这里不能搭建墙体"
        : "沿着网格边移动 · 点击搭建 1m 墙段"
    : isTerrainTool
      ? terrainTool?.mode === "lower"
        ? "削低地形 · 点击有地形的格子"
        : "堆高地形 · 点击格子增加 0.5m"
      : !draft
        ? ""
        : isWallDraft
          ? wallGhost
            ? wallGhost.check.ok
              ? `可安装到墙面 · 离地 ${wallMountHeight(draft.spec).toFixed(2)}m`
              : wallPlacementReason(wallGhost.check)
            : "点击墙面安装 · 0.1m 吸附"
          : ghostCheck?.ok
            ? `可安放 · ${baseLabel(draft.spec.layer, ghostPreview?.baseY ?? 0)}${supportSuffix}`
            : ghostCheck
              ? placementReason(ghostCheck)
              : isHandheldLandscape
                ? "点击网格放置 · R 旋转"
                : "移动指针预览落点 · R 旋转 · Esc 放下";

  // 键盘快捷键
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        aiOpen ||
        achievementsOpen ||
        designerOpen ||
        clearOpen ||
        plazaOpen ||
        onboardingOpen
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const typing =
        target?.closest("input, textarea, select, [contenteditable='true']") !=
        null;
      if (typing) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const lower = event.key.toLowerCase();
      if (event.shiftKey && lower === "d") {
        event.preventDefault();
        setDesignerOpen(true);
        return;
      }
      if (event.key === "Escape") {
        if (photoMode) {
          event.preventDefault();
          setPhotoMode(false);
          return;
        }
        if (worldMenuOpen || pocketOpen || cameraMenuOpen) {
          event.preventDefault();
          setWorldMenuOpen(false);
          setPocketOpen(false);
          setCameraMenuOpen(false);
          return;
        }
        if (
          useSceneStore.getState().draft ||
          useSceneStore.getState().terrainTool ||
          useSceneStore.getState().wallTool
        ) {
          event.preventDefault();
          cancelTool();
          return;
        }
        if (buildMode) {
          event.preventDefault();
          exitBuildMode();
        }
        return;
      }
      if (lower === "b" && !visitingScene) {
        event.preventDefault();
        if (buildMode) exitBuildMode();
        else enterBuildMode();
        return;
      }
      if (lower === "g" && !buildMode) {
        event.preventDefault();
        setPlazaOpen(true);
        return;
      }
      if (lower === "t" && !buildMode) {
        event.preventDefault();
        setAchievementsOpen(true);
        return;
      }
      if (lower === "c") {
        event.preventDefault();
        setCameraMenuOpen((v) => !v);
        return;
      }
      if (lower === "r") {
        if (!useSceneStore.getState().draft) return;
        event.preventDefault();
        rotate();
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        if (!useSceneStore.getState().selectedInstanceId) return;
        event.preventDefault();
        deleteSelected();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    achievementsOpen,
    aiOpen,
    buildMode,
    cameraMenuOpen,
    cancelTool,
    clearOpen,
    deleteSelected,
    designerOpen,
    enterBuildMode,
    exitBuildMode,
    onboardingOpen,
    photoMode,
    plazaOpen,
    pocketOpen,
    rotate,
    visitingScene,
    worldMenuOpen,
  ]);

  const handleSave = useCallback(async () => {
    if (saving) return;
    const finalTitle = title.trim() || DEFAULT_SCENE_TITLE;
    setSaving(true);
    const payload = {
      title: finalTitle,
      layout: toLayout(),
    };
    try {
      let scene;
      try {
        scene = await saveSceneApi({
          ...payload,
          ...(sceneId ? { id: sceneId } : {}),
        });
      } catch (error) {
        if (sceneId && error instanceof ApiError && error.status === 404) {
          scene = await saveSceneApi(payload);
        } else {
          throw error;
        }
      }
      setTitle(finalTitle);
      setSceneId(scene.id);
      localStorage.setItem("xiaowu-scene-title", finalTitle);
      localStorage.setItem("xiaowu-scene-id", scene.id);
      markSaved();
      if (totalCount >= 18) {
        useAchievementStore.getState().unlock("master_collector");
      }
      toast.success("已保存当前微缩角落");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存失败，请重试");
    } finally {
      setSaving(false);
    }
  }, [markSaved, saving, sceneId, title, toLayout, totalCount]);

  const handleDragStart = (event: DragEvent<HTMLElement>, spec: PartSpec) => {
    event.dataTransfer.setData("application/x-xiaowu-part", spec.id);
    event.dataTransfer.effectAllowed = "copy";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    if (visitingScene || !buildMode || isBuildUiTarget(event.target)) return;
    const partId = event.dataTransfer.getData("application/x-xiaowu-part");
    if (!partId) return;
    const spec = [...customParts, ...PRESET_PARTS].find(
      (part) => part.id === partId,
    );
    if (!spec) return;
    const state = useSceneStore.getState();
    state.startPlacing(spec);
    if (isWallPart(spec)) {
      toast.info("这是墙面挂饰，请点击房间墙面安装");
      return;
    }
    const [width, depth] = rotatedFootprint(spec.footprint, 0);
    const cell =
      canvasRef.current?.pickCell(event.clientX, event.clientY, [
        width,
        depth,
      ]) ?? null;
    if (cell) {
      state.setGhost(cell);
      state.interactCell(cell.x, cell.z);
    }
  };

  const resetTrayPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = trayPointerRef.current;
    const row = trayScrollRef.current;
    if (drag?.captured && row?.hasPointerCapture(drag.pointerId)) {
      try {
        row.releasePointerCapture(drag.pointerId);
      } catch {
        // Capture may already be released by the browser.
      }
    }
    return drag;
  };

  const handleTrayPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    if ((event.target as Element).closest("[data-drag-handle]")) return;
    const row = event.currentTarget;
    if (row.scrollWidth <= row.clientWidth + 1) return;
    trayPointerRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: row.scrollLeft,
      moved: false,
      captured: false,
    };
    suppressTrayClickRef.current = false;
  };

  const handleTrayPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = trayPointerRef.current;
    const row = trayScrollRef.current;
    if (!drag || !row || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      try {
        row.setPointerCapture(event.pointerId);
        drag.captured = true;
      } catch {
        drag.captured = false;
      }
    }
    event.preventDefault();
    row.scrollLeft = drag.startScrollLeft - dx;
  };

  const handleTrayPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = resetTrayPointer(event);
    if (!drag) return;
    trayPointerRef.current = null;
    if (!drag.moved) return;
    suppressTrayClickRef.current = true;
    window.setTimeout(() => {
      suppressTrayClickRef.current = false;
    }, 0);
  };

  const handleTrayPointerCancel = (event: ReactPointerEvent<HTMLDivElement>) => {
    resetTrayPointer(event);
    trayPointerRef.current = null;
  };

  const handleTrayClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressTrayClickRef.current) return;
    suppressTrayClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const handleTrayWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const row = event.currentTarget;
    if (row.scrollWidth <= row.clientWidth + 1) return;
    event.preventDefault();
    row.scrollLeft += event.deltaY;
  };

  const handleRemoveCustom = async (spec: PartSpec) => {
    try {
      await deleteMyPart(spec.id);
      removeCustomPart(spec.id);
      toast.success(`已移除「${spec.name}」`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "移除失败，请重试");
    }
  };

  const canvasEnvId = visitingScene ? visitingScene.layout.envId : envId;
  const canvasItems = visitingScene ? visitingScene.layout.items : items;
  const canvasWallItems = visitingScene
    ? (visitingScene.layout.wallItems ?? [])
    : wallItems;
  const canvasTerrain = visitingScene
    ? (visitingScene.layout.terrain ?? [])
    : terrain;
  const canvasWalls = visitingScene
    ? (visitingScene.layout.walls ?? [])
    : walls;

  const CurrentMoodIcon = MOOD_ICONS[mood];
  const cycleMood = () => {
    const idx = MOOD_ORDER.indexOf(mood);
    setMood(MOOD_ORDER[(idx + 1) % MOOD_ORDER.length]);
  };

  const activeCategoryName = CATEGORY_META[layerFilter].label;

  return (
    <div
      className={cn(
        "relative h-dvh w-screen overflow-hidden select-none bg-[#2b2620]",
        dragOver && "ring-4 ring-inset ring-[#86b963]",
      )}
      onDragOver={(event) => {
        if (visitingScene || !buildMode || isBuildUiTarget(event.target)) {
          setDragOver(false);
          return;
        }
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setDragOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) {
          setDragOver(false);
        }
      }}
      onDrop={handleDrop}
    >
      {/* 全屏 2.5D 游戏主画布 */}
      <SceneCanvas
        ref={canvasRef}
        envId={canvasEnvId}
        mood={mood}
        cameraPreset={cameraPreset}
        cameraResetNonce={cameraResetNonce}
        items={canvasItems}
        wallItems={canvasWallItems}
        terrain={canvasTerrain}
        walls={canvasWalls}
        interactive
        selectable={Boolean(
          !visitingScene && buildMode && !draft && !terrainTool && !wallTool,
        )}
        playMode={Boolean(visitingScene || !buildMode)}
        showGrid={!visitingScene && showGrid}
        selectedInstanceId={visitingScene ? null : selectedInstanceId}
        ghost={visitingScene ? null : ghostPreview}
        wallGhost={visitingScene ? null : wallGhostPreview}
        terrainGhost={visitingScene ? null : terrainGhost}
        wallSegmentGhost={visitingScene ? null : wallSegmentGhost}
        anchorFootprint={visitingScene ? null : anchorFootprint}
        placementMode={
          visitingScene
            ? null
            : draft
              ? isWallPart(draft.spec)
                ? "wall"
                : "floor"
              : null
        }
        wallSpec={
          !visitingScene && draft && isWallPart(draft.spec) ? draft.spec : null
        }
        wallBuildActive={!visitingScene && isWallBuild}
        simRunning={
          visitingScene
            ? true
            : simRunning && !draft && !terrainTool && !wallTool
        }
        interactTrigger={interactTrigger}
        onHoverCell={visitingScene ? undefined : setGhost}
        onPickCell={visitingScene ? undefined : handlePickCell}
        onHoverWall={visitingScene ? undefined : setWallGhost}
        onLeaveWall={visitingScene ? undefined : clearWallGhost}
        onPickWall={visitingScene ? undefined : interactWall}
        onHoverWallSegment={visitingScene ? undefined : setWallSegmentGhost}
        onPickWallSegment={visitingScene ? undefined : interactWallSegment}
        onSelectItem={visitingScene ? undefined : handleSelectItem}
        className="absolute inset-0 h-full w-full"
      />

      {/* 极轻柔边缘暗角压帧 */}
      <div className="game-vignette pointer-events-none absolute inset-0 z-10" />

      {/* 拜访加载遮罩 */}
      {visitLoading && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#231d16]/35 backdrop-blur-xs">
          <div className="game-panel-cream inline-flex items-center gap-2.5 rounded-full px-5 py-3 text-xs font-bold">
            <Loader2Icon className="size-4 animate-spin text-[#86b963]" />
            <span>正在推开微缩世界的小门…</span>
          </div>
        </div>
      )}

      {/* ==================== 纯净拍照模式 ==================== */}
      {photoMode && (
        <button
          type="button"
          onClick={() => setPhotoMode(false)}
          className="game-pill-dark animate-toy-pop fixed right-4 top-4 z-40 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold hover:bg-[#463f36]"
        >
          <EyeOffIcon className="size-3.5 text-[#f6d55c]" />
          <span>退出拍照 (Esc)</span>
        </button>
      )}

      {/* ==================== 拜访他人世界模式 HUD ==================== */}
      {!photoMode && visitingScene && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5 safe-landscape-bar">
          <div className="flex flex-wrap items-start justify-between gap-2">
            {/* 居中顶部拜访胶囊 */}
            <div className="game-pill-dark pointer-events-auto mx-auto flex max-w-full flex-wrap items-center gap-2 rounded-full px-3 py-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-bold text-[#f6d55c]">
                <EnvIcon envId={visitingScene.layout.envId} className="size-3.5" />
                {ENV_META[visitingScene.layout.envId].label}
              </span>
              <div className="min-w-0 px-1">
                <span className="font-display block max-w-[160px] truncate text-sm leading-tight text-white">
                  {visitingScene.title}
                </span>
                <span className="block text-[10px] text-[#ded6c6]/80">
                  作者：{visitingScene.ownerName} · 点击道具可互动
                </span>
              </div>

              <div className="flex items-center gap-1.5 pl-1">
                <button
                  type="button"
                  onClick={handleVisitLike}
                  disabled={likeBusy}
                  className={cn(
                    "inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-bold transition-colors",
                    visitingScene.liked
                      ? "bg-[#fde2d8] text-[#b9412c]"
                      : "bg-white/12 text-[#faf6ea] hover:bg-white/20",
                  )}
                >
                  <HeartIcon
                    className="size-3.5"
                    fill={visitingScene.liked ? "currentColor" : "none"}
                  />
                  <span className="tabular-nums">{visitingScene.likeCount}</span>
                </button>
                <button
                  type="button"
                  onClick={handleVisitFavorite}
                  disabled={favoriteBusy}
                  className={cn(
                    "inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-bold transition-colors",
                    visitingScene.favorited
                      ? "bg-[#dcefe2] text-[#22583d]"
                      : "bg-white/12 text-[#faf6ea] hover:bg-white/20",
                  )}
                >
                  <BookmarkIcon
                    className="size-3.5"
                    fill={visitingScene.favorited ? "currentColor" : "none"}
                  />
                  <span className="tabular-nums">
                    {visitingScene.favoriteCount}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleGoRandomWorld}
                  disabled={randomBusy}
                  className="inline-flex h-8 items-center gap-1 rounded-full bg-white/12 px-3 text-xs font-bold text-[#faf6ea] hover:bg-white/20"
                >
                  {randomBusy ? (
                    <Loader2Icon className="size-3.5 animate-spin" />
                  ) : (
                    <DicesIcon className="size-3.5 text-[#f6d55c]" />
                  )}
                  <span className="hidden sm:inline">随机下一站</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPlazaOpen(true)}
                  className="inline-flex h-8 items-center gap-1 rounded-full bg-white/12 px-3 text-xs font-bold text-[#faf6ea] hover:bg-white/20"
                >
                  <CompassIcon className="size-3.5" />
                  <span className="hidden sm:inline">广场</span>
                </button>
                <button
                  type="button"
                  onClick={handleExitVisit}
                  className="game-btn-active inline-flex h-8 items-center gap-1 rounded-full px-3.5 text-xs font-bold"
                >
                  <HomeIcon className="size-3.5" />
                  <span>回我的世界</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 探索态 HUD（默认游戏主界面） ==================== */}
      {!photoMode && !visitingScene && !buildMode && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5 safe-landscape-bar">
          {/* 顶部栏：左上世界名片 + 右上5枚克制功能键 */}
          <div className="flex items-start justify-between gap-3">
            {/* 左上：单枚轻巧世界名片（点击展开环境 / 光影 / 改名浮层） */}
            <div className="pointer-events-auto relative">
              <button
                type="button"
                onClick={() => {
                  setWorldMenuOpen((v) => !v);
                  setPocketOpen(false);
                  setCameraMenuOpen(false);
                }}
                className="game-pill-dark inline-flex h-10 items-center gap-2 rounded-full pl-2.5 pr-3 text-xs font-bold transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                <span className="grid size-6 place-items-center rounded-full bg-[#f6d55c] text-[#36312a]">
                  <EnvIcon envId={envId} className="size-3.5" />
                </span>
                <span className="font-display max-w-[130px] truncate text-[13px] text-white sm:max-w-[180px]">
                  {title}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2 py-0.5 text-[10px] text-[#f5ecd7]">
                  <CurrentMoodIcon className="size-3 text-[#f6d55c]" />
                  {STAGE_MOOD_META[mood].label}
                </span>
                {dirty && (
                  <span
                    className="size-2 rounded-full bg-[#f6d55c]"
                    title="有未保存的更改"
                  />
                )}
                <ChevronDownIcon
                  className={cn(
                    "size-3.5 text-[#dfd6c3] transition-transform",
                    worldMenuOpen && "rotate-180",
                  )}
                />
              </button>

              {worldMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setWorldMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="game-panel-cream animate-toy-pop relative z-40 mt-2 w-[292px] rounded-[26px] p-4">
                    <p className="text-[10px] font-bold tracking-wider text-[#867969]">
                      切换舞台场景
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      {(Object.keys(ENV_META) as EnvId[]).map((value) => {
                        const active = envId === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setEnvId(value)}
                            className={cn(
                              "flex flex-col items-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-bold transition-all",
                              active
                                ? "game-btn-active"
                                : "bg-[#ebe5d3]/75 text-[#463b31] hover:bg-[#ebe5d3]",
                            )}
                          >
                            <EnvIcon envId={value} className="size-4" />
                            <span>{ENV_META[value].label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <p className="mt-3.5 text-[10px] font-bold tracking-wider text-[#867969]">
                      昼夜与光影氛围
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      {(Object.keys(STAGE_MOOD_META) as StageMood[]).map(
                        (m) => {
                          const Icon = MOOD_ICONS[m];
                          const active = mood === m;
                          return (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setMood(m)}
                              className={cn(
                                "flex items-center justify-center gap-1 rounded-full py-1.5 text-[11px] font-bold transition-all",
                                active
                                  ? "bg-[#36312a] text-[#faf6ea]"
                                  : "bg-[#ebe5d3]/75 text-[#463b31] hover:bg-[#ebe5d3]",
                              )}
                            >
                              <Icon className="size-3.5" />
                              <span>{STAGE_MOOD_META[m].label}</span>
                            </button>
                          );
                        },
                      )}
                    </div>

                    <p className="mt-3.5 text-[10px] font-bold tracking-wider text-[#867969]">
                      小世界命名与保存
                    </p>
                    <div className="mt-2 flex items-center gap-1.5">
                      <Input
                        value={title}
                        maxLength={24}
                        onChange={(event) => setTitle(event.target.value)}
                        onBlur={() => {
                          const value = title.trim() || DEFAULT_SCENE_TITLE;
                          setTitle(value);
                          localStorage.setItem("xiaowu-scene-title", value);
                        }}
                        aria-label="世界名称"
                        className="h-9 flex-1 rounded-full border border-[#463b31]/15 bg-[#fbf8ee] px-3 text-xs font-bold"
                      />
                      <button
                        type="button"
                        onClick={handleSave}
                        disabled={saving}
                        className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-[#86b963] px-3.5 text-xs font-bold text-white shadow-xs hover:bg-[#93c670] disabled:opacity-60"
                      >
                        {saving ? (
                          <Loader2Icon className="size-3.5 animate-spin" />
                        ) : (
                          <SaveIcon className="size-3.5" />
                        )}
                        <span>保存</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* 右上：5枚克制圆形卡通功能按钮（建造 / 漫游 / 造物 / 图鉴 / 口袋） */}
            <div className="pointer-events-auto flex items-start gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={enterBuildMode}
                title="进入建造模式 (B)"
                className="group flex flex-col items-center gap-1"
              >
                <span className="game-btn-active grid size-10 place-items-center rounded-full sm:size-11">
                  <HammerIcon className="size-4.5 sm:size-5" />
                </span>
                <span className="game-text-shadow text-[11px] font-bold text-white">
                  建造
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPocketOpen(false);
                  setWorldMenuOpen(false);
                  setPlazaOpen(true);
                }}
                title="浏览他人小世界 (G)"
                className="group flex flex-col items-center gap-1"
              >
                <span className="game-btn-cream grid size-10 place-items-center rounded-full sm:size-11">
                  <CompassIcon className="size-4.5 text-[#5b8744] sm:size-5" />
                </span>
                <span className="game-text-shadow text-[11px] font-bold text-white">
                  漫游
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPocketOpen(false);
                  setWorldMenuOpen(false);
                  setAiOpen(true);
                }}
                title="AI 灵感造物"
                className="group flex flex-col items-center gap-1"
              >
                <span className="game-btn-cream grid size-10 place-items-center rounded-full sm:size-11">
                  <SparklesIcon className="size-4.5 text-[#d97c3a] sm:size-5" />
                </span>
                <span className="game-text-shadow text-[11px] font-bold text-white">
                  造物
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPocketOpen(false);
                  setWorldMenuOpen(false);
                  setAchievementsOpen(true);
                }}
                title={`奇遇图鉴 ${unlockedCount}/${ACHIEVEMENTS.length} (T)`}
                className="group flex flex-col items-center gap-1"
              >
                <span className="game-btn-cream relative grid size-10 place-items-center rounded-full sm:size-11">
                  <TrophyIcon className="size-4.5 text-[#cf8b20] sm:size-5" />
                  {unreadAchievements > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-[#e05d44] text-[9px] font-bold text-white ring-2 ring-[#fbf8ee]">
                      {unreadAchievements}
                    </span>
                  )}
                </span>
                <span className="game-text-shadow text-[11px] font-bold text-white">
                  图鉴
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPocketOpen((v) => !v);
                  setWorldMenuOpen(false);
                  setCameraMenuOpen(false);
                }}
                title="手账口袋菜单（保存 / 网格 / 生态 / 随机 / 引导）"
                className="group flex flex-col items-center gap-1"
              >
                <span
                  className={cn(
                    "relative grid size-10 place-items-center rounded-full sm:size-11",
                    pocketOpen ? "game-btn-active" : "game-btn-cream",
                  )}
                >
                  <LayoutGridIcon className="size-4.5 sm:size-5" />
                  {dirty && (
                    <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-[#e0713d] ring-2 ring-[#fbf8ee]" />
                  )}
                </span>
                <span className="game-text-shadow text-[11px] font-bold text-white">
                  口袋
                </span>
              </button>
            </div>
          </div>

          {/* 底部角标：左下随机世界直达键 */}
          <div className="flex items-end justify-between">
            <div className="pointer-events-auto flex items-center gap-3">
              <button
                type="button"
                onClick={handleGoRandomWorld}
                disabled={randomBusy}
                title="随机拜访一个微缩世界"
                className="group flex flex-col items-center gap-1"
              >
                <span className="game-btn-cream grid size-11 place-items-center rounded-full">
                  {randomBusy ? (
                    <Loader2Icon className="size-5 animate-spin text-[#86b963]" />
                  ) : (
                    <DicesIcon className="size-5 text-[#6b5a48]" />
                  )}
                </span>
                <span className="game-text-shadow text-[11px] font-bold text-white">
                  随机世界
                </span>
              </button>
            </div>

            {totalCount === 0 && (
              <div className="game-pill-dark pointer-events-auto mx-auto rounded-full px-4 py-2 text-xs font-bold">
                沙盘还是空的，点右上角「建造」开始搭积木吧
              </div>
            )}
            <div className="w-11" aria-hidden="true" />
          </div>
        </div>
      )}

      {/* ==================== 建造模式 HUD（参考图 5 & 6） ==================== */}
      {!photoMode && !visitingScene && buildMode && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4 safe-landscape-bar">
          {/* 顶部栏：左上大类圆键 + 居中状态提示 + 右上保存/完成 */}
          <div className="flex items-start justify-between gap-2">
            {/* 左上：建造大类圆键组 */}
            <div
              data-build-ui="categories"
              className="pointer-events-auto flex max-w-[65vw] touch-pan-x items-start gap-2 overflow-x-auto overscroll-x-contain pb-1 scrollbar-none"
              role="group"
              aria-label="选择建造型类"
            >
              {visibleLayerFilters.map(([value, label]) => {
                const Icon = CATEGORY_META[value].icon;
                const active = layerFilter === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setLayerFilter(value)}
                    aria-pressed={active}
                    className="flex shrink-0 flex-col items-center gap-1"
                  >
                    <span
                      className={cn(
                        "grid size-10 place-items-center rounded-full sm:size-11",
                        active ? "game-btn-active" : "game-btn-cream",
                      )}
                    >
                      <Icon className="size-4.5" />
                    </span>
                    <span className="game-text-shadow text-[10px] font-bold text-white">
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 右上：保存 + AI 造物 + 完成建造 */}
            <div
              data-build-ui="actions"
              className="pointer-events-auto flex shrink-0 items-start gap-2"
            >
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                title="保存当前角落"
                className="flex flex-col items-center gap-1"
              >
                <span className="game-btn-cream relative grid size-10 place-items-center rounded-full">
                  {saving ? (
                    <Loader2Icon className="size-4 animate-spin text-[#5d8f44]" />
                  ) : (
                    <SaveIcon className="size-4 text-[#5d8f44]" />
                  )}
                  {dirty && (
                    <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-[#e0713d] ring-2 ring-[#fbf8ee]" />
                  )}
                </span>
                <span className="game-text-shadow text-[10px] font-bold text-white">
                  保存
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAiOpen(true)}
                title="AI 造物工坊"
                className="hidden flex-col items-center gap-1 sm:flex"
              >
                <span className="game-btn-cream grid size-10 place-items-center rounded-full">
                  <SparklesIcon className="size-4 text-[#d97c3a]" />
                </span>
                <span className="game-text-shadow text-[10px] font-bold text-white">
                  造物
                </span>
              </button>

              <button
                type="button"
                onClick={exitBuildMode}
                title="完成建造 (B / Esc)"
                className="flex flex-col items-center gap-1"
              >
                <span className="grid size-10 place-items-center rounded-full bg-[#36312a] text-[#f6d55c] ring-2 ring-[#f6d55c]/80 shadow-md transition-transform hover:scale-105 active:scale-95">
                  <CheckIcon className="size-5" />
                </span>
                <span className="game-text-shadow text-[10px] font-bold text-white">
                  完成
                </span>
              </button>
            </div>
          </div>

          {/* 顶部偏下状态反馈胶囊（仅放置/调整中显现） */}
          {placementHintText && (
            <div className="pointer-events-none mx-auto -mt-2">
              <div
                role="status"
                aria-live="polite"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-md backdrop-blur-md",
                  ghostInvalid
                    ? "bg-[#fde2d8]/95 text-[#9c2818]"
                    : ghostValid
                      ? "bg-[#dcefe2]/95 text-[#1f5c3e]"
                      : "bg-[#36312a]/82 text-[#faf6ea]",
                )}
              >
                {ghostInvalid ? (
                  <XCircleIcon className="size-3.5 shrink-0 text-[#d04e38]" />
                ) : ghostValid ? (
                  <CheckCircle2Icon className="size-3.5 shrink-0 text-[#2d5a44]" />
                ) : (
                  <FlameIcon className="size-3.5 shrink-0 text-[#f6d55c]" />
                )}
                <span>{placementHintText}</span>
              </div>
            </div>
          )}

          {/* 底部居中暗可可半透建造托盘（对标参考图 5 & 6） */}
          <div
            data-build-ui="tray"
            className="pointer-events-auto mx-auto w-full max-w-[min(920px,calc(100vw-1rem))]"
          >
            <div className="rounded-[26px] border border-white/10 bg-[#36312a]/84 px-3.5 pb-3 pt-2.5 text-[#faf6ea] shadow-[0_14px_34px_rgba(20,14,10,0.45)] backdrop-blur-md">
              {/* 顶行：预设 / 我的 / 混搭 / 搜索 + 选中品名 */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setLibraryTab("preset")}
                    className={cn(
                      "relative pb-1 text-xs font-bold transition-colors",
                      libraryTab === "preset"
                        ? "text-[#f6d55c]"
                        : "text-[#ded6c6]/70 hover:text-white",
                    )}
                  >
                    预设 ({envPresetCount})
                    {libraryTab === "preset" && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#f6d55c]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLibraryTab("mine")}
                    className={cn(
                      "relative pb-1 text-xs font-bold transition-colors",
                      libraryTab === "mine"
                        ? "text-[#f6d55c]"
                        : "text-[#ded6c6]/70 hover:text-white",
                    )}
                  >
                    我的 ({customParts.length})
                    {libraryTab === "mine" && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#f6d55c]" />
                    )}
                  </button>
                  {libraryTab === "preset" && (
                    <button
                      type="button"
                      onClick={() => setCrossEnvMix((v) => !v)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold transition-colors",
                        crossEnvMix
                          ? "bg-[#86b963] text-white"
                          : "bg-white/10 text-[#ded6c6] hover:bg-white/18",
                      )}
                    >
                      <ShuffleIcon className="size-3" />
                      <span>{crossEnvMix ? "跨界中" : "混搭"}</span>
                    </button>
                  )}

                  {searchOpen ? (
                    <div className="relative flex items-center">
                      <SearchIcon className="pointer-events-none absolute left-2.5 size-3 text-[#c7bdab]" />
                      <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="搜索道具…"
                        autoFocus
                        className="h-6 w-32 rounded-full bg-white/12 pl-7 pr-6 text-[11px] text-white placeholder:text-[#c7bdab]/60 outline-none focus:ring-1 focus:ring-[#f6d55c]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setQuery("");
                          setSearchOpen(false);
                        }}
                        aria-label="关闭搜索"
                        className="absolute right-1.5 text-[#c7bdab] hover:text-white"
                      >
                        <XIcon className="size-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSearchOpen(true)}
                      aria-label="搜索部件"
                      className="inline-flex size-6 items-center justify-center rounded-full bg-white/10 text-[#ded6c6] hover:bg-white/20"
                    >
                      <SearchIcon className="size-3" />
                    </button>
                  )}
                </div>

                <span className="truncate text-[11px] font-bold text-[#ded6c6]">
                  {draft
                    ? `${draft.spec.name} · ${
                        isWallDraft
                          ? `离地 ${wallMountHeight(draft.spec).toFixed(2)}m`
                          : `${formatSpecFootprint(draft.spec, draft.rotation)} · ${draft.rotation}°`
                      }`
                    : terrainTool
                      ? `${terrainTool.spec.name} · 0.5m 地形`
                      : wallTool
                        ? `${wallTool.style.name} · 1m 墙段`
                        : `${activeCategoryName} · 共 ${
                            layerFilter === "wallBuild"
                              ? WALL_STYLES.length
                              : filteredParts.length
                          } 项`}
                </span>
              </div>

              {/* 中行：单行横向滚动道具圆角方格 */}
              <div
                ref={trayScrollRef}
                data-build-ui="part-scroll"
                onPointerDown={handleTrayPointerDown}
                onPointerMove={handleTrayPointerMove}
                onPointerUp={handleTrayPointerUp}
                onPointerCancel={handleTrayPointerCancel}
                onClickCapture={handleTrayClickCapture}
                onWheel={handleTrayWheel}
                className="flex touch-pan-x items-center gap-2 overflow-x-auto overscroll-x-contain py-1 scrollbar-none"
              >
                {layerFilter === "wallBuild" ? (
                  WALL_STYLES.map((style) => {
                    const active = wallTool?.style.id === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => startWallTool(style)}
                        title={`${style.name} · 沿网格边搭建`}
                        className={cn(
                          "relative flex size-[66px] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl p-1.5 transition-all sm:size-[72px]",
                          active
                            ? "bg-[#faf6ea] text-[#36312a] ring-2 ring-[#f6d55c]"
                            : "bg-[#f2ecda]/92 text-[#36312a] hover:bg-[#fbf8ee]",
                        )}
                      >
                        <span
                          className="h-8 w-10 rounded-lg border border-[#463b31]/20 shadow-xs"
                          style={{ backgroundColor: style.color }}
                        />
                        <span className="w-full truncate text-center text-[10px] font-bold">
                          {style.name}
                        </span>
                      </button>
                    );
                  })
                ) : filteredParts.length === 0 ? (
                  <div className="flex w-full items-center justify-center gap-2 py-4 text-xs text-[#c7bdab]">
                    <span>
                      {libraryTab === "mine"
                        ? "还没有自定义部件，去「造物」试试吧"
                        : "没有匹配的部件"}
                    </span>
                    {libraryTab === "mine" && (
                      <button
                        type="button"
                        onClick={() => setAiOpen(true)}
                        className="rounded-full bg-[#f6d55c] px-3 py-1 text-[11px] font-bold text-[#36312a]"
                      >
                        去造物
                      </button>
                    )}
                  </div>
                ) : (
                  filteredParts.map((spec) => {
                    const active =
                      (draft?.spec.id === spec.id && !draft.instanceId) ||
                      terrainTool?.spec.id === spec.id;
                    return (
                      <div key={spec.id} className="group relative shrink-0">
                        <button
                          type="button"
                          onClick={() => startPlacing(spec)}
                          title={`${spec.name} · ${HEIGHT_TIER_LABEL[spec.heightTier]}`}
                          className={cn(
                            "relative flex size-[66px] cursor-pointer flex-col items-center justify-between overflow-hidden rounded-2xl p-1 transition-all sm:size-[72px]",
                            active
                              ? "bg-[#faf6ea] ring-2 ring-[#f6d55c] scale-[1.03]"
                              : "bg-[#ebe5d3]/92 hover:bg-[#fbf8ee]",
                          )}
                        >
                          <PartGlyph
                            spec={spec}
                            className="size-11 rounded-xl sm:size-12"
                          />
                          <span className="w-full truncate px-0.5 text-center text-[9.5px] font-bold leading-tight text-[#463b31]">
                            {spec.name}
                          </span>
                        </button>
                        <span
                          draggable
                          data-drag-handle
                          onDragStart={(e) => {
                            e.stopPropagation();
                            handleDragStart(e, spec);
                          }}
                          onDragEnd={() => setDragOver(false)}
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                          role="img"
                          tabIndex={-1}
                          aria-label={`拖动 ${spec.name} 到画布`}
                          title="拖到画布放置"
                          className="absolute right-1 top-1 z-10 grid size-4.5 cursor-grab place-items-center rounded-full bg-[#36312a]/72 text-[#faf6ea] opacity-0 shadow-xs transition-opacity group-hover:opacity-100"
                        >
                          <GripVerticalIcon className="size-2.5" />
                        </span>
                        {libraryTab === "mine" && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleRemoveCustom(spec);
                            }}
                            aria-label={`移除 ${spec.name}`}
                            className="absolute -right-1 -top-1 hidden size-4.5 place-items-center rounded-full bg-[#36312a] text-white shadow-xs group-hover:grid hover:bg-[#d04e38]"
                          >
                            <XIcon className="size-2.5" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* 底行：上下文小圆操作键（旋转 / 切层板 / 堆高削低 / 搭建拆除 / 删除 / 放下） */}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {draft && !isWallDraft && (
                    <button
                      type="button"
                      onClick={rotate}
                      className="game-btn-cream inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-bold"
                    >
                      <RotateCwIcon className="size-3.5" />
                      <span>旋转 R</span>
                    </button>
                  )}
                  {draft && !isWallDraft && supportOptions.length > 1 && (
                    <button
                      type="button"
                      onClick={cycleSupport}
                      className="game-btn-active inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-bold"
                    >
                      <LayersIcon className="size-3.5" />
                      <span>层板 · {activeSupport?.label ?? "台面"}</span>
                    </button>
                  )}
                  {draft &&
                    !isWallDraft &&
                    draft.instanceId &&
                    draft.spec.interactiveType && (
                      <button
                        type="button"
                        onClick={() =>
                          setInteractTrigger((prev) => ({
                            instanceId: draft.instanceId!,
                            nonce: (prev?.nonce ?? 0) + 1,
                          }))
                        }
                        className="game-btn-active inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-bold"
                      >
                        <WandSparklesIcon className="size-3.5" />
                        <span>互动</span>
                      </button>
                    )}
                  {draft?.instanceId && (
                    <button
                      type="button"
                      onClick={deleteSelected}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-[#fde2d8] px-3 text-xs font-bold text-[#9c2818] hover:bg-[#f9cfc0]"
                    >
                      <Trash2Icon className="size-3.5" />
                      <span>删除 Del</span>
                    </button>
                  )}

                  {isTerrainTool && terrainTool && (
                    <>
                      {(["raise", "lower"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setTerrainMode(mode)}
                          className={cn(
                            "inline-flex h-8 items-center rounded-full px-3.5 text-xs font-bold",
                            terrainTool.mode === mode
                              ? "game-btn-active"
                              : "bg-white/15 text-[#faf6ea] hover:bg-white/25",
                          )}
                        >
                          {mode === "raise" ? "堆高地形" : "削低地形"}
                        </button>
                      ))}
                    </>
                  )}

                  {isWallBuild && wallTool && (
                    <>
                      {(["add", "remove"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setWallToolMode(mode)}
                          className={cn(
                            "inline-flex h-8 items-center rounded-full px-3.5 text-xs font-bold",
                            wallTool.mode === mode
                              ? "game-btn-active"
                              : "bg-white/15 text-[#faf6ea] hover:bg-white/25",
                          )}
                        >
                          {mode === "add" ? "搭建墙体" : "拆除墙体"}
                        </button>
                      ))}
                    </>
                  )}

                  {(draft || isTerrainTool || isWallBuild) && (
                    <button
                      type="button"
                      onClick={cancelTool}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-white/12 px-3 text-xs font-bold text-[#faf6ea] hover:bg-white/22"
                    >
                      <XIcon className="size-3.5" />
                      <span>放下 Esc</span>
                    </button>
                  )}

                  {!draft && !isTerrainTool && !isWallBuild && (
                    <span className="px-1 text-[11px] font-medium text-[#d5cbb8]">
                      点选或拖入上方道具即可摆放；点击场景里已放置的物体可移动与旋转
                    </span>
                  )}
                </div>

                <span className="hidden text-[10px] font-bold text-[#c7bdab]/80 sm:inline">
                  WASD 平移 · 右键拖曳 · 滚轮缩放
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 右侧偏中下：独立相机 / 网格悬浮圆键 ==================== */}
      {!photoMode && (
        <div
          data-build-ui="camera-controls"
          className={cn(
            "pointer-events-auto fixed right-3 z-30 flex flex-col items-end gap-2 sm:right-5",
            buildMode ? "bottom-48 sm:bottom-52" : "bottom-6 sm:bottom-8",
          )}
        >
          {cameraMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setCameraMenuOpen(false)}
                aria-hidden="true"
              />
              <div
                data-build-ui="camera-menu"
                className="game-panel-cream animate-toy-pop relative z-30 flex w-40 flex-col gap-1 rounded-[22px] p-2"
              >
                <p className="px-2 py-0.5 text-[10px] font-bold text-[#867969]">
                  镜头预设 (C)
                </p>
                {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setCameraPreset(preset);
                        setCameraResetNonce((n) => n + 1);
                        setCameraMenuOpen(false);
                      }}
                      className={cn(
                        "flex items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors",
                        cameraPreset === preset
                          ? "bg-[#f6d55c] text-[#36312a]"
                          : "text-[#463b31] hover:bg-[#ebe5d3]",
                      )}
                    >
                      <span>{CAMERA_SHORT_LABEL[preset]}</span>
                      <span className="text-[10px] opacity-65">
                        {CAMERA_PRESETS[preset].label.slice(0, 2)}
                      </span>
                    </button>
                  ),
                )}
                <div className="my-0.5 h-px bg-[#463b31]/10" />
                <button
                  type="button"
                  onClick={() => {
                    setCameraMenuOpen(false);
                    setPhotoMode(true);
                  }}
                  className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#2d5a44] hover:bg-[#dcefe2]"
                >
                  <CameraIcon className="size-3.5" />
                  <span>纯净拍照模式</span>
                </button>
              </div>
            </>
          )}

          {buildMode && !visitingScene && (
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              title={showGrid ? "隐藏网格线" : "显示网格线"}
              className="flex flex-col items-center gap-1"
            >
              <span
                className={cn(
                  "grid size-10 place-items-center rounded-full",
                  showGrid ? "game-btn-active" : "game-btn-cream",
                )}
              >
                <GridIcon className="size-4.5" />
              </span>
              <span className="game-text-shadow text-[10px] font-bold text-white">
                网格
              </span>
            </button>
          )}

          {visitingScene && (
            <button
              type="button"
              onClick={cycleMood}
              title="切换当前观赏光影"
              className="flex flex-col items-center gap-1"
            >
              <span className="game-btn-cream grid size-10 place-items-center rounded-full">
                <CurrentMoodIcon className="size-4.5 text-[#cf8b20]" />
              </span>
              <span className="game-text-shadow text-[10px] font-bold text-white">
                {STAGE_MOOD_META[mood].label}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setCameraMenuOpen((v) => !v);
              setPocketOpen(false);
              setWorldMenuOpen(false);
            }}
            title="切换镜头视角与拍照模式 (C)"
            className="flex flex-col items-center gap-1"
          >
            <span
              className={cn(
                "grid size-11 place-items-center rounded-full",
                cameraMenuOpen ? "game-btn-active" : "game-btn-cream",
              )}
            >
              <CameraIcon className="size-5" />
            </span>
            <span className="game-text-shadow text-[10px] font-bold text-white">
              视角
            </span>
          </button>
        </div>
      )}

      {/* ==================== 手账口袋菜单 & 游戏内浮层 ==================== */}
      <PocketMenuPopover
        open={pocketOpen}
        onClose={() => setPocketOpen(false)}
        title={title}
        itemCount={totalCount}
        dirty={dirty}
        saving={saving}
        showGrid={showGrid}
        simRunning={simRunning}
        onRandomWorld={handleGoRandomWorld}
        onSave={handleSave}
        onToggleGrid={() => setShowGrid((v) => !v)}
        onToggleSim={() => setSimRunning((v) => !v)}
        onOpenTutorial={() => setOnboardingOpen(true)}
        onOpenAchievements={() => setAchievementsOpen(true)}
        onOpenClear={() => setClearOpen(true)}
        onOpenDesigner={() => setDesignerOpen(true)}
      />

      <WorldPlazaModal
        open={plazaOpen}
        onOpenChange={setPlazaOpen}
        onVisitScene={handleVisitScene}
        onRandomWorld={handleGoRandomWorld}
        randomBusy={randomBusy}
        currentVisitingId={visitingScene?.id}
      />

      <OnboardingOverlay
        open={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
        onStartBuild={enterBuildMode}
        onRandomWorld={handleGoRandomWorld}
      />

      <AiPartDialog
        open={aiOpen}
        onOpenChange={setAiOpen}
        onConfirmed={(spec) => {
          setVisitingScene(null);
          setBuildMode(true);
          setShowGrid(true);
          setLibraryTab("mine");
          startPlacing(spec);
          toast.info("部件已入库并激活，点击网格即可安放");
        }}
      />

      <AchievementDialog
        open={achievementsOpen}
        onOpenChange={setAchievementsOpen}
      />

      <DesignerJsonDrawer open={designerOpen} onOpenChange={setDesignerOpen} />

      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent className="game-panel-cream rounded-[28px] border-0">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-2xl text-[#36312a]">
              清空当前沙盘？
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[#6b5e50]">
              地形、墙体、地毯、家具、摆件与墙面挂饰都会收起，个人部件库不会受影响。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full border-0 bg-[#ebe5d3] text-[#463b31] hover:bg-[#dfd7c2]">
              先留着
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                clearAll();
                toast.success("沙盘已清空");
              }}
              className="rounded-full bg-[#d04e38] text-white hover:bg-[#b83f2b]"
            >
              确认清空
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
