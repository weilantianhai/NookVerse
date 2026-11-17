import { CompassIcon, HomeIcon } from "lucide-react";
import { Link, useRoute } from "@/src/lib/router";
import { BrandLogo } from "@/src/components/app/BrandLogo";
import { useSession } from "@/src/components/app/SessionProvider";
import { avatarHue, initials } from "@/src/lib/format";
import { BRAND_NAME } from "@/src/lib/brand";
import { cn } from "@/lib/utils";

export function SessionModeBadge({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { session } = useSession();
  if (!session) return null;

  const local = session.mode === "mock";

  return (
    <span
      className={cn(
        "toy-badge inline-flex shrink-0 items-center gap-1.5 rounded-full text-[10px] font-bold whitespace-nowrap",
        compact ? "px-2 py-0.5" : "px-2.5 py-1",
        local
          ? "bg-[#fef1d4] text-[#7d521d]"
          : "bg-[#dcefe2] text-[#22583d]",
        className,
      )}
      title={
        local
          ? "未连接站点数据库，场景/点赞/收藏保存在当前浏览器"
          : "已连接云端数据库，场景与互动将实时同步"
      }
    >
      <span
        className={cn(
          "size-2 shrink-0 rounded-full border border-[#322720]",
          local ? "bg-[#f4be54]" : "bg-[#3f8d65]",
        )}
        aria-hidden="true"
      />
      <span>{local ? "本地演示" : "云端同步"}</span>
    </span>
  );
}

export function SiteHeader({ className }: { className?: string }) {
  const route = useRoute();
  const { session } = useSession();
  const user = session?.user;

  return (
    <header
      className={cn(
        "paper-panel sticky top-0 z-40 border-b-2 border-[#322720]",
        className,
      )}
    >
      <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6 safe-landscape-bar">
        <Link
          to="/"
          className="group flex items-center"
          aria-label={`回到${BRAND_NAME}大厅`}
        >
          <BrandLogo size="sm" />
        </Link>

        <nav
          aria-label="主导航"
          className="flex items-center gap-1 rounded-full border-2 border-[#322720] bg-[#efe5d4] p-1 shadow-[0_2px_0_#322720]"
        >
          <Link
            to="/"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold transition-all",
              route.name === "lobby" || route.name === "scene"
                ? "bg-[#2d5a44] text-[#fffcf5] shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]"
                : "text-[#5f5043] hover:text-[#2f241d]",
            )}
          >
            <CompassIcon className="size-3.5" />
            <span>逛广场</span>
          </Link>
          <Link
            to="/room"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold transition-all",
              route.name === "editor"
                ? "bg-[#2d5a44] text-[#fffcf5] shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]"
                : "text-[#5f5043] hover:text-[#2f241d]",
            )}
          >
            <HomeIcon className="size-3.5" />
            <span>我的房间</span>
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <SessionModeBadge className="hidden sm:inline-flex" />
          {user && (
            <div className="flex items-center gap-2 rounded-full border-2 border-[#322720] bg-[#fffdf7] py-0.5 pl-1 pr-2.5 shadow-[0_2px_0_#322720]">
              <span
                className="grid size-6 place-items-center rounded-full border border-[#322720] text-[10px] font-bold text-white"
                style={{ backgroundColor: `hsl(${avatarHue(user.id)} 34% 46%)` }}
                aria-hidden="true"
              >
                {initials(user.name)}
              </span>
              <span className="hidden max-w-24 truncate text-xs font-semibold text-[#2f241d] md:block">
                {user.name}
              </span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
