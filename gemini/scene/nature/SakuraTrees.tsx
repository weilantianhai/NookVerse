import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useStationStore } from "../../state/stationStore";
import { PALETTE, TOON_GRADIENT_3, TOON_GRADIENT_4, Toon } from "../toonMaterials";

interface TreePlacement {
  x: number;
  z: number;
  scale: number;
  rotY: number;
}

const TREE_POSITIONS: TreePlacement[] = [
  // Backdrop row behind platform
  { x: -14.0, z: -7.5, scale: 1.25, rotY: 0.4 },
  { x: -8.0, z: -8.2, scale: 1.1, rotY: 1.2 },
  { x: -2.0, z: -8.8, scale: 1.35, rotY: 2.1 },
  { x: 4.5, z: -8.5, scale: 1.15, rotY: 0.8 },
  { x: 10.0, z: -7.8, scale: 1.3, rotY: 2.8 },
  // Side and framing trees
  { x: -18.5, z: -2.0, scale: 1.4, rotY: 1.7 },
  { x: -22.0, z: 6.5, scale: 1.2, rotY: 0.9 },
  { x: 16.5, z: -3.5, scale: 1.35, rotY: 1.5 },
  { x: 20.0, z: 6.8, scale: 1.15, rotY: 2.3 },
  // Gorgeous foreground tree dipping over the track
  { x: 14.5, z: 7.2, scale: 1.25, rotY: 3.1 },
];

function SakuraTreeModel({ scale = 1, rotY = 0 }: { scale?: number; rotY?: number }) {
  const foliageRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (foliageRef.current) {
      const t = state.clock.elapsedTime;
      foliageRef.current.rotation.z = Math.sin(t * 1.2 + rotY) * 0.025;
      foliageRef.current.rotation.x = Math.cos(t * 0.9 + rotY) * 0.02;
    }
  });

  return (
    <group scale={scale} rotation={[0, rotY, 0]}>
      {/* Main Trunk */}
      <mesh position={[0, 1.8, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.26, 0.42, 3.6, 10]} />
        <Toon color={PALETTE.sakuraTrunk} gradient={TOON_GRADIENT_3} />
      </mesh>

      {/* Main Roots flare */}
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.65, 0.4, 8]} />
        <Toon color={PALETTE.sakuraTrunk} />
      </mesh>

      {/* Primary Branch 1 */}
      <mesh position={[-0.45, 3.2, 0.1]} rotation={[0, 0, 0.45]} castShadow>
        <cylinderGeometry args={[0.18, 0.24, 2.0, 8]} />
        <Toon color={PALETTE.sakuraBranch} />
      </mesh>

      {/* Primary Branch 2 */}
      <mesh position={[0.5, 3.1, -0.2]} rotation={[0, 0, -0.42]} castShadow>
        <cylinderGeometry args={[0.17, 0.23, 1.9, 8]} />
        <Toon color={PALETTE.sakuraBranch} />
      </mesh>

      {/* Primary Branch 3 (Forward/Back depth) */}
      <mesh position={[0.1, 3.4, 0.45]} rotation={[0.42, 0, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.21, 1.8, 8]} />
        <Toon color={PALETTE.sakuraBranch} />
      </mesh>

      {/* Foliage Canopy Clusters */}
      <group ref={foliageRef} position={[0, 4.0, 0]}>
        {/* Center massive puff */}
        <mesh position={[0, 0.6, 0]} scale={[2.4, 1.6, 2.2]} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
          <Toon color={PALETTE.sakuraBlush} gradient={TOON_GRADIENT_4} />
        </mesh>

        {/* Top bloom */}
        <mesh position={[0, 1.6, 0]} scale={[1.8, 1.2, 1.8]} castShadow>
          <sphereGeometry args={[1, 12, 10]} />
          <Toon color={PALETTE.sakuraPink} gradient={TOON_GRADIENT_4} />
        </mesh>

        {/* Left cluster */}
        <mesh position={[-1.6, 0.2, 0.3]} scale={[1.6, 1.3, 1.5]} castShadow>
          <sphereGeometry args={[1, 12, 10]} />
          <Toon color={PALETTE.sakuraPink} gradient={TOON_GRADIENT_4} />
        </mesh>

        {/* Right cluster */}
        <mesh position={[1.7, 0.1, -0.2]} scale={[1.7, 1.25, 1.6]} castShadow>
          <sphereGeometry args={[1, 12, 10]} />
          <Toon color={PALETTE.sakuraVibrant} gradient={TOON_GRADIENT_4} />
        </mesh>

        {/* Forward dipping cluster */}
        <mesh position={[0.2, -0.2, 1.5]} scale={[1.5, 1.1, 1.4]} castShadow>
          <sphereGeometry args={[1, 12, 10]} />
          <Toon color={PALETTE.sakuraBlush} gradient={TOON_GRADIENT_4} />
        </mesh>

        {/* Rear cluster */}
        <mesh position={[-0.3, 0.3, -1.4]} scale={[1.5, 1.2, 1.4]} castShadow>
          <sphereGeometry args={[1, 12, 10]} />
          <Toon color={PALETTE.sakuraPink} gradient={TOON_GRADIENT_4} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * 3D Dynamic Petal Swarm (花吹雪)
 */
