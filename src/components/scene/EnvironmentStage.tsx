import { Sparkles, Stars } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { memo, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { GRID_SIZE, type EnvId } from "@/src/types/scene";
import {
  NO_RAYCAST,
  getArcCylinderGeometry,
  getBoxGeometry,
  getConeGeometry,
  getCylinderGeometry,
  getDodecahedronGeometry,
  getOctahedronGeometry,
  getPlaneGeometry,
  getRoundedBoxGeometry,
  getSmoothSphereGeometry,
  getSmoothTorusGeometry,
  getSphereGeometry,
  getTorusGeometry,
} from "./geometryCache";
import { ToyOutline } from "./ToyOutline";
import {
  STAGE_MOOD_META,
  TOY_OUTLINE_COLOR,
  TOY_STATION_OUTLINE_COLOR,
  getCachedBasicMaterial,
  getGrasslandFloorTexture,
  getRoomWallpaperTexture,
  getStationDeckTexture,
  getToyToonMaterial,
  getWoodFloorTexture,
  type StageMood,
} from "./toonMaterials";

export interface EnvironmentStageProps {
  envId: EnvId;
  mood?: StageMood;
  children?: ReactNode;
}

const HALF_GRID = GRID_SIZE / 2;
const SHADOW_MAP_SIZE =
  typeof window !== "undefined" && window.innerWidth < 768 ? 1024 : 2048;

const SKY_DOME_VERTEX = `
varying vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SKY_DOME_FRAGMENT = `
uniform vec3 uTopColor;
uniform vec3 uMidColor;
uniform vec3 uBottomColor;
varying vec3 vWorldPos;
void main() {
  float h = clamp(normalize(vWorldPos).y * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(uBottomColor, uMidColor, smoothstep(0.32, 0.54, h));
  col = mix(col, uTopColor, smoothstep(0.52, 0.90, h));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

const GradientSkyDome = memo(function GradientSkyDome({
  topColor,
  horizonColor,
  bottomColor,
}: {
  topColor: string;
  horizonColor: string;
  bottomColor: string;
}) {
  const skyGeo = useMemo(() => getSmoothSphereGeometry(76, 32, 20), []);
  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTopColor: { value: new THREE.Color(topColor) },
          uMidColor: { value: new THREE.Color(horizonColor) },
          uBottomColor: { value: new THREE.Color(bottomColor) },
        },
        vertexShader: SKY_DOME_VERTEX,
        fragmentShader: SKY_DOME_FRAGMENT,
      }),
    [],
  );

  useLayoutEffect(() => {
    skyMat.uniforms.uTopColor.value.set(topColor);
    skyMat.uniforms.uMidColor.value.set(horizonColor);
    skyMat.uniforms.uBottomColor.value.set(bottomColor);
  }, [skyMat, topColor, horizonColor, bottomColor]);

  return (
    <mesh
      geometry={skyGeo}
      material={skyMat}
      renderOrder={-10}
      raycast={NO_RAYCAST}
    />
  );
});

interface InstanceTransform {
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number] | number;
}

const TMP_INSTANCE_OBJ = new THREE.Object3D();

/** 复用几何与材质的静态实例化网格，大幅压低装饰元素 Draw Call。 */
const StaticInstances = memo(function StaticInstances({
  geometry,
  material,
  instances,
  castShadow = false,
  receiveShadow = false,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  instances: readonly InstanceTransform[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < instances.length; i += 1) {
      const item = instances[i];
      TMP_INSTANCE_OBJ.position.set(...item.position);
      if (item.rotation) {
        TMP_INSTANCE_OBJ.rotation.set(...item.rotation);
      } else {
        TMP_INSTANCE_OBJ.rotation.set(0, 0, 0);
      }
      if (typeof item.scale === "number") {
        TMP_INSTANCE_OBJ.scale.setScalar(item.scale);
      } else if (item.scale) {
        TMP_INSTANCE_OBJ.scale.set(...item.scale);
      } else {
        TMP_INSTANCE_OBJ.scale.set(1, 1, 1);
      }
      TMP_INSTANCE_OBJ.updateMatrix();
      mesh.setMatrixAt(i, TMP_INSTANCE_OBJ.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instances]);

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, instances.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      frustumCulled={false}
      raycast={NO_RAYCAST}
    />
  );
});

