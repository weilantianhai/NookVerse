import {
  BookOpenIcon,
  BracesIcon,
  DicesIcon,
  EraserIcon,
  GridIcon,
  Loader2Icon,
  PawPrintIcon,
  SaveIcon,
  TrophyIcon,
} from "lucide-react";
import { SessionModeBadge } from "@/src/components/app/SiteHeader";
import { cn } from "@/lib/utils";

export interface PocketMenuPopoverProps {
  open: boolean;
  onClose: () => void;
  title: string;
  itemCount: number;
  dirty: boolean;
  saving: boolean;
  showGrid: boolean;
  simRunning: boolean;
  onRandomWorld: () => void;
  onSave: () => void;
  onToggleGrid: () => void;
  onToggleSim: () => void;
  onOpenTutorial: () => void;
  onOpenAchievements: () => void;
  onOpenClear: () => void;
  onOpenDesigner: () => void;
}

export function PocketMenuPopover({
  open,
  onClose,
  title,
  itemCount,
  dirty,
  saving,
  showGrid,
  simRunning,
  onRandomWorld,
  onSave,
  onToggleGrid,
  onToggleSim,
  onOpenTutorial,
  onOpenAchievements,
  onOpenClear,
  onOpenDesigner,
}: PocketMenuPopoverProps) {
  if (!open) return null;

  const actions = [
    {
      key: "random",
      label: "随机世界",
      icon: DicesIcon,
      bg: "bg-[#fef1c7] text-[#8a5c14]",
      badge: false,
      onClick: () => {
        onClose();
        onRandomWorld();
      },
    },
    {
      key: "save",
      label: saving ? "保存中…" : "保存角落",
      icon: saving ? Loader2Icon : SaveIcon,
      bg: dirty ? "bg-[#fde8d7] text-[#a34d24]" : "bg-[#e2f2d9] text-[#2f6338]",
      badge: dirty,
      spin: saving,
      onClick: () => {
        onClose();
        onSave();
      },
    },
    {
      key: "grid",
      label: showGrid ? "隐藏网格" : "显示网格",
      icon: GridIcon,
      bg: showGrid ? "bg-[#d9f0e2] text-[#22583d]" : "bg-[#ebe5d3] text-[#6d5f50]",
      badge: false,
      onClick: () => {
        onToggleGrid();
      },
    },
    {
      key: "sim",
      label: simRunning ? "暂停生态" : "开启生态",
      icon: PawPrintIcon,
      bg: simRunning ? "bg-[#e5f1d8] text-[#3c652f]" : "bg-[#ebe5d3] text-[#6d5f50]",
      badge: false,
      onClick: () => {
        onToggleSim();
      },
    },
    {
      key: "tutorial",
      label: "新手引导",
      icon: BookOpenIcon,
      bg: "bg-[#dff0fb] text-[#2b6285]",
      badge: false,
      onClick: () => {
        onClose();
        onOpenTutorial();
      },
    },
    {
      key: "achievements",
      label: "成就图鉴",
      icon: TrophyIcon,
      bg: "bg-[#fcecd2] text-[#9b5b16]",
      badge: false,
      onClick: () => {
        onClose();
        onOpenAchievements();
      },
    },
    {
      key: "clear",
      label: "清空沙盘",
      icon: EraserIcon,
      bg: "bg-[#fde2dc] text-[#b03c2a]",
      badge: false,
      onClick: () => {
        onClose();
        onOpenClear();
      },
    },
    {
      key: "designer",
      label: "设计 JSON",
      icon: BracesIcon,
      bg: "bg-[#ece5f9] text-[#5e448a]",
      badge: false,
      onClick: () => {
        onClose();
        onOpenDesigner();
      },
    },
  ];

  return (
    <>
      <div
        className="fixed inset-0 z-30"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-label="手账口袋菜单"
        className="game-panel-cream animate-toy-pop fixed right-3 top-[86px] z-40 w-[280px] rounded-[28px] p-4 sm:right-5 sm:top-[94px]"
      >
        <div className="mb-3 flex items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <p className="font-display truncate text-sm text-[#36312a]">
              {title}
            </p>
            <p className="text-[11px] font-medium text-[#867969]">
              已摆放 {itemCount} 件积木
            </p>
          </div>
          <SessionModeBadge compact />
        </div>

        <div className="grid grid-cols-4 gap-2">
          {actions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className="group flex flex-col items-center gap-1.5 rounded-2xl p-1.5 text-center transition-transform hover:-translate-y-0.5 active:scale-95"
              >
                <span
                  className={cn(
                    "relative grid size-11 place-items-center rounded-2xl shadow-xs transition-shadow group-hover:shadow-sm",
                    item.bg,
                  )}
                >
                  <Icon className={cn("size-5", item.spin && "animate-spin")} />
                  {item.badge && (
                    <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-[#e0713d] ring-2 ring-[#fbf8ee]" />
                  )}
                </span>
                <span className="text-[10px] font-bold leading-tight text-[#463b31]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
