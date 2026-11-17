import { useThree } from "@react-three/fiber";
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  NO_RAYCAST,
  getCreasedOutlineGeometry,
} from "./geometryCache";
import {
  TOY_OUTLINE_COLOR,
  disposeOutlineMaterialsForGl,
  getToyOutlineMaterial,
  syncOutlineResolution,
} from "./toonMaterials";

export interface ToyOutlineProps {
  /** 直接传入父几何体时走零副作用快速路径 */
  geometry?: THREE.BufferGeometry;
  color?: string;
  thickness?: number;
  opacity?: number;
  transparent?: boolean;
  angle?: number;
  renderOrder?: number;
}

/** 仅在画布尺寸或 DPR 变化时更新描边 uResolution，卸载时回收当前 gl 的描边材质 */
export const OutlineResolutionSync = memo(function OutlineResolutionSync() {
  const gl = useThree((state) => state.gl);
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);
  const dpr = useThree((state) => state.viewport.dpr);

  useEffect(() => {
    syncOutlineResolution(gl);
  }, [gl, width, height, dpr]);

  useEffect(() => {
    return () => {
      disposeOutlineMaterialsForGl(gl);
    };
  }, [gl]);

  return null;
});

const DirectOutline = memo(function DirectOutline({
  geometry,
  material,
  angle,
  renderOrder,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  angle: number;
  renderOrder: number;
}) {
  const outlineGeo = useMemo(
    () => (angle > 0 ? getCreasedOutlineGeometry(geometry, angle) : geometry),
    [geometry, angle],
  );

  return (
    <mesh
      geometry={outlineGeo}
      material={material}
      renderOrder={renderOrder}
      raycast={NO_RAYCAST}
    />
  );
});

const ParentBoundOutline = memo(function ParentBoundOutline({
  material,
  angle,
  renderOrder,
}: {
  material: THREE.ShaderMaterial;
  angle: number;
  renderOrder: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const lastParentGeoRef = useRef<THREE.BufferGeometry | null>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const parent = mesh.parent as THREE.Mesh | null;
    const parentGeo = parent?.geometry;
    if (!parentGeo || lastParentGeoRef.current === parentGeo) return;
    lastParentGeoRef.current = parentGeo;
    mesh.geometry =
      angle > 0 ? getCreasedOutlineGeometry(parentGeo, angle) : parentGeo;
  }, [angle]);

  return (
    <mesh
      ref={meshRef}
      material={material}
      renderOrder={renderOrder}
      raycast={NO_RAYCAST}
    />
  );
});

/**
 * 轻量零泄漏三渲二描边组件：
 * 复用全画布共享 ShaderMaterial 与缓存几何体，替代 @react-three/drei Outlines。
 */
export const ToyOutline = memo(function ToyOutline({
  geometry,
  color = TOY_OUTLINE_COLOR,
  thickness = 2.4,
  opacity = 1,
  transparent = false,
  angle = 0,
  renderOrder = 0,
}: ToyOutlineProps) {
  const gl = useThree((state) => state.gl);
  const material = useMemo(
    () =>
      getToyOutlineMaterial(gl, {
        color,
        thickness,
        opacity,
        transparent,
      }),
    [gl, color, thickness, opacity, transparent],
  );

  if (geometry) {
    return (
      <DirectOutline
        geometry={geometry}
        material={material}
        angle={angle}
        renderOrder={renderOrder}
      />
    );
  }

  return (
    <ParentBoundOutline
      material={material}
      angle={angle}
      renderOrder={renderOrder}
    />
  );
});