/** 暖屋场景：12×12 蜂蜜橡木地板 + 低对比条纹壁纸 + 精细踢脚线/护墙框线/顶角线 + 四角黄铜护角沙盘 */
const RoomStage = memo(function RoomStage({ mood }: { mood: StageMood }) {
  const palette = STAGE_MOOD_META[mood].room;
  const woodTex = useMemo(() => getWoodFloorTexture(), []);
  const wallpaperTex = useMemo(() => getRoomWallpaperTexture(), []);
  const isNight = mood === "night";
  const isSunset = mood === "sunset";

  const floorMat = useMemo(
    () => getToyToonMaterial("#f7ebda", { map: woodTex, gradient: "4" }),
    [woodTex],
  );
  const wallpaperBackMat = useMemo(
    () =>
      getToyToonMaterial(isNight ? "#dad0be" : "#fcf6ea", {
        map: wallpaperTex,
        gradient: "4",
      }),
    [wallpaperTex, isNight],
  );
  const wallpaperLeftMat = useMemo(
    () =>
      getToyToonMaterial(isNight ? "#cec4b2" : "#f4ecdc", {
        map: wallpaperTex,
        gradient: "4",
      }),
    [wallpaperTex, isNight],
  );
  const deckWoodMat = useMemo(() => getToyToonMaterial("#d9ae84"), []);
  const plinthMat = useMemo(() => getToyToonMaterial("#6b4c35"), []);
  const plinthTrimMat = useMemo(() => getToyToonMaterial("#8c6548"), []);
  const stoneStepMat = useMemo(() => getToyToonMaterial("#dfd6c7"), []);
  const brassMat = useMemo(() => getToyToonMaterial("#e5b55c"), []);
  const wallBackMat = useMemo(
    () => getToyToonMaterial(isNight ? "#d5ccb9" : "#f7efe1"),
    [isNight],
  );
  const wallLeftMat = useMemo(
    () => getToyToonMaterial(isNight ? "#c8bfae" : "#efe5d4"),
    [isNight],
  );
  const wainscotMat = useMemo(() => getToyToonMaterial("#d8c5a8"), []);
  const wainscotPanelMat = useMemo(() => getToyToonMaterial("#ece0cb"), []);
  const wainscotFrameMat = useMemo(() => getToyToonMaterial("#cbb494"), []);
  const trimMat = useMemo(() => getToyToonMaterial("#a67d5b"), []);
  const creamMat = useMemo(() => getToyToonMaterial("#fff7ec"), []);
  const curtainMat = useMemo(() => getToyToonMaterial("#d97859"), []);
  const plantLeafMat = useMemo(() => getToyToonMaterial("#6ea177"), []);
  const pinkFlowerMat = useMemo(() => getToyToonMaterial("#f6a6b2"), []);
  const potMat = useMemo(() => getToyToonMaterial("#e6b99c"), []);
  const skyMat = useMemo(
    () =>
      getToyToonMaterial(palette.windowGlow, {
        emissive: palette.windowGlow,
        emissiveIntensity: isNight ? 0.5 : 0.72,
      }),
    [palette.windowGlow, isNight],
  );
  const cloudMat = useMemo(
    () =>
      getToyToonMaterial(isSunset ? "#ffd9c2" : "#ffffff", {
        emissive: isSunset ? "#ffb088" : "#ffffff",
        emissiveIntensity: isNight ? 0.15 : 0.35,
      }),
    [isSunset, isNight],
  );
  const lampBulbMat = useMemo(
    () =>
      getToyToonMaterial("#fff1c7", {
        emissive: "#ffb347",
        emissiveIntensity: isNight ? 1.45 : isSunset ? 0.9 : 0.25,
      }),
    [isNight, isSunset],
  );
  const frameSageMat = useMemo(() => getToyToonMaterial("#9db89c"), []);
  const frameAmberMat = useMemo(() => getToyToonMaterial("#ebb768"), []);
  const clockFaceMat = useMemo(() => getToyToonMaterial("#fffcf4"), []);
  const clockHandMat = useMemo(() => getToyToonMaterial("#5c4433"), []);
  const doormatMat = useMemo(() => getToyToonMaterial("#c78c62"), []);
  const shaftMat = useMemo(
    () =>
      getCachedBasicMaterial(palette.shaftColor, {
        transparent: true,
        opacity: palette.shaftOpacity,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [palette.shaftColor, palette.shaftOpacity],
  );

  // 缓存几何体
  const floorGeo = useMemo(() => getBoxGeometry(12.7, 0.1, 12.7), []);
  const plinthFilletGeo = useMemo(
    () => getRoundedBoxGeometry(13.06, 0.06, 13.06, 0.02, 3),
    [],
  );
  const plinthMidGeo = useMemo(
    () => getRoundedBoxGeometry(13.45, 0.24, 13.45, 0.07, 4),
    [],
  );
  const plinthBaseGeo = useMemo(
    () => getRoundedBoxGeometry(13.9, 0.24, 13.9, 0.09, 4),
    [],
  );
  const cornerArmXGeo = useMemo(
    () => getRoundedBoxGeometry(0.46, 0.25, 0.12, 0.025, 2),
    [],
  );
  const cornerArmZGeo = useMemo(
    () => getRoundedBoxGeometry(0.12, 0.25, 0.46, 0.025, 2),
    [],
  );
  const cornerStudGeo = useMemo(
    () => getCylinderGeometry(0.032, 0.032, 0.04, 10),
    [],
  );
  const nameplateGeo = useMemo(
    () => getRoundedBoxGeometry(2.15, 0.16, 0.08, 0.025, 3),
    [],
  );
  const nameplateRivetGeo = useMemo(
    () => getSphereGeometry(0.022, 8, 6),
    [],
  );

  const wallBackGeo = useMemo(
    () => getRoundedBoxGeometry(13.4, 5.1, 0.32, 0.07, 3),
    [],
  );
  const wallLeftGeo = useMemo(
    () => getRoundedBoxGeometry(0.32, 5.1, 13.4, 0.07, 3),
    [],
  );
  const wallpaperPlaneGeo = useMemo(() => getPlaneGeometry(12.74, 3.74), []);
  const cornerPilasterGeo = useMemo(
    () => getRoundedBoxGeometry(0.11, 4.92, 0.11, 0.02, 2),
    [],
  );

  const wainscotBackGeo = useMemo(() => getBoxGeometry(12.8, 1.08, 0.055), []);
  const wainscotLeftGeo = useMemo(() => getBoxGeometry(0.055, 1.08, 12.8), []);
  const chairRailBackGeo = useMemo(
    () => getRoundedBoxGeometry(12.85, 0.11, 0.095, 0.028, 2),
    [],
  );
  const chairRailLeftGeo = useMemo(
    () => getRoundedBoxGeometry(0.095, 0.11, 12.85, 0.028, 2),
    [],
  );
  const baseboardBackGeo = useMemo(
    () => getRoundedBoxGeometry(12.82, 0.16, 0.052, 0.015, 2),
    [],
  );
  const baseboardLeftGeo = useMemo(
    () => getRoundedBoxGeometry(0.052, 0.16, 12.82, 0.015, 2),
    [],
  );
  const shoeBeadBackGeo = useMemo(() => getBoxGeometry(12.82, 0.026, 0.036), []);
  const shoeBeadLeftGeo = useMemo(() => getBoxGeometry(0.036, 0.026, 12.82), []);
  const crownStepBackGeo = useMemo(
    () => getRoundedBoxGeometry(12.88, 0.11, 0.08, 0.02, 2),
    [],
  );
  const crownStepLeftGeo = useMemo(
    () => getRoundedBoxGeometry(0.08, 0.11, 12.88, 0.02, 2),
    [],
  );
  const crownCapBackGeo = useMemo(
    () => getRoundedBoxGeometry(13.44, 0.08, 0.36, 0.025, 2),
    [],
  );
  const crownCapLeftGeo = useMemo(
    () => getRoundedBoxGeometry(0.36, 0.08, 13.44, 0.025, 2),
    [],
  );

  const stileGeo = useMemo(
    () => getRoundedBoxGeometry(0.11, 0.9, 0.024, 0.008, 2),
    [],
  );
  const panelFrameGeo = useMemo(
    () => getRoundedBoxGeometry(1.52, 0.6, 0.016, 0.008, 2),
    [],
  );

  const deckTopGeo = useMemo(
    () => getRoundedBoxGeometry(2.25, 0.18, 7.6, 0.06, 3),
    [],
  );
  const deckBaseGeo = useMemo(
    () => getRoundedBoxGeometry(2.45, 0.2, 7.85, 0.07, 3),
    [],
  );
  const railPostGeo = useMemo(
    () => getRoundedBoxGeometry(0.14, 0.72, 0.14, 0.04, 2),
    [],
  );
  const lightPoleGeo = useMemo(
    () => getCylinderGeometry(0.04, 0.045, 1.05, 10),
    [],
  );
  const bulbGeo = useMemo(() => getSphereGeometry(0.1, 12, 10), []);
  const railBarGeo = useMemo(
    () => getRoundedBoxGeometry(0.1, 0.08, 7.1, 0.03, 2),
    [],
  );
  const porchPlanterGeo = useMemo(
    () => getRoundedBoxGeometry(0.78, 0.28, 1.15, 0.05, 2),
    [],
  );
  const porchBushGeo = useMemo(() => getSphereGeometry(0.2, 12, 10), []);
  const porchFlowerGeo = useMemo(() => getSphereGeometry(0.065, 10, 8), []);

  const stepLowerGeo = useMemo(
    () => getRoundedBoxGeometry(2.6, 0.22, 0.88, 0.06, 2),
    [],
  );
  const stepUpperGeo = useMemo(
    () => getRoundedBoxGeometry(1.8, 0.12, 0.54, 0.04, 2),
    [],
  );
  const doormatGeo = useMemo(
    () => getRoundedBoxGeometry(1.15, 0.03, 0.42, 0.012, 2),
    [],
  );

  const winFrameGeo = useMemo(
    () => getRoundedBoxGeometry(4.7, 2.6, 0.14, 0.05, 3),
    [],
  );
  const winSkyGeo = useMemo(() => getPlaneGeometry(4.3, 2.22), []);
  const winCloudMainGeo = useMemo(() => getSphereGeometry(0.28, 14, 12), []);
  const winCloudSubGeo = useMemo(() => getSphereGeometry(0.22, 14, 12), []);
  const winCloudSmallGeo = useMemo(() => getSphereGeometry(0.2, 14, 12), []);
  const winMoonGeo = useMemo(() => getSphereGeometry(0.24, 16, 14), []);
  const winStar1Geo = useMemo(() => getOctahedronGeometry(0.06, 0), []);
  const winStar2Geo = useMemo(() => getOctahedronGeometry(0.05, 0), []);
  const winMullionVGeo = useMemo(() => getBoxGeometry(0.08, 2.26, 0.06), []);
  const winMullionHGeo = useMemo(() => getBoxGeometry(4.34, 0.08, 0.06), []);
  const curtainGeo = useMemo(
    () => getRoundedBoxGeometry(0.45, 2.48, 0.18, 0.12, 4),
    [],
  );
  const sillGeo = useMemo(
    () => getRoundedBoxGeometry(5.0, 0.14, 0.36, 0.04, 2),
    [],
  );
  const sillPotGeo = useMemo(
    () => getCylinderGeometry(0.13, 0.1, 0.24, 16),
    [],
  );
  const sillLeafMainGeo = useMemo(() => getSphereGeometry(0.15, 14, 12), []);
  const sillLeafSubGeo = useMemo(() => getSphereGeometry(0.095, 12, 10), []);
  const shaftGeo = useMemo(() => getBoxGeometry(3.5, 0.06, 4.2), []);

  const frameBigGeo = useMemo(
    () => getRoundedBoxGeometry(0.09, 1.32, 1.06, 0.03, 2),
    [],
  );
  const frameBigMatGeo = useMemo(() => getBoxGeometry(0.02, 1.02, 0.78), []);
  const frameBigInlayGeo = useMemo(() => getBoxGeometry(0.015, 0.42, 0.56), []);
  const frameSmallGeo = useMemo(
    () => getRoundedBoxGeometry(0.09, 0.98, 0.82, 0.03, 2),
    [],
  );
  const frameSmallMatGeo = useMemo(() => getBoxGeometry(0.02, 0.74, 0.58), []);
  const frameSunDotGeo = useMemo(() => getSphereGeometry(0.11, 10, 8), []);

  const clockRimGeo = useMemo(
    () => getCylinderGeometry(0.36, 0.36, 0.08, 24),
    [],
  );
  const clockBezelGeo = useMemo(
    () => getTorusGeometry(0.31, 0.024, 8, 24),
    [],
  );
  const clockFaceGeo = useMemo(
    () => getCylinderGeometry(0.28, 0.28, 0.02, 24),
    [],
  );
  const clockHourGeo = useMemo(() => getBoxGeometry(0.018, 0.14, 0.024), []);
  const clockMinGeo = useMemo(() => getBoxGeometry(0.018, 0.2, 0.02), []);
  const sconceMountGeo = useMemo(() => getBoxGeometry(0.14, 0.22, 0.14), []);
  const sconceShadeGeo = useMemo(
    () => getCylinderGeometry(0.12, 0.21, 0.24, 20),
    [],
  );

  const wallOffset = HALF_GRID + 0.52;
  const innerOffset = HALF_GRID + 0.33;

  // 护墙板竖梃与框线实例化矩阵（严格位于 ±6.26m 之外）
  const wainscotStiles = useMemo<InstanceTransform[]>(() => {
    const items: InstanceTransform[] = [];
    const coords = [-6.0, -4.0, -2.0, 0.0, 2.0, 4.0, 6.0];
    for (const c of coords) {
      items.push({ position: [c, 0.62, -6.292] });
      items.push({
        position: [-6.292, 0.62, c],
        rotation: [0, Math.PI / 2, 0],
      });
    }
    return items;
  }, []);

  const wainscotPanels = useMemo<InstanceTransform[]>(() => {
    const items: InstanceTransform[] = [];
    const centers = [-5.0, -3.0, -1.0, 1.0, 3.0, 5.0];
    for (const c of centers) {
      items.push({ position: [c, 0.62, -6.296] });
      items.push({
        position: [-6.296, 0.62, c],
        rotation: [0, Math.PI / 2, 0],
      });
    }
    return items;
  }, []);

  const brassCorners = useMemo<
    { sx: number; sz: number; x: number; z: number }[]
  >(
    () => [
      { sx: -1, sz: -1, x: -6.92, z: -6.92 },
      { sx: 1, sz: -1, x: 6.92, z: -6.92 },
      { sx: -1, sz: 1, x: -6.92, z: 6.92 },
      { sx: 1, sz: 1, x: 6.92, z: 6.92 },
    ],
    [],
  );

  return (
    <>
      <color attach="background" args={[palette.bg]} />
      <fog attach="fog" args={[palette.fog, 28, 60]} />
      <GradientSkyDome
        topColor={isNight ? palette.skyTop : palette.skyBottom}
        horizonColor={palette.bg}
        bottomColor={palette.fog}
      />

      <ambientLight intensity={palette.ambientIntensity} color={palette.ambientColor} />
      <hemisphereLight
        args={[palette.hemiSky, palette.hemiGround, palette.hemiIntensity]}
      />
      <directionalLight
        position={palette.sunPos}
        intensity={palette.sunIntensity}
        color={palette.sunColor}
        castShadow
        shadow-radius={3.8}
        shadow-mapSize-width={SHADOW_MAP_SIZE}
        shadow-mapSize-height={SHADOW_MAP_SIZE}
        shadow-camera-near={1}
        shadow-camera-far={42}
        shadow-camera-left={-11.5}
        shadow-camera-right={11.5}
        shadow-camera-top={11.5}
        shadow-camera-bottom={-11.5}
        shadow-bias={-0.00035}
        shadow-normalBias={0.025}
      />

      {/* 左墙奶油壁灯柔和暖光 */}
      <pointLight
        position={[-5.4, 2.8, 2.2]}
        intensity={palette.lampIntensity}
        distance={14}
        color="#ffca84"
      />
      {/* 窗外日光漫射补光 */}
      <pointLight
        position={[0.6, 2.8, -5.2]}
        intensity={isNight ? 1.4 : isSunset ? 3.5 : 2.3}
        distance={16}
        color={isSunset ? "#ffb078" : isNight ? "#83a2e6" : "#fff5db"}
      />
      {/* 露台暖光串灯补光 */}
      <pointLight
        position={[7.2, 1.4, 0.5]}
        intensity={isNight ? 4.8 : isSunset ? 2.4 : 0.6}
        distance={10}
        color="#ffd285"
      />

      {/* 可建造蜂蜜橡木地板顶面：严格对齐 y = 0，覆盖 12.7 × 12.7 */}
      <mesh
        position={[0, -0.05, 0]}
        geometry={floorGeo}
        material={floorMat}
        receiveShadow
        raycast={NO_RAYCAST}
      />

      {/* 微缩沙盘阶梯倒角底座 + 四角黄铜护角 */}
      <mesh
        position={[0, -0.04, 0]}
        geometry={plinthFilletGeo}
        material={plinthTrimMat}
        receiveShadow
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[0, -0.17, 0]}
        geometry={plinthMidGeo}
        material={plinthTrimMat}
        receiveShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={plinthMidGeo}
          thickness={2.6}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <mesh
        position={[0, -0.36, 0]}
        geometry={plinthBaseGeo}
        material={plinthMat}
        receiveShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={plinthBaseGeo}
          thickness={2.8}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>

      {/* 四角黄铜防撞护角帽 */}
      {brassCorners.map((c, idx) => (
        <group key={idx} position={[c.x, -0.35, c.z]}>
          <mesh
            position={[-c.sx * 0.17, 0, 0]}
            geometry={cornerArmXGeo}
            material={brassMat}
            raycast={NO_RAYCAST}
          >
            <ToyOutline
              geometry={cornerArmXGeo}
              thickness={1.8}
              color={TOY_OUTLINE_COLOR}
              angle={Math.PI}
            />
          </mesh>
          <mesh
            position={[0, 0, -c.sz * 0.17]}
            geometry={cornerArmZGeo}
            material={brassMat}
            raycast={NO_RAYCAST}
          >
            <ToyOutline
              geometry={cornerArmZGeo}
              thickness={1.8}
              color={TOY_OUTLINE_COLOR}
              angle={Math.PI}
            />
          </mesh>
          <mesh
            position={[-c.sx * 0.04, 0.135, -c.sz * 0.04]}
            geometry={cornerStudGeo}
            material={brassMat}
            raycast={NO_RAYCAST}
          />
        </group>
      ))}

      {/* 右侧延伸：阳光木露台（位于 x = 6.5 .. 8.85） */}
      <group position={[7.62, -0.18, 0.4]}>
        <mesh
          geometry={deckTopGeo}
          material={deckWoodMat}
          receiveShadow
          castShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={deckTopGeo}
            thickness={2.4}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[0, -0.16, 0]}
          geometry={deckBaseGeo}
          material={plinthMat}
          receiveShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={deckBaseGeo}
            thickness={2.4}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        {[-3.4, -1.1, 1.2, 3.4].map((rz, i) => (
          <group key={i} position={[0.96, 0.44, rz]}>
            <mesh
              geometry={railPostGeo}
              material={creamMat}
              castShadow
              raycast={NO_RAYCAST}
            >
              <ToyOutline
                geometry={railPostGeo}
                thickness={2}
                color={TOY_OUTLINE_COLOR}
                angle={Math.PI}
              />
            </mesh>
            {(i === 0 || i === 3) && (
              <>
                <mesh
                  position={[0, 0.85, 0]}
                  geometry={lightPoleGeo}
                  material={trimMat}
                  raycast={NO_RAYCAST}
                />
                <mesh
                  position={[-0.08, 1.38, 0]}
                  geometry={bulbGeo}
                  material={lampBulbMat}
                  raycast={NO_RAYCAST}
                >
                  <ToyOutline
                    geometry={bulbGeo}
                    thickness={1.8}
                    color={TOY_OUTLINE_COLOR}
                    angle={0}
                  />
                </mesh>
              </>
            )}
          </group>
        ))}
        <mesh
          position={[0.96, 0.76, 0]}
          geometry={railBarGeo}
          material={trimMat}
          castShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={railBarGeo}
            thickness={2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <group position={[0.32, 0.24, -2.5]}>
          <mesh
            geometry={porchPlanterGeo}
            material={potMat}
            castShadow
            raycast={NO_RAYCAST}
          >
            <ToyOutline
              geometry={porchPlanterGeo}
              thickness={2}
              color={TOY_OUTLINE_COLOR}
              angle={Math.PI}
            />
          </mesh>
          {[-0.3, 0, 0.3].map((oz, idx) => (
            <group key={idx} position={[0, 0.24, oz]}>
              <mesh
                geometry={porchBushGeo}
                material={plantLeafMat}
                raycast={NO_RAYCAST}
              >
                <ToyOutline
                  geometry={porchBushGeo}
                  thickness={1.8}
                  color={TOY_OUTLINE_COLOR}
                  angle={0}
                />
              </mesh>
              <mesh
                position={[0.06, 0.14, 0.04]}
                geometry={porchFlowerGeo}
                material={pinkFlowerMat}
                raycast={NO_RAYCAST}
              />
            </group>
          ))}
        </group>
      </group>

      {/* 前左侧入户台阶与玄关小脚垫 */}
      <group position={[-3.4, -0.2, 7.1]}>
        <mesh
          geometry={stepLowerGeo}
          material={stoneStepMat}
          receiveShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={stepLowerGeo}
            thickness={2.2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[0, 0.13, -0.1]}
          geometry={stepUpperGeo}
          material={stoneStepMat}
          receiveShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={stepUpperGeo}
            thickness={2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[0, 0.205, -0.1]}
          geometry={doormatGeo}
          material={doormatMat}
          receiveShadow
          raycast={NO_RAYCAST}
        />
      </group>

      {/* 沙盘正面装饰黄铜铭牌 */}
      <group position={[0.4, -0.29, 6.96]}>
        <mesh geometry={nameplateGeo} material={brassMat} raycast={NO_RAYCAST}>
          <ToyOutline
            geometry={nameplateGeo}
            thickness={2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[-0.92, 0, 0.04]}
          geometry={nameplateRivetGeo}
          material={trimMat}
          raycast={NO_RAYCAST}
        />
        <mesh
          position={[0.92, 0, 0.04]}
          geometry={nameplateRivetGeo}
          material={trimMat}
          raycast={NO_RAYCAST}
        />
      </group>

      {/* 后墙结构主体（内表面 -6.36，挂件锚定 -6.33） */}
      <mesh
        position={[0, 2.45, -wallOffset]}
        geometry={wallBackGeo}
        material={wallBackMat}
        receiveShadow
        castShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={wallBackGeo}
          thickness={2.6}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>

      {/* 左墙结构主体（内表面 -6.36，挂件锚定 -6.33） */}
      <mesh
        position={[-wallOffset, 2.45, 0]}
        geometry={wallLeftGeo}
        material={wallLeftMat}
        receiveShadow
        castShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={wallLeftGeo}
          thickness={2.6}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>

      {/* 上段双面条纹波点壁纸贴面（紧贴 -6.352，严禁遮挡 -6.33 墙面挂件） */}
      <mesh
        position={[0, 3.04, -6.352]}
        geometry={wallpaperPlaneGeo}
        material={wallpaperBackMat}
        receiveShadow
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[-6.352, 3.04, 0]}
        rotation={[0, Math.PI / 2, 0]}
        geometry={wallpaperPlaneGeo}
        material={wallpaperLeftMat}
        receiveShadow
        raycast={NO_RAYCAST}
      />

      {/* 墙角收边竖向角线 */}
      <mesh
        position={[-6.315, 2.5, -6.315]}
        geometry={cornerPilasterGeo}
        material={creamMat}
        receiveShadow
        raycast={NO_RAYCAST}
      />

      {/* 护墙板、踢脚线、竖框线与顶角冠线（全部保持在 ±6.26m 之外） */}
      <mesh
        position={[0, 0.62, -innerOffset]}
        geometry={wainscotBackGeo}
        material={wainscotMat}
        receiveShadow
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[-innerOffset, 0.62, 0]}
        geometry={wainscotLeftGeo}
        material={wainscotMat}
        receiveShadow
        raycast={NO_RAYCAST}
      />
      <StaticInstances
        geometry={stileGeo}
        material={wainscotFrameMat}
        instances={wainscotStiles}
        receiveShadow
      />
      <StaticInstances
        geometry={panelFrameGeo}
        material={wainscotPanelMat}
        instances={wainscotPanels}
        receiveShadow
      />
      <mesh
        position={[0, 1.14, -6.308]}
        geometry={chairRailBackGeo}
        material={trimMat}
        receiveShadow
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[-6.308, 1.14, 0]}
        geometry={chairRailLeftGeo}
        material={trimMat}
        receiveShadow
        raycast={NO_RAYCAST}
      />

      {/* 墙根踢脚线（y = 0.08，前缘 -6.262） */}
      <mesh
        position={[0, 0.08, -6.288]}
        geometry={baseboardBackGeo}
        material={creamMat}
        receiveShadow
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[-6.288, 0.08, 0]}
        geometry={baseboardLeftGeo}
        material={creamMat}
        receiveShadow
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[0, 0.165, -6.292]}
        geometry={shoeBeadBackGeo}
        material={trimMat}
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[-6.292, 0.165, 0]}
        geometry={shoeBeadLeftGeo}
        material={trimMat}
        raycast={NO_RAYCAST}
      />

      {/* 墙顶双阶冠线收边 */}
      <mesh
        position={[0, 4.9, -6.31]}
        geometry={crownStepBackGeo}
        material={creamMat}
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[-6.31, 4.9, 0]}
        geometry={crownStepLeftGeo}
        material={creamMat}
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[0, 5.01, -wallOffset]}
        geometry={crownCapBackGeo}
        material={trimMat}
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[-wallOffset, 5.01, 0]}
        geometry={crownCapLeftGeo}
        material={trimMat}
        raycast={NO_RAYCAST}
      />

      {/* 后墙故事感全景格窗 */}
      <group position={[0.7, 2.85, -innerOffset - 0.01]}>
        <mesh
          geometry={winFrameGeo}
          material={trimMat}
          castShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={winFrameGeo}
            thickness={2.2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[0, 0, 0.055]}
          geometry={winSkyGeo}
          material={skyMat}
          raycast={NO_RAYCAST}
        />

        {!isNight ? (
          <group position={[-0.85, 0.36, 0.09]}>
            <mesh
              geometry={winCloudMainGeo}
              material={cloudMat}
              raycast={NO_RAYCAST}
            />
            <mesh
              position={[0.28, -0.05, 0]}
              geometry={winCloudSubGeo}
              material={cloudMat}
              raycast={NO_RAYCAST}
            />
            <mesh
              position={[-0.26, -0.07, 0]}
              geometry={winCloudSmallGeo}
              material={cloudMat}
              raycast={NO_RAYCAST}
            />
          </group>
        ) : (
          <group position={[1.05, 0.5, 0.085]}>
            <mesh
              geometry={winMoonGeo}
              material={lampBulbMat}
              raycast={NO_RAYCAST}
            />
            <mesh
              position={[-0.85, -0.2, 0]}
              geometry={winStar1Geo}
              material={lampBulbMat}
              raycast={NO_RAYCAST}
            />
            <mesh
              position={[-1.7, 0.16, 0]}
              geometry={winStar2Geo}
              material={lampBulbMat}
              raycast={NO_RAYCAST}
            />
          </group>
        )}

        <mesh
          position={[0, 0, 0.1]}
          geometry={winMullionVGeo}
          material={trimMat}
          raycast={NO_RAYCAST}
        />
        <mesh
          position={[0, 0.12, 0.1]}
          geometry={winMullionHGeo}
          material={trimMat}
          raycast={NO_RAYCAST}
        />

        <mesh
          position={[-2.22, -0.04, 0.14]}
          geometry={curtainGeo}
          material={curtainMat}
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={curtainGeo}
            thickness={2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[2.22, -0.04, 0.14]}
          geometry={curtainGeo}
          material={curtainMat}
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={curtainGeo}
            thickness={2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>

        <mesh
          position={[0, -1.33, 0.14]}
          geometry={sillGeo}
          material={trimMat}
          castShadow
          receiveShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={sillGeo}
            thickness={2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <group position={[-1.55, -1.14, 0.16]}>
          <mesh geometry={sillPotGeo} material={potMat} raycast={NO_RAYCAST}>
            <ToyOutline
              geometry={sillPotGeo}
              thickness={2}
              color={TOY_OUTLINE_COLOR}
              angle={Math.PI}
            />
          </mesh>
          <mesh
            position={[0, 0.17, 0]}
            geometry={sillLeafMainGeo}
            material={plantLeafMat}
            raycast={NO_RAYCAST}
          >
            <ToyOutline
              geometry={sillLeafMainGeo}
              thickness={2}
              color={TOY_OUTLINE_COLOR}
              angle={0}
            />
          </mesh>
          <mesh
            position={[0.11, 0.14, 0.03]}
            geometry={sillLeafSubGeo}
            material={plantLeafMat}
            raycast={NO_RAYCAST}
          >
            <ToyOutline
              geometry={sillLeafSubGeo}
              thickness={1.8}
              color={TOY_OUTLINE_COLOR}
              angle={0}
            />
          </mesh>
        </group>

        <mesh
          position={[0.1, -1.18, 1.7]}
          rotation={[0.72, 0, -0.18]}
          geometry={shaftGeo}
          material={shaftMat}
          raycast={NO_RAYCAST}
        />
      </group>

      {/* 左墙插画画框组 */}
      <group position={[-innerOffset + 0.01, 2.75, -1.65]}>
        <mesh
          position={[0, 0.12, -0.72]}
          geometry={frameBigGeo}
          material={trimMat}
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={frameBigGeo}
            thickness={2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[0.045, 0.12, -0.72]}
          geometry={frameBigMatGeo}
          material={creamMat}
          raycast={NO_RAYCAST}
        />
        <mesh
          position={[0.056, 0.08, -0.72]}
          geometry={frameBigInlayGeo}
          material={frameSageMat}
          raycast={NO_RAYCAST}
        />

        <mesh
          position={[0, -0.08, 0.48]}
          geometry={frameSmallGeo}
          material={trimMat}
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={frameSmallGeo}
            thickness={2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[0.045, -0.08, 0.48]}
          geometry={frameSmallMatGeo}
          material={frameAmberMat}
          raycast={NO_RAYCAST}
        />
        <mesh
          position={[0.055, 0.04, 0.56]}
          geometry={frameSunDotGeo}
          material={creamMat}
          raycast={NO_RAYCAST}
        />
      </group>

      {/* 左墙挂钟与奶油壁灯 */}
      <group position={[-innerOffset + 0.03, 2.85, 2.1]}>
        <mesh
          rotation={[0, 0, Math.PI / 2]}
          geometry={clockRimGeo}
          material={trimMat}
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={clockRimGeo}
            thickness={2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[0.045, 0, 0]}
          rotation={[0, Math.PI / 2, 0]}
          geometry={clockBezelGeo}
          material={brassMat}
          raycast={NO_RAYCAST}
        />
        <mesh
          position={[0.045, 0, 0]}
          rotation={[0, 0, Math.PI / 2]}
          geometry={clockFaceGeo}
          material={clockFaceMat}
          raycast={NO_RAYCAST}
        />
        <mesh
          position={[0.06, 0.055, 0.02]}
          rotation={[0.45, 0, 0]}
          geometry={clockHourGeo}
          material={clockHandMat}
          raycast={NO_RAYCAST}
        />
        <mesh
          position={[0.062, 0.065, -0.045]}
          rotation={[-0.75, 0, 0]}
          geometry={clockMinGeo}
          material={clockHandMat}
          raycast={NO_RAYCAST}
        />
        <group position={[0.08, -0.15, 1.6]}>
          <mesh
            geometry={sconceMountGeo}
            material={brassMat}
            raycast={NO_RAYCAST}
          />
          <mesh
            position={[0.18, 0.12, 0]}
            geometry={sconceShadeGeo}
            material={lampBulbMat}
            raycast={NO_RAYCAST}
          >
            <ToyOutline
              geometry={sconceShadeGeo}
              thickness={2}
              color={TOY_OUTLINE_COLOR}
              angle={Math.PI}
            />
          </mesh>
        </group>
      </group>

      {/* 暖屋漂浮阳光微尘 */}
      <Sparkles
        count={28}
        scale={[11, 3.8, 11]}
        position={[0, 2.1, -0.4]}
        size={isNight ? 2.2 : 2.8}
        speed={0.22}
        opacity={isNight ? 0.38 : 0.56}
        color={isNight ? "#ffe59e" : "#fff7d6"}
      />
    </>
  );
});

