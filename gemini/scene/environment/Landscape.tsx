import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { PALETTE, TOON_GRADIENT_3, TOON_GRADIENT_4, Toon } from "../toonMaterials";

/** Pseudo-random seeded helper */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function Landscape() {
  const grassInstancedRef = useRef<THREE.InstancedMesh>(null);
  const flowersInstancedRef = useRef<THREE.InstancedMesh>(null);

  // Background Hills geometry
  const hills = useMemo(() => {
    return [
      { x: -28, y: 3.5, z: -38, rx: 22, rz: 14, h: 10, col: PALETTE.mountainFar },
      { x: 4, y: 4.5, z: -44, rx: 26, rz: 16, h: 12, col: PALETTE.mountainFar },
      { x: 32, y: 3.0, z: -36, rx: 20, rz: 13, h: 9, col: PALETTE.mountainFar },
      // Near layer
      { x: -16, y: 1.5, z: -26, rx: 18, rz: 10, h: 6.5, col: PALETTE.mountainNear },
      { x: 18, y: 1.8, z: -28, rx: 21, rz: 11, h: 7.2, col: PALETTE.mountainNear },
    ];
  }, []);

  // Ties along the railway tracks (Main track z = 2.8, Secondary loop z = 5.4)
  const ties = useMemo(() => {
    const list: { x: number; z: number }[] = [];
    const minX = -32;
    const maxX = 32;
    const step = 0.65;
    for (let x = minX; x <= maxX; x += step) {
      list.push({ x, z: 2.8 });
      list.push({ x, z: 5.4 });
    }
    return list;
  }, []);

  // Instanced Grass blades
  const grassData = useMemo(() => {
    const rand = seeded(7721);
    const count = 4800;
    const dummy = new THREE.Object3D();
    const matrices: THREE.Matrix4[] = [];

    for (let i = 0; i < count; i++) {
      const x = (rand() - 0.5) * 58;
      const z = (rand() - 0.5) * 28;

      // Keep grass off the train tracks and station platform
      const onPlatform = x > -10.5 && x < 10.5 && z > -3.6 && z < 1.6;
      const onTracks = z > 1.8 && z < 6.4;
      const onRoad = x > 11.5 && x < 15.5 && z > -5 && z < 7;
      if (onPlatform || onTracks || onRoad) continue;

      dummy.position.set(x, 0.05, z);
      dummy.rotation.y = rand() * Math.PI * 2;
      dummy.rotation.z = (rand() - 0.5) * 0.15;
      const scale = 0.6 + rand() * 0.65;
      dummy.scale.set(scale, scale * (0.8 + rand() * 0.5), scale);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
    }

    return matrices;
  }, []);

  // Instanced Wildflowers
  const flowerData = useMemo(() => {
    const rand = seeded(9913);
    const count = 350;
    const dummy = new THREE.Object3D();
    const matrices: THREE.Matrix4[] = [];

    for (let i = 0; i < count; i++) {
      const x = (rand() - 0.5) * 54;
      const z = (rand() - 0.5) * 26;

      const onPlatform = x > -10.5 && x < 10.5 && z > -3.6 && z < 1.6;
      const onTracks = z > 1.8 && z < 6.4;
      const onRoad = x > 11.5 && x < 15.5 && z > -5 && z < 7;
      if (onPlatform || onTracks || onRoad) continue;

      dummy.position.set(x, 0.12, z);
      dummy.rotation.y = rand() * Math.PI * 2;
      const s = 0.5 + rand() * 0.5;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
    }

    return matrices;
  }, []);

  useFrame((state) => {
    // Gentle wind wave on grass blades
    if (grassInstancedRef.current) {
      const time = state.clock.elapsedTime;
      grassInstancedRef.current.rotation.z = Math.sin(time * 1.5) * 0.02;
    }
  });

  return (
    <group>
      {/* Distant Hills */}
      {hills.map((h, idx) => (
        <mesh
          key={idx}
          position={[h.x, h.y, h.z]}
          scale={[h.rx, h.h, h.rz]}
          castShadow={false}
          receiveShadow
        >
          <sphereGeometry args={[1, 24, 16]} />
          <Toon color={h.col} gradient={TOON_GRADIENT_4} />
        </mesh>
      ))}

      {/* Main Ground plane */}
      <mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[75, 52]} />
        <Toon color={PALETTE.grassPrimary} gradient={TOON_GRADIENT_4} />
      </mesh>

      {/* Ballast Gravel Bed for Rails */}
      <mesh position={[0, 0.08, 4.1]} castShadow receiveShadow>
        <boxGeometry args={[65, 0.22, 6.2]} />
        <Toon color={PALETTE.ballastGravel} gradient={TOON_GRADIENT_3} />
      </mesh>

      {/* Railway Ties (Sleepers) */}
      {ties.map((t, idx) => (
        <mesh
          key={idx}
          position={[t.x, 0.18, t.z]}
          rotation={[0, 0, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[0.22, 0.14, 2.2]} />
          <Toon color={PALETTE.railTieWood} />
        </mesh>
      ))}

      {/* Steel Rails - Main Line (z = 2.8, gauge ~ 1.067m) */}
      <mesh position={[0, 0.32, 2.8 - 0.53]} castShadow receiveShadow>
        <boxGeometry args={[64, 0.12, 0.07]} />
        <Toon color={PALETTE.railSteel} />
      </mesh>
      <mesh position={[0, 0.32, 2.8 + 0.53]} castShadow receiveShadow>
        <boxGeometry args={[64, 0.12, 0.07]} />
        <Toon color={PALETTE.railSteel} />
      </mesh>

      {/* Steel Rails - Secondary Loop (z = 5.4) */}
      <mesh position={[0, 0.32, 5.4 - 0.53]} castShadow receiveShadow>
        <boxGeometry args={[64, 0.12, 0.07]} />
        <Toon color={PALETTE.railSteel} />
      </mesh>
      <mesh position={[0, 0.32, 5.4 + 0.53]} castShadow receiveShadow>
        <boxGeometry args={[64, 0.12, 0.07]} />
        <Toon color={PALETTE.railSteel} />
      </mesh>

      {/* Rural Road crossing the tracks (x = 13.5) */}
      <group position={[13.5, 0.09, 2.0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[3.2, 18]} />
          <Toon color="#595c61" />
        </mesh>
        {/* White Stop Line before the crossing */}
        <mesh position={[0, 0.01, -2.4]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.8, 0.28]} />
          <Toon color="#f5f5f5" />
        </mesh>
        {/* Wooden road planks between rails */}
        <mesh position={[0, 0.12, 0.8]} castShadow receiveShadow>
          <boxGeometry args={[3.0, 0.08, 1.05]} />
          <Toon color={PALETTE.railTieWood} />
        </mesh>
        <mesh position={[0, 0.12, 3.4]} castShadow receiveShadow>
          <boxGeometry args={[3.0, 0.08, 1.05]} />
          <Toon color={PALETTE.railTieWood} />
        </mesh>
      </group>

      {/* Instanced Grass Blades */}
      <instancedMesh
        ref={grassInstancedRef}
        args={[undefined, undefined, grassData.length]}
        castShadow={false}
        receiveShadow
      >
        <coneGeometry args={[0.08, 0.38, 3]} />
        <Toon color={PALETTE.grassLight} gradient={TOON_GRADIENT_3} />
        {grassData.map((m, idx) => (
          <primitive
            key={idx}
            object={new THREE.Object3D()}
            onUpdate={(self: THREE.Object3D) => {
              self.applyMatrix4(m);
              grassInstancedRef.current?.setMatrixAt(idx, self.matrix);
            }}
          />
        ))}
      </instancedMesh>

      {/* Instanced Wildflowers */}
      <instancedMesh
        ref={flowersInstancedRef}
        args={[undefined, undefined, flowerData.length]}
        castShadow
      >
        <sphereGeometry args={[0.08, 6, 6]} />
        <Toon color={PALETTE.fieldFlowerWhite} />
        {flowerData.map((m, idx) => (
          <primitive
            key={idx}
            object={new THREE.Object3D()}
            onUpdate={(self: THREE.Object3D) => {
              self.applyMatrix4(m);
              flowersInstancedRef.current?.setMatrixAt(idx, self.matrix);
            }}
          />
        ))}
      </instancedMesh>
    </group>
  );
}
