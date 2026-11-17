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
}: {
  scene: SceneSummary;
  onUpdate: (scene: SceneSummary) => void;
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

  return (
    <article className="toy-card group flex flex-col overflow-hidden rounded-[24px] p-2.5">
      <Link to={`/room/${scene.id}`} className="relative block">
        <SceneThumbnail layout={scene.layout} className="aspect-[16/13] w-full" />
        <span
          className={cn(
            "toy-badge absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold",
            isStation
              ? "bg-[#223444]/90 text-[#dff2ff]"
              : isGrassland
                ? "bg-[#e3eddb]/95 text-[#385b32]"
                : "bg-[#fffaf0]/95 text-[#322720]",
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
        <span className="toy-badge absolute bottom-2.5 right-2.5 rounded-full bg-[#fffcf4]/95 px-2.5 py-0.5 text-[10px] font-bold text-[#322720]">
          {scene.itemCount} 件
        </span>
      </Link>

      <div className="flex flex-1 flex-col px-2 pb-1.5 pt-3">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <Link to={`/room/${scene.id}`}>
              <h3 className="font-display truncate text-lg leading-snug text-[#2f241d] transition-colors group-hover:text-[#2d5a44]">
                {scene.title}
              </h3>
            </Link>
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[#78695a]">
              <span
                className="grid size-4.5 place-items-center rounded-full border border-[#322720] text-[8px] font-bold text-white"
                style={{
                  backgroundColor: `hsl(${avatarHue(scene.ownerId)} 34% 46%)`,
                }}
              >
                {initials(scene.ownerName)}
              </span>
              <span className="truncate">{scene.ownerName}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{timeAgo(scene.updatedAt)}</span>
            </div>
          </div>
          <Link
            to={`/room/${scene.id}`}
            aria-label={`进入 ${scene.title}`}
            className="toy-btn grid size-8 shrink-0 place-items-center rounded-full bg-[#efe5d4] text-[#322720] hover:bg-[#f4be54]"
          >
            <ArrowUpRightIcon className="size-4" />
          </Link>
        </div>

        <div className="mt-3 flex items-center justify-between border-t-2 border-dashed border-[#e2d4be] pt-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleLike}
              disabled={likeBusy}
              aria-pressed={scene.liked}
              aria-label={scene.liked ? "取消点赞" : "点赞"}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-bold transition-all",
                scene.liked
                  ? "border-[#322720] bg-[#fde2d8] text-[#b9412c] shadow-[0_2px_0_#322720]"
                  : "border-transparent bg-[#f4ebd9] text-[#6d5f50] hover:border-[#322720] hover:bg-[#fde2d8] hover:text-[#b9412c]",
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
                "inline-flex h-8 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-bold transition-all",
                scene.favorited
                  ? "border-[#322720] bg-[#dcefe2] text-[#22583d] shadow-[0_2px_0_#322720]"
                  : "border-transparent bg-[#f4ebd9] text-[#6d5f50] hover:border-[#322720] hover:bg-[#dcefe2] hover:text-[#22583d]",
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
          <span className="text-[10px] font-semibold text-[#8c7c6b]">
            拜访空间 →
          </span>
        </div>
      </div>
    </article>
  );
}