export function SakuraPetalSwarm() {
  const weather = useStationStore((state) => state.weather);
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const petalCount = weather === "blizzard" ? 1400 : 700;

  const particles = useMemo(() => {
    const list: {
      x: number;
      y: number;
      z: number;
      rotX: number;
      rotY: number;
      rotZ: number;
      speedY: number;
      speedX: number;
      swayFreq: number;
      swayAmp: number;
      scale: number;
    }[] = [];

    for (let i = 0; i < 1500; i++) {
      list.push({
        x: (Math.random() - 0.5) * 44,
        y: Math.random() * 12 + 0.2,
        z: (Math.random() - 0.5) * 26,
        rotX: Math.random() * Math.PI,
        rotY: Math.random() * Math.PI,
        rotZ: Math.random() * Math.PI,
        speedY: 0.6 + Math.random() * 0.9,
        speedX: 0.8 + Math.random() * 1.4,
        swayFreq: 1.5 + Math.random() * 2.5,
        swayAmp: 0.4 + Math.random() * 0.6,
        scale: 0.08 + Math.random() * 0.09,
      });
    }
    return list;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, delta) => {
    if (!meshRef.current) return;
    const time = state.clock.elapsedTime;
    const isBlizzard = weather === "blizzard";
    const speedMult = isBlizzard ? 2.2 : 1.0;

    for (let i = 0; i < petalCount; i++) {
      const p = particles[i];
      p.y -= p.speedY * speedMult * delta;
      p.x -= p.speedX * speedMult * delta * 0.8;
      p.rotX += delta * 2.5;
      p.rotZ += delta * 1.8;

      // Wrap around bounds
      if (p.y < 0.05) {
        p.y = 10 + Math.random() * 3;
        p.x = 22 + Math.random() * 6;
      }
      if (p.x < -24) {
        p.x = 22 + Math.random() * 4;
      }

      const sway = Math.sin(time * p.swayFreq + i) * p.swayAmp;
      dummy.position.set(p.x, p.y, p.z + sway);
      dummy.rotation.set(p.rotX, p.rotY + sway * 0.5, p.rotZ);
      dummy.scale.set(p.scale * 1.5, p.scale, p.scale * 0.4);
      dummy.updateMatrix();

      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, 1500]}
      castShadow={false}
      receiveShadow={false}
    >
      <boxGeometry args={[0.2, 0.12, 0.02]} />
      <Toon
        color={PALETTE.sakuraBlush}
        gradient={TOON_GRADIENT_3}
        transparent
        opacity={0.92}
      />
    </instancedMesh>
  );
}

export function SakuraTrees() {
  return (
    <group>
      {TREE_POSITIONS.map((t, idx) => (
        <group key={idx} position={[t.x, 0, t.z]}>
          <SakuraTreeModel scale={t.scale} rotY={t.rotY} />
        </group>
      ))}
      <SakuraPetalSwarm />
    </group>
  );
}
