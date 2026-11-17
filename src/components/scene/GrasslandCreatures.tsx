import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { memo, useCallback, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  SimulationEngine,
  type CreatureRuntime,
  type EcosystemEventKind,
} from "@/src/engine/SimulationEngine";
import { useAchievementStore } from "@/src/store/useAchievementStore";
import type {
  SceneItem,
  TerrainCell,
  WallSegment,
} from "@/src/types/scene";
import { PartRenderer } from "./PartRenderer";
import { resolveRenderSpec } from "./presetRefresh";
import {
  NO_RAYCAST,
  getBoxGeometry,
  getConeGeometry,
  getOctahedronGeometry,
  getSphereGeometry,
} from "./geometryCache";
import { ToyOutline } from "./ToyOutline";
import { TOY_OUTLINE_COLOR, getToyToonMaterial } from "./toonMaterials";

const CreatureParticles = memo(function CreatureParticles({
  state,
}: {
  state: CreatureRuntime;
}) {
  const snackRefs = useRef<(THREE.Mesh | null)[]>([]);
  const dustRefs = useRef<(THREE.Mesh | null)[]>([]);
  const bubbleRef = useRef<THREE.Group>(null);
  const star1Ref = useRef<THREE.Mesh>(null);
  const star2Ref = useRef<THREE.Mesh>(null);
  const heartRef = useRef<THREE.Group>(null);

  const isRover = state.behavior === "rover";
  const isCat = state.behavior === "pet_cat";

  const crumb1Mat = useMemo(
    () =>
      getToyToonMaterial(isRover ? "#74e8ff" : isCat ? "#f6a6b2" : "#74c057", {
        ...(isRover ? { emissive: "#4ac9eb", emissiveIntensity: 0.7 } : {}),
      }),
    [isCat, isRover],
  );
  const crumb2Mat = useMemo(
    () =>
      getToyToonMaterial(isRover ? "#ffe17d" : isCat ? "#fff3d4" : "#f4be54", {
        ...(isRover ? { emissive: "#ffc43b", emissiveIntensity: 0.6 } : {}),
      }),
    [isCat, isRover],
  );
  const dustMat = useMemo(
    () =>
      getToyToonMaterial(isRover ? "#aeefff" : "#f7f1e5", {
        transparent: true,
        opacity: 0.72,
      }),
    [isRover],
  );
  const starMat = useMemo(
    () =>
      getToyToonMaterial(isRover ? "#74e8ff" : "#ffe366", {
        emissive: isRover ? "#40ccf0" : "#ffc933",
        emissiveIntensity: 0.55,
      }),
    [isRover],
  );
  const heartMat = useMemo(
    () =>
      getToyToonMaterial("#ff7b9b", {
        emissive: "#ff5c84",
        emissiveIntensity: 0.35,
      }),
    [],
  );

  const snackGeo = useMemo(
    () =>
      isRover
        ? getOctahedronGeometry(0.032, 0)
        : getBoxGeometry(0.046, 0.024, 0.03),
    [isRover],
  );
  const dustGeo = useMemo(() => getSphereGeometry(0.04, 8, 6), []);
  const star1Geo = useMemo(() => getOctahedronGeometry(0.055, 0), []);
  const star2Geo = useMemo(() => getOctahedronGeometry(0.048, 0), []);
  const heartOrbGeo = useMemo(() => getSphereGeometry(0.038, 10, 8), []);
  const heartTipGeo = useMemo(() => getConeGeometry(0.055, 0.068, 8), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const mode = state.mode;
    const gait = state.gait;

    const isEating = mode === "eating";
    snackRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      mesh.visible = isEating;
      if (!isEating) return;
      const life = (t * 1.45 + idx * 0.21) % 1;
      const spread = (idx - 2) * 0.065;
      const arcY = isRover
        ? 0.24 + life * 0.24
        : Math.sin(life * Math.PI) * 0.19 - life * 0.05;
      mesh.position.set(
        spread + Math.sin(t * 6 + idx) * 0.025,
        0.16 + arcY,
        (isRover ? 0.18 : 0.32) + life * 0.12,
      );
      mesh.rotation.set(t * 4 + idx, t * 3, idx);
      mesh.scale.setScalar((1 - life * 0.55) * 0.95);
    });

    const isWalking = mode === "walk";
    dustRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      mesh.visible = isWalking;
      if (!isWalking) return;
      const life = (gait * 0.24 + idx * 0.33) % 1;
      mesh.position.set(
        (idx - 1) * 0.09,
        0.045 + life * 0.11,
        -0.18 - life * 0.22,
      );
      mesh.scale.setScalar((1 - life) * 0.85 + 0.15);
    });

    const isFighting = mode === "fighting";
    if (bubbleRef.current) {
      bubbleRef.current.visible = isFighting;
      if (isFighting) {
        bubbleRef.current.position.y = 0.66 + Math.sin(t * 5.2) * 0.045;
      }
    }
    if (isFighting) {
      if (star1Ref.current) {
        star1Ref.current.position.set(
          Math.cos(t * 4.6) * 0.18,
          Math.sin(t * 6) * 0.04,
          Math.sin(t * 4.6) * 0.14,
        );
        star1Ref.current.rotation.y = t * 5;
      }
      if (star2Ref.current) {
        star2Ref.current.position.set(
          Math.cos(t * 4.6 + Math.PI) * 0.18,
          Math.cos(t * 6) * 0.04,
          Math.sin(t * 4.6 + Math.PI) * 0.14,
        );
        star2Ref.current.rotation.y = -t * 5;
      }
      if (heartRef.current) {
        const beat = 1 + Math.sin(t * 8.5) * 0.12;
        heartRef.current.scale.setScalar(beat);
        heartRef.current.rotation.y = Math.sin(t * 2.5) * 0.35;
      }
    }
  });

  return (
    <group>
      {[0, 1, 2, 3, 4].map((idx) => (
        <mesh
          key={`snack-${idx}`}
          ref={(el) => {
            snackRefs.current[idx] = el;
          }}
          visible={false}
          geometry={snackGeo}
          material={idx % 2 === 0 ? crumb1Mat : crumb2Mat}
          raycast={NO_RAYCAST}
        />
      ))}

      {[0, 1, 2].map((idx) => (
        <mesh
          key={`dust-${idx}`}
          ref={(el) => {
            dustRefs.current[idx] = el;
          }}
          visible={false}
          geometry={dustGeo}
          material={dustMat}
          raycast={NO_RAYCAST}
        />
      ))}

      <group ref={bubbleRef} position={[0, 0.66, 0.1]} visible={false}>
        <mesh
          ref={star1Ref}
          geometry={star1Geo}
          material={starMat}
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={star1Geo}
            thickness={1.8}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          ref={star2Ref}
          geometry={star2Geo}
          material={starMat}
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={star2Geo}
            thickness={1.8}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        {!isRover && (
          <group ref={heartRef} position={[0, 0.08, 0]}>
            <mesh
              position={[-0.032, 0.02, 0]}
              geometry={heartOrbGeo}
              material={heartMat}
              raycast={NO_RAYCAST}
            />
            <mesh
              position={[0.032, 0.02, 0]}
              geometry={heartOrbGeo}
              material={heartMat}
              raycast={NO_RAYCAST}
            />
            <mesh
              position={[0, -0.015, 0]}
              rotation={[Math.PI, 0, 0]}
              geometry={heartTipGeo}
              material={heartMat}
              raycast={NO_RAYCAST}
            />
          </group>
        )}
      </group>
    </group>
  );
});

