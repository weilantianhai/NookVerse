import { useId } from "react";
import { BRAND_EN_UPPER, BRAND_NAME } from "@/src/lib/brand";
import { cn } from "@/lib/utils";

type LogoSize = "sm" | "md" | "lg";

const SIZE_CLASS: Record<LogoSize, string> = {
  sm: "size-9",
  md: "size-11",
  lg: "size-16",
};

/**
 * 奇遇角落 · NookVerse 2.5D 等轴测微缩角落图形徽章。
 * 融合「暖屋格窗」「星港舷窗」「三层家具堆叠」与「AI 灵感星光」。
 */
export function BrandMark({
  size = "md",
  className,
}: {
  size?: LogoSize;
  className?: string;
}) {
  const uid = useId();
  const bgId = `nv-bg-${uid}`;
  const floorId = `nv-fl-${uid}`;

  return (
    <span
      className={cn(
        "inline-block shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5",
        SIZE_CLASS[size],
        className,
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" fill="none" className="block size-full">
        <defs>
          <linearGradient
            id={bgId}
            x1="8"
            y1="6"
            x2="56"
            y2="58"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#fde597" />
            <stop offset="100%" stopColor="#f0b449" />
          </linearGradient>
          <linearGradient
            id={floorId}
            x1="16"
            y1="32"
            x2="48"
            y2="44"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#f4e0be" />
            <stop offset="100%" stopColor="#e3c496" />
          </linearGradient>
        </defs>

        {/* 徽章底板与厚度影 */}
        <rect x="3" y="5" width="58" height="56" rx="16" fill="#322720" />
        <rect
          x="3"
          y="3"
          width="58"
          height="56"
          rx="16"
          fill={`url(#${bgId})`}
          stroke="#322720"
          strokeWidth="2.5"
        />

        {/* 微缩沙盘底座 */}
        <polygon
          points="13,37 32,47 32,52.5 13,42.5"
          fill="#a1714c"
          stroke="#322720"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <polygon
          points="32,47 51,37 51,42.5 32,52.5"
          fill="#7c5334"
          stroke="#322720"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />

        {/* 左墙：空间站舷窗 */}
        <polygon
          points="13,37 32,27 32,12.5 13,22.5"
          fill="#415a70"
          stroke="#322720"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <ellipse
          cx="22.5"
          cy="24.5"
          rx="4.4"
          ry="5.2"
          fill="#172c3f"
          stroke="#8adbf2"
          strokeWidth="1.5"
        />
        <circle cx="23.5" cy="23.5" r="1.4" fill="#f09e75" />

        {/* 右墙：暖屋晴窗 */}
        <polygon
          points="32,27 51,37 51,22.5 32,12.5"
          fill="#fff7e8"
          stroke="#322720"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <polygon
          points="37.5,19.2 46.2,23.8 46.2,30.6 37.5,26"
          fill="#8ed3f7"
          stroke="#9e724d"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <line
          x1="41.85"
          y1="21.5"
          x2="41.85"
          y2="28.3"
          stroke="#9e724d"
          strokeWidth="1.1"
        />

        {/* 沙盘地面 */}
        <polygon
          points="32,27 51,37 32,47 13,37"
          fill={`url(#${floorId})`}
          stroke="#322720"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />

        {/* 1. 地毯层 */}
        <polygon
          points="32,32.5 41.5,37.4 32,42.3 22.5,37.4"
          fill="#cde8d8"
          stroke="#322720"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />

        {/* 2. 家具层：赤陶小沙发 */}
        <g stroke="#322720" strokeWidth="1.4" strokeLinejoin="round">
          <polygon points="24.5,31.5 30.5,28.4 33,29.7 27,32.8" fill="#e68161" />
          <polygon points="24.5,31.5 27,32.8 27,37.6 24.5,36.3" fill="#c7593c" />
          <polygon points="27,34.4 33,31.3 36.8,33.3 30.8,36.4" fill="#fff5e4" />
          <polygon points="27,34.4 30.8,36.4 30.8,39.2 27,37.2" fill="#d96b4b" />
          <polygon points="30.8,36.4 36.8,33.3 36.8,36.1 30.8,39.2" fill="#b94f34" />
        </g>

        {/* 3. 摆件层：嫩芽盆栽 */}
        <g stroke="#322720" strokeWidth="1.3" strokeLinejoin="round">
          <path d="M39.2 35.5 L43.4 35.5 L42.6 38.8 L40 38.8 Z" fill="#e4b38c" />
          <circle cx="40.3" cy="33.8" r="2.1" fill="#539e79" />
          <circle cx="42.6" cy="33.4" r="1.9" fill="#3a7d5c" />
          <circle cx="41.3" cy="32.1" r="1.7" fill="#70bd94" />
        </g>

        {/* 右上 AI 灵感星光 */}
        <path
          d="M52 7.5 L53.4 11.4 L57.3 12.8 L53.4 14.2 L52 18.1 L50.6 14.2 L46.7 12.8 L50.6 11.4 Z"
          fill="#fffdf5"
          stroke="#322720"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/** 图形徽章 + 中文主标题 + NOOKVERSE 副标的完整品牌组合。 */
export function BrandLogo({
  size = "md",
  showTagline = false,
  className,
}: {
  size?: LogoSize;
  showTagline?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandMark size={size} />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display tracking-tight text-[#2f241d]",
            size === "lg"
              ? "text-2xl"
              : size === "md"
                ? "text-xl"
                : "text-lg sm:text-[20px]",
          )}
        >
          {BRAND_NAME}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[9px] font-bold tracking-[0.24em] text-[#78695a]">
          <span>{BRAND_EN_UPPER}</span>
          {showTagline && (
            <span className="rounded-full border border-[#322720]/25 bg-[#fde2d8] px-1.5 py-0.2 tracking-normal text-[#9c2818]">
              3D 沙盘
            </span>
          )}
        </span>
      </span>
    </span>
  );
}