const EARTH_CONTINENT_PATCHES: {
  dir: [number, number, number];
  r: number;
  h: number;
  cities?: boolean;
}[] = [
  { dir: [0.82, 0.36, 0.44], r: 1.05, h: 0.19, cities: true },
  { dir: [0.45, -0.25, 0.85], r: 0.9, h: 0.17, cities: true },
  { dir: [-0.72, 0.42, 0.55], r: 1.08, h: 0.19, cities: true },
  { dir: [-0.88, -0.2, -0.42], r: 0.96, h: 0.17, cities: true },
  { dir: [0.22, 0.18, -0.95], r: 1.0, h: 0.18, cities: true },
  { dir: [0.76, -0.48, -0.44], r: 0.76, h: 0.15 },
  { dir: [-0.25, -0.58, 0.77], r: 0.68, h: 0.14 },
];

/** 舱外 3D 自转地球 + 晨昏大气光环 + 夜航城市灯火与极光带 + 环绕月球（16:9 完整入画且不与顶拱硬切） */
const RotatingEarthCluster = memo(function RotatingEarthCluster({
  mood,
}: {
  mood: StageMood;
}) {
  const palette = STAGE_MOOD_META[mood].station;
  const earthRef = useRef<THREE.Group>(null);
  const cloudsRef = useRef<THREE.Group>(null);
  const moonPivotRef = useRef<THREE.Group>(null);
  const auroraRef = useRef<THREE.Mesh>(null);
  const isNight = mood === "night";
  const isSunset = mood === "sunset";

  const oceanMat = useMemo(
    () =>
      getToyToonMaterial(palette.earthOcean, {
        emissive: palette.earthOcean,
        emissiveIntensity: isNight ? 0.24 : 0.36,
      }),
    [palette.earthOcean, isNight],
  );
  const landMat = useMemo(
    () =>
      getToyToonMaterial(palette.earthLand, {
        emissive: palette.earthLand,
        emissiveIntensity: isNight ? 0.18 : 0.32,
      }),
    [palette.earthLand, isNight],
  );
  const polarIceMat = useMemo(
    () =>
      getToyToonMaterial(isSunset ? "#ffe6d4" : "#eef8ff", {
        emissive: isNight ? "#98d4f0" : "#ffffff",
        emissiveIntensity: isNight ? 0.25 : 0.38,
      }),
    [isSunset, isNight],
  );
  const cloudMat = useMemo(
    () =>
      getToyToonMaterial(isSunset ? "#ffc8a4" : isNight ? "#5d7ba6" : "#ffffff", {
        emissive: isSunset ? "#ff985e" : isNight ? "#334d73" : "#dff2ff",
        emissiveIntensity: isSunset ? 0.42 : 0.28,
      }),
    [isSunset, isNight],
  );
  const atmoMat = useMemo(
    () =>
      getCachedBasicMaterial(palette.earthAtmo, {
        transparent: true,
        opacity: isNight ? 0.24 : 0.3,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [palette.earthAtmo, isNight],
  );
  const terminatorBandMat = useMemo(
    () =>
      getCachedBasicMaterial(palette.earthTerminator, {
        transparent: true,
        opacity: isSunset ? 0.36 : 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    [palette.earthTerminator, isSunset],
  );
  const cityLightMat = useMemo(
    () =>
      getToyToonMaterial("#ffe680", {
        emissive: "#ffc43b",
        emissiveIntensity: 1.55,
      }),
    [],
  );
  const auroraMat = useMemo(
    () =>
      getCachedBasicMaterial("#60f5c4", {
        transparent: true,
        opacity: 0.56,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    [],
  );
  const moonMat = useMemo(
    () =>
      getToyToonMaterial("#efe7d6", {
        emissive: "#c9beab",
        emissiveIntensity: 0.26,
      }),
    [],
  );

  const globeRadius = 2.8;
  const globeGeo = useMemo(
    () => getSmoothSphereGeometry(globeRadius, 36, 28),
    [],
  );
  const northCapGeo = useMemo(
    () => getCylinderGeometry(0.86, 1.22, 0.3, 22),
    [],
  );
  const southCapGeo = useMemo(
    () => getCylinderGeometry(1.14, 0.78, 0.28, 22),
    [],
  );
  const cityGeo = useMemo(() => getSphereGeometry(0.052, 8, 6), []);
  const auroraGeo = useMemo(
    () => getSmoothTorusGeometry(1.32, 0.14, 10, 42),
    [],
  );
  const cloudMainGeo = useMemo(() => getSphereGeometry(0.25, 12, 10), []);
  const cloudSubGeo = useMemo(() => getSphereGeometry(0.17, 10, 8), []);
  const atmoGeo = useMemo(
    () => getSmoothSphereGeometry(globeRadius + 0.34, 32, 24),
    [],
  );
  const terminatorGeo = useMemo(
    () => getSmoothTorusGeometry(globeRadius + 0.38, 0.09, 12, 64),
    [],
  );
  const moonGeo = useMemo(() => getSphereGeometry(0.48, 18, 14), []);

  const normalizedPatches = useMemo(
    () =>
      EARTH_CONTINENT_PATCHES.map((p) => {
        const v = new THREE.Vector3(...p.dir).normalize();
        const quat = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          v,
        );
        const euler = new THREE.Euler().setFromQuaternion(quat);
        return {
          pos: [v.x * globeRadius, v.y * globeRadius, v.z * globeRadius] as [
            number,
            number,
            number,
          ],
          rot: [euler.x, euler.y, euler.z] as [number, number, number],
          r: p.r,
          h: p.h,
          cities: p.cities ?? false,
          mainGeo: getCylinderGeometry(p.r * 0.9, p.r, p.h, 16),
          subGeo: getCylinderGeometry(p.r * 0.5, p.r * 0.62, p.h * 0.8, 12),
        };
      }),
    [],
  );

  const cloudPositions = useMemo(
    () => [
      [1.1, 0.4, 0.7],
      [-0.8, 0.7, 0.9],
      [-0.5, -0.5, -1.1],
      [0.9, -0.4, -0.8],
      [0.1, 0.95, -0.35],
    ],
    [],
  );

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    if (earthRef.current) {
      earthRef.current.rotation.y += dt * 0.075;
    }
    if (cloudsRef.current) {
      cloudsRef.current.rotation.y += dt * 0.115;
    }
    if (moonPivotRef.current) {
      moonPivotRef.current.rotation.y += dt * 0.18;
    }
    if (auroraRef.current) {
      auroraRef.current.rotation.z = clock.elapsedTime * 0.35;
    }
  });

  return (
    <group position={[-16.4, -3.55, -14.8]} rotation={[0.22, 0, -0.26]}>
      {/* 旋转星球本体 */}
      <group ref={earthRef}>
        <mesh geometry={globeGeo} material={oceanMat} raycast={NO_RAYCAST}>
          <ToyOutline
            geometry={globeGeo}
            thickness={2.2}
            color={TOY_STATION_OUTLINE_COLOR}
            angle={0}
          />
        </mesh>

        {/* 北极与南极奶油冰盖 */}
        <mesh
          position={[0, globeRadius - 0.1, 0]}
          geometry={northCapGeo}
          material={polarIceMat}
          raycast={NO_RAYCAST}
        />
        <mesh
          position={[0, -(globeRadius - 0.1), 0]}
          geometry={southCapGeo}
          material={polarIceMat}
          raycast={NO_RAYCAST}
        />

        {/* 凹凸立体卡通大陆板块 + 夜间城市灯火点群 */}
        {normalizedPatches.map((patch, idx) => (
          <group key={idx} position={patch.pos} rotation={patch.rot}>
            <mesh
              geometry={patch.mainGeo}
              material={landMat}
              raycast={NO_RAYCAST}
            />
            <mesh
              position={[patch.r * 0.3, 0.04, 0.12]}
              geometry={patch.subGeo}
              material={landMat}
              raycast={NO_RAYCAST}
            />
            {isNight && patch.cities && (
              <group position={[0, patch.h * 0.56, 0]}>
                {[
                  [0.18, 0.1],
                  [-0.22, -0.14],
                  [0.04, 0.25],
                  [-0.26, 0.15],
                  [0.28, -0.18],
                ].map(([cx, cz], ci) => (
                  <mesh
                    key={ci}
                    position={[cx, 0, cz]}
                    geometry={cityGeo}
                    material={cityLightMat}
                    raycast={NO_RAYCAST}
                  />
                ))}
              </group>
            )}
          </group>
        ))}

        {/* 夜间极光光环 */}
        {isNight && (
          <mesh
            ref={auroraRef}
            position={[0, globeRadius - 0.38, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            geometry={auroraGeo}
            material={auroraMat}
            raycast={NO_RAYCAST}
          />
        )}
      </group>

      {/* 蓬松浮云层 */}
      <group ref={cloudsRef}>
        {cloudPositions.map(([dx, dy, dz], idx) => {
          const dir = new THREE.Vector3(dx, dy, dz).normalize();
          const alt = globeRadius + 0.3;
          return (
            <group
              key={idx}
              position={[dir.x * alt, dir.y * alt, dir.z * alt]}
            >
              <mesh
                geometry={cloudMainGeo}
                material={cloudMat}
                raycast={NO_RAYCAST}
              />
              <mesh
                position={[0.2, -0.04, 0.09]}
                geometry={cloudSubGeo}
                material={cloudMat}
                raycast={NO_RAYCAST}
              />
            </group>
          );
        })}
      </group>

      {/* 大气层光晕壳 + 晨昏线发光圈 */}
      <mesh geometry={atmoGeo} material={atmoMat} raycast={NO_RAYCAST} />
      <mesh
        rotation={[0.4, 0.65, 0.2]}
        geometry={terminatorGeo}
        material={terminatorBandMat}
        raycast={NO_RAYCAST}
      />

      {/* 环绕月球（倾角收敛确保完整落在全景窗内） */}
      <group ref={moonPivotRef} rotation={[0.24, 0.45, -0.32]}>
        <mesh
          position={[4.15, 0.15, 0]}
          geometry={moonGeo}
          material={moonMat}
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={moonGeo}
            thickness={2}
            color={TOY_STATION_OUTLINE_COLOR}
            angle={0}
          />
        </mesh>
      </group>
    </group>
  );
});

/** 舱外环绕巡航微缩轨道信标/小卫星 */
const OrbitingSatellite = memo(function OrbitingSatellite({
  ringMat,
  hullMat,
  solarMat,
  accentMat,
}: {
  ringMat: THREE.Material;
  hullMat: THREE.Material;
  solarMat: THREE.Material;
  accentMat: THREE.Material;
}) {
  const satRef = useRef<THREE.Group>(null);
  const bodyGeo = useMemo(() => getCylinderGeometry(0.2, 0.2, 0.44, 12), []);
  const wingGeo = useMemo(
    () => getRoundedBoxGeometry(0.72, 0.03, 0.26, 0.01, 2),
    [],
  );
  const dishGeo = useMemo(() => getConeGeometry(0.16, 0.14, 10), []);
  const beaconGeo = useMemo(() => getSphereGeometry(0.08, 10, 8), []);

  useFrame(({ clock }) => {
    if (!satRef.current) return;
    const t = clock.elapsedTime * 0.22;
    const theta = Math.PI * 1.03 + Math.sin(t) * 0.22;
    const r = 12.4;
    satRef.current.position.set(
      Math.sin(theta) * r,
      2.55 + Math.sin(t * 2.1) * 0.24,
      Math.cos(theta) * r,
    );
    satRef.current.rotation.set(0.15, theta + Math.PI * 0.5, 0.08);
  });

  return (
    <group ref={satRef} position={[-1.1, 2.55, -12.35]}>
      <mesh
        rotation={[0, 0, Math.PI / 2]}
        geometry={bodyGeo}
        material={hullMat}
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={bodyGeo}
          thickness={1.8}
          color={TOY_STATION_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <mesh
        position={[0, 0, 0.48]}
        rotation={[0.25, 0, 0]}
        geometry={wingGeo}
        material={solarMat}
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={wingGeo}
          thickness={1.6}
          color={TOY_STATION_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <mesh
        position={[0, 0, -0.48]}
        rotation={[-0.25, 0, 0]}
        geometry={wingGeo}
        material={solarMat}
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={wingGeo}
          thickness={1.6}
          color={TOY_STATION_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <mesh
        position={[0, 0.24, 0]}
        rotation={[Math.PI, 0, 0]}
        geometry={dishGeo}
        material={accentMat}
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[0.26, 0, 0]}
        geometry={beaconGeo}
        material={ringMat}
        raycast={NO_RAYCAST}
      />
    </group>
  );
});

/** 空间站场景：12×12 陶瓷合金甲板 + 分段发光甲板灯带 + 装甲肋条与铆钉 + 舱外全景自转地球与微缩卫星 */
const StationStage = memo(function StationStage({ mood }: { mood: StageMood }) {
  const palette = STAGE_MOOD_META[mood].station;
  const deckTex = useMemo(() => getStationDeckTexture(), []);

  const deckMat = useMemo(
    () => getToyToonMaterial("#b6c6d4", { map: deckTex, gradient: "4" }),
    [deckTex],
  );
  const hullDarkMat = useMemo(() => getToyToonMaterial("#384754"), []);
  const hullMidMat = useMemo(() => getToyToonMaterial("#536574"), []);
  const hullLightMat = useMemo(() => getToyToonMaterial("#9db1c0"), []);
  const brassAccentMat = useMemo(() => getToyToonMaterial("#d6b26e"), []);
  const solarMat = useMemo(() => getToyToonMaterial("#2d5a8a"), []);
  const wallShellMat = useMemo(
    () =>
      getToyToonMaterial("#3f4f5e", {
        side: THREE.BackSide,
      }),
    [],
  );
  const neonRingMat = useMemo(
    () =>
      getToyToonMaterial(palette.ringColor, {
        emissive: palette.ringEmissive,
        emissiveIntensity: palette.ringIntensity,
      }),
    [palette.ringColor, palette.ringEmissive, palette.ringIntensity],
  );
  const holoMat = useMemo(
    () =>
      getToyToonMaterial("#8fe4f5", {
        emissive: "#4ac2e0",
        emissiveIntensity: 0.72,
        transparent: true,
        opacity: 0.85,
      }),
    [],
  );
  const glassMat = useMemo(
    () =>
      getCachedBasicMaterial(palette.earthAtmo, {
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
      }),
    [palette.earthAtmo],
  );
  const nebulaPrimaryMat = useMemo(
    () =>
      getCachedBasicMaterial(palette.nebulaPrimary, {
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
      }),
    [palette.nebulaPrimary],
  );
  const nebulaSecondaryMat = useMemo(
    () =>
      getCachedBasicMaterial(palette.nebulaSecondary, {
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
      }),
    [palette.nebulaSecondary],
  );

  // 缓存几何体
  const mainDeckGeo = useMemo(
    () => getArcCylinderGeometry(8.9, 8.9, 0.08, 64, 1, false),
    [],
  );
  const hullMidGeo = useMemo(
    () => getArcCylinderGeometry(9.35, 9.45, 0.22, 64, 1, false),
    [],
  );
  const hullDarkGeo = useMemo(
    () => getArcCylinderGeometry(9.55, 9.2, 0.22, 64, 1, false),
    [],
  );
  const lowerTrimRingGeo = useMemo(
    () => getSmoothTorusGeometry(9.38, 0.045, 10, 72),
    [],
  );
  const stripGeo = useMemo(
    () => getRoundedBoxGeometry(1.15, 0.045, 0.085, 0.018, 2),
    [],
  );
  const ribGeo = useMemo(
    () => getRoundedBoxGeometry(0.24, 0.38, 0.14, 0.03, 2),
    [],
  );
  const rivetGeo = useMemo(() => getCylinderGeometry(0.055, 0.055, 0.024, 10), []);

  const wingArmGeo = useMemo(
    () => getRoundedBoxGeometry(2.8, 0.24, 1.3, 0.05, 2),
    [],
  );
  const solarPanelGeo = useMemo(
    () => getRoundedBoxGeometry(2.2, 0.08, 3.8, 0.03, 2),
    [],
  );
  const wingBeaconGeo = useMemo(() => getSphereGeometry(0.14, 12, 10), []);
  const pierGeo = useMemo(
    () => getRoundedBoxGeometry(3.4, 0.22, 2.2, 0.07, 3),
    [],
  );
  const pierLightGeo = useMemo(() => getBoxGeometry(2.9, 0.05, 0.08), []);

  const wallArcGeo = useMemo(
    () =>
      getArcCylinderGeometry(
        9.52,
        9.52,
        1.35,
        56,
        1,
        true,
        Math.PI * 0.72,
        Math.PI * 0.98,
      ),
    [],
  );
  const sillRingGeo = useMemo(
    () => getSmoothTorusGeometry(9.48, 0.085, 12, 64, Math.PI * 0.98),
    [],
  );
  const sillGlowRingGeo = useMemo(
    () => getSmoothTorusGeometry(9.38, 0.028, 8, 64, Math.PI * 0.94),
    [],
  );
  const glassArcGeo = useMemo(
    () =>
      getArcCylinderGeometry(
        9.48,
        9.48,
        3.46,
        48,
        1,
        true,
        Math.PI * 0.75,
        Math.PI * 0.9,
      ),
    [],
  );
  const topArchRingGeo = useMemo(
    () => getSmoothTorusGeometry(9.46, 0.08, 12, 64, Math.PI * 0.94),
    [],
  );
  const pillarGeo = useMemo(
    () => getRoundedBoxGeometry(0.28, 4.85, 0.36, 0.06, 3),
    [],
  );
  const pillarLightGeo = useMemo(() => getBoxGeometry(0.08, 4.25, 0.04), []);
  const holoFrameGeo = useMemo(
    () => getRoundedBoxGeometry(1.95, 1.2, 0.15, 0.05, 3),
    [],
  );
  const holoStanchionGeo = useMemo(
    () => getRoundedBoxGeometry(0.26, 1.55, 0.18, 0.04, 2),
    [],
  );
  const holoScreenGeo = useMemo(() => getPlaneGeometry(1.65, 0.92), []);
  const holoOrbGeo = useMemo(() => getSphereGeometry(0.19, 14, 12), []);
  const holoOrbitGeo = useMemo(() => getTorusGeometry(0.24, 0.026, 8, 28), []);
  const nebulaSphereGeo = useMemo(() => getSmoothSphereGeometry(18, 20, 16), []);

  // 周边分段灯带、外装甲肋条与甲板铆钉实例化矩阵
  const { deckStrips, hullRibs, deckRivets } = useMemo(() => {
    const strips: InstanceTransform[] = [];
    const ribs: InstanceTransform[] = [];
    const rivets: InstanceTransform[] = [];
    const count = 24;
    for (let i = 0; i < count; i += 1) {
      const theta = (i / count) * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = Math.cos(theta);
      strips.push({
        position: [sin * 8.8, 0.015, cos * 8.8],
        rotation: [0, theta, 0],
      });
      ribs.push({
        position: [sin * 9.42, -0.22, cos * 9.42],
        rotation: [0, theta, 0],
      });
      rivets.push({
        position: [sin * 8.62, 0.008, cos * 8.62],
      });
    }
    return { deckStrips: strips, hullRibs: ribs, deckRivets: rivets };
  }, []);

  return (
    <>
      <color attach="background" args={[palette.bg]} />
      <fog attach="fog" args={[palette.fog, 68, 130]} />
      <Stars
        radius={76}
        depth={30}
        count={550}
        factor={2.8}
        saturation={0.28}
        fade
        speed={0.22}
      />

      {/* 远景星云氛围光团（随昼/昏/夜色板变化） */}
      <mesh
        position={[-28, 3, -46]}
        scale={[1.45, 0.85, 0.6]}
        geometry={nebulaSphereGeo}
        material={nebulaPrimaryMat}
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[14, 5, -52]}
        scale={[1.3, 0.75, 0.6]}
        geometry={nebulaSphereGeo}
        material={nebulaSecondaryMat}
        raycast={NO_RAYCAST}
      />

      {/* 舱内恒定轨道主照明（不随昼夜变暗） */}
      <ambientLight intensity={palette.ambientIntensity} color={palette.ambientColor} />
      <hemisphereLight
        args={[palette.hemiSky, palette.hemiGround, palette.hemiIntensity]}
      />
      <directionalLight
        position={palette.sunPos}
        intensity={palette.sunIntensity}
        color={palette.sunColor}
        castShadow
        shadow-radius={3.8}
        shadow-mapSize-width={SHADOW_MAP_SIZE}
        shadow-mapSize-height={SHADOW_MAP_SIZE}
        shadow-camera-near={1}
        shadow-camera-far={42}
        shadow-camera-left={-11.5}
        shadow-camera-right={11.5}
        shadow-camera-top={11.5}
        shadow-camera-bottom={-11.5}
        shadow-bias={-0.00035}
        shadow-normalBias={0.025}
      />
      {/* 地球反照光透射进全景舷窗：随地球时间切色 */}
      <pointLight
        position={[-2.2, 3.6, -7.2]}
        intensity={palette.earthAlbedoIntensity}
        distance={20}
        color={palette.earthAlbedo}
      />

      {/* 舱外背景：3D 自转地球与环绕月球 + 巡航小卫星 */}
      <RotatingEarthCluster mood={mood} />
      <OrbitingSatellite
        ringMat={neonRingMat}
        hullMat={hullLightMat}
        solarMat={solarMat}
        accentMat={brassAccentMat}
      />

      {/* 空间站 12×12 可建造主甲板（顶面严格落在 y = 0） */}
      <mesh
        position={[0, -0.04, 0]}
        geometry={mainDeckGeo}
        material={deckMat}
        receiveShadow
        raycast={NO_RAYCAST}
      />

      {/* 双层装甲沙盘底盘 + 外缘装甲肋条与铆钉 */}
      <mesh
        position={[0, -0.17, 0]}
        geometry={hullMidGeo}
        material={hullMidMat}
        receiveShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={hullMidGeo}
          thickness={2.6}
          color={TOY_STATION_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <mesh
        position={[0, -0.35, 0]}
        geometry={hullDarkGeo}
        material={hullDarkMat}
        receiveShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={hullDarkGeo}
          thickness={2.8}
          color={TOY_STATION_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <mesh
        position={[0, -0.16, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        geometry={lowerTrimRingGeo}
        material={hullLightMat}
        raycast={NO_RAYCAST}
      />

      {/* 分段发光甲板灯带 + 装甲肋条 + 周边铆钉（3 个 InstancedMesh） */}
      <StaticInstances
        geometry={stripGeo}
        material={neonRingMat}
        instances={deckStrips}
      />
      <StaticInstances
        geometry={ribGeo}
        material={hullLightMat}
        instances={hullRibs}
      />
      <StaticInstances
        geometry={rivetGeo}
        material={hullLightMat}
        instances={deckRivets}
      />

      {/* 非对称拓展结构 1：左右两翼太阳能帆板与停靠桁架 */}
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * 10.6, -0.18, -0.6]}
          rotation={[0, side * -0.15, 0]}
        >
          <mesh geometry={wingArmGeo} material={hullMidMat} raycast={NO_RAYCAST}>
            <ToyOutline
              geometry={wingArmGeo}
              thickness={2.2}
              color={TOY_STATION_OUTLINE_COLOR}
              angle={Math.PI}
            />
          </mesh>
          <mesh
            position={[side * 0.55, 0.14, 0]}
            rotation={[0.28, 0, 0]}
            geometry={solarPanelGeo}
            material={solarMat}
            raycast={NO_RAYCAST}
          >
            <ToyOutline
              geometry={solarPanelGeo}
              thickness={2}
              color={TOY_STATION_OUTLINE_COLOR}
              angle={Math.PI}
            />
          </mesh>
          <mesh
            position={[side * 1.3, 0.24, 0]}
            geometry={wingBeaconGeo}
            material={neonRingMat}
            raycast={NO_RAYCAST}
          />
        </group>
      ))}

      {/* 非对称拓展结构 2：右前侧降格观星悬臂栈桥 */}
      <group position={[6.1, -0.22, 7.2]} rotation={[0, Math.PI / 4.2, 0]}>
        <mesh
          geometry={pierGeo}
          material={hullLightMat}
          receiveShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={pierGeo}
            thickness={2.4}
            color={TOY_STATION_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[0, 0.13, 0.9]}
          geometry={pierLightGeo}
          material={neonRingMat}
          raycast={NO_RAYCAST}
        />
      </group>

      {/* 通透低矮星港护墙弧段 + 全景观测玻璃拱（1.35m 低窗台 + 4.85m 高拱，地球视野完全通透） */}
      <mesh
        position={[0, 0.675, 0]}
        geometry={wallArcGeo}
        material={wallShellMat}
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[0, 1.35, 0]}
        rotation={[Math.PI / 2, 0, Math.PI * 0.8]}
        geometry={sillRingGeo}
        material={hullLightMat}
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={sillRingGeo}
          thickness={2.2}
          color={TOY_STATION_OUTLINE_COLOR}
          angle={0}
        />
      </mesh>
      <mesh
        position={[0, 1.4, 0]}
        rotation={[Math.PI / 2, 0, Math.PI * 0.78]}
        geometry={sillGlowRingGeo}
        material={neonRingMat}
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[0, 3.1, 0]}
        geometry={glassArcGeo}
        material={glassMat}
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[0, 4.85, 0]}
        rotation={[Math.PI / 2, 0, Math.PI * 0.8]}
        geometry={topArchRingGeo}
        material={hullLightMat}
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={topArchRingGeo}
          thickness={2}
          color={TOY_STATION_OUTLINE_COLOR}
          angle={0}
        />
      </mesh>

      {/* 舱壁支撑肋柱 */}
      {[Math.PI * 0.82, Math.PI * 1.14, Math.PI * 1.48].map((theta, idx) => {
        const rx = Math.sin(theta) * 9.2;
        const rz = Math.cos(theta) * 9.2;
        return (
          <group key={idx} position={[rx, 2.425, rz]} rotation={[0, theta, 0]}>
            <mesh
              geometry={pillarGeo}
              material={hullLightMat}
              raycast={NO_RAYCAST}
            >
              <ToyOutline
                geometry={pillarGeo}
                thickness={2.2}
                color={TOY_STATION_OUTLINE_COLOR}
                angle={Math.PI}
              />
            </mesh>
            <mesh
              position={[0, 0, -0.19]}
              geometry={pillarLightGeo}
              material={neonRingMat}
              raycast={NO_RAYCAST}
            />
          </group>
        );
      })}

      {/* 左侧全息星图终端（含落地控制台立柱，稳固衔接低窗台） */}
      <group position={[-8.95, 1.95, 0.9]} rotation={[0, Math.PI / 2 + 0.1, 0]}>
        <mesh
          position={[0, -1.18, -0.02]}
          geometry={holoStanchionGeo}
          material={hullMidMat}
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={holoStanchionGeo}
            thickness={1.8}
            color={TOY_STATION_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          geometry={holoFrameGeo}
          material={hullDarkMat}
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={holoFrameGeo}
            thickness={2}
            color={TOY_STATION_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[0, 0, 0.088]}
          geometry={holoScreenGeo}
          material={holoMat}
          raycast={NO_RAYCAST}
        />
        <mesh
          position={[-0.38, 0.05, 0.15]}
          geometry={holoOrbGeo}
          material={neonRingMat}
          raycast={NO_RAYCAST}
        />
        <mesh
          position={[0.38, -0.05, 0.15]}
          rotation={[0.5, 0.2, 0]}
          geometry={holoOrbitGeo}
          material={neonRingMat}
          raycast={NO_RAYCAST}
        />
      </group>

      {/* 零重力微粒 */}
      <Sparkles
        count={34}
        scale={[12.5, 4.0, 12.5]}
        position={[0, 2.0, 0]}
        size={2.6}
        speed={0.28}
        opacity={0.55}
        color={palette.ringColor}
      />
    </>
  );
});

/** 溪流动态水波 */
const BrookRippleFX = memo(function BrookRippleFX() {
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const rippleMat = useMemo(
    () =>
      getToyToonMaterial("#e9fcff", {
        emissive: "#a5f0ff",
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.7,
      }),
    [],
  );
  const ring1Geo = useMemo(() => getTorusGeometry(0.24, 0.015, 8, 24), []);
  const ring2Geo = useMemo(() => getTorusGeometry(0.2, 0.014, 8, 24), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ring1Ref.current) {
      const p = (t * 0.4) % 1;
      ring1Ref.current.scale.setScalar(0.55 + p * 1.0);
    }
    if (ring2Ref.current) {
      const p = (t * 0.4 + 0.5) % 1;
      ring2Ref.current.scale.setScalar(0.5 + p * 0.95);
    }
  });

  return (
    <group>
      <mesh
        ref={ring1Ref}
        position={[0.6, -0.11, 7.2]}
        rotation={[Math.PI / 2, 0, 0]}
        geometry={ring1Geo}
        material={rippleMat}
        raycast={NO_RAYCAST}
      />
      <mesh
        ref={ring2Ref}
        position={[4.6, -0.11, 7.15]}
        rotation={[Math.PI / 2, 0, 0]}
        geometry={ring2Geo}
        material={rippleMat}
        raycast={NO_RAYCAST}
      />
    </group>
  );
});

/** 树冠团簇：蓬松圆顶树（可带小花点缀） */
const RoundCanopyTree = memo(function RoundCanopyTree({
  position,
  scale = 1,
  trunkMat,
  canopyMainMat,
  canopyAltMat,
  canopySubMat,
  blossomMat,
}: {
  position: [number, number, number];
  scale?: number;
  trunkMat: THREE.Material;
  canopyMainMat: THREE.Material;
  canopyAltMat: THREE.Material;
  canopySubMat: THREE.Material;
  blossomMat?: THREE.Material;
}) {
  const trunkGeo = useMemo(
    () => getCylinderGeometry(0.17, 0.25, 1.38, 12),
    [],
  );
  const crownMainGeo = useMemo(() => getSphereGeometry(0.88, 16, 12), []);
  const crownRightGeo = useMemo(() => getSphereGeometry(0.58, 14, 10), []);
  const crownLeftGeo = useMemo(() => getSphereGeometry(0.52, 14, 10), []);
  const blossomGeo = useMemo(() => getSphereGeometry(0.075, 8, 6), []);

  return (
    <group position={position} scale={scale}>
      <mesh
        position={[0, 0.69, 0]}
        geometry={trunkGeo}
        material={trunkMat}
        castShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={trunkGeo}
          thickness={2.2}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <mesh
        position={[0, 1.66, 0]}
        geometry={crownMainGeo}
        material={canopyMainMat}
        castShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={crownMainGeo}
          thickness={2.3}
          color={TOY_OUTLINE_COLOR}
          angle={0}
        />
      </mesh>
      <mesh
        position={[0.5, 1.4, 0.3]}
        geometry={crownRightGeo}
        material={canopyAltMat}
        castShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={crownRightGeo}
          thickness={2.0}
          color={TOY_OUTLINE_COLOR}
          angle={0}
        />
      </mesh>
      <mesh
        position={[-0.44, 1.46, 0.26]}
        geometry={crownLeftGeo}
        material={canopySubMat}
        castShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={crownLeftGeo}
          thickness={2.0}
          color={TOY_OUTLINE_COLOR}
          angle={0}
        />
      </mesh>
      {blossomMat && (
        <>
          <mesh
            position={[0.28, 1.72, 0.7]}
            geometry={blossomGeo}
            material={blossomMat}
            raycast={NO_RAYCAST}
          />
          <mesh
            position={[-0.24, 1.88, 0.56]}
            geometry={blossomGeo}
            material={blossomMat}
            raycast={NO_RAYCAST}
          />
        </>
      )}
    </group>
  );
});

/** 树冠团簇：多层塔松树 */
const PineConiferTree = memo(function PineConiferTree({
  position,
  scale = 1,
  trunkMat,
  pineMat,
  pineTipMat,
}: {
  position: [number, number, number];
  scale?: number;
  trunkMat: THREE.Material;
  pineMat: THREE.Material;
  pineTipMat: THREE.Material;
}) {
  const trunkGeo = useMemo(() => getCylinderGeometry(0.14, 0.2, 0.86, 10), []);
  const tier1Geo = useMemo(() => getConeGeometry(0.8, 1.15, 8), []);
  const tier2Geo = useMemo(() => getConeGeometry(0.62, 0.96, 8), []);
  const tier3Geo = useMemo(() => getConeGeometry(0.42, 0.78, 8), []);

  return (
    <group position={position} scale={scale}>
      <mesh
        position={[0, 0.43, 0]}
        geometry={trunkGeo}
        material={trunkMat}
        castShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={trunkGeo}
          thickness={2}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <mesh
        position={[0, 1.15, 0]}
        geometry={tier1Geo}
        material={pineMat}
        castShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={tier1Geo}
          thickness={2.1}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <mesh
        position={[0, 1.72, 0]}
        rotation={[0, 0.4, 0]}
        geometry={tier2Geo}
        material={pineTipMat}
        castShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={tier2Geo}
          thickness={2.0}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <mesh
        position={[0, 2.24, 0]}
        rotation={[0, 0.8, 0]}
        geometry={tier3Geo}
        material={pineTipMat}
        castShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={tier3Geo}
          thickness={1.9}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
    </group>
  );
});

/** 青青草地：12×12 有机渐变草坪 + 泥土双层断面与荷叶边草裙 + 前侧溪流木桥 + 分层绘本风远山树林花丘 */
const GrasslandStage = memo(function GrasslandStage({
  mood,
}: {
  mood: StageMood;
}) {
  const palette = STAGE_MOOD_META[mood].grassland;
  const grassTex = useMemo(() => getGrasslandFloorTexture(), []);
  const isNight = mood === "night";
  const isSunset = mood === "sunset";

  const grassMat = useMemo(
    () => getToyToonMaterial(palette.grassColor, { map: grassTex, gradient: "4" }),
    [palette.grassColor, grassTex],
  );
  const grassAltMat = useMemo(
    () => getToyToonMaterial(palette.grassAltColor, { gradient: "4" }),
    [palette.grassAltColor],
  );
  const turfLipMat = useMemo(
    () => getToyToonMaterial(palette.grassColor, { gradient: "4" }),
    [palette.grassColor],
  );
  const soilMat = useMemo(
    () => getToyToonMaterial(palette.soilColor),
    [palette.soilColor],
  );
  const subSoilMat = useMemo(
    () =>
      getToyToonMaterial(
        isNight ? "#563b2d" : isSunset ? "#7a5139" : "#845b3e",
      ),
    [isNight, isSunset],
  );
  const waterMat = useMemo(
    () =>
      getToyToonMaterial("#7ed2e2", {
        emissive: "#57b7cc",
        emissiveIntensity: 0.16,
      }),
    [],
  );
  const plinthWoodMat = useMemo(() => getToyToonMaterial("#6b4c35"), []);
  const trunkMat = useMemo(() => getToyToonMaterial("#8c6244"), []);
  const bridgeWoodMat = useMemo(() => getToyToonMaterial("#d6a575"), []);
  const brassMat = useMemo(() => getToyToonMaterial("#e5b55c"), []);
  const hillBackMat = useMemo(
    () =>
      getToyToonMaterial(
        isNight ? "#3b564e" : isSunset ? "#989d6b" : "#9ec68b",
      ),
    [isNight, isSunset],
  );
  const hillFarMat = useMemo(
    () =>
      getToyToonMaterial(
        isNight ? "#2e4452" : isSunset ? "#ab9c96" : "#b4d4c6",
      ),
    [isNight, isSunset],
  );
  const cloudMat = useMemo(
    () =>
      getToyToonMaterial(isSunset ? "#ffd9be" : "#ffffff", {
        emissive: isSunset ? "#ffb088" : "#ffffff",
        emissiveIntensity: 0.22,
      }),
    [isSunset],
  );
  const flowerMat = useMemo(
    () =>
      getToyToonMaterial(palette.accentColor, {
        emissive: palette.accentColor,
        emissiveIntensity: isNight ? 0.45 : 0.12,
      }),
    [palette.accentColor, isNight],
  );
  const pinkFlowerMat = useMemo(() => getToyToonMaterial("#f49da8"), []);
  const sakuraMainMat = useMemo(
    () => getToyToonMaterial(isNight ? "#a86d7b" : "#f7b7c2"),
    [isNight],
  );
  const sakuraLightMat = useMemo(
    () => getToyToonMaterial(isNight ? "#bd8391" : "#fcd2d9"),
    [isNight],
  );
  const pineMat = useMemo(
    () => getToyToonMaterial(isNight ? "#3f694b" : "#4d8558"),
    [isNight],
  );
  const pineTipMat = useMemo(
    () => getToyToonMaterial(isNight ? "#4d7c58" : "#5e9a66"),
    [isNight],
  );
  const leafMat = useMemo(
    () => getToyToonMaterial(isNight ? "#4f7c51" : "#659c5b"),
    [isNight],
  );
  const pebbleMat = useMemo(() => getToyToonMaterial("#b8b09d"), []);
  const steppingStoneMat = useMemo(() => getToyToonMaterial("#c7c0ad"), []);
  const lanternGlowMat = useMemo(
    () =>
      getToyToonMaterial("#fff0bf", {
        emissive: "#ffb347",
        emissiveIntensity: isNight ? 1.5 : isSunset ? 0.9 : 0.18,
      }),
    [isNight, isSunset],
  );

  // 缓存几何体
  const floorGeo = useMemo(() => getBoxGeometry(12.72, 0.1, 12.72), []);
  const turfLipGeo = useMemo(
    () => getRoundedBoxGeometry(13.1, 0.12, 13.1, 0.05, 3),
    [],
  );
  const scallopGeo = useMemo(() => getSphereGeometry(0.16, 10, 8), []);
  const upperSoilGeo = useMemo(
    () => getRoundedBoxGeometry(13.24, 0.14, 13.24, 0.055, 3),
    [],
  );
  const lowerSoilGeo = useMemo(
    () => getRoundedBoxGeometry(13.42, 0.14, 13.42, 0.06, 3),
    [],
  );
  const plinthGeo = useMemo(
    () => getRoundedBoxGeometry(13.88, 0.24, 13.88, 0.095, 4),
    [],
  );
  const nameplateGeo = useMemo(
    () => getRoundedBoxGeometry(2.1, 0.15, 0.08, 0.025, 3),
    [],
  );

  const brookWaterGeo = useMemo(
    () => getRoundedBoxGeometry(9.2, 0.2, 1.55, 0.07, 2),
    [],
  );
  const brookBedGeo = useMemo(
    () => getRoundedBoxGeometry(9.5, 0.18, 1.82, 0.08, 2),
    [],
  );
  const pebbleGeo = useMemo(() => getDodecahedronGeometry(0.16, 0), []);
  const bridgeDeckGeo = useMemo(
    () => getRoundedBoxGeometry(1.35, 0.14, 1.65, 0.04, 2),
    [],
  );
  const bridgeRailGeo = useMemo(
    () => getRoundedBoxGeometry(0.09, 0.36, 1.58, 0.02, 2),
    [],
  );
  const landingPadTopGeo = useMemo(
    () => getRoundedBoxGeometry(2.5, 0.16, 1.1, 0.07, 2),
    [],
  );
  const landingPadBaseGeo = useMemo(
    () => getRoundedBoxGeometry(2.7, 0.18, 1.28, 0.08, 2),
    [],
  );

  const pastureTopGeo = useMemo(
    () => getRoundedBoxGeometry(1.55, 0.36, 6.4, 0.1, 3),
    [],
  );
  const pastureSoilGeo = useMemo(
    () => getRoundedBoxGeometry(1.72, 0.36, 6.65, 0.1, 3),
    [],
  );
  const backLedgeTopGeo = useMemo(
    () => getRoundedBoxGeometry(12.2, 0.28, 2.2, 0.12, 3),
    [],
  );
  const backLedgeSoilGeo = useMemo(
    () => getRoundedBoxGeometry(12.45, 0.3, 2.4, 0.12, 3),
    [],
  );
  const rightGroveTopGeo = useMemo(
    () => getRoundedBoxGeometry(1.75, 0.3, 5.2, 0.1, 3),
    [],
  );
  const rightGroveSoilGeo = useMemo(
    () => getRoundedBoxGeometry(1.92, 0.32, 5.4, 0.1, 3),
    [],
  );

  const signPostGeo = useMemo(
    () => getCylinderGeometry(0.07, 0.085, 1.48, 10),
    [],
  );
  const signBoardGeo = useMemo(
    () => getRoundedBoxGeometry(0.12, 0.24, 0.64, 0.03, 2),
    [],
  );
  const signArmGeo = useMemo(
    () => getRoundedBoxGeometry(0.3, 0.06, 0.06, 0.015, 2),
    [],
  );
  const lanternGeo = useMemo(
    () => getCylinderGeometry(0.095, 0.115, 0.19, 12),
    [],
  );

  const hillSphereGeo = useMemo(() => getSmoothSphereGeometry(2.0, 24, 16), []);
  const cloudMainGeo = useMemo(() => getSphereGeometry(0.64, 14, 10), []);
  const cloudMidGeo = useMemo(() => getSphereGeometry(0.46, 14, 10), []);
  const cloudSmallGeo = useMemo(() => getSphereGeometry(0.4, 12, 10), []);
  const nightMoonGeo = useMemo(() => getSphereGeometry(0.68, 18, 14), []);

  const bushGeo = useMemo(() => getSphereGeometry(0.32, 12, 10), []);
  const tuftConeGeo = useMemo(() => getConeGeometry(0.11, 0.26, 6), []);
  const flowerSphereGeo = useMemo(() => getSphereGeometry(0.06, 8, 6), []);
  const steppingStoneGeo = useMemo(
    () => getCylinderGeometry(0.24, 0.28, 0.07, 10),
    [],
  );

  // 实例化数据：四边荷叶边草裙、外围灌木丛、草簇、野花、苔藓踏步石
  const {
    scallops,
    bushes,
    tufts,
    yellowFlowers,
    pinkFlowers,
    steppingStones,
  } = useMemo(() => {
    const sc: InstanceTransform[] = [];
    const positions = [-5.5, -4.4, -3.3, -2.2, -1.1, 0, 1.1, 2.2, 3.3, 4.4, 5.5];
    for (let i = 0; i < positions.length; i += 1) {
      const p = positions[i];
      const s = 0.92 + (i % 3) * 0.12;
      sc.push({ position: [p, -0.105, 6.54], scale: [1.18 * s, 0.72, 1.1 * s] });
      sc.push({ position: [p, -0.105, -6.54], scale: [1.18 * s, 0.72, 1.1 * s] });
      sc.push({ position: [6.54, -0.105, p], scale: [1.1 * s, 0.72, 1.18 * s] });
      sc.push({ position: [-6.54, -0.105, p], scale: [1.1 * s, 0.72, 1.18 * s] });
    }

    const bs: InstanceTransform[] = [
      { position: [-6.9, 0.34, -4.5], scale: 1.05 },
      { position: [-7.35, 0.3, -4.1], scale: 0.78 },
      { position: [-7.2, 0.34, -1.7], scale: 0.95 },
      { position: [-4.2, 0.1, -7.2], scale: 1.1 },
      { position: [-2.1, 0.1, -7.4], scale: 0.92 },
      { position: [-0.4, 0.1, -7.25], scale: 1.0 },
      { position: [1.4, 0.1, -7.4], scale: 0.85 },
      { position: [3.6, 0.1, -7.2], scale: 1.08 },
      { position: [5.5, 0.1, -7.45], scale: 0.9 },
      { position: [7.2, 0.14, -4.0], scale: 1.0 },
      { position: [7.6, 0.12, -3.4], scale: 0.82 },
      { position: [7.35, 0.14, -1.4], scale: 0.94 },
      { position: [-6.56, 0.06, 2.48], scale: 0.72 },
      { position: [-6.62, -0.02, 3.92], scale: 0.65 },
    ];

    const tf: InstanceTransform[] = [];
    const yf: InstanceTransform[] = [];
    const pf: InstanceTransform[] = [];
    const tuftCoords: [number, number, number][] = [
      [-6.56, 0, -5.2],
      [-6.56, 0, 1.4],
      [-6.56, 0, 4.9],
      [6.56, 0, -4.8],
      [6.56, 0, -0.8],
      [6.56, 0, 4.2],
      [-4.9, 0, 6.56],
      [-0.8, 0, 6.56],
      [4.5, 0, 6.56],
      [-2.5, 0, -6.56],
      [3.1, 0, -6.56],
      [-7.0, 0.25, -2.5],
      [-7.4, 0.25, -0.3],
      [7.1, 0.04, -2.7],
      [7.5, 0.04, -4.4],
      [-1.1, -0.04, -7.8],
      [0.8, -0.04, -7.5],
      [3.9, -0.04, -7.9],
    ];
    for (let i = 0; i < tuftCoords.length; i += 1) {
      const [x, y, z] = tuftCoords[i];
      tf.push({ position: [x, y + 0.1, z], rotation: [0, i * 0.8, 0] });
      if (i % 2 === 0) {
        yf.push({ position: [x + 0.09, y + 0.16, z + 0.04] });
      } else {
        pf.push({ position: [x - 0.08, y + 0.15, z + 0.04] });
      }
    }

    const stones: InstanceTransform[] = [
      { position: [2.55, -0.15, 8.22], rotation: [0, 0.2, 0], scale: 1.05 },
      { position: [2.05, -0.15, 8.48], rotation: [0, -0.3, 0], scale: 0.88 },
      { position: [1.45, -0.15, 8.42], rotation: [0, 0.5, 0], scale: 0.78 },
      { position: [-6.85, 0.27, -1.9], rotation: [0, 0.4, 0], scale: 0.92 },
      { position: [-7.12, 0.27, -2.75], rotation: [0, -0.2, 0], scale: 0.82 },
      { position: [-7.05, 0.27, -3.55], rotation: [0, 0.7, 0], scale: 0.76 },
      { position: [7.15, 0.06, -1.0], rotation: [0, 0.1, 0], scale: 0.9 },
      { position: [7.32, 0.06, -1.8], rotation: [0, -0.5, 0], scale: 0.78 },
    ];

    return {
      scallops: sc,
      bushes: bs,
      tufts: tf,
      yellowFlowers: yf,
      pinkFlowers: pf,
      steppingStones: stones,
    };
  }, []);

  return (
    <>
      <color attach="background" args={[palette.bg]} />
      <fog attach="fog" args={[palette.fog, 30, 68]} />
      <GradientSkyDome
        topColor={palette.skyTop}
        horizonColor={palette.skyBottom}
        bottomColor={palette.fog}
      />
      {isNight && (
        <Stars
          radius={64}
          depth={16}
          count={420}
          factor={2.2}
          saturation={0.2}
          fade
          speed={0.2}
        />
      )}

      <ambientLight intensity={palette.ambientIntensity} color={palette.ambientColor} />
      <hemisphereLight
        args={[palette.hemiSky, palette.hemiGround, palette.hemiIntensity]}
      />
      <directionalLight
        position={palette.sunPos}
        intensity={palette.sunIntensity}
        color={palette.sunColor}
        castShadow
        shadow-radius={3.8}
        shadow-mapSize-width={SHADOW_MAP_SIZE}
        shadow-mapSize-height={SHADOW_MAP_SIZE}
        shadow-camera-near={1}
        shadow-camera-far={44}
        shadow-camera-left={-11.5}
        shadow-camera-right={11.5}
        shadow-camera-top={11.5}
        shadow-camera-bottom={-11.5}
        shadow-bias={-0.00035}
        shadow-normalBias={0.025}
      />

      {/* 路标小提灯夜光补光 */}
      <pointLight
        position={[-6.1, 1.8, 3.2]}
        intensity={isNight ? 6.4 : isSunset ? 2.6 : 0.4}
        distance={13}
        color="#ffca7a"
      />

      {/* 12×12 可建造草皮顶面严格对齐 y = 0 */}
      <mesh
        position={[0, -0.05, 0]}
        geometry={floorGeo}
        material={grassMat}
        receiveShadow
        raycast={NO_RAYCAST}
      />

      {/* 四周奶油绿草裙垂边与荷叶边实例化波浪 */}
      <mesh
        position={[0, -0.065, 0]}
        geometry={turfLipGeo}
        material={turfLipMat}
        receiveShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={turfLipGeo}
          thickness={2.3}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <StaticInstances
        geometry={scallopGeo}
        material={turfLipMat}
        instances={scallops}
        receiveShadow
      />

      {/* 双层泥土断面层 + 胡桃木沙盘厚底座 */}
      <mesh
        position={[0, -0.145, 0]}
        geometry={upperSoilGeo}
        material={soilMat}
        receiveShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={upperSoilGeo}
          thickness={2.3}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <mesh
        position={[0, -0.265, 0]}
        geometry={lowerSoilGeo}
        material={subSoilMat}
        receiveShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={lowerSoilGeo}
          thickness={2.5}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>
      <mesh
        position={[0, -0.405, 0]}
        geometry={plinthGeo}
        material={plinthWoodMat}
        receiveShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={plinthGeo}
          thickness={2.8}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>

      {/* 有机台阶扩展 1：前侧绕岛溪流带 + 拱形小木桥 */}
      <group>
        <mesh
          position={[2.2, -0.23, 7.2]}
          geometry={brookWaterGeo}
          material={waterMat}
          receiveShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={brookWaterGeo}
            thickness={2.2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[2.2, -0.37, 7.2]}
          geometry={brookBedGeo}
          material={plinthWoodMat}
          receiveShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={brookBedGeo}
            thickness={2.4}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        {[
          [-1.5, -0.1, 7.6],
          [0.2, -0.1, 6.7],
          [4.2, -0.1, 7.7],
          [5.8, -0.1, 6.8],
        ].map(([rx, ry, rz], i) => (
          <mesh
            key={i}
            position={[rx, ry, rz]}
            geometry={pebbleGeo}
            material={pebbleMat}
            raycast={NO_RAYCAST}
          >
            <ToyOutline
              geometry={pebbleGeo}
              thickness={1.8}
              color={TOY_OUTLINE_COLOR}
              angle={0}
            />
          </mesh>
        ))}
        <group position={[2.6, -0.03, 7.2]}>
          <mesh
            geometry={bridgeDeckGeo}
            material={bridgeWoodMat}
            castShadow
            raycast={NO_RAYCAST}
          >
            <ToyOutline
              geometry={bridgeDeckGeo}
              thickness={2.2}
              color={TOY_OUTLINE_COLOR}
              angle={Math.PI}
            />
          </mesh>
          {[-0.6, 0.6].map((bx) => (
            <mesh
              key={bx}
              position={[bx, 0.22, 0]}
              geometry={bridgeRailGeo}
              material={trunkMat}
              raycast={NO_RAYCAST}
            >
              <ToyOutline
                geometry={bridgeRailGeo}
                thickness={1.8}
                color={TOY_OUTLINE_COLOR}
                angle={Math.PI}
              />
            </mesh>
          ))}
        </group>
        <BrookRippleFX />
        {/* 桥前岸边踏步石落脚小坡 */}
        <group position={[2.1, -0.24, 8.32]}>
          <mesh
            geometry={landingPadTopGeo}
            material={grassAltMat}
            receiveShadow
            raycast={NO_RAYCAST}
          >
            <ToyOutline
              geometry={landingPadTopGeo}
              thickness={2.0}
              color={TOY_OUTLINE_COLOR}
              angle={Math.PI}
            />
          </mesh>
          <mesh
            position={[0, -0.13, 0]}
            geometry={landingPadBaseGeo}
            material={plinthWoodMat}
            receiveShadow
            raycast={NO_RAYCAST}
          >
            <ToyOutline
              geometry={landingPadBaseGeo}
              thickness={2.2}
              color={TOY_OUTLINE_COLOR}
              angle={Math.PI}
            />
          </mesh>
        </group>
      </group>

      {/* 有机台阶扩展 2：左后高阶梯牧场台地（位于 ±6.5m 之外） */}
      <group position={[-7.3, 0.07, -3.1]}>
        <mesh
          geometry={pastureTopGeo}
          material={grassAltMat}
          receiveShadow
          castShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={pastureTopGeo}
            thickness={2.4}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[0, -0.26, 0]}
          geometry={pastureSoilGeo}
          material={subSoilMat}
          receiveShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={pastureSoilGeo}
            thickness={2.4}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
      </group>

      {/* 有机台阶扩展 3：后侧林缘花圃台地 + 右侧苔藓林间小丘（稳固托举外围树丛） */}
      <group position={[0.4, -0.18, -7.75]}>
        <mesh
          geometry={backLedgeTopGeo}
          material={grassAltMat}
          receiveShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={backLedgeTopGeo}
            thickness={2.2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[0, -0.2, 0]}
          geometry={backLedgeSoilGeo}
          material={subSoilMat}
          receiveShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={backLedgeSoilGeo}
            thickness={2.2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
      </group>
      <group position={[7.45, -0.11, -3.3]}>
        <mesh
          geometry={rightGroveTopGeo}
          material={grassAltMat}
          receiveShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={rightGroveTopGeo}
            thickness={2.2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[0, -0.22, 0]}
          geometry={rightGroveSoilGeo}
          material={subSoilMat}
          receiveShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={rightGroveSoilGeo}
            thickness={2.2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
      </group>

      {/* 沙盘正面黄铜铭牌 */}
      <mesh
        position={[-4.2, -0.37, 6.95]}
        geometry={nameplateGeo}
        material={brassMat}
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={nameplateGeo}
          thickness={2}
          color={TOY_OUTLINE_COLOR}
          angle={Math.PI}
        />
      </mesh>

      {/* 外围绘本风三渲二小树林（圆顶树 / 塔松 / 樱粉树三种剪影，共享缓存几何） */}
      <RoundCanopyTree
        position={[-7.25, 0.25, -5.6]}
        scale={1.04}
        trunkMat={trunkMat}
        canopyMainMat={grassAltMat}
        canopyAltMat={grassMat}
        canopySubMat={leafMat}
        blossomMat={pinkFlowerMat}
      />
      <RoundCanopyTree
        position={[-3.2, -0.04, -7.85]}
        scale={0.86}
        trunkMat={trunkMat}
        canopyMainMat={leafMat}
        canopyAltMat={grassAltMat}
        canopySubMat={grassMat}
      />
      <RoundCanopyTree
        position={[4.8, -0.04, -7.75]}
        scale={0.92}
        trunkMat={trunkMat}
        canopyMainMat={grassAltMat}
        canopyAltMat={leafMat}
        canopySubMat={grassMat}
        blossomMat={flowerMat}
      />
      <RoundCanopyTree
        position={[7.45, 0.04, -4.9]}
        scale={0.88}
        trunkMat={trunkMat}
        canopyMainMat={leafMat}
        canopyAltMat={grassMat}
        canopySubMat={grassAltMat}
      />

      <PineConiferTree
        position={[-5.2, -0.04, -7.95]}
        scale={1.0}
        trunkMat={trunkMat}
        pineMat={pineMat}
        pineTipMat={pineTipMat}
      />
      <PineConiferTree
        position={[5.95, -0.04, -7.55]}
        scale={0.88}
        trunkMat={trunkMat}
        pineMat={pineMat}
        pineTipMat={pineTipMat}
      />
      <PineConiferTree
        position={[7.7, 0.04, -2.1]}
        scale={0.84}
        trunkMat={trunkMat}
        pineMat={pineMat}
        pineTipMat={pineTipMat}
      />

      <RoundCanopyTree
        position={[2.35, -0.04, -7.9]}
        scale={0.82}
        trunkMat={trunkMat}
        canopyMainMat={sakuraMainMat}
        canopyAltMat={sakuraLightMat}
        canopySubMat={sakuraMainMat}
      />
      <RoundCanopyTree
        position={[-7.55, 0.25, -0.8]}
        scale={0.78}
        trunkMat={trunkMat}
        canopyMainMat={sakuraMainMat}
        canopyAltMat={sakuraLightMat}
        canopySubMat={sakuraMainMat}
      />

      {/* 左外侧原木路标与夜间小提灯 */}
      <group position={[-6.5, 0, 3.2]}>
        <mesh
          position={[0, 0.74, 0]}
          geometry={signPostGeo}
          material={trunkMat}
          castShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={signPostGeo}
            thickness={2.1}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[0.04, 1.2, 0.14]}
          rotation={[0.05, 0.18, 0]}
          geometry={signBoardGeo}
          material={soilMat}
          castShadow
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={signBoardGeo}
            thickness={2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
        <mesh
          position={[0.14, 1.44, 0]}
          geometry={signArmGeo}
          material={trunkMat}
          raycast={NO_RAYCAST}
        />
        <mesh
          position={[0.25, 1.29, 0]}
          geometry={lanternGeo}
          material={lanternGlowMat}
          raycast={NO_RAYCAST}
        >
          <ToyOutline
            geometry={lanternGeo}
            thickness={2}
            color={TOY_OUTLINE_COLOR}
            angle={Math.PI}
          />
        </mesh>
      </group>

      {/* 灌木、草簇、野花与苔藓踏步石（全部实例化合批渲染） */}
      <StaticInstances
        geometry={bushGeo}
        material={leafMat}
        instances={bushes}
        castShadow
      />
      <StaticInstances
        geometry={tuftConeGeo}
        material={grassAltMat}
        instances={tufts}
        castShadow
      />
      <StaticInstances
        geometry={flowerSphereGeo}
        material={flowerMat}
        instances={yellowFlowers}
      />
      <StaticInstances
        geometry={flowerSphereGeo}
        material={pinkFlowerMat}
        instances={pinkFlowers}
      />
      <StaticInstances
        geometry={steppingStoneGeo}
        material={steppingStoneMat}
        instances={steppingStones}
        receiveShadow
      />

      {/* 远景柔和绘本风低起伏地平线远山 + 天际浮云/明月（沉降至树冠远景后方，让出上方晴空） */}
      <group>
        {/* 中远层柔和绿丘（压低高度与横幅，轻托远景地平线） */}
        <mesh
          position={[-13.5, -3.85, -17.2]}
          scale={[2.2, 0.52, 1.25]}
          geometry={hillSphereGeo}
          material={hillBackMat}
          raycast={NO_RAYCAST}
        />
        <mesh
          position={[-2.8, -4.4, -19.2]}
          scale={[2.6, 0.56, 1.35]}
          geometry={hillSphereGeo}
          material={hillBackMat}
          raycast={NO_RAYCAST}
        />
        <mesh
          position={[7.6, -4.3, -18.8]}
          scale={[2.2, 0.5, 1.25]}
          geometry={hillSphereGeo}
          material={hillBackMat}
          raycast={NO_RAYCAST}
        />

        {/* 最远层淡青雾山 */}
        <mesh
          position={[-9.2, -5.05, -22.5]}
          scale={[2.9, 0.62, 1.45]}
          geometry={hillSphereGeo}
          material={hillFarMat}
          raycast={NO_RAYCAST}
        />
        <mesh
          position={[3.8, -5.2, -23.4]}
          scale={[3.1, 0.64, 1.45]}
          geometry={hillSphereGeo}
          material={hillFarMat}
          raycast={NO_RAYCAST}
        />

        {!isNight ? (
          <>
            <group position={[-13.5, 0.6, -13.5]}>
              <mesh
                geometry={cloudMainGeo}
                material={cloudMat}
                raycast={NO_RAYCAST}
              />
              <mesh
                position={[0.58, -0.1, 0]}
                geometry={cloudMidGeo}
                material={cloudMat}
                raycast={NO_RAYCAST}
              />
              <mesh
                position={[-0.52, -0.12, 0]}
                geometry={cloudSmallGeo}
                material={cloudMat}
                raycast={NO_RAYCAST}
              />
            </group>
            <group position={[3.6, 1.3, -19.0]}>
              <mesh
                geometry={cloudMainGeo}
                material={cloudMat}
                raycast={NO_RAYCAST}
              />
              <mesh
                position={[-0.6, -0.12, 0]}
                geometry={cloudMidGeo}
                material={cloudMat}
                raycast={NO_RAYCAST}
              />
              <mesh
                position={[0.55, -0.14, 0.08]}
                geometry={cloudSmallGeo}
                material={cloudMat}
                raycast={NO_RAYCAST}
              />
            </group>
            <group position={[-6.2, 2.5, -20.5]}>
              <mesh
                geometry={cloudMainGeo}
                material={cloudMat}
                raycast={NO_RAYCAST}
              />
              <mesh
                position={[0.56, -0.1, 0]}
                geometry={cloudMidGeo}
                material={cloudMat}
                raycast={NO_RAYCAST}
              />
            </group>
          </>
        ) : (
          <mesh
            position={[3.2, 1.8, -19.5]}
            geometry={nightMoonGeo}
            material={lanternGlowMat}
            raycast={NO_RAYCAST}
          />
        )}
      </group>

      <Sparkles
        count={isNight ? 42 : 22}
        scale={[12.5, 3.0, 12.5]}
        position={[0, 1.5, 0]}
        size={isNight ? 3.2 : 2.1}
        speed={isNight ? 0.26 : 0.14}
        opacity={isNight ? 0.85 : 0.4}
        color={isNight ? "#ffe985" : "#fffbe0"}
      />
      {isNight && (
        <Sparkles
          count={24}
          scale={[11.8, 2.4, 11.8]}
          position={[0, 1.2, 0]}
          size={2.6}
          speed={0.2}
          opacity={0.75}
          color="#a8ff9e"
        />
      )}
    </>
  );
});

export const EnvironmentStage = memo(function EnvironmentStage({
  envId,
  mood = "day",
  children,
}: EnvironmentStageProps) {
  return (
    <>
      {envId === "room" ? (
        <RoomStage mood={mood} />
      ) : envId === "station" ? (
        <StationStage mood={mood} />
      ) : (
        <GrasslandStage mood={mood} />
      )}
      {children}
    </>
  );
});
