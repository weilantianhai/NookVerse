import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useStationStore } from "../../state/stationStore";

export function WeatherEffects() {
  const weather = useStationStore((state) => state.weather);
  const rainRef = useRef<THREE.InstancedMesh>(null);
  const snowRef = useRef<THREE.InstancedMesh>(null);

  const rainCount = 1400;
  const snowCount = 800;

  // Rain particle instances
  const rainDrops = useMemo(() => {
    const list: { x: number; y: number; z: number; speed: number }[] = [];
    for (let i = 0; i < rainCount; i++) {
      list.push({
        x: (Math.random() - 0.5) * 36,
        y: Math.random() * 16,
        z: (Math.random() - 0.5) * 24,
        speed: 18 + Math.random() * 8,
      });
    }
    return list;
  }, []);

  // Snow particle instances
  const snowflakes = useMemo(() => {
    const list: {
      x: number;
      y: number;
      z: number;
      speed: number;
      sway: number;
      size: number;
    }[] = [];
    for (let i = 0; i < snowCount; i++) {
      list.push({
        x: (Math.random() - 0.5) * 38,
        y: Math.random() * 16,
        z: (Math.random() - 0.5) * 26,
        speed: 1.2 + Math.random() * 1.5,
        sway: 1.5 + Math.random() * 2.0,
        size: 0.05 + Math.random() * 0.08,
      });
    }
    return list;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, delta) => {
    if (weather === "rain" && rainRef.current) {
      for (let i = 0; i < rainCount; i++) {
        const drop = rainDrops[i];
        drop.y -= drop.speed * delta;
        if (drop.y < 0.1) {
          drop.y = 15;
          drop.x = (Math.random() - 0.5) * 36;
        }
        dummy.position.set(drop.x, drop.y, drop.z);
        dummy.rotation.set(0, 0, -0.12);
        dummy.scale.set(0.015, 0.45, 0.015);
        dummy.updateMatrix();
        rainRef.current.setMatrixAt(i, dummy.matrix);
      }
      rainRef.current.instanceMatrix.needsUpdate = true;
    }

    if (weather === "snow" && snowRef.current) {
      const time = state.clock.elapsedTime;
      for (let i = 0; i < snowCount; i++) {
        const flake = snowflakes[i];
        flake.y -= flake.speed * delta;
        flake.x += Math.sin(time * flake.sway + i) * 0.02;
        if (flake.y < 0.1) {
          flake.y = 15;
          flake.x = (Math.random() - 0.5) * 38;
        }
        dummy.position.set(flake.x, flake.y, flake.z);
        dummy.scale.setScalar(flake.size);
        dummy.updateMatrix();
        snowRef.current.setMatrixAt(i, dummy.matrix);
      }
      snowRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Rain Mesh */}
      {weather === "rain" ? (
        <instancedMesh
          ref={rainRef}
          args={[undefined, undefined, rainCount]}
          castShadow={false}
        >
          <cylinderGeometry args={[1, 1, 1, 4]} />
          <meshBasicMaterial color="#b2ebf2" transparent opacity={0.65} />
        </instancedMesh>
      ) : null}

      {/* Snow Mesh */}
      {weather === "snow" ? (
        <instancedMesh
          ref={snowRef}
          args={[undefined, undefined, snowCount]}
          castShadow={false}
        >
          <sphereGeometry args={[1, 6, 6]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.88} />
        </instancedMesh>
      ) : null}
    </group>
  );
}
