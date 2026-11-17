import { CheckCircle2Icon, LockIcon, TrophyIcon } from "lucide-react";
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
      <DialogContent className="toy-panel max-h-[86dvh] max-w-2xl overflow-hidden rounded-3xl border-2 border-[#322720] bg-[#fffaf0] p-0">
        <div className="border-b-2 border-[#322720]/15 bg-[#f7eedc] px-6 pb-4 pt-6">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="toy-badge grid size-11 place-items-center rounded-2xl bg-[#f4be54] text-[#322720]">
                  <TrophyIcon className="size-5" />
                </span>
                <div>
                  <DialogTitle className="font-display text-2xl text-[#2f241d]">
                    奇遇成就图鉴
                  </DialogTitle>
                  <DialogDescription className="mt-0.5 text-xs font-semibold text-[#78695a]">
                    当前称号：<span className="text-[#2d5a44]">{rankTitle}</span>
                  </DialogDescription>
                </div>
              </div>
              <div className="toy-badge rounded-full bg-[#fffcf4] px-3.5 py-1.5 text-xs font-bold text-[#322720]">
                已点亮 {unlockedCount} / {total}（{percent}%）
              </div>
            </div>
          </DialogHeader>

          <div className="mt-4 h-3 w-full overflow-hidden rounded-full border-2 border-[#322720] bg-[#fffcf4]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#f4be54] via-[#d96b4b] to-[#3f8d65] transition-all duration-500"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        <div className="grid max-h-[58dvh] gap-3 overflow-y-auto px-6 py-5 sm:grid-cols-2">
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
                  "flex items-start gap-3 rounded-2xl border-2 p-3.5 transition-all",
                  isUnlocked
                    ? "border-[#322720] bg-[#fffcf4] shadow-[0_3px_0_rgba(50,39,32,0.16)]"
                    : "border-dashed border-[#322720]/25 bg-[#f4ebd9]/65 opacity-80",
                )}
              >
                <div
                  className="grid size-11 shrink-0 place-items-center rounded-2xl border-2 text-xl"
                  style={
                    isUnlocked
                      ? {
                          backgroundColor: def.bg,
                          borderColor: "#322720",
                        }
                      : {
                          backgroundColor: "#efe5d4",
                          borderColor: "rgba(50,39,32,0.2)",
                        }
                  }
                >
                  <span className={cn(!isUnlocked && "grayscale opacity-60")}>
                    {def.emoji}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <h3 className="truncate text-sm font-bold text-[#2f241d]">
                      {def.title}
                    </h3>
                    {isUnlocked ? (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#dcefe2] px-2 py-0.5 text-[10px] font-bold text-[#22583d]">
                        <CheckCircle2Icon className="size-3" />
                        {dateText}
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#efe5d4] px-2 py-0.5 text-[10px] font-bold text-[#78695a]">
                        <LockIcon className="size-2.5" />
                        待探索
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-[#5f5043]">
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
