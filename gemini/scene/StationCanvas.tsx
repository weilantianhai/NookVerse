import { Suspense } from "react";
import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { SkyAndAtmosphere } from "./environment/SkyAndAtmosphere";
import { Landscape } from "./environment/Landscape";
import { SakuraTrees } from "./nature/SakuraTrees";
import { RetroTrain } from "./railway/RetroTrain";
import { TrainCrossing } from "./railway/TrainCrossing";
import { StationStructure } from "./station/StationStructure";
import { VendingMachine } from "./station/VendingMachine";
import { StationCat } from "./station/StationCat";
import { Passengers } from "./station/Passengers";
import { WeatherEffects } from "./environment/WeatherEffects";
import { CameraDirector } from "./camera/CameraDirector";

export function StationCanvas() {
  return (
    <div className="relative h-full w-full select-none overflow-hidden bg-[#24171e]">
      <Canvas
        shadows
        dpr={[1, 1.8]}
        camera={{ position: [24, 11, 17], fov: 32, near: 0.1, far: 180 }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
          powerPreference: "high-performance",
        }}
      >
        <Suspense fallback={null}>
          <SkyAndAtmosphere />
          <Landscape />
          <SakuraTrees />
          <RetroTrain />
          <TrainCrossing />
          <StationStructure />
          <VendingMachine />
          <StationCat />
          <Passengers />
          <WeatherEffects />
          <CameraDirector />

          <EffectComposer multisampling={4}>
            <Bloom
              intensity={0.48}
              luminanceThreshold={0.82}
              luminanceSmoothing={0.28}
              mipmapBlur
            />
            <Vignette offset={0.28} darkness={0.38} />
          </EffectComposer>
        </Suspense>
      </Canvas>
    </div>
  );
}
