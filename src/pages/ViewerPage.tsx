import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BookmarkIcon,
  CameraIcon,
  EyeIcon,
  GridIcon,
  HeartIcon,
  HomeIcon,
  LayersIcon,
  MoonIcon,
  MountainIcon,
  RocketIcon,
  SparklesIcon,
  SunIcon,
  SunriseIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { SiteHeader } from "@/src/components/app/SiteHeader";
import { SceneCanvas } from "@/src/components/scene/SceneCanvas";
import {
  CAMERA_PRESETS,
  STAGE_MOOD_META,
  type CameraPreset,
  type StageMood,
} from "@/src/components/scene/toonMaterials";
import { SceneThumbnail } from "@/src/components/studio/SceneThumbnail";
import { getScene, toggleFavorite, toggleLike } from "@/src/lib/api";
import { avatarHue, initials, timeAgo } from "@/src/lib/format";
import { Link, useDocumentTitle } from "@/src/lib/router";
import { layoutItemCount } from "@/src/lib/sceneRules";
import { ENV_META, GRID_SIZE, type PartLayer } from "@/src/types/scene";
import type { SceneSummary } from "@/src/types/social";
import { cn } from "@/lib/utils";

const LAYER_BADGE: Record<PartLayer, { dot: string; label: string }> = {
  terrain: { dot: "#8fae78", label: "地形" },
  rug: { dot: "#e09f5a", label: "地毯" },
  furniture: { dot: "#7c5b3e", label: "家具" },
  prop: { dot: "#3f8d65", label: "摆件" },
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

export function ViewerPage({ sceneId }: { sceneId: string }) {
  const [scene, setScene] = useState<SceneSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [likeBusy, setLikeBusy] = useState(false);
  const [favoriteBusy, setFavoriteBusy] = useState(false);

  // 访客纯观赏状态（不写入存档）
  const [mood, setMood] = useState<StageMood>("day");
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("iso");
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [showGrid, setShowGrid] = useState(false);

  useDocumentTitle(scene?.title ?? "访客视图");

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError(null);
    getScene(sceneId)
      .then((result) => {
        if (ignore) return;
        setScene(result.scene);
      })
      .catch((loadError) => {
        if (ignore) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "这个房间暂时打不开，请稍后再试。",
        );
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [sceneId]);

  const counts = useMemo(() => {
    const base = scene
      ? layoutItemCount(scene.layout.items)
      : { terrain: 0, rug: 0, furniture: 0, prop: 0 };
    const terrainBlocks =
      scene?.layout.terrain?.reduce(
        (sum, cell) => sum + cell.blocks.length,
        0,
      ) ?? 0;
    return { ...base, terrain: terrainBlocks };
  }, [scene]);

  const handleLike = async () => {
    if (!scene || likeBusy) return;
    setLikeBusy(true);
    try {
      const result = await toggleLike(scene.id);
      setScene({
        ...scene,
        liked: result.liked,
        likeCount: result.likeCount,
      });
    } catch (likeError) {
      toast.error(likeError instanceof Error ? likeError.message : "点赞失败");
    } finally {
      setLikeBusy(false);
    }
  };

  const handleFavorite = async () => {
    if (!scene || favoriteBusy) return;
    setFavoriteBusy(true);
    try {
      const result = await toggleFavorite(scene.id);
      setScene({
        ...scene,
        favorited: result.favorited,
        favoriteCount: result.favoriteCount,
      });
      toast.success(result.favorited ? "已收藏到我的收藏" : "已取消收藏");
    } catch (favoriteError) {
      toast.error(
        favoriteError instanceof Error ? favoriteError.message : "收藏失败",
      );
    } finally {
      setFavoriteBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="studio-bg min-h-dvh">
        <SiteHeader />
        <main className="mx-auto grid max-w-[1600px] gap-4 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-6">
          <div className="toy-panel h-[58dvh] animate-pulse rounded-3xl bg-[#eadecd]" />
          <div className="space-y-3">
            <div className="toy-panel h-28 animate-pulse rounded-3xl bg-[#f0e6d8]" />
            <div className="toy-panel h-48 animate-pulse rounded-3xl bg-[#f4ebd9]" />
          </div>
        </main>
      </div>
    );
  }

  if (error || !scene) {
    return (
      <div className="studio-bg min-h-dvh">
        <SiteHeader />
        <main className="mx-auto flex min-h-[65dvh] max-w-xl flex-col items-center justify-center px-4 text-center">
          <span className="toy-badge grid size-14 place-items-center rounded-2xl bg-[#fef1d4] text-[#7d521d]">
            <LayersIcon className="size-6" />
          </span>
          <h1 className="font-display mt-5 text-3xl text-[#2f241d]">
            这间房没有亮灯
          </h1>
          <p className="mt-2 max-w-sm text-sm leading-6 text-[#78695a]">
            {error ?? "场景可能已被删除，或者链接不完整。"}
          </p>
          <Link
            to="/"
            className="toy-btn mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-[#2d5a44] px-5 text-xs font-bold text-[#fffcf5]"
          >
            <ArrowLeftIcon className="size-4" />
            回到广场大厅
          </Link>
        </main>
      </div>
    );
  }

  const isStation = scene.envId === "station";
  const isGrassland = scene.envId === "grassland";

  return (
    <div className="studio-bg min-h-dvh overflow-x-hidden handheld-landscape:h-dvh handheld-landscape:overflow-hidden">
      <SiteHeader className="handheld-landscape:hidden" />
      <main className="mx-auto w-full max-w-[1600px] px-0 pb-10 pt-0 lg:px-6 lg:pt-4 handheld-landscape:h-full handheld-landscape:p-0">
        <div className="grid gap-4 lg:h-[calc(100dvh_-_5.5rem)] lg:grid-cols-[minmax(0,1fr)_336px] handheld-landscape:h-full handheld-landscape:grid-cols-[minmax(0,1fr)_300px] handheld-landscape:gap-0">
          {/* 3D 访客只读沙盘舞台 */}
          <section className="relative h-[56dvh] min-h-[380px] overflow-hidden border-b-2 border-[#322720] lg:h-full lg:min-h-0 lg:rounded-3xl lg:border-2 lg:shadow-[0_8px_0_rgba(50,39,32,0.16)] handheld-landscape:h-full handheld-landscape:min-h-0 handheld-landscape:rounded-none handheld-landscape:border-0 handheld-landscape:shadow-none">
            <SceneCanvas
              envId={scene.envId}
              mood={mood}
              cameraPreset={cameraPreset}
              cameraResetNonce={cameraResetNonce}
              items={scene.layout.items}
              wallItems={scene.layout.wallItems}
              terrain={scene.layout.terrain}
              walls={scene.layout.walls}
              showGrid={showGrid}
              interactive
              selectable={false}
              playMode
              simRunning
              className="h-full w-full"
            />

            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-4 safe-landscape-bar">
              {/* 顶部：返回 + 光影与视角切换 */}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <Link
                  to="/"
                  className="toy-btn pointer-events-auto inline-flex h-8 items-center gap-1.5 rounded-full bg-[#fffcf4]/95 px-3 text-xs font-bold text-[#322720] hover:bg-[#f4be54]"
                >
                  <ArrowLeftIcon className="size-3.5" />
                  返回广场
                </Link>

                <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
                  <div
                    className="flex items-center gap-0.5 rounded-full border-2 border-[#322720] bg-[#fffcf4]/92 p-0.5 shadow-[0_2px_0_#322720] backdrop-blur"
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
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors",
                            active
                              ? m === "night"
                                ? "bg-[#223444] text-[#dff2ff]"
                                : m === "sunset"
                                  ? "bg-[#fde2d8] text-[#b9412c]"
                                  : "bg-[#fef1d4] text-[#7d521d]"
                              : "text-[#6d5f50] hover:text-[#2f241d]",
                          )}
                        >
                          <Icon className="size-3" />
                          <span className="hidden sm:inline handheld-landscape:hidden">
                            {STAGE_MOOD_META[m].label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className="hidden items-center gap-0.5 rounded-full border-2 border-[#322720] bg-[#fffcf4]/92 p-0.5 shadow-[0_2px_0_#322720] backdrop-blur sm:flex handheld-landscape:hidden"
                    role="group"
                    aria-label="切换相机视角"
                  >
                    <CameraIcon className="ml-1.5 mr-0.5 size-3.5 text-[#78695a]" />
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
                            "rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors",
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

                  <button
                    type="button"
                    onClick={() => setShowGrid((prev) => !prev)}
                    aria-pressed={showGrid}
                    aria-label={showGrid ? "隐藏网格" : "显示网格"}
                    title={showGrid ? "隐藏网格" : "显示网格"}
                    className={cn(
                      "toy-btn grid size-8 place-items-center rounded-full",
                      showGrid
                        ? "bg-[#dcefe2] text-[#22583d]"
                        : "bg-[#fffcf4]/92 text-[#6d5f50]",
                    )}
                  >
                    <GridIcon className="size-3.5" />
                  </button>
                </div>
              </div>

              {/* 底部：房间铭牌与只读标记 */}
              <div className="flex items-end justify-between gap-3">
                <div className="toy-panel max-w-md rounded-2xl px-4 py-3 handheld-landscape:px-3 handheld-landscape:py-2">
                  <div className="flex items-center gap-2 text-[10px] font-bold text-[#78695a]">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#efe5d4] px-2 py-0.5 text-[#322720]">
                      {isStation ? (
                        <RocketIcon className="size-3 text-[#4a6b82]" />
                      ) : isGrassland ? (
                        <MountainIcon className="size-3 text-[#5d7d4c]" />
                      ) : (
                        <HomeIcon className="size-3 text-[#d96b4b]" />
                      )}
                      {ENV_META[scene.envId].label}
                    </span>
                    <span>· {scene.itemCount} 件部件</span>
                  </div>
                  <h1 className="font-display mt-1 text-2xl leading-tight text-[#2f241d] sm:text-3xl handheld-landscape:text-xl">
                    {scene.title}
                  </h1>
                </div>

                <span className="toy-badge hidden items-center gap-1.5 rounded-full bg-[#fffcf4]/92 px-3 py-1.5 text-[11px] font-bold text-[#322720] sm:inline-flex handheld-landscape:hidden">
                  <EyeIcon className="size-3.5 text-[#2d5a44]" />
                  访客参观 · 拖动环视
                </span>
              </div>
            </div>
          </section>

          {/* 右侧：手办展签侧栏 */}
          <aside className="space-y-3 px-4 lg:overflow-y-auto lg:px-0 lg:scrollbar-thin handheld-landscape:h-full handheld-landscape:overflow-y-auto handheld-landscape:border-l-2 handheld-landscape:border-[#322720] handheld-landscape:bg-[#fffaf0] handheld-landscape:px-3 handheld-landscape:py-3 safe-landscape-bar">
            <section className="toy-panel rounded-3xl p-4">
              <div className="flex items-center gap-3">
                <span
                  className="grid size-11 place-items-center rounded-2xl border-2 border-[#322720] text-sm font-bold text-white"
                  style={{
                    backgroundColor: `hsl(${avatarHue(scene.ownerId)} 34% 46%)`,
                  }}
                >
                  {initials(scene.ownerName)}
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold tracking-[0.2em] text-[#8c7c6b]">
                    小主人
                  </p>
                  <p className="truncate text-base font-bold text-[#2f241d]">
                    {scene.ownerName}
                  </p>
                </div>
                <span className="ml-auto rounded-full bg-[#efe5d4] px-2.5 py-1 text-[10px] font-bold text-[#6b5d4f]">
                  {timeAgo(scene.updatedAt)}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleLike}
                  disabled={likeBusy}
                  aria-pressed={scene.liked}
                  className={cn(
                    "toy-btn flex h-11 items-center justify-center gap-2 rounded-2xl text-sm font-bold",
                    scene.liked
                      ? "bg-[#fde2d8] text-[#b9412c]"
                      : "bg-[#fffcf4] text-[#322720] hover:bg-[#fde2d8] hover:text-[#b9412c]",
                    likeBusy && "opacity-60",
                  )}
                >
                  <HeartIcon
                    className="size-4"
                    fill={scene.liked ? "currentColor" : "none"}
                  />
                  <span>{scene.liked ? "已赞" : "点赞"}</span>
                  <span className="tabular-nums text-xs opacity-75">
                    {scene.likeCount}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleFavorite}
                  disabled={favoriteBusy}
                  aria-pressed={scene.favorited}
                  className={cn(
                    "toy-btn flex h-11 items-center justify-center gap-2 rounded-2xl text-sm font-bold",
                    scene.favorited
                      ? "bg-[#dcefe2] text-[#22583d]"
                      : "bg-[#fffcf4] text-[#322720] hover:bg-[#dcefe2] hover:text-[#22583d]",
                    favoriteBusy && "opacity-60",
                  )}
                >
                  <BookmarkIcon
                    className="size-4"
                    fill={scene.favorited ? "currentColor" : "none"}
                  />
                  <span>{scene.favorited ? "已收藏" : "收藏"}</span>
                  <span className="tabular-nums text-xs opacity-75">
                    {scene.favoriteCount}
                  </span>
                </button>
              </div>
              <p className="mt-2.5 text-center text-[10px] font-medium text-[#8c7c6b]">
                每位访客对同一房间可点赞一次，可随时切换收藏状态
              </p>
            </section>

            <section className="toy-panel rounded-3xl p-4">
              <p className="text-[10px] font-bold tracking-[0.2em] text-[#8c7c6b]">
                沙盘档案
              </p>
              <div className="mt-2.5">
                <SceneThumbnail layout={scene.layout} className="w-full" />
              </div>
              <div className="mt-3.5 space-y-2">
                {(Object.keys(counts) as PartLayer[]).map((layer) => (
                  <div key={layer} className="flex items-center gap-2">
                    <span
                      className="size-2 rounded-full border border-[#322720]/40"
                      style={{ backgroundColor: LAYER_BADGE[layer].dot }}
                    />
                    <span className="w-9 text-[11px] font-bold text-[#5f5043]">
                      {LAYER_BADGE[layer].label}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#322720]/20 bg-[#efe5d4]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, (counts[layer] / 24) * 100)}%`,
                          backgroundColor: LAYER_BADGE[layer].dot,
                        }}
                      />
                    </div>
                    <span className="w-5 text-right text-[11px] font-bold tabular-nums text-[#2f241d]">
                      {counts[layer]}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] font-bold">
                <div className="rounded-xl bg-[#f4ebd9] px-2.5 py-2 text-[#78695a]">
                  建房时间
                  <span className="mt-0.5 block text-[#2f241d]">
                    {timeAgo(scene.createdAt)}
                  </span>
                </div>
                <div className="rounded-xl bg-[#f4ebd9] px-2.5 py-2 text-[#78695a]">
                  网格规模
                  <span className="mt-0.5 block text-[#2f241d]">
                    {GRID_SIZE}m × {GRID_SIZE}m · 0.1m
                  </span>
                </div>
              </div>
            </section>

            <section className="toy-panel rounded-3xl bg-[#2d5a44] p-4 text-[#fffcf5]">
              <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#f4be54]">
                <SparklesIcon className="size-3.5" />
                轮到你动手啦
              </div>
              <p className="font-display mt-1.5 text-xl leading-snug text-[#fffcf5]">
                喜欢这间微缩角落？
                <br />
                去搭建属于你的房间吧
              </p>
              <Link
                to="/room"
                className="toy-btn mt-3.5 flex h-10 w-full items-center justify-center gap-2 rounded-2xl bg-[#f4be54] text-xs font-bold text-[#322720] hover:bg-[#f7c86b]"
              >
                打开我的房间
                <ArrowRightIcon className="size-3.5" />
              </Link>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
