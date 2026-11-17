import {
  ArrowLeftIcon,
  BracesIcon,
  CameraIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EraserIcon,
  GridIcon,
  GripVerticalIcon,
  HelpCircleIcon,
  HomeIcon,
  LayersIcon,
  Loader2Icon,
  MoonIcon,
  MountainIcon,
  PackageOpenIcon,
  PauseIcon,
  PlayIcon,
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
  PawPrintIcon,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import { toast } from "sonner";
import { BrandMark } from "@/src/components/app/BrandLogo";
import { SessionModeBadge, SiteHeader } from "@/src/components/app/SiteHeader";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { PRESET_PARTS } from "@/src/data/presets";
import {
  deleteMyPart,
  listMyParts,
  saveScene as saveSceneApi,
  ApiError,
} from "@/src/lib/api";
import {
  layoutItemCount,
  rotatedFootprint,
  resolveBaseY,
  supportOptionsFor,
  type PlaceCheck,
  type WallPlaceCheck,
} from "@/src/lib/sceneRules";
import { Link, useDocumentTitle } from "@/src/lib/router";
import { DEFAULT_SCENE_TITLE } from "@/src/lib/brand";
import {
  ACHIEVEMENTS,
  useAchievementStore,
} from "@/src/store/useAchievementStore";
import { useSceneStore } from "@/src/store/useSceneStore";
import {
  HANDHELD_LANDSCAPE_QUERY,
  useMediaQuery,
} from "@/src/hooks/use-media-query";
import {
  ENV_META,
  FOOTPRINT_LABEL,
  GRID_SIZE,
  HEIGHT_TIER_LABEL,
  LAYER_META,
  WALL_SEGMENT_HEIGHT,
  WALL_STYLES,
  isWallPart,
  partPhysicalFootprint,
  wallMountHeight,
  type EnvId,
  type PartLayer,
  type PartSpec,
} from "@/src/types/scene";
import { cn } from "@/lib/utils";

type LibraryTab = "preset" | "mine";
type LayerFilter = "all" | PartLayer | "wall" | "wallBuild";

const LAYER_BADGE: Record<
  PartLayer,
  { dot: string; bg: string; text: string; short: string }
> = {
  terrain: { dot: "#8fae78", bg: "#e3eddb", text: "#385b32", short: "地形" },
  rug: { dot: "#e09f5a", bg: "#fef1d4", text: "#7d521d", short: "地毯" },
  furniture: { dot: "#7c5b3e", bg: "#f2e5d4", text: "#573d27", short: "家具" },
  prop: { dot: "#3f8d65", bg: "#dcefe2", text: "#22583d", short: "摆件" },
};

const MOOD_ICONS: Record<StageMood, typeof SunIcon> = {
  day: SunIcon,
  sunset: SunriseIcon,
  night: MoonIcon,
};

const CAMERA_SHORT_LABEL: Record<CameraPreset, string> = {
  iso: "等轴",
  front: "平视",
  top: "俯瞰",
  close: "特写",
};

const LAYER_FILTER_DOT: Partial<Record<LayerFilter, string>> = {
  terrain: LAYER_BADGE.terrain.dot,
  rug: LAYER_BADGE.rug.dot,
  furniture: LAYER_BADGE.furniture.dot,
  prop: LAYER_BADGE.prop.dot,
  wall: "#c9a78c",
  wallBuild: "#b08a6b",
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
      ? `与同层「${check.blockedBy.spec.name}」重叠`
      : "与同层部件重叠";
  }
  if (check.reason === "wall_requires_wall") return "墙面挂件需要安装到墙上";
  return "此处不可放置";
}

function wallPlacementReason(check: WallPlaceCheck | null): string {
  if (!check) return "移动到墙面预览安装位置";
  if (check.reason === "out_of_bounds") return "超出墙面可安装范围";
  if (check.reason === "wall_overlap") {
    return check.blockedBy
      ? `和墙面「${check.blockedBy.spec.name}」重叠`
      : "这段墙面已被占用";
  }
  return "此处不能安装挂件";
}

function formatSpecFootprint(spec: PartSpec, rotation: 0 | 90 | 180 | 270 = 0): string {
  if (spec.layer === "rug" || spec.layer === "terrain") {
    return FOOTPRINT_LABEL[spec.footprint.join(",")] ?? spec.footprint.join(" × ");
  }
  const [w, d] = partPhysicalFootprint(spec, rotation);
  const fw = Number(w.toFixed(2));
  const fd = Number(d.toFixed(2));
  return `${fw} × ${fd}m`;
}

