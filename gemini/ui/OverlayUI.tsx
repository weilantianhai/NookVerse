import { useState } from "react";
import {
  Sun,
  Moon,
  CloudRain,
  CloudSnow,
  Wind,
  Clock,
  Play,
  Pause,
  Sparkles,
  Train,
  BookOpen,
  Sliders,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  useStationStore,
  type PresetType,
  type WeatherType,
  TRAIN_CYCLE_DURATION,
} from "../state/stationStore";
import { AudioControls } from "./AudioControls";
import { CameraSelector } from "./CameraSelector";
import { TimetableModal } from "./TimetableModal";
import { DrinkDispensePopup } from "./DrinkDispensePopup";
import { PhotoModeModal } from "./PhotoModeModal";

const PRESETS: { id: PresetType; label: string; icon: string }[] = [
  { id: "spring_noon", label: "明媚正午", icon: "☀️" },
  { id: "sunset_dusk", label: "落日暮色", icon: "🌇" },
  { id: "sakura_blizzard", label: "樱吹雪", icon: "🌸" },
  { id: "starry_night", label: "静谧星夜", icon: "🌌" },
  { id: "spring_rain", label: "细雨微风", icon: "🌧️" },
];

const WEATHERS: { id: WeatherType; label: string; icon: typeof Sun }[] = [
  { id: "clear", label: "晴空", icon: Sun },
  { id: "blizzard", label: "樱吹雪", icon: Wind },
  { id: "rain", label: "细雨", icon: CloudRain },
  { id: "snow", label: "暮雪", icon: CloudSnow },
];

