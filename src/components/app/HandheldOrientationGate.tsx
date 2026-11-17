import { useCallback, useState } from "react";
import { FullscreenIcon, RotateCwIcon, SmartphoneIcon } from "lucide-react";
import {
  HANDHELD_PORTRAIT_QUERY,
  useMediaQuery,
} from "@/src/hooks/use-media-query";
import { BRAND_NAME } from "@/src/lib/brand";

/**
 * 手机竖屏时阻止浏览，必须旋转到横屏。
 * 浏览器允许时尝试全屏 + Orientation Lock；iOS Safari 不支持时退回手动旋转。
 */
export function HandheldOrientationGate() {
  const isPortrait = useMediaQuery(HANDHELD_PORTRAIT_QUERY);
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);

  const enterLandscape = useCallback(async () => {
    setBusy(true);
    setHint("");
    try {
      if (!document.fullscreenElement) {
        const request = document.documentElement.requestFullscreen;
        if (request) await request.call(document.documentElement);
      }
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: "landscape") => Promise<void>;
      };
      if (!orientation?.lock) throw new Error("orientation_lock_unsupported");
      await orientation.lock("landscape");
      setHint("已请求横屏；如果画面没有旋转，请手动把手机横过来。");
    } catch {
      setHint("当前浏览器不允许自动横屏，请手动旋转手机。");
    } finally {
      setBusy(false);
    }
  }, []);

  if (!isPortrait) return null;

  return (
    <div
      className="studio-bg fixed inset-0 z-[90] flex items-center justify-center px-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="orientation-title"
    >
      <div className="toy-panel w-full max-w-sm rounded-[32px] p-6 text-center">
        <p className="text-[9px] font-bold tracking-[0.3em] text-[#8c7c6b]">
          {BRAND_NAME} · LANDSCAPE MODE
        </p>

        <div className="relative mx-auto mt-5 grid size-24 place-items-center rounded-[28px] border-2 border-[#322720] bg-[#f4be54] text-[#322720] shadow-[0_5px_0_#322720]">
          <SmartphoneIcon className="size-10" />
          <RotateCwIcon className="absolute -right-2 -top-2 size-6 rounded-full border-2 border-[#322720] bg-[#fffcf4] p-1" />
        </div>

        <h2
          id="orientation-title"
          className="font-display mt-5 text-2xl text-[#2f241d]"
        >
          把手机横过来
        </h2>
        <p className="mx-auto mt-2 max-w-[260px] text-xs leading-5 text-[#6b5d4f]">
          横屏能完整看到 10m × 10m 沙盘，拖动、旋转和挑选部件也更顺手。
        </p>

        <button
          type="button"
          onClick={() => void enterLandscape()}
          disabled={busy}
          className="toy-btn mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#2d5a44] px-5 text-sm font-bold text-[#fffcf5] hover:bg-[#356950] disabled:opacity-60"
        >
          <FullscreenIcon className="size-4" />
          {busy ? "正在切换…" : "进入横屏体验"}
        </button>

        {hint && (
          <p
            className="mt-2 rounded-xl bg-[#fef1d4] px-3 py-2 text-[10px] leading-4 text-[#7d521d]"
            role="status"
          >
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}
