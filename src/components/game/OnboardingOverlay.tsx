import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CompassIcon,
  DicesIcon,
  HammerIcon,
  MousePointerClickIcon,
  SparklesIcon,
  SunMoonIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const ONBOARDING_STORAGE_KEY = "nookverse-onboarding-v1";

export function shouldShowOnboarding(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(ONBOARDING_STORAGE_KEY) !== "done";
  } catch {
    return false;
  }
}

export function markOnboardingDone(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, "done");
  } catch {
    // 忽略隐私模式存储异常
  }
}

interface TutorialStep {
  badge: string;
  title: string;
  description: string;
  tips: string[];
  icon: typeof MousePointerClickIcon;
  accentBg: string;
  accentColor: string;
}

const STEPS: TutorialStep[] = [
  {
    badge: "STEP 1 / 4 · 环视世界",
    title: "欢迎来到奇遇角落！",
    description:
      "这是一个会呼吸的 2.5D 微缩积木沙盘。在画面上自由拖动与缩放，凑近看看小绵羊和各种可爱摆件吧。",
    tips: ["左键拖动旋转视角", "滚轮 / 双指缩放", "WASD 或右键平移视野"],
    icon: MousePointerClickIcon,
    accentBg: "bg-[#e3f1d8]",
    accentColor: "text-[#3b6b35]",
  },
  {
    badge: "STEP 2 / 4 · 搭积木",
    title: "随时切换「建造模式」",
    description:
      "点击右上角奶油黄「建造」按钮（或按 B）唤出底部零件托盘，选好地形、家具或小摆件直接放上沙盘。",
    tips: ["R 键旋转方向", "Del 删除选中物体", "Esc 放下或退出建造"],
    icon: HammerIcon,
    accentBg: "bg-[#fef0c3]",
    accentColor: "text-[#946012]",
  },
  {
    badge: "STEP 3 / 4 · 变幻舞台",
    title: "三个舞台与昼夜光影",
    description:
      "点击左上角世界名片，可随时切换「暖屋」「空间站」「青青草地」和晴昼、黄昏、夜灯氛围；平时点选台灯或风车还会触发互动！",
    tips: ["点击台灯/篝火/风车互动", "不同环境拥有专属风貌", "草稿按环境自动独立保存"],
    icon: SunMoonIcon,
    accentBg: "bg-[#fde8d8]",
    accentColor: "text-[#b04b2d]",
  },
  {
    badge: "STEP 4 / 4 · 奇遇漫游",
    title: "造物工坊与随机串门",
    description:
      "打开右上「造物」可用 AI 一句话捏出新家具；打开「漫游」或点左下角骰子「随机世界」，直接传送到其他人的角落参观点赞！",
    tips: ["左下角骰子：一键随机世界", "漫游广场：收藏与点赞他人作品", "口袋 -> 新手引导 可随时重温"],
    icon: CompassIcon,
    accentBg: "bg-[#dff0fb]",
    accentColor: "text-[#2c6288]",
  },
];

export interface OnboardingOverlayProps {
  open: boolean;
  onClose: () => void;
  onStartBuild?: () => void;
  onRandomWorld?: () => void;
}

export function OnboardingOverlay({
  open,
  onClose,
  onStartBuild,
  onRandomWorld,
}: OnboardingOverlayProps) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  if (!open) return null;

  const current = STEPS[step];
  const Icon = current.icon;
  const isLast = step === STEPS.length - 1;

  const finishAndClose = () => {
    markOnboardingDone();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#231d16]/25 p-4 pb-8 backdrop-blur-[1px] sm:items-center sm:pb-4"
      role="dialog"
      aria-modal="true"
      aria-label="新手引导"
    >
      <div className="game-panel-cream animate-toy-pop relative w-full max-w-[440px] rounded-[30px] p-5 sm:p-6">
        <button
          type="button"
          onClick={finishAndClose}
          aria-label="跳过引导"
          className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-[#ebe5d3] px-2.5 py-1 text-[11px] font-bold text-[#6d5f50] transition-colors hover:bg-[#e1d8c2] hover:text-[#36312a]"
        >
          <span>跳过</span>
          <XIcon className="size-3" />
        </button>

        <div className="flex items-start gap-3.5 pr-12">
          <span
            className={cn(
              "grid size-12 shrink-0 place-items-center rounded-2xl shadow-xs",
              current.accentBg,
              current.accentColor,
            )}
          >
            <Icon className="size-6" />
          </span>
          <div>
            <span className="text-[10px] font-extrabold tracking-wider text-[#867969]">
              {current.badge}
            </span>
            <h2 className="font-display mt-0.5 text-xl text-[#36312a]">
              {current.title}
            </h2>
          </div>
        </div>

        <p className="mt-3.5 text-xs leading-6 text-[#5f5245] sm:text-[13px]">
          {current.description}
        </p>

        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {current.tips.map((tip) => (
            <span
              key={tip}
              className="rounded-full bg-[#ebe5d3]/85 px-2.5 py-1 text-[11px] font-bold text-[#463b31]"
            >
              {tip}
            </span>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#463b31]/10 pt-4">
          {/* 进度点 */}
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {STEPS.map((item, idx) => (
              <span
                key={item.badge}
                className={cn(
                  "h-2 rounded-full transition-all",
                  idx === step ? "w-5 bg-[#86b963]" : "w-2 bg-[#d8d0bc]",
                )}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="inline-flex h-9 items-center gap-1 rounded-full bg-[#ebe5d3] px-3.5 text-xs font-bold text-[#463b31] transition-colors hover:bg-[#dfd7c2]"
              >
                <ChevronLeftIcon className="size-3.5" />
                上一步
              </button>
            )}

            {!isLast ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
                className="game-btn-active inline-flex h-9 items-center gap-1 rounded-full px-4 text-xs font-bold"
              >
                下一步
                <ChevronRightIcon className="size-3.5" />
              </button>
            ) : (
              <>
                {onRandomWorld && (
                  <button
                    type="button"
                    onClick={() => {
                      finishAndClose();
                      onRandomWorld();
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-full bg-[#ebe5d3] px-3.5 text-xs font-bold text-[#463b31] hover:bg-[#e1d8c2]"
                  >
                    <DicesIcon className="size-3.5" />
                    去随机串门
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    finishAndClose();
                    onStartBuild?.();
                  }}
                  className="game-btn-active inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-bold"
                >
                  <SparklesIcon className="size-3.5" />
                  开始搭小世界
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
