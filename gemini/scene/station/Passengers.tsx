import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useStationStore } from "../../state/stationStore";
import { PALETTE, Toon } from "../toonMaterials";

interface PassengerFigureProps {
  initialPos: [number, number, number];
  coatColor: string;
  hairColor: string;
  hairStyle?: "long" | "short" | "bun";
  hasBag?: boolean;
  isStudent?: boolean;
}

function PassengerFigure({
  initialPos,
  coatColor,
  hairColor,
  hasBag = false,
  isStudent = false,
}: PassengerFigureProps) {
  const weather = useStationStore((state) => state.weather);
  const trainState = useStationStore((state) => state.trainState);

  const groupRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);

  const isRain = weather === "rain";

  useFrame((state) => {
    if (!groupRef.current) return;
    const time = state.clock.elapsedTime;

    // Check if boarding train (doors open)
    const isDwelling = trainState.phase === "dwelling" && trainState.doors > 0.5;
    const targetZ = isDwelling ? 1.05 : initialPos[2];

    // Smooth movement towards train door
    groupRef.current.position.z = THREE.MathUtils.lerp(
      groupRef.current.position.z,
      targetZ,
      0.03,
    );

    const isWalking = Math.abs(groupRef.current.position.z - targetZ) > 0.05;

    if (isWalking) {
      // Walking swing
      const swing = Math.sin(time * 8) * 0.45;
      if (leftLegRef.current) leftLegRef.current.rotation.x = swing;
      if (rightLegRef.current) rightLegRef.current.rotation.x = -swing;
      if (leftArmRef.current) leftArmRef.current.rotation.x = -swing * 0.8;
      if (rightArmRef.current) rightArmRef.current.rotation.x = swing * 0.8;
      groupRef.current.position.y = 0.5 + Math.abs(Math.sin(time * 8)) * 0.03;
    } else {
      // Idle breath
      if (leftLegRef.current) leftLegRef.current.rotation.x = 0;
      if (rightLegRef.current) rightLegRef.current.rotation.x = 0;
      if (leftArmRef.current) leftArmRef.current.rotation.x = 0.05;
      if (rightArmRef.current) rightArmRef.current.rotation.x = -0.05;
      groupRef.current.position.y = 0.5 + Math.sin(time * 2.4) * 0.01;
    }
  });

  return (
    <group ref={groupRef} position={initialPos}>
      {/* Torso & Coat */}
      <mesh position={[0, 0.95, 0]} castShadow>
        <boxGeometry args={[0.32, 0.44, 0.22]} />
        <Toon color={coatColor} />
      </mesh>

      {/* Skirt / Pants */}
      <mesh position={[0, 0.62, 0]} castShadow>
        <boxGeometry args={[0.31, 0.26, 0.21]} />
        <Toon color={isStudent ? "#1a237e" : "#37474f"} />
      </mesh>

      {/* Left Leg */}
      <mesh ref={leftLegRef} position={[-0.09, 0.32, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.05, 0.48, 8]} />
        <Toon color="#212121" />
      </mesh>

      {/* Right Leg */}
      <mesh ref={rightLegRef} position={[0.09, 0.32, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.05, 0.48, 8]} />
        <Toon color="#212121" />
      </mesh>

      {/* Head */}
      <mesh position={[0, 1.34, 0]} castShadow>
        <sphereGeometry args={[0.13, 14, 12]} />
        <Toon color="#ffdfba" />
      </mesh>

      {/* Anime Hair */}
      <mesh position={[0, 1.4, -0.02]} scale={[1.1, 1.05, 1.1]} castShadow>
        <sphereGeometry args={[0.135, 12, 10]} />
        <Toon color={hairColor} />
      </mesh>

      {/* Left Arm */}
      <mesh ref={leftArmRef} position={[-0.2, 0.92, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 0.42, 8]} />
        <Toon color={coatColor} />
      </mesh>

      {/* Right Arm */}
      <mesh ref={rightArmRef} position={[0.2, 0.92, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 0.42, 8]} />
        <Toon color={coatColor} />
      </mesh>

      {/* School Bag / Backpack */}
      {hasBag ? (
        <mesh position={[0, 0.92, -0.16]} castShadow>
          <boxGeometry args={[0.24, 0.28, 0.12]} />
          <Toon color="#8d6e63" />
        </mesh>
      ) : null}

      {/* Translucent Umbrella in Rain */}
      {isRain ? (
        <group position={[0.18, 1.55, 0.08]} rotation={[0.15, 0, -0.1]}>
          {/* Shaft */}
          <mesh position={[0, -0.3, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.85, 8]} />
            <Toon color="#37474f" />
          </mesh>
          {/* Canopy Dome */}
          <mesh position={[0, 0.15, 0]} castShadow>
            <sphereGeometry args={[0.55, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2.3]} />
            <Toon color="#80deea" transparent opacity={0.7} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}

export function Passengers() {
  return (
    <group>
      {/* Student girl waiting near the sign */}
      <PassengerFigure
        initialPos={[-1.6, 0.5, 0.4]}
        coatColor="#fafafa"
        hairColor="#3e2723"
        isStudent
        hasBag
      />

      {/* Commuter checking smartphone */}
      <PassengerFigure
        initialPos={[1.8, 0.5, 0.6]}
        coatColor="#455a64"
        hairColor="#212121"
      />

      {/* Traveler enjoying the sakura blossom */}
      <PassengerFigure
        initialPos={[-4.8, 0.5, 0.2]}
        coatColor="#f48fb1"
        hairColor="#ffb74d"
        hasBag
      />
    </group>
  );
}
