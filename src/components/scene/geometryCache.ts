import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** 复用空射线检测函数，避免渲染热路径每帧生成匿名闭包 */
export const NO_RAYCAST: THREE.Object3D["raycast"] = () => null;

const geometryCache = new Map<string, THREE.BufferGeometry>();
const creasedCache = new WeakMap<
  THREE.BufferGeometry,
  Map<number, THREE.BufferGeometry>
>();

function q(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function cachedGeometry(
  key: string,
  create: () => THREE.BufferGeometry,
): THREE.BufferGeometry {
  let geo = geometryCache.get(key);
  if (!geo) {
    geo = create();
    geometryCache.set(key, geo);
  }
  return geo;
}

export function getRoundedBoxGeometry(
  w: number,
  h: number,
  d: number,
  radius = 0.035,
  segments?: number,
): THREE.BufferGeometry {
  const safeW = Math.max(0.004, w);
  const safeH = Math.max(0.004, h);
  const safeD = Math.max(0.004, d);
  const safeRadius = Math.max(
    0.002,
    Math.min(radius, safeW * 0.42, safeH * 0.42, safeD * 0.42),
  );
  const segs = segments ?? (Math.max(safeW, safeH, safeD) >= 0.7 ? 3 : 2);
  const key = `rbox:${q(safeW)}:${q(safeH)}:${q(safeD)}:${q(safeRadius)}:${segs}`;
  return cachedGeometry(
    key,
    () => new RoundedBoxGeometry(safeW, safeH, safeD, segs, safeRadius),
  );
}

export function getBoxGeometry(
  w: number,
  h: number,
  d: number,
): THREE.BufferGeometry {
  const key = `box:${q(w)}:${q(h)}:${q(d)}`;
  return cachedGeometry(key, () => new THREE.BoxGeometry(w, h, d));
}

export function getPlaneGeometry(w: number, h: number): THREE.BufferGeometry {
  const key = `plane:${q(w)}:${q(h)}`;
  return cachedGeometry(key, () => new THREE.PlaneGeometry(w, h));
}

export function getCylinderGeometry(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  radialSegments = 20,
): THREE.BufferGeometry {
  const segs = Math.min(Math.max(Math.round(radialSegments), 6), 24);
  const key = `cyl:${q(radiusTop)}:${q(radiusBottom)}:${q(height)}:${segs}`;
  return cachedGeometry(
    key,
    () => new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segs),
  );
}

export function getSphereGeometry(
  radius: number,
  widthSegments = 18,
  heightSegments = 12,
): THREE.BufferGeometry {
  const wSeg = Math.min(Math.max(Math.round(widthSegments), 6), 20);
  const hSeg = Math.min(Math.max(Math.round(heightSegments), 5), 14);
  const key = `sph:${q(radius)}:${wSeg}:${hSeg}`;
  return cachedGeometry(key, () => new THREE.SphereGeometry(radius, wSeg, hSeg));
}

export function getTorusGeometry(
  radius: number,
  tube: number,
  radialSegments = 10,
  tubularSegments = 28,
  arc = Math.PI * 2,
): THREE.BufferGeometry {
  const rSeg = Math.min(Math.max(Math.round(radialSegments), 6), 10);
  const tSeg = Math.min(Math.max(Math.round(tubularSegments), 8), 28);
  const key = `tor:${q(radius)}:${q(tube)}:${rSeg}:${tSeg}:${q(arc)}`;
  return cachedGeometry(
    key,
    () => new THREE.TorusGeometry(radius, tube, rSeg, tSeg, arc),
  );
}

export function getCapsuleGeometry(
  radius: number,
  length: number,
  capSegments = 6,
  radialSegments = 14,
): THREE.BufferGeometry {
  const cSeg = Math.min(Math.max(Math.round(capSegments), 3), 6);
  const rSeg = Math.min(Math.max(Math.round(radialSegments), 6), 14);
  const key = `cap:${q(radius)}:${q(length)}:${cSeg}:${rSeg}`;
  return cachedGeometry(
    key,
    () => new THREE.CapsuleGeometry(radius, length, cSeg, rSeg),
  );
}

