import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useStationStore } from "../../state/stationStore";
import { PALETTE, TOON_GRADIENT_3, Toon } from "../toonMaterials";

export function TrainCrossing() {
  const trainState = useStationStore((state) => state.trainState);
  const barrierArmRef = useRef<THREE.Group>(null);
  const leftLightRef = useRef<THREE.Mesh>(null);
  const rightLightRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    // Barrier arm angle: 0 = horizontal (closed), -1.35 rad = raised (open)
    if (barrierArmRef.current) {
      const targetRot = trainState.crossingBarrier > 0.05 ? 0 : -1.35;
      barrierArmRef.current.rotation.z = THREE.MathUtils.lerp(
        barrierArmRef.current.rotation.z,
        targetRot,
        0.08,
      );
    }

    // Alternating red blinkers when crossing is active
    const isActive = trainState.crossingBlink;
    const time = state.clock.elapsedTime;
    const blinkLeft = isActive && Math.sin(time * 6) > 0;
    const blinkRight = isActive && !blinkLeft;

    if (leftLightRef.current) {
      const mat = leftLightRef.current.material as THREE.MeshToonMaterial;
      mat.emissiveIntensity = blinkLeft ? 2.8 : 0.1;
    }
    if (rightLightRef.current) {
      const mat = rightLightRef.current.material as THREE.MeshToonMaterial;
      mat.emissiveIntensity = blinkRight ? 2.8 : 0.1;
    }
  });

  return (
    <group position={[11.8, 0, 0.9]}>
      {/* Concrete foundation base */}
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.65, 0.4, 0.65]} />
        <Toon color="#cfd8dc" />
      </mesh>

      {/* Main Signal Mast (Black steel pole) */}
      <mesh position={[0, 2.2, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.08, 4.0, 10]} />
        <Toon color="#263238" />
      </mesh>

      {/* Iconic Yellow & Black Warning Cross (踏切注意) */}
      <group position={[0, 3.8, 0.08]}>
        <mesh rotation={[0, 0, Math.PI / 4]} castShadow>
          <boxGeometry args={[1.5, 0.18, 0.04]} />
          <Toon color={PALETTE.crossingYellow} />
        </mesh>
        <mesh rotation={[0, 0, -Math.PI / 4]} castShadow>
          <boxGeometry args={[1.5, 0.18, 0.04]} />
          <Toon color={PALETTE.crossingYellow} />
        </mesh>
        {/* Black diagonal hazard stripes */}
        <mesh rotation={[0, 0, Math.PI / 4]} position={[0, 0, 0.01]}>
          <boxGeometry args={[0.35, 0.19, 0.03]} />
          <Toon color={PALETTE.crossingBlack} />
        </mesh>
        <mesh rotation={[0, 0, -Math.PI / 4]} position={[0, 0, 0.01]}>
          <boxGeometry args={[0.35, 0.19, 0.03]} />
          <Toon color={PALETTE.crossingBlack} />
        </mesh>
      </group>

      {/* Warning Bell Gong Speaker at top */}
      <mesh position={[0, 4.35, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.22, 0.28, 12]} />
        <Toon color="#37474f" />
      </mesh>
      <mesh position={[0, 4.54, 0]} castShadow>
        <sphereGeometry args={[0.08, 8, 6]} />
        <Toon color="#ffb300" />
      </mesh>

      {/* Crossbar holding dual red signal lamps */}
      <mesh position={[0, 3.1, 0.06]} castShadow>
        <boxGeometry args={[1.1, 0.08, 0.08]} />
        <Toon color="#263238" />
      </mesh>

      {/* Left Red Warning Beacon */}
      <group position={[-0.45, 3.1, 0.08]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 0.16, 14]} />
          <Toon color="#212121" />
        </mesh>
        {/* Lamp Hood */}
        <mesh position={[0, 0.08, 0.06]} rotation={[0.2, 0, 0]} castShadow>
          <boxGeometry args={[0.24, 0.04, 0.18]} />
          <Toon color="#212121" />
        </mesh>
        {/* Red Lens */}
        <mesh ref={leftLightRef} position={[0, 0, 0.09]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.11, 14]} />
          <Toon
            color={PALETTE.crossingRedBeacon}
            emissive={PALETTE.crossingRedBeacon}
            emissiveIntensity={0.2}
          />
        </mesh>
      </group>

      {/* Right Red Warning Beacon */}
      <group position={[0.45, 3.1, 0.08]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 0.16, 14]} />
          <Toon color="#212121" />
        </mesh>
        <mesh position={[0, 0.08, 0.06]} rotation={[0.2, 0, 0]} castShadow>
          <boxGeometry args={[0.24, 0.04, 0.18]} />
          <Toon color="#212121" />
        </mesh>
        <mesh ref={rightLightRef} position={[0, 0, 0.09]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.11, 14]} />
          <Toon
            color={PALETTE.crossingRedBeacon}
            emissive={PALETTE.crossingRedBeacon}
            emissiveIntensity={0.2}
          />
        </mesh>
      </group>

      {/* Crossing Gate Pivot & Motor housing */}
      <mesh position={[0, 1.05, 0.12]} castShadow receiveShadow>
        <boxGeometry args={[0.34, 0.44, 0.32]} />
        <Toon color="#455a64" />
      </mesh>

      {/* Barrier Arm (遮断杆) with counterweight */}
      <group ref={barrierArmRef} position={[0, 1.05, 0.28]}>
        {/* Counterweight */}
        <mesh position={[-0.35, 0, 0]} castShadow>
          <boxGeometry args={[0.42, 0.18, 0.12]} />
          <Toon color="#263238" />
        </mesh>

        {/* Long Striped Arm reaching across the road */}
        <group position={[1.8, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[3.8, 0.11, 0.05]} />
            <Toon color={PALETTE.crossingYellow} />
          </mesh>
          {/* Black hazard stripes on arm */}
          {[-1.4, -0.6, 0.2, 1.0, 1.6].map((xOffset, idx) => (
            <mesh key={idx} position={[xOffset, 0, 0.01]} castShadow>
              <boxGeometry args={[0.35, 0.115, 0.055]} />
              <Toon color={PALETTE.crossingBlack} />
            </mesh>
          ))}
          {/* Tip red reflector */}
          <mesh position={[1.88, 0, 0.01]} castShadow>
            <sphereGeometry args={[0.045, 8, 6]} />
            <Toon color="#ff1744" emissive="#ff1744" emissiveIntensity={0.8} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
