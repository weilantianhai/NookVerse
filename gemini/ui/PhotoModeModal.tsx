import { useState } from "react";
import { Camera, Grid, Sparkles, X, Check } from "lucide-react";
import { useStationStore, type PhotoFilterType } from "../state/stationStore";

const FILTERS: { id: PhotoFilterType; label: string; tone: string }[] = [
  { id: "none", label: "原色", tone: "" },
  { id: "sakura", label: "樱粉", tone: "contrast(105%) saturate(120%) hue-rotate(-5deg)" },
  { id: "shinkai", label: "新海诚", tone: "contrast(115%) saturate(135%) brightness(105%)" },
  { id: "ghibli", label: "吉卜力", tone: "contrast(100%) saturate(110%) sepia(15%)" },
  { id: "vintage", label: "胶片", tone: "contrast(95%) sepia(30%) brightness(95%)" },
];

export function PhotoModeModal() {
  const cameraMode = useStationStore((state) => state.cameraMode);
  const setCameraMode = useStationStore((state) => state.setCameraMode);
  const photoFilter = useStationStore((state) => state.photoFilter);
  const setPhotoFilter = useStationStore((state) => state.setPhotoFilter);
  const cameraFov = useStationStore((state) => state.cameraFov);
  const setCameraFov = useStationStore((state) => state.setCameraFov);

  const [showGrid, setShowGrid] = useState(true);
  const [flash, setFlash] = useState(false);
  const [photoCount, setPhotoCount] = useState(0);

  if (cameraMode !== "photo") return null;

  const handleShutter = () => {
    setFlash(true);
    setPhotoCount((c) => c + 1);
    setTimeout(() => setFlash(false), 200);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex flex-col justify-between p-6">
      {/* Screen Shutter Flash */}
      {flash && <div className="fixed inset-0 z-50 bg-white" />}

      {/* Rule of Thirds Grid */}
      {showGrid && (
        <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-30">
          <div className="border-b border-r border-white/60" />
          <div className="border-b border-r border-white/60" />
          <div className="border-b border-white/60" />
          <div className="border-b border-r border-white/60" />
          <div className="border-b border-r border-white/60" />
          <div className="border-b border-white/60" />
          <div className="border-r border-white/60" />
          <div className="border-r border-white/60" />
          <div />
        </div>
      )}

      {/* Top Bar */}
      <div className="pointer-events-auto flex items-center justify-between">
        <div className="flex items-center gap-2 rounded-full border border-white/20 bg-black/50 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md">
          <Camera className="size-4 text-pink-300" />
          <span>樱花小站 · 拍照模式</span>
          {photoCount > 0 && (
            <span className="rounded-full bg-pink-500 px-2 py-0.5 text-[10px]">
              已拍摄 {photoCount} 张
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setCameraMode("free")}
          className="flex size-9 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white backdrop-blur-md transition hover:bg-black/70"
        >
          <X className="size-5" />
        </button>
      </div>

      {/* Bottom Photo Controls */}
      <div className="pointer-events-auto mx-auto flex w-full max-w-xl flex-col items-center gap-3">
        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 rounded-full border border-white/20 bg-black/50 p-1 backdrop-blur-md">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setPhotoFilter(f.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                photoFilter === f.id
                  ? "bg-pink-500 text-white shadow-md shadow-pink-500/30"
                  : "text-white/70 hover:text-white"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* FOV slider & Grid Toggle */}
        <div className="flex items-center gap-4 rounded-full border border-white/20 bg-black/50 px-5 py-2 text-xs text-white backdrop-blur-md">
          <button
            type="button"
            onClick={() => setShowGrid(!showGrid)}
            className={`flex items-center gap-1 font-medium transition ${
              showGrid ? "text-pink-300" : "text-white/60"
            }`}
          >
            <Grid className="size-3.5" />
            <span>九宫格</span>
          </button>

          <div className="h-3 w-px bg-white/20" />

          <div className="flex items-center gap-2">
            <span className="text-white/70">焦距 FOV:</span>
            <input
              type="range"
              min={18}
              max={55}
              value={cameraFov}
              onChange={(e) => setCameraFov(Number(e.target.value))}
              className="h-1.5 w-28 cursor-pointer appearance-none rounded-full bg-white/20 accent-pink-400"
            />
            <span className="font-mono text-[11px] text-pink-300">{cameraFov}°</span>
          </div>
        </div>

        {/* Shutter Button */}
        <button
          type="button"
          onClick={handleShutter}
          className="group flex size-16 items-center justify-center rounded-full border-4 border-white/40 bg-pink-500 p-1 shadow-2xl transition hover:scale-105 active:scale-95"
        >
          <div className="flex size-full items-center justify-center rounded-full bg-white text-pink-500 group-hover:bg-pink-50">
            <Camera className="size-6" />
          </div>
        </button>
      </div>
    </div>
  );
}
