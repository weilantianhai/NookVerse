import { useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useStationStore } from "../../state/stationStore";
import { soundEngine } from "../../audio/soundEngine";
import { PALETTE, Toon } from "../toonMaterials";

export function StationCat() {
  const triggerCatPet = useStationStore((state) => state.triggerCatPet);
  const catPetTrigger = useStationStore((state) => state.catPetTrigger);

  const tailRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const heartMeshRef = useRef<THREE.Group>(null);

  const [lastPetTime, setLastPetTime] = useState(0);

  const handlePet = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    soundEngine.playCatMeow();
    triggerCatPet();
    setLastPetTime(performance.now());
  };

  useFrame((state) => {
    const time = state.clock.elapsedTime;

    // Tail gentle flicking animation
    if (tailRef.current) {
      tailRef.current.rotation.y = Math.sin(time * 2.2) * 0.45;
      tailRef.current.rotation.z = Math.cos(time * 1.8) * 0.2;
    }

    // Breathing heave
    if (bodyRef.current) {
      bodyRef.current.scale.y = 1.0 + Math.sin(time * 2.8) * 0.04;
      bodyRef.current.scale.x = 1.0 - Math.sin(time * 2.8) * 0.02;
    }

    // Floating heart effect on click
    if (heartMeshRef.current) {
      const elapsed = (performance.now() - lastPetTime) / 1000;
      if (elapsed < 1.4) {
        heartMeshRef.current.visible = true;
        heartMeshRef.current.position.y = 0.55 + elapsed * 0.5;
        heartMeshRef.current.scale.setScalar(Math.sin((elapsed / 1.4) * Math.PI) * 0.9);
      } else {
        heartMeshRef.current.visible = false;
      }
    }
  });

  return (
    <group position={[-3.2, 0.5, -1.2]}>
      {/* ----------------- Wooden Station Bench ----------------- */}
      <group>
        {/* Cast iron bench legs */}
        {[-0.8, 0.8].map((lx, idx) => (
          <group key={idx} position={[lx, 0, 0]}>
            <mesh position={[0, 0.22, 0.18]} castShadow>
              <cylinderGeometry args={[0.035, 0.045, 0.44, 8]} />
              <Toon color="#263238" />
            </mesh>
            <mesh position={[0, 0.22, -0.18]} castShadow>
              <cylinderGeometry args={[0.035, 0.045, 0.44, 8]} />
              <Toon color="#263238" />
            </mesh>
            <mesh position={[0, 0.58, -0.22]} rotation={[-0.2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.035, 0.035, 0.42, 8]} />
              <Toon color="#263238" />
            </mesh>
          </group>
        ))}

        {/* Seat Wooden Slats */}
        {[-0.14, 0, 0.14].map((sz, idx) => (
          <mesh key={idx} position={[0, 0.44, sz]} castShadow receiveShadow>
            <boxGeometry args={[1.9, 0.04, 0.11]} />
            <Toon color="#8d6e63" />
          </mesh>
        ))}

        {/* Backrest Wooden Slats */}
        {[0.58, 0.72].map((by, idx) => (
          <mesh
            key={idx}
            position={[0, by, -0.21]}
            rotation={[-0.2, 0, 0]}
            castShadow
          >
            <boxGeometry args={[1.9, 0.1, 0.035]} />
            <Toon color="#8d6e63" />
          </mesh>
        ))}
      </group>

      {/* ----------------- Stationmaster Mike (三花猫) ----------------- */}
      <group
        position={[0.2, 0.46, 0]}
        rotation={[0, 0.35, 0]}
        onClick={handlePet}
      >
        {/* Breathing Torso Body */}
        <group ref={bodyRef}>
          {/* Main White Body Sphere */}
          <mesh position={[0, 0.13, 0]} scale={[1.2, 0.85, 0.9]} castShadow>
            <sphereGeometry args={[0.16, 16, 12]} />
            <Toon color={PALETTE.catWhite} />
          </mesh>

          {/* Calico Orange Back Patch */}
          <mesh position={[0.04, 0.2, -0.03]} scale={[0.65, 0.45, 0.55]} castShadow>
            <sphereGeometry args={[0.13, 12, 10]} />
            <Toon color={PALETTE.catOrange} />
          </mesh>

          {/* Calico Dark Black Side Patch */}
          <mesh position={[-0.08, 0.17, 0.05]} scale={[0.55, 0.4, 0.5]} castShadow>
            <sphereGeometry args={[0.12, 12, 10]} />
            <Toon color={PALETTE.catBlack} />
          </mesh>
        </group>

        {/* Cat Head */}
        <group position={[0.18, 0.18, 0.02]}>
          <mesh castShadow>
            <sphereGeometry args={[0.12, 16, 14]} />
            <Toon color={PALETTE.catWhite} />
          </mesh>

          {/* Left Orange Ear */}
          <mesh position={[0.02, 0.11, 0.06]} rotation={[0, 0, -0.35]} castShadow>
            <coneGeometry args={[0.045, 0.09, 4]} />
            <Toon color={PALETTE.catOrange} />
          </mesh>

          {/* Right White Ear */}
          <mesh position={[0.02, 0.11, -0.06]} rotation={[0, 0, -0.35]} castShadow>
            <coneGeometry args={[0.045, 0.09, 4]} />
            <Toon color={PALETTE.catWhite} />
          </mesh>

          {/* Closed Happy Eyes (^_^) */}
          <mesh position={[0.11, 0.02, 0.04]} rotation={[0, 0, 0]}>
            <boxGeometry args={[0.02, 0.008, 0.03]} />
            <Toon color="#263238" />
          </mesh>
          <mesh position={[0.11, 0.02, -0.04]} rotation={[0, 0, 0]}>
            <boxGeometry args={[0.02, 0.008, 0.03]} />
            <Toon color="#263238" />
          </mesh>

          {/* Pink Nose */}
          <mesh position={[0.12, -0.01, 0]}>
            <sphereGeometry args={[0.015, 6, 6]} />
            <Toon color="#f48fb1" />
          </mesh>

          {/* Cute Stationmaster Cap */}
          <group position={[0.02, 0.12, 0]} rotation={[0, 0, 0.2]}>
            {/* Cap Crown (Navy Blue) */}
            <mesh castShadow>
              <cylinderGeometry args={[0.08, 0.09, 0.06, 14]} />
              <Toon color="#0d47a1" />
            </mesh>
            {/* Golden Ribbon */}
            <mesh position={[0, -0.01, 0]}>
              <cylinderGeometry args={[0.091, 0.091, 0.015, 14]} />
              <Toon color="#ffd54f" />
            </mesh>
            {/* Black Glossy Visor */}
            <mesh position={[0.05, -0.02, 0]} rotation={[0.3, 0, 0]}>
              <boxGeometry args={[0.07, 0.01, 0.09]} />
              <Toon color="#212121" />
            </mesh>
          </group>
        </group>

        {/* Tucked Paws */}
        <mesh position={[0.08, 0.04, 0.08]} scale={[1.1, 0.6, 0.7]} castShadow>
          <sphereGeometry args={[0.06, 8, 8]} />
          <Toon color={PALETTE.catWhite} />
        </mesh>
        <mesh position={[0.08, 0.04, -0.08]} scale={[1.1, 0.6, 0.7]} castShadow>
          <sphereGeometry args={[0.06, 8, 8]} />
          <Toon color={PALETTE.catWhite} />
        </mesh>

        {/* Flicking Tail */}
        <group ref={tailRef} position={[-0.16, 0.08, 0]}>
          <mesh position={[-0.1, 0.04, 0]} rotation={[0, 0, -0.5]} castShadow>
            <cylinderGeometry args={[0.025, 0.035, 0.24, 8]} />
            <Toon color={PALETTE.catOrange} />
          </mesh>
          {/* White Tail Tip */}
          <mesh position={[-0.19, 0.11, 0]}>
            <sphereGeometry args={[0.032, 8, 8]} />
            <Toon color={PALETTE.catWhite} />
          </mesh>
        </group>

        {/* Floating Heart reaction */}
        <group ref={heartMeshRef} visible={false}>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[0.08, 8, 8]} />
            <Toon color="#ff4081" emissive="#ff4081" emissiveIntensity={0.8} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