function formatTime(val: number): string {
  const h = Math.floor(val) % 24;
  const m = Math.floor((val % 1) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function OverlayUI() {
  const timeOfDay = useStationStore((state) => state.timeOfDay);
  const autoTime = useStationStore((state) => state.autoTime);
  const setTimeOfDay = useStationStore((state) => state.setTimeOfDay);
  const setAutoTime = useStationStore((state) => state.setAutoTime);
  const weather = useStationStore((state) => state.weather);
  const setWeather = useStationStore((state) => state.setWeather);
  const activePreset = useStationStore((state) => state.activePreset);
  const applyPreset = useStationStore((state) => state.applyPreset);
  const trainState = useStationStore((state) => state.trainState);
  const callTrainNow = useStationStore((state) => state.callTrainNow);
  const setShowTimetable = useStationStore((state) => state.setShowTimetableModal);
  const catHeartCount = useStationStore((state) => state.catHeartCount);
  const cameraMode = useStationStore((state) => state.cameraMode);

  const [panelOpen, setPanelOpen] = useState(true);

  if (cameraMode === "photo") {
    return <PhotoModeModal />;
  }

  const isNight = timeOfDay < 6.5 || timeOfDay > 18.2;

  // Train status text
  let trainStatusText = "下班列车预计进站中";
  if (trainState.phase === "arriving") {
    trainStatusText = "列车进站减速中";
  } else if (trainState.phase === "dwelling") {
    trainStatusText = trainState.doors > 0.5 ? "停靠中 · 乘客上下车" : "停靠中 · 准备发车";
  } else if (trainState.phase === "departing") {
    trainStatusText = "列车出站中 · 鸣笛开行";
  } else {
    const remainSec = Math.max(1, Math.ceil(TRAIN_CYCLE_DURATION - trainState.cycleTime));
    trainStatusText = `下班列车还有 ${remainSec} 秒`;
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-5 md:p-7">
      {/* ---------------- Top Header ---------------- */}
      <div className="flex items-start justify-between gap-4">
        {/* Left Title Card */}
        <div className="pointer-events-auto rounded-3xl border border-white/20 bg-slate-950/40 p-4 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-pink-500/25 px-2.5 py-0.5 text-[10px] font-bold tracking-widest text-pink-300">
              SCENE 01 · 春の駅
            </span>
            <span className="text-[11px] font-medium text-white/60">江ノ電 · 乡间小憩</span>
          </div>

          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white drop-shadow-md md:text-3xl">
            🌸 桜ノ花駅
          </h1>

          <p className="mt-1 max-w-sm text-xs leading-relaxed text-white/80">
            春樱盛开的日式铁道小站。三渲二着色、纯代码程序化建模、支持昼夜流转与Web Audio沉浸音效。
          </p>

          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTimetable(true)}
              className="flex items-center gap-1.5 rounded-full border border-pink-400/30 bg-pink-500/20 px-3 py-1 text-xs font-semibold text-pink-200 transition hover:bg-pink-500/35 hover:text-white"
            >
              <BookOpen className="size-3.5" />
              <span>车站物语 & 时刻表</span>
            </button>

            {catHeartCount > 0 && (
              <span className="flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-1 text-[11px] font-medium text-rose-300">
                🐾 已撸猫咪 {catHeartCount} 次
              </span>
            )}
          </div>
        </div>

        {/* Right Header Status & Audio */}
        <div className="pointer-events-auto flex items-center gap-2">
          {/* Time Badge */}
          <div className="flex items-center gap-1.5 rounded-full border border-white/20 bg-black/40 px-3 py-1.5 text-xs font-semibold text-white/95 shadow-xl backdrop-blur-md">
            {isNight ? (
              <Moon className="size-3.5 text-amber-200" />
            ) : (
              <Sun className="size-3.5 text-amber-300" />
            )}
            <span className="font-mono">{formatTime(timeOfDay)}</span>
          </div>

          <AudioControls />
        </div>
      </div>

      {/* ---------------- Bottom Row ---------------- */}
      <div className="flex flex-col items-start justify-between gap-3 md:flex-row md:items-end">
        {/* Left Bottom: Camera & Train Quick Status */}
        <div className="pointer-events-auto flex flex-col gap-2">
          {/* Train Dispatcher status badge */}
          <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-black/45 px-3.5 py-2 text-xs font-medium text-white shadow-xl backdrop-blur-md">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-pink-400 opacity-75" />
              <span className="relative inline-flex size-2.5 rounded-full bg-pink-500" />
            </span>
            <span>{trainStatusText}</span>

            {trainState.phase === "off" && (
              <button
                type="button"
                onClick={callTrainNow}
                className="ml-2 flex items-center gap-1 rounded-full bg-pink-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-pink-200 hover:bg-pink-500/50 hover:text-white"
              >
                <Train className="size-3" />
                <span>立即发车</span>
              </button>
            )}
          </div>

          <CameraSelector />
        </div>

        {/* Right Bottom: Control Deck Drawer */}
        <div className="pointer-events-auto w-full max-w-[21.5rem] rounded-3xl border border-white/20 bg-slate-950/60 p-4 shadow-2xl backdrop-blur-2xl md:w-[21.5rem]">
          {/* Toggle panel header */}
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white/90">
              <Sliders className="size-3.5 text-pink-300" />
              环境调色盘
            </span>

            <button
              type="button"
              onClick={() => setPanelOpen(!panelOpen)}
              className="rounded-full p-1 text-white/70 hover:bg-white/10 hover:text-white"
            >
              {panelOpen ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
            </button>
          </div>

          {panelOpen && (
            <div className="mt-3 flex flex-col gap-3">
              {/* Signature Presets Dock */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/50">
                  日系美学预设
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p.id)}
                      className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-medium transition ${
                        activePreset === p.id
                          ? "bg-pink-500 text-white shadow-md shadow-pink-500/30"
                          : "bg-white/10 text-white/75 hover:bg-white/15 hover:text-white"
                      }`}
                    >
                      <span>{p.icon}</span>
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Time Slider & Flow Toggle */}
              <div>
                <div className="flex items-center justify-between text-xs font-medium text-white/80">
                  <span className="flex items-center gap-1">
                    <Clock className="size-3 text-pink-300" />
                    时刻: <span className="font-mono font-bold">{formatTime(timeOfDay)}</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => setAutoTime(!autoTime)}
                    className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition ${
                      autoTime
                        ? "bg-pink-500 text-white shadow-sm"
                        : "bg-white/10 text-white/70 hover:bg-white/20"
                    }`}
                  >
                    {autoTime ? <Pause className="size-2.5" /> : <Play className="size-2.5" />}
                    <span>{autoTime ? "暂停时间" : "时间流动"}</span>
                  </button>
                </div>

                <input
                  type="range"
                  min={0}
                  max={24}
                  step={0.1}
                  value={timeOfDay}
                  onChange={(e) => setTimeOfDay(Number(e.target.value))}
                  className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/20 accent-pink-400"
                />
              </div>

              {/* Weather switch */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/50">
                  自然气象
                </p>
                <div className="mt-1.5 grid grid-cols-4 gap-1">
                  {WEATHERS.map((w) => {
                    const Icon = w.icon;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setWeather(w.id)}
                        className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition ${
                          weather === w.id
                            ? "bg-white text-slate-900 shadow-sm"
                            : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <Icon className="size-3.5" />
                        <span>{w.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Popups & Modals */}
      <TimetableModal />
      <DrinkDispensePopup />
    </div>
  );
}
