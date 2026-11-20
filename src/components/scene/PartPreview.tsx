import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { memo, useMemo } from "react";
import * as THREE from "three";
import type { PartSpec } from "@/src/types/scene";
import { PartRenderer } from "./PartRenderer";
import {
  NO_RAYCAST,
  getCylinderGeometry,
  getTorusGeometry,
} from "./geometryCache";
import { OutlineResolutionSync, ToyOutline } from "./ToyOutline";
import { TOY_OUTLINE_COLOR, getToyToonMaterial } from "./toonMaterials";

const TurntablePlinth = memo(function TurntablePlinth() {
  const topMat = useMemo(() => getToyToonMaterial("#eadcc6"), []);
  const rimMat = useMemo(() => getToyToonMaterial("#b68e65"), []);
  const brassMat = useMemo(() => getToyToonMaterial("#e5b55c"), []);

  const topGeo = useMemo(() => getCylinderGeometry(1.38, 1.44, 0.08, 24), []);
  const rimGeo = useMemo(() => getCylinderGeometry(1.5, 1.56, 0.08, 24), []);
  const ringGeo = useMemo(() => getTorusGeometry(1.32, 0.018, 10, 28), []);

  return (
    <group>
      {/* 顶面严格落在 y = 0 */}
      <mesh
        position={[0, -0.04, 0]}
        geometry={topGeo}
        material={topMat}
        receiveShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={topGeo}
          thickness={2.2}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <mesh
        position={[0, -0.11, 0]}
        geometry={rimGeo}
        material={rimMat}
        receiveShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={rimGeo}
          thickness={2.4}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <mesh
        position={[0, -0.005, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        geometry={ringGeo}
        material={brassMat}
        raycast={NO_RAYCAST}
      />
    </group>
  );
});

/** AI / JSON 预览用的手办转台，复用与主舞台完全一致的三渲二材质路径。 */
export function PartPreview({
  spec,
  className,
}: {
  spec: PartSpec;
  className?: string;
}) {
  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  return (
    <Canvas
      className={className}
      shadows="soft"
      dpr={[1, 1.5]}
      camera={{ position: [3.1, 2.5, 3.6], fov: 33, near: 0.05, far: 40 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.03,
      }}
    >
      <OutlineResolutionSync />
      <color attach="background" args={["#f7efe1"]} />
      <ambientLight intensity={0.48} color="#fff7eb" />
      <hemisphereLight args={["#fff8ec", "#cbb597", 0.72]} />
      <directionalLight
        position={[3.6, 5.8, 3.2]}
        intensity={1.82}
        color="#fff1cf"
        castShadow
        shadow-radius={3.4}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={18}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-bias={-0.0004}
      />

      <TurntablePlinth />
      <PartRenderer spec={spec} raycastable={false} />

      <OrbitControls
        makeDefault
        target={[0, 0.5, 0]}
        autoRotate={!reduced}
        autoRotateSpeed={1.35}
        enablePan={false}
        minDistance={2.0}
        maxDistance={7.5}
        minPolarAngle={Math.PI / 7}
        maxPolarAngle={Math.PI / 2.02}
      />
    </Canvas>
  );
}
