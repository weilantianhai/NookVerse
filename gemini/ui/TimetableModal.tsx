import { X, Clock, MapPin, Sparkles, Train } from "lucide-react";
import { useStationStore } from "../state/stationStore";

export function TimetableModal() {
  const show = useStationStore((state) => state.showTimetableModal);
  const setShow = useStationStore((state) => state.setShowTimetableModal);
  const timeOfDay = useStationStore((state) => state.timeOfDay);

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md">
      <div className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/25 bg-slate-900/90 p-6 text-white shadow-2xl backdrop-blur-2xl">
        {/* Close Button */}
        <button
          type="button"
          onClick={() => setShow(false)}
          className="absolute right-4 top-4 rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white"
        >
          <X className="size-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-pink-500/20 text-pink-300">
            <Train className="size-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold tracking-tight">🌸 桜ノ花駅 · 站台信息</h2>
              <span className="rounded-full bg-pink-500/20 px-2 py-0.5 text-[10px] font-semibold text-pink-300">
                SK-08
              </span>
            </div>
            <p className="text-xs text-white/60">春桜江ノ電支线 · 乡间小憩站</p>
          </div>
        </div>

        {/* Station Lore */}
        <div className="mt-5 rounded-2xl bg-white/5 p-4 text-xs leading-relaxed text-white/80">
          <p className="flex items-center gap-1.5 font-semibold text-pink-200">
            <Sparkles className="size-3.5" /> 车站物语
          </p>
          <p className="mt-1.5">
            隐匿在初春山谷之中的木构小站。站前盛放着古老的染井吉野樱，每当复古绿皮电车掠过铁道口，风卷花吹雪，如落雨般轻吻铁轨。
            站长小咪（三花猫）已在这里守候了五个春秋，等待着每一位旅人的到来与重逢。
          </p>
        </div>

        {/* Line Route Map */}
        <div className="mt-4 rounded-2xl bg-white/5 p-4">
          <div className="flex items-center justify-between text-xs font-medium">
            <div className="text-left text-white/60">
              <p className="text-[10px]">前一站</p>
              <p className="font-semibold text-white">霞ヶ丘 (霞之丘)</p>
            </div>
            <div className="flex flex-1 items-center justify-center px-4">
              <div className="h-0.5 w-full bg-pink-400/40" />
              <div className="mx-2 flex size-6 shrink-0 items-center justify-center rounded-full bg-pink-500 text-[10px] font-bold text-white shadow-lg shadow-pink-500/50">
                本站
              </div>
              <div className="h-0.5 w-full bg-pink-400/40" />
            </div>
            <div className="text-right text-white/60">
              <p className="text-[10px]">后一站</p>
              <p className="font-semibold text-white">月見坂 (月见坂)</p>
            </div>
          </div>
        </div>

        {/* Timetable schedule */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs font-semibold text-white/80">
            <span className="flex items-center gap-1.5">
              <Clock className="size-3.5 text-pink-300" /> 发车时刻表 (平日/休日共通)
            </span>
            <span className="text-[11px] text-pink-300">普通 / LOCAL</span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
            {[
              { time: "06:12", dest: "桜ノ宮 行き", type: "普通" },
              { time: "07:22", dest: "江之岛 方面", type: "通勤快速" },
              { time: "08:05", dest: "桜ノ宮 行き", type: "普通" },
              { time: "12:00", dest: "霞ヶ丘 方面", type: "普通" },
              { time: "16:18", dest: "桜ノ宮 行き", type: "普通" },
              { time: "17:24", dest: "月見坂 行き", type: "普通" },
              { time: "18:36", dest: "桜ノ宮 行き", type: "普通" },
              { time: "21:45", dest: "車庫 回送", type: "最终列车" },
            ].map((train, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-white/90"
              >
                <div className="font-mono font-bold text-pink-200">{train.time}</div>
                <div className="text-[11px] text-white/70">{train.dest}</div>
                <span className="rounded bg-pink-500/20 px-1 py-0.5 text-[10px] font-medium text-pink-300">
                  {train.type}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
