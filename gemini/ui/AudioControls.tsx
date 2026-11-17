import { useState } from "react";
import {
  Volume2,
  VolumeX,
  Bell,
  Sparkles,
  Heart,
  Music,
} from "lucide-react";
import { useStationStore } from "../state/stationStore";
import { soundEngine } from "../audio/soundEngine";

export function AudioControls() {
  const audioMuted = useStationStore((state) => state.audioMuted);
  const setAudioMuted = useStationStore((state) => state.setAudioMuted);
  const triggerWhistle = useStationStore((state) => state.triggerWhistle);
  const triggerCatPet = useStationStore((state) => state.triggerCatPet);

  const [expanded, setExpanded] = useState(false);

  const handleToggleMute = () => {
    const next = !audioMuted;
    setAudioMuted(next);
    soundEngine.setMuted(next);
  };

  const handleWhistle = () => {
    soundEngine.playTrainWhistle();
    triggerWhistle();
  };

  const handleCrossingBell = () => {
    soundEngine.playCrossingBell(4);
  };

  const handleWindChime = () => {
    soundEngine.playWindChime();
  };

  const handleCatMeow = () => {
    soundEngine.playCatMeow();
    triggerCatPet();
  };

  return (
    <div className="flex items-center gap-2">
      {/* Soundboard Expand Trigger */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          title="和风音效面板"
          className="flex items-center gap-1.5 rounded-full border border-white/20 bg-black/40 px-3 py-1.5 text-xs font-medium text-white/90 shadow-lg backdrop-blur-md transition-all hover:bg-black/60 hover:text-white"
        >
          <Music className="size-3.5 text-pink-300" />
          <span>声音互动</span>
        </button>

        {/* Popover soundboard */}
        {expanded && (
          <div className="absolute bottom-11 left-0 flex w-52 flex-col gap-1.5 rounded-2xl border border-white/20 bg-slate-900/80 p-3 shadow-2xl backdrop-blur-xl">
            <div className="mb-1 text-[11px] font-semibold text-pink-200/90">
              🎵 Web Audio 实时音效
            </div>

            <button
              type="button"
              onClick={handleWhistle}
              className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-1.5 text-xs text-white/90 transition hover:bg-pink-500/30 hover:text-white"
            >
              <span>🚂 鸣响汽笛</span>
              <span className="text-[10px] text-pink-300">蒸汽笛</span>
            </button>

            <button
              type="button"
              onClick={handleCrossingBell}
              className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-1.5 text-xs text-white/90 transition hover:bg-amber-500/30 hover:text-white"
            >
              <span className="flex items-center gap-1.5">
                <Bell className="size-3 text-amber-300" /> 踏切警报
              </span>
              <span className="text-[10px] text-amber-300">叮咚音</span>
            </button>

            <button
              type="button"
              onClick={handleWindChime}
              className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-1.5 text-xs text-white/90 transition hover:bg-cyan-500/30 hover:text-white"
            >
              <span className="flex items-center gap-1.5">
                <Sparkles className="size-3 text-cyan-300" /> 和风风铃
              </span>
              <span className="text-[10px] text-cyan-300">清脆</span>
            </button>

            <button
              type="button"
              onClick={handleCatMeow}
              className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-1.5 text-xs text-white/90 transition hover:bg-rose-500/30 hover:text-white"
            >
              <span className="flex items-center gap-1.5">
                <Heart className="size-3 text-rose-400" /> 摸摸站长猫
              </span>
              <span className="text-[10px] text-rose-300">喵呜~</span>
            </button>
          </div>
        )}
      </div>

      {/* Mute Button */}
      <button
        type="button"
        onClick={handleToggleMute}
        title={audioMuted ? "静音中 (点击开启)" : "开启声音 (点击静音)"}
        className={`flex size-8 items-center justify-center rounded-full border border-white/20 transition-all ${
          audioMuted
            ? "bg-red-500/30 text-red-200 hover:bg-red-500/40"
            : "bg-black/40 text-white/90 hover:bg-black/60 hover:text-white"
        } shadow-lg backdrop-blur-md`}
      >
        {audioMuted ? (
          <VolumeX className="size-3.5" />
        ) : (
          <Volume2 className="size-3.5 text-pink-300" />
        )}
      </button>
    </div>
  );
}
