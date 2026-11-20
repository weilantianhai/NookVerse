import {
  ArrowUpRightIcon,
  BookmarkIcon,
  HeartIcon,
  HomeIcon,
  MountainIcon,
  RocketIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { SceneThumbnail } from "@/src/components/studio/SceneThumbnail";
import { toggleFavorite, toggleLike } from "@/src/lib/api";
import { avatarHue, initials, timeAgo } from "@/src/lib/format";
import { Link } from "@/src/lib/router";
import { ENV_META } from "@/src/types/scene";
import type { SceneSummary } from "@/src/types/social";
import { cn } from "@/lib/utils";

export function SceneCard({
  scene,
  onUpdate,
  onSelect,
}: {
  scene: SceneSummary;
  onUpdate: (scene: SceneSummary) => void;
  onSelect?: (scene: SceneSummary) => void;
}) {
  const [likeBusy, setLikeBusy] = useState(false);
  const [favoriteBusy, setFavoriteBusy] = useState(false);

  const handleLike = async () => {
    if (likeBusy) return;
    setLikeBusy(true);
    try {
      const result = await toggleLike(scene.id);
      onUpdate({ ...scene, liked: result.liked, likeCount: result.likeCount });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "点赞失败");
    } finally {
      setLikeBusy(false);
    }
  };

  const handleFavorite = async () => {
    if (favoriteBusy) return;
    setFavoriteBusy(true);
    try {
      const result = await toggleFavorite(scene.id);
      onUpdate({
        ...scene,
        favorited: result.favorited,
        favoriteCount: result.favoriteCount,
      });
      toast.success(result.favorited ? "已收藏到我的收藏" : "已取消收藏");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "收藏失败");
    } finally {
      setFavoriteBusy(false);
    }
  };

  const isStation = scene.envId === "station";
  const isGrassland = scene.envId === "grassland";

  const renderTrigger = (
    className: string,
    children: React.ReactNode,
    ariaLabel?: string,
  ) =>
    onSelect ? (
      <button
        type="button"
        onClick={() => onSelect(scene)}
        aria-label={ariaLabel}
        className={className}
      >
        {children}
      </button>
    ) : (
      <Link to={`/room/${scene.id}`} aria-label={ariaLabel} className={className}>
        {children}
      </Link>
    );

  return (
    <article className="group flex flex-col overflow-hidden rounded-[24px] border border-[#463b31]/10 bg-[#fbf8ee] p-2.5 shadow-[0_6px_18px_-6px_rgba(54,49,42,0.16)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_-8px_rgba(54,49,42,0.22)]">
      {renderTrigger(
        "relative block w-full text-left",
        <>
          <SceneThumbnail layout={scene.layout} className="aspect-[16/13] w-full rounded-2xl" />
          <span
            className={cn(
              "absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold shadow-xs backdrop-blur-sm",
              isStation
                ? "bg-[#223444]/85 text-[#dff2ff]"
                : isGrassland
                  ? "bg-[#e3eddb]/92 text-[#385b32]"
                  : "bg-[#fbf8ee]/92 text-[#463b31]",
            )}
          >
            {isStation ? (
              <RocketIcon className="size-3 text-[#70d8f2]" />
            ) : isGrassland ? (
              <MountainIcon className="size-3 text-[#5d7d4c]" />
            ) : (
              <HomeIcon className="size-3 text-[#d96b4b]" />
            )}
            {ENV_META[scene.envId].label}
          </span>
          <span className="absolute bottom-2.5 right-2.5 rounded-full bg-[#36312a]/72 px-2.5 py-0.5 text-[10px] font-bold text-[#faf6ea] backdrop-blur-sm">
            {scene.itemCount} 件
          </span>
        </>,
      )}

      <div className="flex flex-1 flex-col px-2 pb-1.5 pt-3">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            {renderTrigger(
              "block w-full text-left",
              <h3 className="font-display truncate text-base leading-snug text-[#36312a] transition-colors group-hover:text-[#2d5a44] sm:text-lg">
                {scene.title}
              </h3>,
            )}
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[#867969]">
              <span
                className="grid size-4.5 shrink-0 place-items-center rounded-full text-[8px] font-bold text-white shadow-xs"
                style={{
                  backgroundColor: `hsl(${avatarHue(scene.ownerId)} 36% 48%)`,
                }}
              >
                {initials(scene.ownerName)}
              </span>
              <span className="truncate">{scene.ownerName}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{timeAgo(scene.updatedAt)}</span>
            </div>
          </div>
          {renderTrigger(
            "grid size-8 shrink-0 place-items-center rounded-full bg-[#ebe5d3] text-[#463b31] transition-colors hover:bg-[#f6d55c]",
            <ArrowUpRightIcon className="size-4" />,
            `进入 ${scene.title}`,
          )}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-dashed border-[#463b31]/12 pt-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleLike}
              disabled={likeBusy}
              aria-pressed={scene.liked}
              aria-label={scene.liked ? "取消点赞" : "点赞"}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-all",
                scene.liked
                  ? "bg-[#fde2d8] text-[#b9412c] ring-1 ring-[#d96b4b]/35"
                  : "bg-[#efe9d8] text-[#6d5f50] hover:bg-[#fde2d8] hover:text-[#b9412c]",
                likeBusy && "opacity-60",
              )}
            >
              <HeartIcon
                className="size-3.5"
                fill={scene.liked ? "currentColor" : "none"}
              />
              <span className="tabular-nums">{scene.likeCount}</span>
            </button>
            <button
              type="button"
              onClick={handleFavorite}
              disabled={favoriteBusy}
              aria-pressed={scene.favorited}
              aria-label={scene.favorited ? "取消收藏" : "收藏"}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-all",
                scene.favorited
                  ? "bg-[#dcefe2] text-[#22583d] ring-1 ring-[#539e79]/35"
                  : "bg-[#efe9d8] text-[#6d5f50] hover:bg-[#dcefe2] hover:text-[#22583d]",
                favoriteBusy && "opacity-60",
              )}
            >
              <BookmarkIcon
                className="size-3.5"
                fill={scene.favorited ? "currentColor" : "none"}
              />
              <span className="tabular-nums">{scene.favoriteCount}</span>
            </button>
          </div>
          {renderTrigger(
            "text-[11px] font-bold text-[#6e8f53] hover:underline",
            <span>拜访 →</span>,
          )}
        </div>
      </div>
    </article>
  );
}
