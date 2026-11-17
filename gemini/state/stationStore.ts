import { create } from "zustand";

export type WeatherType = "clear" | "blizzard" | "rain" | "snow";
export type CameraModeType = "free" | "cinema" | "train_pov" | "platform" | "photo";
export type PresetType =
  | "spring_noon"
  | "sunset_dusk"
  | "sakura_blizzard"
  | "starry_night"
  | "spring_rain"
  | "custom";
export type PhotoFilterType = "none" | "shinkai" | "ghibli" | "vintage" | "sakura";

export type TrainPhase = "off" | "arriving" | "dwelling" | "departing";

export interface TrainRuntimeState {
  x: number;
  doors: number;
  phase: TrainPhase;
  cycleTime: number;
  crossingBarrier: number; // 0 (up) to 1 (down)
  crossingBlink: boolean;
}

export const TRAIN_CYCLE_DURATION = 56;
export const TRAIN_SPAWN_POS_X = 26;
export const TRAIN_STOP_POS_X = 0;
export const TRAIN_EXIT_POS_X = -26;

export interface StationStore {
  // Atmosphere & Time
  timeOfDay: number; // 0 - 24
  autoTime: boolean;
  timeSpeed: number;
  weather: WeatherType;
  activePreset: PresetType;

  // Camera & Visuals
  cameraMode: CameraModeType;
  photoFilter: PhotoFilterType;
  cameraFov: number;

  // Train Runtime
  trainState: TrainRuntimeState;
  trainSpeedMult: number;

  // Audio Settings
  audioMuted: boolean;
  masterVolume: number;
  ambientSound: boolean;

  // Interactive triggers
  whistleTrigger: number;
  crossingBellTrigger: number;
  catPetTrigger: number;
  catHeartCount: number;
  vendingDropTrigger: number;
  dispensedDrink: string | null;

  // Modals & Panels
  showTimetableModal: boolean;
  showStoryModal: boolean;
  photoModeActive: boolean;

  // Actions
  setTimeOfDay: (val: number) => void;
  setAutoTime: (val: boolean) => void;
  setTimeSpeed: (val: number) => void;
  setWeather: (val: WeatherType) => void;
  setCameraMode: (val: CameraModeType) => void;
  setPhotoFilter: (val: PhotoFilterType) => void;
  setCameraFov: (val: number) => void;
  applyPreset: (preset: PresetType) => void;
  setTrainState: (state: Partial<TrainRuntimeState>) => void;
  callTrainNow: () => void;
  setTrainSpeedMult: (mult: number) => void;
  setAudioMuted: (muted: boolean) => void;
  setMasterVolume: (vol: number) => void;
  setAmbientSound: (enabled: boolean) => void;
  triggerWhistle: () => void;
  triggerCrossingBell: () => void;
  triggerCatPet: () => void;
  dispenseDrink: (drinkName: string) => void;
  closeDrinkPopup: () => void;
  setShowTimetableModal: (show: boolean) => void;
  setShowStoryModal: (show: boolean) => void;
}

export const useStationStore = create<StationStore>((set, get) => ({
  timeOfDay: 17.2, // Default magical golden sunset hour
  autoTime: false,
  timeSpeed: 1,
  weather: "clear",
  activePreset: "sunset_dusk",

  cameraMode: "free",
  photoFilter: "none",
  cameraFov: 32,

  trainState: {
    x: TRAIN_SPAWN_POS_X,
    doors: 0,
    phase: "off",
    cycleTime: 0,
    crossingBarrier: 0,
    crossingBlink: false,
  },
  trainSpeedMult: 1,

  audioMuted: false,
  masterVolume: 0.65,
  ambientSound: true,

  whistleTrigger: 0,
  crossingBellTrigger: 0,
  catPetTrigger: 0,
  catHeartCount: 0,
  vendingDropTrigger: 0,
  dispensedDrink: null,

  showTimetableModal: false,
  showStoryModal: false,
  photoModeActive: false,

  setTimeOfDay: (val) => set({ timeOfDay: Math.max(0, Math.min(24, val)), activePreset: "custom" }),
  setAutoTime: (val) => set({ autoTime: val }),
  setTimeSpeed: (val) => set({ timeSpeed: val }),
  setWeather: (val) => set({ weather: val }),
  setCameraMode: (val) => set({ cameraMode: val }),
  setPhotoFilter: (val) => set({ photoFilter: val }),
  setCameraFov: (val) => set({ cameraFov: val }),

  applyPreset: (preset) => {
    switch (preset) {
      case "spring_noon":
        set({
          activePreset: "spring_noon",
          timeOfDay: 12.0,
          weather: "clear",
        });
        break;
      case "sunset_dusk":
        set({
          activePreset: "sunset_dusk",
          timeOfDay: 17.2,
          weather: "clear",
        });
        break;
      case "sakura_blizzard":
        set({
          activePreset: "sakura_blizzard",
          timeOfDay: 15.5,
          weather: "blizzard",
        });
        break;
      case "starry_night":
        set({
          activePreset: "starry_night",
          timeOfDay: 22.5,
          weather: "clear",
        });
        break;
      case "spring_rain":
        set({
          activePreset: "spring_rain",
          timeOfDay: 14.0,
          weather: "rain",
        });
        break;
      default:
        break;
    }
  },

  setTrainState: (state) =>
    set((prev) => ({
      trainState: { ...prev.trainState, ...state },
    })),

  callTrainNow: () => {
    const prev = get().trainState;
    if (prev.phase === "dwelling") return;
    set((state) => ({
      trainState: {
        ...state.trainState,
        cycleTime: 0.1,
        phase: "arriving",
      },
    }));
  },

  setTrainSpeedMult: (mult) => set({ trainSpeedMult: mult }),
  setAudioMuted: (muted) => set({ audioMuted: muted }),
  setMasterVolume: (vol) => set({ masterVolume: Math.max(0, Math.min(1, vol)) }),
  setAmbientSound: (enabled) => set({ ambientSound: enabled }),

  triggerWhistle: () => set((state) => ({ whistleTrigger: state.whistleTrigger + 1 })),
  triggerCrossingBell: () =>
    set((state) => ({ crossingBellTrigger: state.crossingBellTrigger + 1 })),
  triggerCatPet: () =>
    set((state) => ({
      catPetTrigger: state.catPetTrigger + 1,
      catHeartCount: state.catHeartCount + 1,
    })),

  dispenseDrink: (drinkName) =>
    set((state) => ({
      vendingDropTrigger: state.vendingDropTrigger + 1,
      dispensedDrink: drinkName,
    })),

  closeDrinkPopup: () => set({ dispensedDrink: null }),
  setShowTimetableModal: (show) => set({ showTimetableModal: show }),
  setShowStoryModal: (show) => set({ showStoryModal: show }),
}));
