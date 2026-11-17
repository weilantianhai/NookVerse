import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useStationStore } from "../../state/stationStore";

const CINEMA_SHOTS = [
  {
    // Shot 0: Wide scenic establishing view
    posFrom: new THREE.Vector3(26, 12, 18),
    posTo: new THREE.Vector3(21, 9.5, 14),
    targetFrom: new THREE.Vector3(0, 1.8, 0),
    targetTo: new THREE.Vector3(0, 1.8, 0),
    duration: 10,
  },
  {
    // Shot 1: Low angle dramatic track view
    posFrom: new THREE.Vector3(12, 2.4, 7.5),
    posTo: new THREE.Vector3(7.5, 2.2, 6.8),
    targetFrom: new THREE.Vector3(2.0, 1.6, 2.8),
    targetTo: new THREE.Vector3(-1.0, 1.6, 2.8),
    duration: 8,
  },
  {
    // Shot 2: Platform tracking shot past benches and cat
    posFrom: new THREE.Vector3(-6.5, 2.2, 3.2),
    posTo: new THREE.Vector3(4.5, 2.0, 2.8),
    targetFrom: new THREE.Vector3(0, 1.4, -0.6),
    targetTo: new THREE.Vector3(2.5, 1.4, -0.6),
    duration: 12,
  },
  {
    // Shot 3: Crossing gate close angle
    posFrom: new THREE.Vector3(16.5, 3.0, 5.2),
    posTo: new THREE.Vector3(14.0, 2.4, 4.2),
    targetFrom: new THREE.Vector3(12.0, 2.0, 1.2),
    targetTo: new THREE.Vector3(11.8, 1.8, 1.0),
    duration: 9,
  },
];

export function CameraDirector() {
  const { camera } = useThree();
  const cameraMode = useStationStore((state) => state.cameraMode);
  const cameraFov = useStationStore((state) => state.cameraFov);
  const trainState = useStationStore((state) => state.trainState);

  const controlsRef = useRef<OrbitControlsImpl>(null);
  const cinemaTimerRef = useRef(0);
  const currentShotIdxRef = useRef(0);

  const targetVec = useMemo(() => new THREE.Vector3(0, 1.4, 0), []);

  useEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = cameraFov;
      camera.updateProjectionMatrix();
    }
  }, [camera, cameraFov]);

  useFrame((state, delta) => {
    if (cameraMode === "cinema") {
      if (controlsRef.current) controlsRef.current.enabled = false;

      cinemaTimerRef.current += delta;
      const currentShot = CINEMA_SHOTS[currentShotIdxRef.current];

      if (cinemaTimerRef.current >= currentShot.duration) {
        cinemaTimerRef.current = 0;
        currentShotIdxRef.current = (currentShotIdxRef.current + 1) % CINEMA_SHOTS.length;
      }

      const t = cinemaTimerRef.current / currentShot.duration;
      // Smooth sinusoidal glide
      const smoothT = Math.sin((t * Math.PI) / 2);

      const nextPos = new THREE.Vector3().lerpVectors(
        currentShot.posFrom,
        currentShot.posTo,
        smoothT,
      );
      const nextTarget = new THREE.Vector3().lerpVectors(
        currentShot.targetFrom,
        currentShot.targetTo,
        smoothT,
      );

      camera.position.lerp(nextPos, 0.08);
      targetVec.lerp(nextTarget, 0.08);
      camera.lookAt(targetVec);
    } else if (cameraMode === "train_pov") {
      if (controlsRef.current) controlsRef.current.enabled = false;
      // Follow the train window
      const trainX = trainState.x - 2.8;
      const povPos = new THREE.Vector3(trainX, 1.9, 2.3);
      camera.position.lerp(povPos, 0.12);

      // Look slightly forward and towards the station platform
      const lookTarget = new THREE.Vector3(trainX - 6, 1.5, -0.6);
      targetVec.lerp(lookTarget, 0.12);
      camera.lookAt(targetVec);
    } else if (cameraMode === "platform") {
      if (controlsRef.current) controlsRef.current.enabled = false;
      // Stand on platform
      const platPos = new THREE.Vector3(-0.5, 1.85, 0.4);
      camera.position.lerp(platPos, 0.08);

      const platTarget = new THREE.Vector3(2.5, 1.7, 2.8);
      targetVec.lerp(platTarget, 0.08);
      camera.lookAt(targetVec);
    } else {
      // Free Orbit Controls
      if (controlsRef.current) {
        controlsRef.current.enabled = true;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      target={[0, 1.4, 0]}
      enableDamping
      dampingFactor={0.06}
      minDistance={6}
      maxDistance={55}
      maxPolarAngle={Math.PI / 2 - 0.02} // Don't clip below ground
    />
  );
}
