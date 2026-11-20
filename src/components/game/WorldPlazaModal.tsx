import {
  BookmarkIcon,
  ClockIcon,
  CompassIcon,
  DicesIcon,
  FlameIcon,
  HeartIcon,
  LayoutGridIcon,
  Loader2Icon,
  RefreshCwIcon,
  XIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SceneCard } from "@/src/components/social/SceneCard";
import { listScenes } from "@/src/lib/api";
import type { SceneScope, SceneSummary } from "@/src/types/social";
import { cn } from "@/lib/utils";

const SCOPES: {
  value: SceneScope;
  label: string;
  short: string;
  icon: typeof LayoutGridIcon;
}[] = [
  { value: "plaza", label: "全部广场", short: "广场", icon: LayoutGridIcon },
  { value: "favorites", label: "我的收藏", short: "收藏", icon: BookmarkIcon },
  { value: "mine", label: "我的发布", short: "发布", icon: HeartIcon },
];

export interface WorldPlazaModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVisitScene: (scene: SceneSummary) => void;
  onRandomWorld: () => void;
  randomBusy?: boolean;
  currentVisitingId?: string | null;
}

export function WorldPlazaModal({
  open,
  onOpenChange,
  onVisitScene,
  onRandomWorld,
  randomBusy = false,
  currentVisitingId,
}: WorldPlazaModalProps) {
  const [scope, setScope] = useState<SceneScope>("plaza");
  const [sort, setSort] = useState<"hot" | "new">("hot");
  const [scenes, setScenes] = useState<SceneSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!open) return;
    let ignore = false;
    setLoading(true);
    setError(null);
    listScenes(scope)
      .then((res) => {
        if (ignore) return;
        setScenes(res.scenes);
      })
      .catch((err) => {
        if (ignore) return;
        setError(err instanceof Error ? err.message : "小世界列表加载失败");
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [open, scope, reloadKey]);

  const applyUpdate = useCallback(
    (updated: SceneSummary) => {
      if (scope === "favorites" && !updated.favorited) {
        setScenes((cur) => cur.filter((s) => s.id !== updated.id));
        return;
      }
      setScenes((cur) =>
        cur.map((s) => (s.id === updated.id ? updated : s)),
      );
    },
    [scope],
  );

  const visibleScenes = useMemo(() => {
    if (scope !== "plaza") return scenes;
    const copy = [...scenes];
    if (sort === "new") {
      copy.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
    } else {
      copy.sort((a, b) => b.likeCount - a.likeCount);
    }
    return copy;
  }, [scenes, scope, sort]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="game-panel-cream max-h-[88dvh] max-w-4xl overflow-hidden rounded-[30px] border-0 p-0 sm:max-w-4xl"
      >
        {/* 鼠尾草绿弧形柔和顶部栏 */}
        <div className="relative flex items-center justify-between gap-3 bg-gradient-to-r from-[#8dc068] via-[#9bc874] to-[#84b760] px-5 pb-4 pt-4 text-[#fffef7]">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#fbf8ee]/25 shadow-xs backdrop-blur-xs">
              <CompassIcon className="size-5 text-white" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="font-display truncate text-xl text-white drop-shadow-xs">
                奇遇漫游广场
              </DialogTitle>
              <DialogDescription className="truncate text-xs font-medium text-[#f5fde9]/90">
                在游戏内串门拜访别人的微缩角落，也可以一键跃迁到随机世界
              </DialogDescription>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="关闭广场弹窗"
            className="game-close-btn grid size-9 shrink-0 place-items-center rounded-full"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        {/* 主体：左侧深可可纵排切换栏 + 右侧暖奶油列表网格 */}
        <div className="flex min-h-0 flex-1 flex-col gap-3 bg-[#f7f3e4] p-4 sm:flex-row sm:p-5">
          {/* 窄屏横向 / 宽屏竖向暗棕胶囊标签 */}
          <nav
            aria-label="世界列表分组"
            className="flex shrink-0 items-center gap-1.5 self-start rounded-full bg-[#36312a] p-1.5 shadow-md sm:flex-col sm:rounded-[26px] sm:py-2"
          >
            {SCOPES.map(({ value, label, short, icon: Icon }) => {
              const active = scope === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setScope(value)}
                  title={label}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-all sm:w-full sm:flex-col sm:gap-1 sm:rounded-2xl sm:px-2.5 sm:py-2.5",
                    active
                      ? "bg-[#f6d55c] text-[#36312a] shadow-xs"
                      : "text-[#ebe5d3]/80 hover:bg-white/10 hover:text-white",
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="text-[10px] leading-none">{short}</span>
                </button>
              );
            })}
          </nav>

          {/* 右侧内容区域 */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
            {/* 操作条：排序 / 刷新 / 随机跃迁 */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {scope === "plaza" && (
                  <div className="inline-flex rounded-full bg-[#ebe5d3] p-1">
                    <button
                      type="button"
                      onClick={() => setSort("hot")}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition-colors",
                        sort === "hot"
                          ? "bg-[#fbf8ee] text-[#36312a] shadow-xs"
                          : "text-[#867969] hover:text-[#463b31]",
                      )}
                    >
                      <FlameIcon className="size-3.5 text-[#d96b4b]" />
                      热门
                    </button>
                    <button
                      type="button"
                      onClick={() => setSort("new")}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition-colors",
                        sort === "new"
                          ? "bg-[#fbf8ee] text-[#36312a] shadow-xs"
                          : "text-[#867969] hover:text-[#463b31]",
                      )}
                    >
                      <ClockIcon className="size-3.5 text-[#5d7d4c]" />
                      最新
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={load}
                  disabled={loading}
                  aria-label="刷新广场"
                  className="inline-flex size-8 items-center justify-center rounded-full bg-[#ebe5d3] text-[#463b31] transition-colors hover:bg-[#e1d8c2] disabled:opacity-50"
                >
                  <RefreshCwIcon className={cn("size-3.5", loading && "animate-spin")} />
                </button>
              </div>

              <button
                type="button"
                onClick={onRandomWorld}
                disabled={randomBusy}
                className="game-btn-active inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-bold disabled:opacity-60"
              >
                {randomBusy ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <DicesIcon className="size-3.5" />
                )}
                <span>前往随机世界</span>
              </button>
            </div>

            {/* 网格列表 */}
            <div className="min-h-[260px] max-h-[58dvh] flex-1 overflow-y-auto pr-1 scrollbar-thin">
              {loading ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {Array.from({ length: 6 }, (_, i) => (
                    <div
                      key={i}
                      className="rounded-[24px] bg-[#fbf8ee] p-2.5 shadow-xs"
                    >
                      <div className="aspect-[16/13] animate-pulse rounded-2xl bg-[#ebe5d3]" />
                      <div className="mt-3 space-y-2 px-1.5 pb-1.5">
                        <div className="h-4 w-2/3 animate-pulse rounded-full bg-[#ebe5d3]" />
                        <div className="h-3 w-1/2 animate-pulse rounded-full bg-[#f0ead9]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : error ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-3xl bg-[#fbf8ee] px-6 py-12 text-center">
                  <p className="text-xs font-bold text-[#9c2818]">{error}</p>
                  <button
                    type="button"
                    onClick={load}
                    className="rounded-full bg-[#f6d55c] px-4 py-1.5 text-xs font-bold text-[#36312a]"
                  >
                    重新加载
                  </button>
                </div>
              ) : visibleScenes.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-3xl bg-[#fbf8ee] px-6 py-12 text-center text-[#867969]">
                  <CompassIcon className="size-7 opacity-60" />
                  <p className="text-xs font-bold">
                    {scope === "favorites"
                      ? "还没有收藏过其他人的小世界"
                      : scope === "mine"
                        ? "还没有公开发布的沙盘，点击右上「口袋 -> 保存角落」即可发布"
                        : "广场暂时空荡荡的"}
                  </p>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleScenes.map((scene) => (
                    <div
                      key={scene.id}
                      className={cn(
                        "rounded-[26px]",
                        currentVisitingId === scene.id &&
                          "ring-2 ring-[#86b963] ring-offset-2 ring-offset-[#f7f3e4]",
                      )}
                    >
                      <SceneCard
                        scene={scene}
                        onUpdate={applyUpdate}
                        onSelect={(picked) => {
                          onVisitScene(picked);
                          onOpenChange(false);
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
