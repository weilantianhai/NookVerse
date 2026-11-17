import {
  Orbit as OrbitIcon,
  Clapperboard,
  TrainTrack,
  User,
  Camera,
} from "lucide-react";
import {
  useStationStore,
  type CameraModeType,
} from "../state/stationStore";

const CAMERA_MODES: {
  id: CameraModeType;
  label: string;
  icon: typeof OrbitIcon;
  desc: string;
}[] = [
  { id: "free", label: "自由", icon: OrbitIcon, desc: "360° 自由旋转视角" },
  { id: "cinema", label: "电影", icon: Clapperboard, desc: "新海诚风格多机位运镜" },
  { id: "train_pov", label: "车窗", icon: TrainTrack, desc: "车厢内透过车窗观景" },
  { id: "platform", label: "站台", icon: User, desc: "站台候车旅客视角" },
  { id: "photo", label: "拍照", icon: Camera, desc: "无UI滤镜拍照构图" },
];

export function CameraSelector() {
  const cameraMode = useStationStore((state) => state.cameraMode);
  const setCameraMode = useStationStore((state) => state.setCameraMode);

  return (
    <div className="flex items-center gap-1 rounded-full border border-white/20 bg-black/45 p-1 shadow-xl backdrop-blur-xl">
      {CAMERA_MODES.map((item) => {
        const Icon = item.icon;
        const active = cameraMode === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setCameraMode(item.id)}
            title={`${item.label} · ${item.desc}`}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
              active
                ? "bg-white text-slate-900 shadow-md shadow-white/10"
                : "text-white/75 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Icon className="size-3.5" strokeWidth={active ? 2.2 : 1.8} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
