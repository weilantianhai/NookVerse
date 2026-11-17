import {
  ArrowRightIcon,
  BookmarkIcon,
  ClockIcon,
  CompassIcon,
  FlameIcon,
  HeartIcon,
  HomeIcon,
  LayoutGridIcon,
  Loader2Icon,
  MountainIcon,
  RefreshCwIcon,
  RocketIcon,
  SparklesIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { BrandMark } from "@/src/components/app/BrandLogo";
import { SiteHeader } from "@/src/components/app/SiteHeader";
import { useSession } from "@/src/components/app/SessionProvider";
import { SceneCard } from "@/src/components/social/SceneCard";
import { SceneThumbnail } from "@/src/components/studio/SceneThumbnail";
import { listScenes, apiErrorMessage } from "@/src/lib/api";
import { DEFAULT_SCENE_TITLE } from "@/src/lib/brand";
import { ENV_META, type SceneLayout } from "@/src/types/scene";
import type { SceneScope, SceneSummary } from "@/src/types/social";
import { useSceneStore } from "@/src/store/useSceneStore";
import { Link, useDocumentTitle } from "@/src/lib/router";
import { cn } from "@/lib/utils";

const SCOPES: { value: SceneScope; label: string; icon: typeof LayoutGridIcon }[] = [
  { value: "plaza", label: "全部广场", icon: LayoutGridIcon },
  { value: "favorites", label: "我的收藏", icon: BookmarkIcon },
  { value: "mine", label: "我的发布", icon: HeartIcon },
];

function CardSkeleton() {
  return (
    <div className="toy-card overflow-hidden rounded-[24px] p-2.5">
      <div className="aspect-[16/13] animate-pulse rounded-2xl bg-[#eadecd]" />
      <div className="space-y-3 p-3">
        <div className="h-5 w-2/3 animate-pulse rounded-lg bg-[#eadecd]" />
        <div className="h-3 w-1/3 animate-pulse rounded-lg bg-[#f0e6d8]" />
        <div className="h-8 w-1/2 animate-pulse rounded-full bg-[#f0e6d8]" />
      </div>
    </div>
  );
}

export function LobbyPage() {
  useDocumentTitle("大厅");
  const { session } = useSession();
  const [scope, setScope] = useState<SceneScope>("plaza");
  const [sort, setSort] = useState<"hot" | "new">("hot");
  const [scenes, setScenes] = useState<SceneSummary[]>([]);
  const [mode, setMode] = useState<"database" | "mock">(session?.mode ?? "mock");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const draftItems = useSceneStore((state) => state.items);
  const draftWallItems = useSceneStore((state) => state.wallItems);
  const draftTerrain = useSceneStore((state) => state.terrain);
  const draftWalls = useSceneStore((state) => state.walls);
  const draftEnv = useSceneStore((state) => state.envId);
  const draftLayout = useMemo<SceneLayout>(
    () => ({
      version: 1,
      envId: draftEnv,
      items: draftItems,
      wallItems: draftWallItems,
      ...(draftTerrain.length > 0 ? { terrain: draftTerrain } : {}),
      ...(draftWalls.length > 0 ? { walls: draftWalls } : {}),
    }),
    [draftEnv, draftItems, draftTerrain, draftWallItems, draftWalls],
  );
  const draftTerrainBlocks = draftTerrain.reduce(
    (sum, cell) => sum + cell.blocks.length,
    0,
  );
  const draftTotal =
    draftItems.length +
    draftWallItems.length +
    draftTerrainBlocks +
    draftWalls.length;
  const [draftTitle] = useState(() => {
    if (typeof window === "undefined") return DEFAULT_SCENE_TITLE;
    return localStorage.getItem("xiaowu-scene-title") || DEFAULT_SCENE_TITLE;
  });
  const user = session?.user;

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError(null);
    listScenes(scope)
      .then((result) => {
        if (ignore) return;
        setScenes(result.scenes);
        setMode(result.mode);
      })
      .catch((loadError) => {
        if (ignore) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "场景列表加载失败，请稍后重试。",
        );
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [scope, reloadKey]);

  const applyUpdate = (updated: SceneSummary) => {
    if (scope === "favorites" && !updated.favorited) {
      setScenes((current) => current.filter((scene) => scene.id !== updated.id));
      return;
    }
    setScenes((current) =>
      current.map((scene) => (scene.id === updated.id ? updated : scene)),
    );
  };

  const visibleScenes = useMemo(() => {
    if (scope !== "plaza") return scenes;
    const sorted = [...scenes];
    if (sort === "new") {
      sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    } else {
      sorted.sort(
        (a, b) =>
          b.likeCount - a.likeCount ||
          b.updatedAt.localeCompare(a.updatedAt),
      );
    }
    return sorted;
  }, [scenes, scope, sort]);

  return (
    <div className="studio-bg min-h-dvh">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 sm:px-6 lg:px-8 handheld-landscape:px-3 handheld-landscape:pb-10">
        <section className="grid gap-8 pb-10 pt-8 lg:grid-cols-[minmax(0,1fr)_410px] lg:items-center lg:gap-12 lg:pt-12 handheld-landscape:grid-cols-[minmax(0,1fr)_300px] handheld-landscape:items-center handheld-landscape:gap-6 handheld-landscape:pb-6 handheld-landscape:pt-5">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3">
              <BrandMark size="md" />
              <div className="toy-badge inline-flex items-center gap-2 rounded-full bg-[#fef1d4] px-3.5 py-1 text-[11px] font-bold text-[#7d521d]">
                <SparklesIcon className="size-3.5 text-[#d96b4b]" />
                微缩立体沙盘 · 奇遇角落
              </div>
            </div>

            <h1 className="font-display mt-5 text-4xl leading-[1.08] text-[#2f241d] sm:text-5xl lg:text-6xl handheld-landscape:mt-3 handheld-landscape:text-3xl">
              把一方立体角落，
              <br />
              摆成心仪的小世界。
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-[#6b5d4f] sm:text-base handheld-landscape:mt-2 handheld-landscape:text-xs handheld-landscape:leading-5">
              堆起草坡、搭起隔断墙、铺开柔软地毯，再用 AI 现造专属摆件。暖屋、空间站与青青草地都能随时切换光影，也欢迎串门收藏喜欢的房间。
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5 handheld-landscape:mt-4 handheld-landscape:gap-2">
              <Link
                to="/room"
                className="toy-btn inline-flex h-12 items-center gap-2 rounded-2xl bg-[#2d5a44] px-6 text-sm font-bold text-[#fffcf5] hover:bg-[#356950] handheld-landscape:h-10 handheld-landscape:px-4 handheld-landscape:text-xs"
              >
                <SparklesIcon className="size-4 text-[#f4be54]" />
                继续布置我的角落
              </Link>
              <a
                href="#plaza"
                onClick={(event) => {
                  event.preventDefault();
                  const target = document.getElementById("plaza");
                  if (!target) return;
                  const top =
                    target.getBoundingClientRect().top + window.scrollY - 76;
                  window.scrollTo({ top, behavior: "smooth" });
                  window.history.replaceState(null, "", "#plaza");
                }}
                className="toy-btn inline-flex h-12 items-center gap-2 rounded-2xl bg-[#fffcf4] px-5 text-sm font-bold text-[#322720] hover:bg-[#f7ead2] handheld-landscape:h-10 handheld-landscape:px-4 handheld-landscape:text-xs"
              >
                <CompassIcon className="size-4 text-[#d96b4b]" />
                逛逛房间广场
              </a>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-2.5 text-xs font-semibold text-[#5f5043] handheld-landscape:mt-4 handheld-landscape:gap-1.5 handheld-landscape:text-[10px]">
              <span className="rounded-full border border-[#322720]/25 bg-[#fffcf4]/80 px-3 py-1">
                🌱 地形堆叠 / 自由隔断墙
              </span>
              <span className="rounded-full border border-[#322720]/25 bg-[#fffcf4]/80 px-3 py-1">
                ✨ DeepSeek 灵感造物
              </span>
              <span className="rounded-full border border-[#322720]/25 bg-[#fffcf4]/80 px-3 py-1">
                🐑 羊群生态 / 三时光影
              </span>
            </div>
          </div>

          {/* 右侧：手办盒样式的「我的当前角落」入口卡 */}
          <div className="relative handheld-landscape:ml-auto handheld-landscape:w-full handheld-landscape:max-w-[300px]">
            <div className="toy-panel rounded-[28px] p-3.5">
              <Link to="/room" className="group relative block">
                <SceneThumbnail
                  layout={draftLayout}
                  className="aspect-[16/13] w-full transition-transform duration-300 group-hover:scale-[1.01]"
                />
                <span className="toy-badge absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#fffaf0]/95 px-2.5 py-1 text-[10px] font-bold text-[#322720]">
                  {draftEnv === "station" ? (
                    <RocketIcon className="size-3 text-[#4a6b82]" />
                  ) : draftEnv === "grassland" ? (
                    <MountainIcon className="size-3 text-[#5d7d4c]" />
                  ) : (
                    <HomeIcon className="size-3 text-[#d96b4b]" />
                  )}
                  我的草稿
                </span>
              </Link>
              <div className="flex items-center justify-between gap-4 px-2 pb-1 pt-3.5">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold tracking-[0.2em] text-[#8c7c6b]">
                    MY NOOK
                  </p>
                  <h2 className="font-display mt-0.5 truncate text-2xl text-[#2f241d]">
                    {draftTitle}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-[#78695a]">
                    {ENV_META[draftEnv].label} · {draftTotal} 件地形/部件
                    {draftTotal === 0 && " · 空白沙盘"}
                  </p>
                </div>
                <Link
                  to="/room"
                  aria-label="进入我的房间"
                  className="toy-btn grid size-11 shrink-0 place-items-center rounded-2xl bg-[#f4be54] text-[#322720] hover:bg-[#f7c86b]"
                >
                  <ArrowRightIcon className="size-5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section id="plaza" className="scroll-mt-20 pt-4">
          <div className="flex flex-col gap-4 border-b-2 border-[#322720]/15 pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <h2 className="font-display text-3xl text-[#2f241d]">房间广场</h2>
                {user && (
                  <span className="hidden items-center gap-1.5 rounded-full border border-[#322720]/20 bg-[#fffcf4] px-2.5 py-0.5 text-[11px] font-semibold text-[#6b5d4f] sm:inline-flex">
                    👋 {user.name}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs font-medium text-[#78695a]">
                {mode === "mock"
                  ? "本地沙盘演示 · 点赞与收藏保存在当前浏览器"
                  : "来自云端广场的公开沙盘"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className="flex w-fit items-center gap-1 rounded-full border-2 border-[#322720] bg-[#efe5d4] p-1 shadow-[0_2px_0_#322720]"
                role="tablist"
                aria-label="场景筛选"
              >
                {SCOPES.map((item) => {
                  const Icon = item.icon;
                  const active = scope === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setScope(item.value)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold transition-colors",
                        active
                          ? "bg-[#2d5a44] text-[#fffcf5]"
                          : "text-[#5f5043] hover:text-[#2f241d]",
                      )}
                    >
                      <Icon className="size-3.5" />
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {scope === "plaza" && (
                <div className="flex items-center gap-1 rounded-full border-2 border-[#322720] bg-[#fffcf4] p-1 text-xs font-bold shadow-[0_2px_0_#322720]">
                  <button
                    type="button"
                    onClick={() => setSort("hot")}
                    aria-pressed={sort === "hot"}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-3 py-1 transition-colors",
                      sort === "hot"
                        ? "bg-[#fde2d8] text-[#b9412c]"
                        : "text-[#6d5f50] hover:text-[#2f241d]",
                    )}
                  >
                    <FlameIcon className="size-3.5" />
                    热门
                  </button>
                  <button
                    type="button"
                    onClick={() => setSort("new")}
                    aria-pressed={sort === "new"}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-3 py-1 transition-colors",
                      sort === "new"
                        ? "bg-[#dcefe2] text-[#22583d]"
                        : "text-[#6d5f50] hover:text-[#2f241d]",
                    )}
                  >
                    <ClockIcon className="size-3.5" />
                    最新
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="pt-6">
            {loading && (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 handheld-landscape:grid-cols-3 handheld-landscape:gap-3">
                <CardSkeleton />
                <CardSkeleton />
                <CardSkeleton />
              </div>
            )}

            {!loading && error && (
              <div className="toy-panel flex min-h-56 flex-col items-center justify-center gap-4 rounded-3xl px-6 text-center">
                <p className="text-sm font-bold text-[#2f241d]">
                  {apiErrorMessage("request_failed")}
                </p>
                <p className="max-w-md text-xs leading-5 text-[#78695a]">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={() => setReloadKey((key) => key + 1)}
                  className="toy-btn inline-flex h-10 items-center gap-2 rounded-xl bg-[#fffcf4] px-4 text-xs font-bold text-[#322720]"
                >
                  <RefreshCwIcon className="size-3.5" />
                  重新加载
                </button>
              </div>
            )}

            {!loading && !error && scenes.length === 0 && (
              <div className="toy-panel flex min-h-64 flex-col items-center justify-center gap-4 rounded-3xl px-6 text-center">
                <span className="toy-badge grid size-14 place-items-center rounded-2xl bg-[#fef1d4] text-[#7d521d]">
                  {scope === "favorites" ? (
                    <BookmarkIcon className="size-6" />
                  ) : scope === "mine" ? (
                    <LayoutGridIcon className="size-6" />
                  ) : (
                    <SparklesIcon className="size-6" />
                  )}
                </span>
                <div>
                  <p className="font-display text-xl text-[#2f241d]">
                    {scope === "favorites"
                      ? "收藏夹还是空的"
                      : scope === "mine"
                        ? "还没有发布过房间"
                        : "广场还在等第一间亮灯的小屋"}
                  </p>
                  <p className="mt-1 text-xs text-[#78695a]">
                    {scope === "favorites"
                      ? "看到心仪的房间点一下书签，就会留在这里。"
                      : scope === "mine"
                        ? "在建造器里布置并保存后，就会出现在广场。"
                        : "现在就去铺一张地毯，从第一件家具开始。"}
                  </p>
                </div>
                {scope === "plaza" ? (
                  <Link
                    to="/room"
                    className="toy-btn inline-flex h-10 items-center gap-2 rounded-xl bg-[#2d5a44] px-5 text-xs font-bold text-[#fffcf5]"
                  >
                    开始布置
                    <ArrowRightIcon className="size-3.5" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => setScope("plaza")}
                    className="toy-btn inline-flex h-10 items-center gap-2 rounded-xl bg-[#fffcf4] px-5 text-xs font-bold text-[#322720]"
                  >
                    去广场逛逛
                  </button>
                )}
              </div>
            )}

            {!loading && !error && visibleScenes.length > 0 && (
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3 handheld-landscape:grid-cols-3 handheld-landscape:gap-3">
                {visibleScenes.map((scene) => (
                  <SceneCard
                    key={scene.id}
                    scene={scene}
                    onUpdate={applyUpdate}
                  />
                ))}
              </div>
            )}
          </div>

          {loading && (
            <div className="mt-6 flex items-center justify-center gap-2 text-xs font-bold text-[#78695a]">
              <Loader2Icon className="size-4 animate-spin text-[#2d5a44]" />
              正在搬来微缩房间…
            </div>
          )}
        </section>
      </main>

      <footer className="border-t-2 border-[#322720]/15 py-5">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 text-[11px] font-bold tracking-wider text-[#8c7c6b] sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-2">
            <BrandMark size="sm" className="size-6" />
            <span>奇遇角落 · NOOKVERSE</span>
          </span>
          <span>
            {mode === "mock" ? "本地演示沙盘模式" : "POWERED BY QODER SITES"}
          </span>
        </div>
      </footer>
    </div>
  );
}