export function getConeGeometry(
  radius: number,
  height: number,
  radialSegments = 8,
): THREE.BufferGeometry {
  const segs = Math.min(Math.max(Math.round(radialSegments), 5), 16);
  const key = `cone:${q(radius)}:${q(height)}:${segs}`;
  return cachedGeometry(
    key,
    () => new THREE.ConeGeometry(radius, height, segs),
  );
}

export function getOctahedronGeometry(
  radius: number,
  detail = 0,
): THREE.BufferGeometry {
  const safeDetail = Math.max(0, Math.min(2, Math.round(detail)));
  const key = `oct:${q(radius)}:${safeDetail}`;
  return cachedGeometry(
    key,
    () => new THREE.OctahedronGeometry(radius, safeDetail),
  );
}

export function getDodecahedronGeometry(
  radius: number,
  detail = 0,
): THREE.BufferGeometry {
  const safeDetail = Math.max(0, Math.min(2, Math.round(detail)));
  const key = `dod:${q(radius)}:${safeDetail}`;
  return cachedGeometry(
    key,
    () => new THREE.DodecahedronGeometry(radius, safeDetail),
  );
}

export function getSmoothSphereGeometry(
  radius: number,
  widthSegments = 32,
  heightSegments = 24,
): THREE.BufferGeometry {
  const wSeg = Math.min(Math.max(Math.round(widthSegments), 16), 48);
  const hSeg = Math.min(Math.max(Math.round(heightSegments), 12), 36);
  const key = `ssph:${q(radius)}:${wSeg}:${hSeg}`;
  return cachedGeometry(key, () => new THREE.SphereGeometry(radius, wSeg, hSeg));
}

export function getArcCylinderGeometry(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  radialSegments = 48,
  heightSegments = 1,
  openEnded = true,
  thetaStart = 0,
  thetaLength = Math.PI * 2,
): THREE.BufferGeometry {
  const rSeg = Math.min(Math.max(Math.round(radialSegments), 12), 72);
  const hSeg = Math.min(Math.max(Math.round(heightSegments), 1), 8);
  const key = `acyl:${q(radiusTop)}:${q(radiusBottom)}:${q(height)}:${rSeg}:${hSeg}:${openEnded ? 1 : 0}:${q(thetaStart)}:${q(thetaLength)}`;
  return cachedGeometry(
    key,
    () =>
      new THREE.CylinderGeometry(
        radiusTop,
        radiusBottom,
        height,
        rSeg,
        hSeg,
        openEnded,
        thetaStart,
        thetaLength,
      ),
  );
}

export function getSmoothTorusGeometry(
  radius: number,
  tube: number,
  radialSegments = 12,
  tubularSegments = 64,
  arc = Math.PI * 2,
): THREE.BufferGeometry {
  const rSeg = Math.min(Math.max(Math.round(radialSegments), 8), 20);
  const tSeg = Math.min(Math.max(Math.round(tubularSegments), 24), 96);
  const key = `stor:${q(radius)}:${q(tube)}:${rSeg}:${tSeg}:${q(arc)}`;
  return cachedGeometry(
    key,
    () => new THREE.TorusGeometry(radius, tube, rSeg, tSeg, arc),
  );
}

/** 对非连续法线几何体按折角计算一次并缓存，避免每实例重复克隆与 CPU 计算 */
export function getCreasedOutlineGeometry(
  geometry: THREE.BufferGeometry,
  angle = Math.PI,
): THREE.BufferGeometry {
  if (angle <= 0) return geometry;
  let inner = creasedCache.get(geometry);
  if (!inner) {
    inner = new Map<number, THREE.BufferGeometry>();
    creasedCache.set(geometry, inner);
  }
  const keyAngle = q(angle);
  let creased = inner.get(keyAngle);
  if (!creased) {
    creased = toCreasedNormals(geometry, angle);
    inner.set(keyAngle, creased);
  }
  return creased;
}