export function EditorPage() {
  useDocumentTitle("我的房间");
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
  const [title, setTitle] = useState(() => {
    if (typeof window === "undefined") return DEFAULT_SCENE_TITLE;
    return localStorage.getItem("xiaowu-scene-title") || DEFAULT_SCENE_TITLE;
  });
  const [sceneId, setSceneId] = useState<string | undefined>(() => {
    if (typeof window === "undefined") return undefined;
    return localStorage.getItem("xiaowu-scene-id") || undefined;
  });
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [saving, setSaving] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [designerOpen, setDesignerOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [libraryTab, setLibraryTab] = useState<LibraryTab>("preset");
  const [layerFilter, setLayerFilter] = useState<LayerFilter>("all");
  const [crossEnvMix, setCrossEnvMix] = useState(false);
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
  const [showGrid, setShowGrid] = useState(true);
  const [simRunning, setSimRunning] = useState(true);
  const [dockOpen, setDockOpen] = useState(() => {
    if (typeof window === "undefined") return true;
    return !window.matchMedia(HANDHELD_LANDSCAPE_QUERY).matches;
  });
  const [rulesOpen, setRulesOpen] = useState(false);

  useEffect(() => {
    if (isHandheldLandscape) setDockOpen(false);
  }, [isHandheldLandscape]);

  useEffect(() => {
    if (aiOpen && isHandheldLandscape) setDockOpen(false);
  }, [aiOpen, isHandheldLandscape]);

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
      ["rug", "地毯"],
      ["furniture", "家具"],
      ["prop", "摆件"],
      ["wall", "墙面"],
      ["wallBuild", "墙体"],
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

  const counts = useMemo(() => layoutItemCount(items), [items]);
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
    draft && draft.spec.layer === "prop" && !isWallPart(draft.spec) && supportAnchor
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
  const activeBaseY = draft
    ? isWallPart(draft.spec)
      ? wallMountHeight(draft.spec)
      : (ghostPreview?.baseY ??
        (activeItem
          ? resolveBaseY(
              draft.spec,
              activeItem.x,
              activeItem.z,
              activeItem.rotation,
              items,
              activeItem.instanceId,
              activeItem.supportId,
              terrain,
            )
          : null))
    : null;

  const wallDraft = Boolean(draft && isWallPart(draft.spec));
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

  const saveLabel = saving
    ? "保存中…"
    : dirty
      ? "待保存"
      : savedAt
        ? `已保存 ${savedAt.toLocaleTimeString("zh-CN", {
            hour: "2-digit",
            minute: "2-digit",
          })}`
        : "草稿";

  const isWallDraft = Boolean(draft && isWallPart(draft.spec));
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
        : "沿着网格边移动 · 点击搭建 1m 墙体"
    : isTerrainTool
      ? terrainTool?.mode === "lower"
        ? "削低地形 · 点击有地形的格子"
        : "地形笔刷 · 点击格子堆高 0.5m"
      : !draft
        ? isHandheldLandscape
          ? "0.1m 吸附 · 点选部件 · 拖动环视 · 双指缩放"
          : "0.1m 吸附 · 点选部件移动 · 拖动环视 · 滚轮缩放"
        : isWallDraft
          ? wallGhost
            ? wallGhost.check.ok
              ? `可安装到墙面 · 离地 ${wallMountHeight(draft.spec).toFixed(2)}m`
              : wallPlacementReason(wallGhost.check)
            : "点击空墙安装 · 0.1m 吸附"
          : ghostCheck?.ok
            ? `可安放 · ${baseLabel(draft.spec.layer, ghostPreview?.baseY ?? 0)}${supportSuffix}`
            : ghostCheck
              ? placementReason(ghostCheck)
              : "移动指针到网格预览 · 0.1m 吸附";

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (aiOpen || achievementsOpen || designerOpen || clearOpen) return;
      const target = event.target as HTMLElement | null;
      const typing =
        target?.closest("input, textarea, select, [contenteditable='true']") != null;
      if (typing) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.shiftKey && event.key.toLowerCase() === "d") {
        event.preventDefault();
        setDesignerOpen(true);
        return;
      }
      if (event.key.toLowerCase() === "r") {
        if (!useSceneStore.getState().draft) return;
        event.preventDefault();
        rotate();
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        if (!useSceneStore.getState().selectedInstanceId) return;
        event.preventDefault();
        deleteSelected();
        return;
      }
      if (event.key === "Escape") {
        if (useSceneStore.getState().draft) {
          event.preventDefault();
          cancelTool();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    achievementsOpen,
    aiOpen,
    designerOpen,
    clearOpen,
    rotate,
    deleteSelected,
    cancelTool,
  ]);

  const handleSave = async () => {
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
      setSavedAt(new Date());
      if (totalCount >= 18) {
        useAchievementStore.getState().unlock("master_collector");
      }
      toast.success("沙盘已保存到广场");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存失败，请重试");
    } finally {
      setSaving(false);
    }
  };

  const handleDragStart = (event: DragEvent<HTMLElement>, spec: PartSpec) => {
    event.dataTransfer.setData("application/x-xiaowu-part", spec.id);
    event.dataTransfer.effectAllowed = "copy";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const partId = event.dataTransfer.getData("application/x-xiaowu-part");
    if (!partId) return;
    const spec = [...customParts, ...PRESET_PARTS].find((part) => part.id === partId);
    if (!spec) return;
    const state = useSceneStore.getState();
    state.startPlacing(spec);
    if (isWallPart(spec)) {
      toast.info("这是墙面挂件，请点击房间墙面安装");
      return;
    }
    const [width, depth] = rotatedFootprint(spec.footprint, 0);
    const cell =
      canvasRef.current?.pickCell(event.clientX, event.clientY, [width, depth]) ??
      null;
    if (cell) {
      state.setGhost(cell);
      state.interactCell(cell.x, cell.z);
    }
  };

  const handleRemoveCustom = async (spec: PartSpec) => {
    try {
      await deleteMyPart(spec.id);
      removeCustomPart(spec.id);
      toast.success(`已从部件库移除「${spec.name}」`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "移除失败，请重试");
    }
  };

  const isDarkStage = envId === "station" || mood === "night";
  const mobileBottomBarActive = Boolean(draft || isWallBuild || isTerrainTool);

  return (
    <div className="studio-bg flex min-h-dvh flex-col overflow-x-hidden lg:h-dvh lg:overflow-hidden handheld-landscape:h-dvh handheld-landscape:overflow-hidden">
      <SiteHeader className="lg:hidden handheld-landscape:hidden" />

      {/* 顶部单行舞台工具条 */}
      <div className="z-30 border-b-2 border-[#322720] bg-[#fffaf0]/95 backdrop-blur">
        <div className="mx-auto flex min-h-12 w-full max-w-[1600px] items-center justify-between gap-2 px-3 py-1.5 lg:px-5 handheld-landscape:min-h-11 handheld-landscape:px-2.5 handheld-landscape:py-1 safe-landscape-bar">
          {/* 左：返回 + 品牌角标 + 房名铭牌 + 模式状态 */}
          <div className="flex min-w-0 items-center gap-2">
            <Link
              to="/"
              aria-label="回到大厅"
              title="回到大厅"
              className="toy-btn grid size-8 shrink-0 place-items-center rounded-xl bg-[#efe5d4] text-[#322720] hover:bg-[#f4be54]"
            >
              <ArrowLeftIcon className="size-4" />
            </Link>
            <BrandMark
              size="sm"
              className="hidden size-8 shrink-0 lg:inline-block handheld-landscape:inline-block handheld-landscape:size-7"
            />
            <div className="flex min-w-0 items-center gap-1.5 rounded-xl border-2 border-[#322720]/20 bg-[#f6efe2] px-2.5 py-1">
              <input
                value={title}
                maxLength={24}
                onChange={(event) => setTitle(event.target.value)}
                onBlur={() => {
                  const value = title.trim() || DEFAULT_SCENE_TITLE;
                  setTitle(value);
                  localStorage.setItem("xiaowu-scene-title", value);
                }}
                aria-label="场景名称"
                className="font-display w-24 min-w-0 truncate bg-transparent text-sm text-[#2f241d] outline-none focus:underline sm:w-40 sm:text-base handheld-landscape:w-24 handheld-landscape:text-xs"
              />
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap",
                  dirty
                    ? "bg-[#fef1d4] text-[#9b5b16]"
                    : "bg-[#dcefe2] text-[#22583d]",
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    dirty ? "bg-[#e5922e]" : "bg-[#2d5a44]",
                  )}
                />
                {saveLabel}
              </span>
            </div>
            <SessionModeBadge
              compact
              className="hidden lg:inline-flex handheld-landscape:inline-flex"
            />
          </div>

          {/* 右：成就 / AI 造物 / 清空 / 保存 / JSON */}
          <div className="flex shrink-0 items-center gap-1.5 handheld-landscape:gap-1">
            <button
              type="button"
              onClick={() => setAchievementsOpen(true)}
              aria-label="奇遇成就图鉴"
              title="奇遇成就图鉴"
              className="toy-btn relative inline-flex h-8 items-center gap-1 rounded-xl bg-[#fffcf4] px-2.5 text-xs font-bold text-[#322720] hover:bg-[#fef1d4] handheld-landscape:h-8 handheld-landscape:px-2"
            >
              <TrophyIcon className="size-3.5 text-[#c97a16]" />
              <span className="hidden xl:inline">成就</span>
              <span className="tabular-nums text-[10px] text-[#78695a]">
                {unlockedCount}/{ACHIEVEMENTS.length}
              </span>
              {unreadAchievements > 0 && (
                <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full border border-[#322720] bg-[#d96b4b] text-[9px] font-bold text-white animate-bounce">
                  {unreadAchievements}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setAiOpen(true)}
              aria-label="AI 造物"
              className="toy-btn inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#f4be54] px-3 text-xs font-bold text-[#322720] hover:bg-[#f7c86b] handheld-landscape:h-8 handheld-landscape:px-2.5"
            >
              <SparklesIcon className="size-3.5" />
              <span className="hidden sm:inline handheld-landscape:hidden">AI 造物</span>
            </button>
            <button
              type="button"
              onClick={() => setClearOpen(true)}
              aria-label="清空所有部件"
              title="清空房间"
              className="toy-btn grid size-8 place-items-center rounded-xl bg-[#fffcf4] text-[#6d5f50] hover:bg-[#fde2d8] hover:text-[#b9412c]"
            >
              <EraserIcon className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="toy-btn inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#2d5a44] px-3.5 text-xs font-bold text-[#fffcf5] hover:bg-[#356950] disabled:opacity-60"
            >
              {saving ? (
                <Loader2Icon className="size-3.5 animate-spin" />
              ) : (
                <SaveIcon className="size-3.5" />
              )}
              <span>{saving ? "保存中" : "保存"}</span>
            </button>
            <button
              type="button"
              onClick={() => setDesignerOpen(true)}
              aria-label="设计师 JSON 预览（Shift + D）"
              title="设计师 JSON 预览（Shift + D）"
              className="toy-btn hidden size-8 place-items-center rounded-xl bg-[#efe5d4] text-[#5f5043] hover:bg-[#fffcf4] sm:grid handheld-landscape:hidden"
            >
              <BracesIcon className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 主体：桌面端左侧可折叠玩具盒 + 全宽 3D 主舞台（右侧悬浮按需操控卡） */}
      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row handheld-landscape:min-h-0 handheld-landscape:overflow-hidden">
        {/* 左侧玩具部件库 */}
        {dockOpen && (
          <>
            <div
              className="hidden handheld-landscape:fixed handheld-landscape:inset-0 handheld-landscape:z-30 handheld-landscape:block handheld-landscape:bg-[#2b2118]/35 handheld-landscape:backdrop-blur-[2px]"
              onClick={() => setDockOpen(false)}
              aria-hidden="true"
            />
            <aside className="order-3 flex flex-col border-t-2 border-[#322720] bg-[#fffaf0] lg:order-none lg:h-full lg:w-[306px] lg:shrink-0 lg:border-r-2 lg:border-t-0 handheld-landscape:fixed handheld-landscape:inset-y-0 handheld-landscape:left-0 handheld-landscape:z-40 handheld-landscape:order-none handheld-landscape:h-full handheld-landscape:w-[294px] handheld-landscape:border-t-0 handheld-landscape:border-r-2 handheld-landscape:border-[#322720] handheld-landscape:shadow-[8px_0_0_rgba(50,39,32,0.18)] safe-landscape-bar">
              <div className="flex items-center justify-between border-b border-[#322720]/15 px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <PackageOpenIcon className="size-4 text-[#d96b4b]" />
                  <span className="font-display text-base text-[#2f241d]">
                    玩具部件盒
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDockOpen(false)}
                  aria-label="收起部件盒"
                  title="收起部件盒，扩大舞台视野"
                  className="hidden size-7 place-items-center rounded-lg border border-[#322720]/20 bg-[#efe5d4] text-[#322720] transition-colors hover:bg-[#f4be54] lg:grid handheld-landscape:grid"
                >
                  <ChevronLeftIcon className="size-4" />
                </button>
              </div>

            {/* 紧凑单行 AI 造物工坊横幅 */}
            <div className="px-3 pb-1.5 pt-2.5">
              <button
                type="button"
                onClick={() => setAiOpen(true)}
                className="toy-btn group flex w-full items-center justify-between gap-2 rounded-xl bg-[#2d5a44] px-3 py-2 text-left text-[#fffcf5] hover:bg-[#356950]"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <SparklesIcon className="size-3.5 shrink-0 text-[#f4be54]" />
                  <span className="truncate text-xs font-bold">AI 造物工坊</span>
                  <span className="truncate text-[10px] font-medium text-[#dcefe2]/85">
                    · 一句话现造
                  </span>
                </span>
                <span className="shrink-0 text-xs font-bold text-[#f4be54] transition-transform group-hover:translate-x-0.5">
                  →
                </span>
              </button>
            </div>

            {/* 预设 / 我的 + 混搭开关 */}
            <div className="flex items-center justify-between gap-2 px-3 py-1">
              <div className="flex rounded-xl border-2 border-[#322720] bg-[#efe5d4] p-0.5">
                <button
                  type="button"
                  onClick={() => setLibraryTab("preset")}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors",
                    libraryTab === "preset"
                      ? "bg-[#fffcf4] text-[#2f241d] shadow-xs"
                      : "text-[#6d5f50]",
                  )}
                >
                  预设 {envPresetCount}
                </button>
                <button
                  type="button"
                  onClick={() => setLibraryTab("mine")}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors",
                    libraryTab === "mine"
                      ? "bg-[#fffcf4] text-[#2f241d] shadow-xs"
                      : "text-[#6d5f50]",
                  )}
                >
                  我的 {customParts.length}
                </button>
              </div>
              {libraryTab === "preset" && (
                <button
                  type="button"
                  onClick={() => setCrossEnvMix((prev) => !prev)}
                  aria-pressed={crossEnvMix}
                  title={
                    crossEnvMix
                      ? "已开启全场景跨界混搭"
                      : "仅显示当前场景专属部件；点击允许跨界混搭"
                  }
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 rounded-full border-2 px-2.5 py-1 text-[10px] font-bold whitespace-nowrap transition-colors",
                    crossEnvMix
                      ? "border-[#322720] bg-[#dcefe2] text-[#22583d]"
                      : "border-[#322720]/20 bg-[#fffcf4] text-[#78695a] hover:text-[#322720]",
                  )}
                >
                  <ShuffleIcon className="size-3" />
                  <span>{crossEnvMix ? "跨界中" : "混搭"}</span>
                </button>
              )}
            </div>

            {/* 搜索框 */}
            <div className="px-3 pb-2 pt-0.5">
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#78695a]" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜索家具、摆件或关键词…"
                  aria-label="搜索部件"
                  className="h-8 rounded-xl border-2 border-[#322720]/25 bg-[#fffcf4] pl-8 pr-7 text-[11px]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="清空搜索"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#78695a] hover:bg-[#efe5d4] hover:text-[#2f241d]"
                  >
                    <XIcon className="size-3" />
                  </button>
                )}
              </div>
            </div>

            {/* 层级筛选胶囊（紧凑自适应折行，无裁切无孤行） */}
            <div
              className="flex flex-wrap items-center gap-1 px-3 pb-2.5"
              role="group"
              aria-label="部件层级筛选"
            >
              {visibleLayerFilters.map(([value, label]) => {
                const dotColor = LAYER_FILTER_DOT[value];
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setLayerFilter(value)}
                    aria-pressed={layerFilter === value}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border-2 px-2 py-0.5 text-[10.5px] font-bold transition-colors",
                      layerFilter === value
                        ? "border-[#322720] bg-[#f4be54] text-[#322720]"
                        : "border-transparent bg-[#efe5d4] text-[#6d5f50] hover:border-[#322720]/30",
                    )}
                  >
                    {dotColor && (
                      <span
                        className="size-1.5 shrink-0 rounded-full border border-[#322720]/35"
                        style={{ backgroundColor: dotColor }}
                        aria-hidden="true"
                      />
                    )}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* 部件卡片网格 */}
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-5 scrollbar-thin">
              {layerFilter === "wallBuild" ? (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-2">
                  {WALL_STYLES.map((style) => {
                    const active = wallTool?.style.id === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => {
                          startWallTool(style);
                          if (isHandheldLandscape) setDockOpen(false);
                        }}
                        className={cn(
                          "toy-card flex w-full flex-col overflow-hidden rounded-2xl p-1.5 text-left",
                          active &&
                            "bg-[#eef7f0] ring-2 ring-[#2d5a44] ring-offset-1",
                        )}
                        title={`${style.name}｜点击后沿网格边搭建`}
                      >
                        <span
                          className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-[#322720]/15"
                          style={{ backgroundColor: "#f7f0e4" }}
                        >
                          <span
                            className="absolute bottom-3 left-1/2 h-24 w-28 -translate-x-1/2 rounded-t-2xl border-2 border-[#322720] shadow-[5px_5px_0_rgba(50,39,32,0.18)]"
                            style={{ backgroundColor: style.color }}
                          />
                          <span
                            className="absolute bottom-3 left-1/2 h-3 w-32 -translate-x-1/2 rounded-full border-2 border-[#322720]"
                            style={{ backgroundColor: style.trimColor }}
                          />
                          <span className="absolute bottom-6 left-1/2 h-1.5 w-20 -translate-x-1/2 rounded-full bg-[#322720]/20" />
                        </span>
                        <span className="mt-1.5 truncate px-0.5 text-[11px] font-bold text-[#2f241d]">
                          {style.name}
                        </span>
                        <span className="mt-0.5 flex items-center justify-between px-0.5 text-[9px] font-semibold text-[#78695a]">
                          <span>1m 段 · {WALL_SEGMENT_HEIGHT.toFixed(1)}m 高</span>
                          <GripVerticalIcon className="size-3 opacity-0 transition-opacity group-hover:opacity-60" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : filteredParts.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-[#322720]/25 bg-[#f6efe2]/60 px-4 py-10 text-center">
                  <PackageOpenIcon className="size-6 text-[#78695a]" />
                  <p className="text-xs font-medium text-[#78695a]">
                    {libraryTab === "mine"
                      ? "还没有亲手造的部件，去 AI 工坊试试吧。"
                      : "没有找到匹配的部件。"}
                  </p>
                  {libraryTab === "mine" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setAiOpen(true)}
                    >
                      <SparklesIcon />
                      去造一件
                    </Button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-2">
                  {filteredParts.map((spec) => {
                    const active =
                      (draft?.spec.id === spec.id && !draft.instanceId) ||
                      terrainTool?.spec.id === spec.id;
                    const badge = LAYER_BADGE[spec.layer];
                    return (
                      <div key={spec.id} className="group relative">
                        <button
                          type="button"
                          draggable
                          onDragStart={(event) => handleDragStart(event, spec)}
                          onClick={() => {
                            startPlacing(spec);
                            if (isHandheldLandscape) setDockOpen(false);
                          }}
                          className={cn(
                            "toy-card flex w-full cursor-grab flex-col overflow-hidden rounded-2xl p-1.5 text-left active:cursor-grabbing",
                            active &&
                              "bg-[#eef7f0] ring-2 ring-[#2d5a44] ring-offset-1",
                          )}
                          title={
                            spec.layer === "terrain"
                              ? `${spec.name}｜点击后用笔刷堆叠地形`
                              : isWallPart(spec)
                                ? `${spec.name}｜点击后安装到墙面`
                                : `${spec.name}｜点击选取或拖入网格`
                          }
                        >
                          <PartGlyph
                            spec={spec}
                            className="aspect-square w-full rounded-xl border border-[#322720]/15"
                          />
                          <span className="mt-1.5 flex items-center gap-1 px-0.5">
                            <span
                              className="size-2 shrink-0 rounded-full border border-[#322720]/40"
                              style={{ backgroundColor: badge.dot }}
                            />
                            <span className="truncate text-[11px] font-bold text-[#2f241d]">
                              {spec.name}
                            </span>
                          </span>
                          <span className="mt-0.5 flex items-center justify-between px-0.5 text-[9px] font-semibold text-[#78695a]">
                            <span>
                              {spec.layer === "terrain"
                                ? `地形 · ${(spec.footprint[0]).toFixed(0)} × ${(spec.footprint[1]).toFixed(0)} · 0.5m/块`
                                : isWallPart(spec)
                                  ? `墙面 · 离地 ${wallMountHeight(spec).toFixed(2)}m`
                                  : `${formatSpecFootprint(spec)} · ${HEIGHT_TIER_LABEL[spec.heightTier]}`}
                            </span>
                            <GripVerticalIcon className="size-3 opacity-0 transition-opacity group-hover:opacity-60" />
                          </span>
                        </button>
                        {libraryTab === "mine" && (
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              void handleRemoveCustom(spec);
                            }}
                            aria-label={`移除部件 ${spec.name}`}
                            className="toy-badge absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-[#fffcf4] text-[#78695a] opacity-0 transition-opacity hover:text-[#d04e38] group-hover:opacity-100"
                          >
                            <XIcon className="size-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
          </>
        )}

        {/* 主 3D 沙盘舞台 + 轻盈悬浮 HUD */}
        <main
          className={cn(
            "relative order-1 min-h-0 flex-1 overflow-hidden lg:order-none lg:h-full",
            dragOver && "ring-4 ring-inset ring-[#39a273]",
          )}
          onDragOver={(event) => {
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
          <div className="h-[52dvh] min-h-[340px] w-full lg:h-full lg:min-h-0 handheld-landscape:h-full handheld-landscape:min-h-0">
            <SceneCanvas
              ref={canvasRef}
              envId={envId}
              mood={mood}
              cameraPreset={cameraPreset}
              cameraResetNonce={cameraResetNonce}
              items={items}
              wallItems={wallItems}
              terrain={terrain}
              walls={walls}
              interactive
              selectable={!draft && !terrainTool && !wallTool}
              showGrid={showGrid}
              selectedInstanceId={selectedInstanceId}
              ghost={ghostPreview}
              wallGhost={wallGhostPreview}
              terrainGhost={terrainGhost}
              wallSegmentGhost={wallSegmentGhost}
              anchorFootprint={anchorFootprint}
              placementMode={
                draft ? (isWallPart(draft.spec) ? "wall" : "floor") : null
              }
              wallSpec={draft && isWallPart(draft.spec) ? draft.spec : null}
              wallBuildActive={isWallBuild}
              simRunning={simRunning && !draft && !terrainTool && !wallTool}
              interactTrigger={interactTrigger}
              onHoverCell={setGhost}
              onPickCell={handlePickCell}
              onHoverWall={setWallGhost}
              onLeaveWall={clearWallGhost}
              onPickWall={interactWall}
              onHoverWallSegment={setWallSegmentGhost}
              onPickWallSegment={interactWallSegment}
              onSelectItem={handleSelectItem}
              className="h-full w-full"
            />
          </div>

          {/* 舞台悬浮 HUD 叠层（仅按钮允许指针穿透，不挡画布拖拽） */}
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between px-3 pb-2.5 pt-3 sm:px-4 sm:pb-3 sm:pt-3 safe-landscape-bar">
            {/* 顶部两角悬浮胶囊行 */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {!dockOpen && (
                  <button
                    type="button"
                    onClick={() => setDockOpen(true)}
                    className="toy-btn pointer-events-auto hidden shrink-0 items-center gap-1.5 rounded-full bg-[#fffcf4] px-3 py-1.5 text-xs font-bold text-[#322720] hover:bg-[#f4be54] lg:inline-flex handheld-landscape:inline-flex handheld-landscape:px-2 handheld-landscape:py-1 handheld-landscape:text-[11px]"
                  >
                    <PackageOpenIcon className="size-3.5 text-[#d96b4b]" />
                    <span>打开部件盒</span>
                    <ChevronRightIcon className="size-3.5" />
                  </button>
                )}

                {/* 冗余状态指示胶囊（图标 + 颜色 + 文字） */}
                <div
                  role="status"
                  aria-live="polite"
                  className={cn(
                    "toy-badge inline-flex min-w-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold backdrop-blur",
                    ghostInvalid
                      ? "bg-[#fde2d8]/95 text-[#9c2818]"
                      : ghostValid
                        ? "bg-[#dcefe2]/95 text-[#1f5c3e]"
                        : isDarkStage
                          ? "border-[#84a9c4] bg-[#1c2b38]/90 text-[#e4f2fc]"
                          : "bg-[#fffcf4]/92 text-[#322720]",
                  )}
                >
                  {ghostInvalid ? (
                    <XCircleIcon className="size-3.5 shrink-0 text-[#d04e38]" />
                  ) : ghostValid ? (
                    <CheckCircle2Icon className="size-3.5 shrink-0 text-[#2d5a44]" />
                  ) : (
                    <span className="size-2 shrink-0 rounded-full bg-[#f4be54]" />
                  )}
                  <span className="truncate">{placementHintText}</span>
                </div>
              </div>

              {/* 右上：单行层数统计徽章（固定于 top-3，与 top-14 操控卡留足间距） */}
              <div
                className={cn(
                  "toy-badge hidden h-7 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 text-[11px] font-bold backdrop-blur sm:inline-flex",
                  isDarkStage
                    ? "border-[#84a9c4] bg-[#1c2b38]/90 text-[#dff2ff]"
                    : "bg-[#fffcf4]/92 text-[#322720]",
                )}
              >
                {(Object.keys(LAYER_META) as PartLayer[])
                  .filter(
                    (layer) =>
                      layer !== "terrain" ||
                      envId === "grassland" ||
                      terrainBlockCount > 0,
                  )
                  .map((layer) => (
                    <span
                      key={layer}
                      className="inline-flex items-center gap-1"
                      title={LAYER_META[layer].label}
                    >
                      <span
                        className={cn(
                          "size-2 rounded-full border",
                          isDarkStage ? "border-white/35" : "border-[#322720]/40",
                        )}
                        style={{ backgroundColor: LAYER_BADGE[layer].dot }}
                      />
                      <span>{LAYER_BADGE[layer].short}</span>
                      <span className="tabular-nums">
                        {layer === "terrain" ? terrainBlockCount : counts[layer]}
                      </span>
                    </span>
                  ))}
                {walls.length > 0 && (
                  <span className="inline-flex items-center gap-1" title="自由墙体">
                    <span
                      className={cn(
                        "size-2 rounded-full border",
                        isDarkStage ? "border-white/35" : "border-[#322720]/40",
                      )}
                      style={{ backgroundColor: "#b08a6b" }}
                    />
                    <span>墙段</span>
                    <span className="tabular-nums">{walls.length}</span>
                  </span>
                )}
                {wallItems.length > 0 && (
                  <span className="inline-flex items-center gap-1" title="墙面挂件">
                    <span
                      className={cn(
                        "size-2 rounded-full border",
                        isDarkStage ? "border-white/35" : "border-[#322720]/40",
                      )}
                      style={{ backgroundColor: "#c9a78c" }}
                    />
                    <span>墙面</span>
                    <span className="tabular-nums">{wallItems.length}</span>
                  </span>
                )}
                <span aria-hidden="true" className="opacity-45">
                  ·
                </span>
                <span className="tabular-nums">{totalCount} 件</span>
              </div>
            </div>

            {/* 空沙盘引导 */}
            {totalCount === 0 && !draft && (
              <div className="toy-panel animate-toy-pop mx-auto my-auto max-w-xs rounded-3xl px-5 py-4 text-center">
                <p className="font-display text-lg text-[#2f241d]">
                  沙盘还是空的
                </p>
                <p className="mt-1 text-xs leading-5 text-[#78695a]">
                  {isHandheldLandscape
                    ? "点开左上角部件盒挑一件家具，或使用上方「AI 造物」。"
                    : "从左侧挑一件家具点击或拖到网格，也可以点击上方「AI 造物」。"}
                </p>
              </div>
            )}

            {/* 底部居中悬浮舞台 Dock（环境 / 光影 / 相机 / 网格 / 生态 / 快捷键与规则） */}
            <div
              className={cn(
                "mx-auto mt-auto flex max-w-full flex-col items-center gap-1",
                mobileBottomBarActive && "hidden lg:flex handheld-landscape:hidden",
              )}
            >
              <div className="pointer-events-auto relative max-w-full">
                {rulesOpen && (
                  <div className="toy-panel animate-toy-pop absolute bottom-full right-0 mb-2 max-h-[58dvh] w-[min(22rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl p-3.5 text-xs text-[#2f241d] scrollbar-thin">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm">
                        快捷键与建造规则
                      </span>
                      <button
                        type="button"
                        onClick={() => setRulesOpen(false)}
                        aria-label="关闭说明"
                        className="rounded-full p-0.5 text-[#78695a] hover:bg-[#efe5d4] hover:text-[#2f241d]"
                      >
                        <XIcon className="size-3.5" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5 rounded-xl border border-[#322720]/15 bg-[#f6efe2] p-2 text-[10px] font-bold text-[#322720]">
                      <span className="inline-flex items-center gap-1">
                        <kbd className="toy-keycap">WASD</kbd> / 右键平移
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <kbd className="toy-keycap">R</kbd> 旋转
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <kbd className="toy-keycap">Del</kbd> 删除
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <kbd className="toy-keycap">Esc</kbd> 取消
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <kbd className="toy-keycap">Shift+D</kbd> JSON
                      </span>
                    </div>

                    <ul className="mt-2.5 space-y-1.5 text-[11px] leading-5 text-[#5f5043]">
                      <li>
                        <strong>🌱 地形</strong>：每格 0.5m，最多堆三层；家具会自动落在坡面高度。
                      </li>
                      <li>
                        <strong>🧶 地毯</strong>：贴地铺放，整块覆盖家具时家具会轻盈抬高。
                      </li>
                      <li>
                        <strong>🪑 家具</strong>：可落于地面或地毯之上，同层互斥。
                      </li>
                      <li>
                        <strong>🪴 摆件</strong>：自动吸附到家具台面高度，也可直接落地。
                      </li>
                      <li>
                        <strong>🧱 墙体</strong>：沿网格边搭建 1m 墙段；相册、窗和电视可挂到任意墙面。
                      </li>
                    </ul>
                  </div>
                )}

                <div className="toy-panel flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl bg-[#fffaf0]/95 px-1.5 py-1 scrollbar-none">
                  {/* 环境切换 */}
                  <div
                    className="flex shrink-0 items-center gap-0.5 rounded-xl bg-[#efe5d4] p-0.5"
                    role="group"
                    aria-label="选择舞台环境"
                  >
                    {(Object.keys(ENV_META) as EnvId[]).map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setEnvId(value)}
                        aria-pressed={envId === value}
                        title={ENV_META[value].description}
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-bold transition-colors xl:px-2.5",
                          envId === value
                            ? "bg-[#2d5a44] text-[#fffcf5] shadow-xs"
                            : "text-[#5f5043] hover:text-[#2f241d]",
                        )}
                      >
                        {value === "room" ? (
                          <HomeIcon className="size-3" />
                        ) : value === "station" ? (
                          <RocketIcon className="size-3" />
                        ) : (
                          <MountainIcon className="size-3" />
                        )}
                        <span>{ENV_META[value].label}</span>
                      </button>
                    ))}
                  </div>

                  <span
                    className="h-4 w-px shrink-0 bg-[#322720]/15"
                    aria-hidden="true"
                  />

                  {/* 光影时间切换 */}
                  <div
                    className="flex shrink-0 items-center gap-0.5 rounded-xl bg-[#f4ebd9] p-0.5"
                    role="group"
                    aria-label="切换光影氛围"
                  >
                    {(Object.keys(STAGE_MOOD_META) as StageMood[]).map((m) => {
                      const Icon = MOOD_ICONS[m];
                      const active = mood === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMood(m)}
                          aria-pressed={active}
                          aria-label={STAGE_MOOD_META[m].label}
                          title={STAGE_MOOD_META[m].label}
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-bold transition-colors xl:px-2.5",
                            active
                              ? m === "night"
                                ? "bg-[#223444] text-[#dff2ff] shadow-xs"
                                : m === "sunset"
                                  ? "bg-[#fde2d8] text-[#b9412c] ring-1 ring-[#322720]/20 shadow-xs"
                                  : "bg-[#fef1d4] text-[#7d521d] ring-1 ring-[#322720]/20 shadow-xs"
                              : "text-[#6d5f50] hover:text-[#2f241d]",
                          )}
                        >
                          <Icon className="size-3" />
                          <span>{STAGE_MOOD_META[m].label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <span
                    className="h-4 w-px shrink-0 bg-[#322720]/15"
                    aria-hidden="true"
                  />

                  {/* 相机预设 */}
                  <div
                    className="flex shrink-0 items-center gap-0.5 rounded-xl bg-[#f4ebd9] p-0.5"
                    role="group"
                    aria-label="切换相机视角"
                  >
                    <CameraIcon
                      className="ml-1.5 mr-0.5 size-3.5 shrink-0 text-[#78695a]"
                      aria-hidden="true"
                    />
                    {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map(
                      (preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setCameraPreset(preset);
                            setCameraResetNonce((n) => n + 1);
                          }}
                          aria-pressed={cameraPreset === preset}
                          aria-label={CAMERA_PRESETS[preset].label}
                          title={CAMERA_PRESETS[preset].label}
                          className={cn(
                            "shrink-0 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-bold transition-colors xl:px-2.5",
                            cameraPreset === preset
                              ? "bg-[#322720] text-[#fffcf5]"
                              : "text-[#6d5f50] hover:text-[#2f241d]",
                          )}
                        >
                          {CAMERA_SHORT_LABEL[preset]}
                        </button>
                      ),
                    )}
                  </div>

                  <span
                    className="h-4 w-px shrink-0 bg-[#322720]/15"
                    aria-hidden="true"
                  />

                  {/* 网格 / 生态 / 快捷键与规则 */}
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setShowGrid((prev) => !prev)}
                      aria-pressed={showGrid}
                      aria-label={showGrid ? "隐藏网格线" : "显示网格线"}
                      title={showGrid ? "隐藏网格线" : "显示网格线"}
                      className={cn(
                        "inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2 text-[11px] font-bold transition-colors",
                        showGrid
                          ? "border-[#322720]/45 bg-[#dcefe2] text-[#22583d]"
                          : "border-[#322720]/20 bg-[#fffcf4] text-[#6d5f50] hover:text-[#2f241d]",
                      )}
                    >
                      <GridIcon className="size-3" />
                      <span className="hidden xl:inline">网格</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSimRunning((value) => !value)}
                      aria-pressed={simRunning}
                      aria-label={simRunning ? "暂停沙盘生态" : "继续沙盘生态"}
                      title={simRunning ? "暂停沙盘生态" : "继续沙盘生态"}
                      className={cn(
                        "inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2 text-[11px] font-bold transition-colors",
                        simRunning
                          ? "border-[#322720]/45 bg-[#e3eddb] text-[#385b32]"
                          : "border-[#322720]/20 bg-[#fffcf4] text-[#6d5f50] hover:text-[#2f241d]",
                      )}
                    >
                      {simRunning ? (
                        <PauseIcon className="size-3" />
                      ) : (
                        <PlayIcon className="size-3" />
                      )}
                      <PawPrintIcon className="size-3" />
                      <span className="hidden xl:inline">生态</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRulesOpen((v) => !v)}
                      aria-expanded={rulesOpen}
                      aria-label="查看快捷键与建造规则"
                      title="快捷键与建造规则"
                      className={cn(
                        "inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2 text-[11px] font-bold transition-colors",
                        rulesOpen
                          ? "border-[#322720] bg-[#f4be54] text-[#322720]"
                          : "border-[#322720]/25 bg-[#efe5d4] text-[#322720] hover:bg-[#f4be54]",
                      )}
                    >
                      <HelpCircleIcon className="size-3.5" />
                      <span className="hidden xl:inline">快捷键·规则</span>
                      <span className="xl:hidden">规则</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 桌面端轻量快捷键提示条（仅视觉提示，不拦画布交互） */}
              <div className="pointer-events-none hidden items-center gap-2 rounded-full border border-[#322720]/20 bg-[#fffcf4]/88 px-3 py-0.5 text-[10px] font-bold text-[#5f5043] backdrop-blur lg:inline-flex handheld-landscape:hidden">
                <span className="inline-flex items-center gap-1">
                  <kbd className="toy-keycap !h-4 !min-w-4 !px-1 !text-[9px]">WASD</kbd>
                  <span>/ 右键平移</span>
                </span>
                <span className="text-[#cbb89c]">·</span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="toy-keycap !h-4 !min-w-4 !px-1 !text-[9px]">R</kbd>
                  <span>旋转</span>
                </span>
                <span className="text-[#cbb89c]">·</span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="toy-keycap !h-4 !min-w-4 !px-1 !text-[9px]">Del</kbd>
                  <span>删除</span>
                </span>
                <span className="text-[#cbb89c]">·</span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="toy-keycap !h-4 !min-w-4 !px-1 !text-[9px]">Esc</kbd>
                  <span>取消</span>
                </span>
                <span className="text-[#cbb89c]">·</span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="toy-keycap !h-4 !min-w-4 !px-1 !text-[9px]">Shift+D</kbd>
                  <span>JSON</span>
                </span>
              </div>
            </div>
          </div>

          {/* 桌面端按需悬浮：右侧选中 / 放置玩具操纵卡（只在 draft 激活时出现） */}
          {draft && (
            <aside className="toy-panel animate-toy-pop pointer-events-auto absolute right-4 top-14 z-20 hidden w-[252px] rounded-3xl p-3.5 lg:block">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <PartGlyph
                    spec={draft.spec}
                    className="size-11 shrink-0 rounded-xl border border-[#322720]/20"
                  />
                  <div className="min-w-0">
                    <span
                      className="inline-block rounded-full px-1.5 py-0.5 text-[9px] font-bold"
                      style={{
                        backgroundColor: LAYER_BADGE[draft.spec.layer].bg,
                        color: LAYER_BADGE[draft.spec.layer].text,
                      }}
                    >
                      {isWallDraft
                        ? "墙面挂件"
                        : supportOptions.length > 1
                          ? `层板 · ${activeSupport?.label ?? "台面"}`
                          : draft.instanceId
                            ? "调整位置"
                            : "准备放置"}
                    </span>
                    <h2 className="mt-0.5 truncate text-sm font-bold text-[#2f241d]">
                      {draft.spec.name}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={cancelTool}
                  aria-label="取消当前工具"
                  className="grid size-6 shrink-0 place-items-center rounded-full bg-[#efe5d4] text-[#322720] hover:bg-[#f4be54]"
                >
                  <XIcon className="size-3.5" />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px] font-bold">
                <div className="rounded-xl bg-[#f4ebd9] px-2.5 py-1.5 text-[#2f241d]">
                  <span className="block text-[9px] font-semibold text-[#78695a]">
                    规格
                  </span>
                  {isWallDraft
                    ? FOOTPRINT_LABEL[draft.spec.footprint.join(",")]
                    : formatSpecFootprint(draft.spec, draft.rotation)}{" "}
                  · {HEIGHT_TIER_LABEL[draft.spec.heightTier]}
                </div>
                <div className="rounded-xl bg-[#f4ebd9] px-2.5 py-1.5 text-[#2f241d]">
                  <span className="block text-[9px] font-semibold text-[#78695a]">
                    {isWallDraft ? "安装高度" : "朝向"}
                  </span>
                  {isWallDraft
                    ? `${wallMountHeight(draft.spec).toFixed(2)}m`
                    : `${draft.rotation}°`}
                </div>
                <div className="col-span-2 rounded-xl bg-[#f4ebd9] px-2.5 py-1.5 text-[#2f241d]">
                  <span className="block text-[9px] font-semibold text-[#78695a]">
                    当前落位
                  </span>
                  {isWallDraft
                    ? `墙面 · 离地 ${wallMountHeight(draft.spec).toFixed(2)}m`
                    : activeBaseY !== null
                      ? `${baseLabel(draft.spec.layer, activeBaseY)}${supportSuffix}`
                      : "移动到网格预览"}
                </div>
              </div>

              {isWallDraft
                ? wallGhost &&
                  !wallGhost.check.ok && (
                    <p className="mt-2 rounded-xl border border-[#d04e38]/40 bg-[#fde2d8] px-2.5 py-1.5 text-[11px] font-bold text-[#9c2818]">
                      {wallPlacementReason(wallGhost.check)}
                    </p>
                  )
                : ghostCheck &&
                  !ghostCheck.ok && (
                    <p className="mt-2 rounded-xl border border-[#d04e38]/40 bg-[#fde2d8] px-2.5 py-1.5 text-[11px] font-bold text-[#9c2818]">
                      {placementReason(ghostCheck)}
                    </p>
                  )}

              <div className="mt-3 grid grid-cols-2 gap-2">
                {!isWallDraft && (
                  <button
                    type="button"
                    onClick={rotate}
                    className="toy-btn flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#fffcf4] text-xs font-bold text-[#322720] hover:bg-[#f4be54]"
                  >
                    <RotateCwIcon className="size-3.5" />
                    旋转 R
                  </button>
                )}
                <button
                  type="button"
                  disabled={!draft.instanceId}
                  onClick={deleteSelected}
                  className="toy-btn flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#fffcf4] text-xs font-bold text-[#b9412c] hover:bg-[#fde2d8] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Trash2Icon className="size-3.5" />
                  删除
                </button>
                {!isWallDraft && supportOptions.length > 1 && (
                  <button
                    type="button"
                    onClick={cycleSupport}
                    className="toy-btn col-span-2 flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#eef7f0] text-xs font-bold text-[#22583d] hover:bg-[#dcefe2]"
                  >
                    <LayersIcon className="size-3.5" />
                    切换层板 · {activeSupport?.label ?? "台面"}
                  </button>
                )}
                {!isWallDraft && draft.instanceId && draft.spec.interactiveType && (
                  <button
                    type="button"
                    onClick={() =>
                      setInteractTrigger((prev) => ({
                        instanceId: draft.instanceId!,
                        nonce: (prev?.nonce ?? 0) + 1,
                      }))
                    }
                    className="toy-btn col-span-2 flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#fef1d4] text-xs font-bold text-[#7d521d] hover:bg-[#f4be54]"
                  >
                    <WandSparklesIcon className="size-3.5" />
                    触发交互动效
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={cancelTool}
                className="mt-2 flex h-8 w-full items-center justify-center gap-1 rounded-xl border border-[#322720]/20 bg-[#efe5d4]/70 text-[11px] font-bold text-[#5f5043] hover:bg-[#efe5d4]"
              >
                完成 / 取消 Esc
              </button>
            </aside>
          )}

          {/* 桌面端：地形笔刷 / 自由墙体工具卡 */}
          {(isWallBuild || isTerrainTool) && (
            <aside className="toy-panel animate-toy-pop pointer-events-auto absolute right-4 top-14 z-20 hidden w-[260px] rounded-3xl p-3.5 lg:block">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-[#322720]/20 bg-[#f4ebd9] text-[#322720]">
                    {isWallBuild ? (
                      <GridIcon className="size-5" />
                    ) : (
                      <MountainIcon className="size-5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <span className="inline-block rounded-full bg-[#e3eddb] px-1.5 py-0.5 text-[9px] font-bold text-[#385b32]">
                      {isWallBuild ? "自由墙体" : "地形笔刷"}
                    </span>
                    <h2 className="mt-0.5 truncate text-sm font-bold text-[#2f241d]">
                      {isWallBuild
                        ? wallTool?.style.name
                        : terrainTool?.spec.name}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={cancelTool}
                  aria-label="取消当前工具"
                  className="grid size-6 shrink-0 place-items-center rounded-full bg-[#efe5d4] text-[#322720] hover:bg-[#f4be54]"
                >
                  <XIcon className="size-3.5" />
                </button>
              </div>

              {isWallBuild && wallTool ? (
                <>
                  <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#f4ebd9] px-2.5 py-2">
                    <span
                      className="size-8 rounded-lg border-2 border-[#322720]"
                      style={{ backgroundColor: wallTool.style.color }}
                    />
                    <span className="text-[10px] font-semibold text-[#6b5d4f]">
                      1m 段 · {WALL_SEGMENT_HEIGHT.toFixed(1)}m 高 · 0.1m 吸附
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] font-bold">
                    {(["add", "remove"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setWallToolMode(mode)}
                        className={cn(
                          "h-8 rounded-xl",
                          wallTool.mode === mode
                            ? "bg-[#2d5a44] text-[#fffcf5]"
                            : "bg-[#fffcf4] text-[#5f5043] hover:bg-[#f4be54]",
                        )}
                      >
                        {mode === "add" ? "搭建墙体" : "拆除墙体"}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 rounded-xl bg-[#f4ebd9] px-2.5 py-1.5 text-[10px] font-semibold leading-4 text-[#6b5d4f]">
                    {wallTool.mode === "remove"
                      ? "点击已有墙段即可拆除；依附的墙面挂件会一起清理。"
                      : wallSegmentGhost
                        ? wallSegmentGhost.valid
                          ? "可搭建，点击放置一段墙。"
                          : wallSegmentGhost.reason === "wall_exists"
                            ? "这里已有墙段，切换到拆除模式可移除。"
                            : "这里被家具或边界挡住了。"
                        : "沿着 1m 网格边移动，点击搭建墙段。"}
                  </p>
                </>
              ) : terrainTool ? (
                <>
                  <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#f4ebd9] px-2.5 py-2">
                    <PartGlyph
                      spec={terrainTool.spec}
                      className="size-8 shrink-0 rounded-lg border border-[#322720]/20"
                    />
                    <span className="text-[10px] font-semibold text-[#6b5d4f]">
                      每块 0.5m · 最高 3 层
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] font-bold">
                    {(["raise", "lower"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setTerrainMode(mode)}
                        className={cn(
                          "h-8 rounded-xl",
                          terrainTool.mode === mode
                            ? "bg-[#2d5a44] text-[#fffcf5]"
                            : "bg-[#fffcf4] text-[#5f5043] hover:bg-[#f4be54]",
                        )}
                      >
                        {mode === "raise" ? "堆高地形" : "削低地形"}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 rounded-xl bg-[#f4ebd9] px-2.5 py-1.5 text-[10px] font-semibold leading-4 text-[#6b5d4f]">
                    {terrainTool.mode === "lower"
                      ? "点击有地形的格子削掉一层。"
                      : "点击空格堆叠 0.5m 地形；水面不能直接摆家具。"}
                    {terrainGhost && !terrainGhost.valid
                      ? " 这一格当前不可操作。"
                      : ""}
                  </p>
                </>
              ) : null}

              <button
                type="button"
                onClick={cancelTool}
                className="mt-2 flex h-8 w-full items-center justify-center gap-1 rounded-xl border border-[#322720]/20 bg-[#efe5d4]/70 text-[11px] font-bold text-[#5f5043] hover:bg-[#efe5d4]"
              >
                完成 / 取消 Esc
              </button>
            </aside>
          )}
        </main>

        {/* 移动端专属：选中/放置操控条（不遮挡上方 3D 画布） */}
        {draft && (
          <div
            className={cn(
              "order-2 border-t-2 border-[#322720] bg-[#fffaf0] px-3 py-2.5 lg:hidden",
              "handheld-landscape:fixed handheld-landscape:left-3 handheld-landscape:right-3 handheld-landscape:z-40 handheld-landscape:order-none handheld-landscape:rounded-2xl handheld-landscape:border-2 handheld-landscape:bg-[#fffaf0]/95 handheld-landscape:px-3 handheld-landscape:py-2 handheld-landscape:shadow-[0_4px_0_rgba(50,39,32,0.2)] handheld-landscape:backdrop-blur safe-landscape-bar safe-landscape-bottom",
              dockOpen && isHandheldLandscape && "handheld-landscape:hidden",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <PartGlyph spec={draft.spec} className="size-9 shrink-0 rounded-lg handheld-landscape:size-10" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#2f241d]">
                    {draft.spec.name} ·{" "}
                    {isWallDraft
                      ? `墙面 ${wallMountHeight(draft.spec).toFixed(2)}m`
                      : `${draft.rotation}°`}
                  </p>
                  <p className="truncate text-[10px] font-medium text-[#78695a]">
                    {isWallDraft
                      ? wallGhost
                        ? wallGhost.check.ok
                          ? `可安装 · 离地 ${wallMountHeight(draft.spec).toFixed(2)}m`
                          : wallPlacementReason(wallGhost.check)
                        : "点击空墙即可安装"
                      : ghostCheck && !ghostCheck.ok
                        ? placementReason(ghostCheck)
                        : activeBaseY !== null
                          ? `${baseLabel(draft.spec.layer, activeBaseY)}${supportSuffix}`
                          : "点击网格即可安放"}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {!isWallDraft && supportOptions.length > 1 && (
                  <button
                    type="button"
                    onClick={cycleSupport}
                    className="toy-btn inline-flex h-8 items-center gap-1 rounded-xl bg-[#eef7f0] px-2.5 text-xs font-bold text-[#22583d] handheld-landscape:h-10 handheld-landscape:px-3"
                  >
                    <LayersIcon className="size-3.5" />
                    {activeSupport?.label ?? "层板"}
                  </button>
                )}
                {!isWallDraft && draft.instanceId && draft.spec.interactiveType && (
                  <button
                    type="button"
                    onClick={() =>
                      setInteractTrigger((prev) => ({
                        instanceId: draft.instanceId!,
                        nonce: (prev?.nonce ?? 0) + 1,
                      }))
                    }
                    className="toy-btn inline-flex h-8 items-center gap-1 rounded-xl bg-[#fef1d4] px-2.5 text-xs font-bold text-[#7d521d] handheld-landscape:h-10 handheld-landscape:px-3"
                  >
                    <WandSparklesIcon className="size-3.5" />
                    互动
                  </button>
                )}
                {!isWallDraft && (
                  <button
                    type="button"
                    onClick={rotate}
                    className="toy-btn inline-flex h-8 items-center gap-1 rounded-xl bg-[#f4be54] px-2.5 text-xs font-bold text-[#322720] handheld-landscape:h-10 handheld-landscape:px-3"
                  >
                    <RotateCwIcon className="size-3.5" />
                    旋转
                  </button>
                )}
                {draft.instanceId && (
                  <button
                    type="button"
                    onClick={deleteSelected}
                    aria-label="删除部件"
                    className="toy-btn grid size-8 place-items-center rounded-xl bg-[#fde2d8] text-[#b9412c] handheld-landscape:size-10"
                  >
                    <Trash2Icon className="size-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={cancelTool}
                  aria-label="完成或取消"
                  className="toy-btn grid size-8 place-items-center rounded-xl bg-[#efe5d4] text-[#322720] handheld-landscape:size-10"
                >
                  <XIcon className="size-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {(isWallBuild || isTerrainTool) && (
          <div
            className={cn(
              "order-2 border-t-2 border-[#322720] bg-[#fffaf0] px-3 py-2.5 lg:hidden",
              "handheld-landscape:fixed handheld-landscape:left-3 handheld-landscape:right-3 handheld-landscape:z-40 handheld-landscape:order-none handheld-landscape:rounded-2xl handheld-landscape:border-2 handheld-landscape:bg-[#fffaf0]/95 handheld-landscape:px-3 handheld-landscape:py-2 handheld-landscape:shadow-[0_4px_0_rgba(50,39,32,0.2)] handheld-landscape:backdrop-blur safe-landscape-bar safe-landscape-bottom",
              dockOpen && isHandheldLandscape && "handheld-landscape:hidden",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[#2f241d]">
                  {isWallBuild
                    ? `${wallTool?.style.name} · 1m 段`
                    : `${terrainTool?.spec.name} · 0.5m`}
                </p>
                <p className="truncate text-[10px] font-medium text-[#78695a]">
                  {isWallBuild
                    ? wallTool?.mode === "remove"
                      ? "拆除模式 · 点击墙段"
                      : wallSegmentGhost?.valid
                        ? "可搭建 · 点击放置"
                        : "沿网格边移动"
                    : terrainTool?.mode === "lower"
                      ? "削低模式 · 点击地形格"
                      : "堆高模式 · 点击格子"}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {isWallBuild ? (
                  <button
                    type="button"
                    onClick={() =>
                      setWallToolMode(
                        wallTool?.mode === "remove" ? "add" : "remove",
                      )
                    }
                    className="toy-btn inline-flex h-8 items-center gap-1 rounded-xl bg-[#f4be54] px-2.5 text-xs font-bold text-[#322720] handheld-landscape:h-10 handheld-landscape:px-3"
                  >
                    {wallTool?.mode === "remove" ? "搭建" : "拆除"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setTerrainMode(
                        terrainTool?.mode === "lower" ? "raise" : "lower",
                      )
                    }
                    className="toy-btn inline-flex h-8 items-center gap-1 rounded-xl bg-[#f4be54] px-2.5 text-xs font-bold text-[#322720] handheld-landscape:h-10 handheld-landscape:px-3"
                  >
                    {terrainTool?.mode === "lower" ? "堆高" : "削低"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={cancelTool}
                  aria-label="完成或取消"
                  className="toy-btn grid size-8 place-items-center rounded-xl bg-[#efe5d4] text-[#322720] handheld-landscape:size-10"
                >
                  <XIcon className="size-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <AiPartDialog
        open={aiOpen}
        onOpenChange={setAiOpen}
        onConfirmed={(spec) => {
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
        <AlertDialogContent className="toy-panel rounded-3xl border-2 border-[#322720] bg-[#fffcf4]">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-2xl text-[#2f241d]">
              清空当前沙盘？
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[#6b5d4f]">
              地形、墙体、地毯、家具、摆件与墙面挂件都会收起，个人部件库不会受影响。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="toy-btn rounded-xl bg-[#efe5d4] text-[#322720]">
              先留着
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                clearAll();
                toast.success("沙盘已清空");
              }}
              className="toy-btn rounded-xl bg-[#d04e38] text-white hover:bg-[#b83f2b]"
            >
              确认清空
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
