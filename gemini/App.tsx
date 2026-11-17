import { useEffect } from "react";
import { StationCanvas } from "./scene/StationCanvas";
import { OverlayUI } from "./ui/OverlayUI";
import { useStationStore } from "./state/stationStore";
import { soundEngine } from "./audio/soundEngine";

export default function App() {
  const autoTime = useStationStore((state) => state.autoTime);
  const setAutoTime = useStationStore((state) => state.setAutoTime);
  const triggerWhistle = useStationStore((state) => state.triggerWhistle);
  const audioMuted = useStationStore((state) => state.audioMuted);
  const setAudioMuted = useStationStore((state) => state.setAudioMuted);
  const cameraMode = useStationStore((state) => state.cameraMode);
  const setCameraMode = useStationStore((state) => state.setCameraMode);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      switch (e.key.toLowerCase()) {
        case " ": // Space: Toggle time progression
          e.preventDefault();
          setAutoTime(!autoTime);
          break;
        case "h": // H or W: Train Whistle Horn
        case "w":
          soundEngine.playTrainWhistle();
          triggerWhistle();
          break;
        case "m": // M: Mute
          setAudioMuted(!audioMuted);
          soundEngine.setMuted(!audioMuted);
          break;
        case "c": { // C: Cycle camera modes
          const modes = ["free", "cinema", "train_pov", "platform", "photo"] as const;
          const nextIdx = (modes.indexOf(cameraMode) + 1) % modes.length;
          setCameraMode(modes[nextIdx]);
          break;
        }
        case "p": // P: Photo Mode
          setCameraMode(cameraMode === "photo" ? "free" : "photo");
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [autoTime, setAutoTime, triggerWhistle, audioMuted, setAudioMuted, cameraMode, setCameraMode]);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-slate-950 font-sans">
      {/* 3D WebGL Canvas */}
      <StationCanvas />

      {/* Floating 2D Anime UI */}
      <OverlayUI />
    </div>
  );
}