const CreatureView = memo(function CreatureView({
  state,
  interactive,
  onSelectCreature,
}: {
  state: CreatureRuntime;
  interactive: boolean;
  onSelectCreature?: (instanceId: string) => boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const bounceRef = useRef(0);
  const isRover = state.behavior === "rover";
  const renderSpec = useMemo(() => resolveRenderSpec(state.spec), [state.spec]);

  useFrame(({ clock }, delta) => {
    if (!groupRef.current || !bodyRef.current) return;
    const t = clock.elapsedTime;
    const walking = state.mode === "walk";
    const eating = state.mode === "eating";
    const fighting = state.mode === "fighting";

    const hop = walking
      ? isRover
        ? Math.sin(state.gait * 2.4) * 0.014
        : Math.abs(Math.sin(state.gait * 2.1)) * 0.058
      : 0;
    const idleBob = Math.sin(t * 2.0 + state.pace) * 0.01;
    const lunge = fighting ? Math.pow(Math.max(0, Math.sin(t * 5.2)), 3) * 0.14 : 0;

    bounceRef.current = Math.max(0, bounceRef.current - Math.min(delta, 0.05));
    const clickHop =
      bounceRef.current > 0
        ? Math.sin((1 - bounceRef.current / 0.45) * Math.PI) * 0.16
        : 0;

    const forwardX = Math.sin(state.facing);
    const forwardZ = Math.cos(state.facing);

    groupRef.current.position.set(
      state.x + forwardX * lunge,
      state.y + (walking ? hop : idleBob) + clickHop,
      state.z + forwardZ * lunge,
    );
    groupRef.current.rotation.y = state.facing;

    if (walking) {
      const squash = Math.sin(state.gait * 4.2) * (isRover ? 0.02 : 0.05);
      bodyRef.current.scale.set(1 - squash * 0.6, 1 + squash, 1 - squash * 0.6);
      bodyRef.current.rotation.set(
        Math.sin(state.gait * 2.1) * (isRover ? 0.02 : 0.04),
        0,
        Math.sin(state.gait * 2.1) * (isRover ? 0.02 : 0.065),
      );
    } else if (eating) {
      const nibble = Math.sin(t * 10.5) * (isRover ? 0.03 : 0.095);
      bodyRef.current.scale.set(1.03, 0.96, 1.03);
      bodyRef.current.rotation.set(
        (isRover ? 0.04 : 0.3) + nibble,
        0,
        Math.sin(t * 4) * 0.03,
      );
    } else if (fighting) {
      const puff = Math.sin(t * 11) * 0.045;
      bodyRef.current.scale.set(1 + puff, 1 - puff * 0.5, 1 + puff);
      bodyRef.current.rotation.set(
        -0.12 + lunge * 1.4,
        0,
        Math.sin(t * 15) * 0.06,
      );
    } else {
      const breathe = Math.sin(t * 2.4 + state.pace) * 0.015;
      bodyRef.current.scale.set(1 + breathe, 1 - breathe, 1 + breathe);
      bodyRef.current.rotation.set(0, 0, 0);
    }
  });

  const handleClick = useCallback(
    (event: ThreeEvent<MouseEvent>) => {
      if (!interactive || event.delta > 6) return;
      bounceRef.current = 0.45;
      if (onSelectCreature) {
        const handled = onSelectCreature(state.instanceId);
        if (handled) event.stopPropagation();
      } else {
        event.stopPropagation();
      }
    },
    [interactive, onSelectCreature, state.instanceId],
  );

  return (
    <group
      ref={groupRef}
      onClick={interactive ? handleClick : undefined}
      onPointerOver={
        interactive
          ? (event) => {
              event.stopPropagation();
              document.body.style.cursor = "pointer";
            }
          : undefined
      }
      onPointerOut={
        interactive
          ? () => {
              document.body.style.cursor = "auto";
            }
          : undefined
      }
    >
      {/* 所有活体模型的原始正朝向均沿 +X，绕 Y 轴旋转 -90° 对齐 +Z 移动方向 */}
      <group ref={bodyRef}>
        <group rotation={[0, -Math.PI / 2, 0]}>
          <PartRenderer spec={renderSpec} raycastable={interactive} />
        </group>
      </group>
      <CreatureParticles state={state} />
    </group>
  );
});

/**
 * 活体微缩生态控制器：运行时位置从存档锚点出发自主漫游，支持跨场景生态与成就解锁。
 */
export const GrasslandCreatures = memo(function GrasslandCreatures({
  items,
  terrain,
  walls,
  running,
  interactive = false,
  onSelectCreature,
}: {
  items: SceneItem[];
  terrain?: TerrainCell[];
  walls?: WallSegment[];
  running: boolean;
  interactive?: boolean;
  onSelectCreature?: (instanceId: string) => boolean;
}) {
  const engine = useMemo(
    () => new SimulationEngine(items, terrain, walls),
    [items, terrain, walls],
  );
  const engineRef = useRef(engine);
  engineRef.current = engine;

  const handleEvent = useCallback((kind: EcosystemEventKind) => {
    const achievements = useAchievementStore.getState();
    if (kind === "eat") achievements.unlock("eco_grazing");
    if (kind === "social") achievements.unlock("eco_headbutt");
  }, []);

  useFrame((_, delta) => {
    if (running) engineRef.current.step(delta, handleEvent);
  });

  if (engine.states.length === 0) return null;

  return (
    <group>
      {engine.states.map((state) => (
        <CreatureView
          key={state.instanceId}
          state={state}
          interactive={interactive}
          onSelectCreature={onSelectCreature}
        />
      ))}
    </group>
  );
});
