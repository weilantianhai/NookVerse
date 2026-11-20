import { CheckCircle2Icon, LockIcon, TrophyIcon, XIcon } from "lucide-react";
import { useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ACHIEVEMENTS,
  getAchievementRank,
  useAchievementStore,
} from "@/src/store/useAchievementStore";
import { cn } from "@/lib/utils";

export function AchievementDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const unlocked = useAchievementStore((state) => state.unlocked);
  const markAllRead = useAchievementStore((state) => state.markAllRead);

  useEffect(() => {
    if (open) markAllRead();
  }, [open, markAllRead]);

  const unlockedCount = Object.keys(unlocked).length;
  const total = ACHIEVEMENTS.length;
  const percent = Math.round((unlockedCount / total) * 100);
  const rankTitle = getAchievementRank(unlockedCount);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="game-panel-cream max-h-[86dvh] max-w-3xl overflow-hidden rounded-[30px] border-0 bg-[#f7f3e4] p-0 sm:max-w-3xl"
      >
        <div className="bg-gradient-to-r from-[#8dc068] via-[#9cc975] to-[#84b760] px-6 pb-5 pt-5 text-white">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-2xl bg-[#fbf8ee]/25 text-white shadow-xs backdrop-blur-xs">
                  <TrophyIcon className="size-5" />
                </span>
                <div>
                  <DialogTitle className="font-display text-2xl text-white drop-shadow-xs">
                    奇遇成就图鉴
                  </DialogTitle>
                  <DialogDescription className="mt-0.5 text-xs font-semibold text-[#f5fde9]/90">
                    当前称号：<span className="text-[#fff9cc]">{rankTitle}</span>
                  </DialogDescription>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="rounded-full bg-[#36312a]/80 px-3.5 py-1.5 text-xs font-bold text-[#faf6ea]">
                  已点亮 {unlockedCount} / {total}（{percent}%）
                </div>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="关闭成就图鉴"
                  className="game-close-btn grid size-9 place-items-center rounded-full"
                >
                  <XIcon className="size-4" />
                </button>
              </div>
            </div>
          </DialogHeader>

          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#36312a]/25 p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#f6d55c] to-[#fff4b5] transition-all duration-500"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        <div className="grid max-h-[58dvh] gap-3 overflow-y-auto px-6 py-5 sm:grid-cols-2 scrollbar-thin">
          {ACHIEVEMENTS.map((def) => {
            const unlockedAt = unlocked[def.id];
            const isUnlocked = Boolean(unlockedAt);
            const dateText = unlockedAt
              ? new Date(unlockedAt).toLocaleDateString("zh-CN", {
                  month: "numeric",
                  day: "numeric",
                })
              : null;

            return (
              <div
                key={def.id}
                className={cn(
                  "flex items-start gap-3 rounded-[22px] p-3.5 transition-all",
                  isUnlocked
                    ? "bg-[#fbf8ee] shadow-[0_6px_16px_-6px_rgba(54,49,42,0.16)]"
                    : "border border-dashed border-[#463b31]/16 bg-[#ebe5d3]/55 opacity-80",
                )}
              >
                <div
                  className="grid size-11 shrink-0 place-items-center rounded-2xl text-xl shadow-xs"
                  style={
                    isUnlocked
                      ? { backgroundColor: def.bg }
                      : { backgroundColor: "#e5decb" }
                  }
                >
                  <span className={cn(!isUnlocked && "grayscale opacity-55")}>
                    {def.emoji}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold leading-snug text-[#36312a]">
                      {def.title}
                    </h3>
                    {isUnlocked ? (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#dcefe2] px-2 py-0.5 text-[10px] font-bold text-[#22583d]">
                        <CheckCircle2Icon className="size-3" />
                        {dateText}
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#e4ddc9] px-2 py-0.5 text-[10px] font-bold text-[#867969]">
                        <LockIcon className="size-2.5" />
                        待解锁
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-[#6b5e50]">
                    {isUnlocked ? def.description : def.hint}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
