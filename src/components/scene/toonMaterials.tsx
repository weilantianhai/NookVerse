import * as THREE from "three";
import type { PartMaterialKind } from "@/src/types/scene";

export type StageMood = "day" | "sunset" | "night";
export type CameraPreset = "iso" | "front" | "top" | "close";

export const TOY_OUTLINE_COLOR = "#332720";
export const TOY_STATION_OUTLINE_COLOR = "#1c2530";

export const STAGE_MOOD_META: Record<
  StageMood,
  {
    label: string;
    short: string;
    room: {
      bg: string;
      fog: string;
      skyTop: string;
      skyBottom: string;
      sunColor: string;
      sunIntensity: number;
      sunPos: [number, number, number];
      ambientColor: string;
      ambientIntensity: number;
      hemiSky: string;
      hemiGround: string;
      hemiIntensity: number;
      lampIntensity: number;
      shaftColor: string;
      shaftOpacity: number;
      windowGlow: string;
    };
    station: {
      bg: string;
      fog: string;
      nebulaPrimary: string;
      nebulaSecondary: string;
      sunColor: string;
      sunIntensity: number;
      sunPos: [number, number, number];
      ambientColor: string;
      ambientIntensity: number;
      hemiSky: string;
      hemiGround: string;
      hemiIntensity: number;
      ringColor: string;
      ringEmissive: string;
      ringIntensity: number;
      portholeGlow: string;
      earthOcean: string;
      earthLand: string;
      earthAtmo: string;
      earthAlbedo: string;
      earthAlbedoIntensity: number;
      earthTerminator: string;
    };
    grassland: {
      bg: string;
      fog: string;
      skyTop: string;
      skyBottom: string;
      sunColor: string;
      sunIntensity: number;
      sunPos: [number, number, number];
      ambientColor: string;
      ambientIntensity: number;
      hemiSky: string;
      hemiGround: string;
      hemiIntensity: number;
      grassColor: string;
      grassAltColor: string;
      soilColor: string;
      accentColor: string;
    };
  }
> = {
  day: {
    label: "晴昼",
    short: "DAY",
    room: {
      bg: "#f2e6d3",
      fog: "#f2e6d3",
      skyTop: "#79bce8",
      skyBottom: "#e5f4fb",
      sunColor: "#fff1cf",
      sunIntensity: 1.85,
      sunPos: [6.5, 11.5, 5.5],
      ambientColor: "#fff8eb",
      ambientIntensity: 0.46,
      hemiSky: "#fff9ed",
      hemiGround: "#c9ae92",
      hemiIntensity: 0.72,
      lampIntensity: 1.4,
      shaftColor: "#fff4cf",
      shaftOpacity: 0.14,
      windowGlow: "#dff2fc",
    },
    station: {
      bg: "#121b26",
      fog: "#121b26",
      nebulaPrimary: "#4d98c4",
      nebulaSecondary: "#85c7e8",
      sunColor: "#e8f5ff",
      sunIntensity: 1.82,
      sunPos: [6.0, 11.5, 5.5],
      ambientColor: "#dfeffb",
      ambientIntensity: 0.44,
      hemiSky: "#cfe6f8",
      hemiGround: "#2c3945",
      hemiIntensity: 0.64,
      ringColor: "#9ee2ff",
      ringEmissive: "#53b8e8",
      ringIntensity: 0.9,
      portholeGlow: "#18334b",
      earthOcean: "#3b8ed6",
      earthLand: "#8ac979",
      earthAtmo: "#7ed8ff",
      earthAlbedo: "#7ecbf5",
      earthAlbedoIntensity: 10,
      earthTerminator: "#63b7f2",
    },
    grassland: {
      bg: "#dff0d8",
      fog: "#e3f1dc",
      skyTop: "#84c7e8",
      skyBottom: "#eef9ed",
      sunColor: "#fff0c8",
      sunIntensity: 1.92,
      sunPos: [7.5, 12.5, 5.2],
      ambientColor: "#fff8e8",
      ambientIntensity: 0.48,
      hemiSky: "#eef8ff",
      hemiGround: "#849f6c",
      hemiIntensity: 0.74,
      grassColor: "#8dba6c",
      grassAltColor: "#7aab5f",
      soilColor: "#a77a52",
      accentColor: "#f2c66d",
    },
  },
  sunset: {
    label: "黄昏",
    short: "DUSK",
    room: {
      bg: "#ebd3be",
      fog: "#ebd3be",
      skyTop: "#7d6894",
      skyBottom: "#f8ae7c",
      sunColor: "#ffc08a",
      sunIntensity: 1.65,
      sunPos: [8.5, 6.8, -1.2],
      ambientColor: "#ffe4cc",
      ambientIntensity: 0.36,
      hemiSky: "#ffcfb3",
      hemiGround: "#9e7767",
      hemiIntensity: 0.62,
      lampIntensity: 4.4,
      shaftColor: "#ffb878",
      shaftOpacity: 0.22,
      windowGlow: "#ffbe8c",
    },
    station: {
      bg: "#131926",
      fog: "#131926",
      nebulaPrimary: "#b96a8c",
      nebulaSecondary: "#f09e75",
      sunColor: "#e8f5ff",
      sunIntensity: 1.82,
      sunPos: [6.0, 11.5, 5.5],
      ambientColor: "#dfeffb",
      ambientIntensity: 0.44,
      hemiSky: "#cfe6f8",
      hemiGround: "#2c3945",
      hemiIntensity: 0.64,
      ringColor: "#9ee2ff",
      ringEmissive: "#53b8e8",
      ringIntensity: 0.9,
      portholeGlow: "#2b243f",
      earthOcean: "#35659c",
      earthLand: "#c99b6a",
      earthAtmo: "#ff9e66",
      earthAlbedo: "#ffb37e",
      earthAlbedoIntensity: 9,
      earthTerminator: "#ff8c5a",
    },
    grassland: {
      bg: "#efd7ba",
      fog: "#efd7ba",
      skyTop: "#9d8ab5",
      skyBottom: "#ffc38e",
      sunColor: "#ffc287",
      sunIntensity: 1.7,
      sunPos: [8.8, 7.2, -1.2],
      ambientColor: "#ffe6c9",
      ambientIntensity: 0.38,
      hemiSky: "#ffd4b6",
      hemiGround: "#8b7860",
      hemiIntensity: 0.62,
      grassColor: "#a8a95f",
      grassAltColor: "#949a58",
      soilColor: "#9c6b4d",
      accentColor: "#f0a45a",
    },
  },
  night: {
    label: "夜灯",
    short: "NIGHT",
    room: {
      bg: "#262b3d",
      fog: "#262b3d",
      skyTop: "#131932",
      skyBottom: "#2a355b",
      sunColor: "#a8c1f0",
      sunIntensity: 0.68,
      sunPos: [5.0, 9.5, 4.5],
      ambientColor: "#8ca4d4",
      ambientIntensity: 0.34,
      hemiSky: "#748bc0",
      hemiGround: "#3b3036",
      hemiIntensity: 0.48,
      lampIntensity: 9.5,
      shaftColor: "#9ab6f5",
      shaftOpacity: 0.08,
      windowGlow: "#233058",
    },
    station: {
      bg: "#0e1520",
      fog: "#0e1520",
      nebulaPrimary: "#2e6d8e",
      nebulaSecondary: "#5de0c4",
      sunColor: "#e8f5ff",
      sunIntensity: 1.82,
      sunPos: [6.0, 11.5, 5.5],
      ambientColor: "#dfeffb",
      ambientIntensity: 0.44,
      hemiSky: "#cfe6f8",
      hemiGround: "#2c3945",
      hemiIntensity: 0.64,
      ringColor: "#9ee2ff",
      ringEmissive: "#53b8e8",
      ringIntensity: 0.9,
      portholeGlow: "#0e1e2e",
      earthOcean: "#1c2c4a",
      earthLand: "#283c59",
      earthAtmo: "#5ce8bd",
      earthAlbedo: "#7edec4",
      earthAlbedoIntensity: 7.5,
      earthTerminator: "#48d6ad",
    },
    grassland: {
      bg: "#1f2b3a",
      fog: "#1f2b3a",
      skyTop: "#121b35",
      skyBottom: "#2d3c5c",
      sunColor: "#aec8f5",
      sunIntensity: 0.8,
      sunPos: [6.0, 10.0, 4.8],
      ambientColor: "#93afd9",
      ambientIntensity: 0.36,
      hemiSky: "#7799c9",
      hemiGround: "#314333",
      hemiIntensity: 0.52,
      grassColor: "#5f8d63",
      grassAltColor: "#527d58",
      soilColor: "#75533f",
      accentColor: "#f6d786",
    },
  },
};

export const CAMERA_PRESETS: Record<
  CameraPreset,
  {
    label: string;
    position: [number, number, number];
    target: [number, number, number];
  }
> = {
  iso: {
    label: "等轴视角",
    position: [12.2, 13.6, 15.6],
    target: [0, 0.72, 0],
  },
  front: {
    label: "平视舞台",
    position: [2.0, 6.4, 17.5],
    target: [0, 0.98, 0],
  },
  top: {
    label: "俯瞰网格",
    position: [0.01, 20.2, 5.0],
    target: [0, 0.2, 0],
  },
  close: {
    label: "手办特写",
    position: [8.4, 7.0, 9.8],
    target: [0, 0.85, 0],
  },
};

function createStylizedRamp(shadowFloor: number, midShift: number): THREE.DataTexture {
  const size = 64;
  const data = new Uint8Array(size);
  for (let i = 0; i < size; i += 1) {
    const t = i / (size - 1);
    const curved = Math.pow(t, 1 - (midShift - 0.5) * 0.8);
    const smooth = curved * curved * (3 - 2 * curved);
    const value = Math.round(
      THREE.MathUtils.lerp(shadowFloor * 255, 255, smooth),
    );
    data[i] = Math.max(0, Math.min(255, value));
  }
  const texture = new THREE.DataTexture(data, size, 1, THREE.RedFormat);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

export const TOON_RAMP_3 = createStylizedRamp(0.44, 0.52);
export const TOON_RAMP_4 = createStylizedRamp(0.48, 0.48);
export const TOON_RAMP_SOFT = createStylizedRamp(0.54, 0.44);

const GRADIENT_MAP = {
  "3": TOON_RAMP_3,
  "4": TOON_RAMP_4,
  soft: TOON_RAMP_SOFT,
} as const;

const materialCache = new Map<string, THREE.Material>();

function applyToyToonShader(material: THREE.MeshToonMaterial) {
  material.customProgramCacheKey = () => "nookverse-stylized-25d-v1";
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "void main() {",
        "varying vec3 vToyWorldNormal;\nvarying vec3 vToyWorldPos;\nvoid main() {",
      )
      .replace(
        "#include <normal_vertex>",
        `#include <normal_vertex>
\tvec3 toyObjNormal = objectNormal;
#ifdef USE_INSTANCING
\tmat3 toyInstMat = mat3( instanceMatrix );
\ttoyObjNormal /= max( vec3( 1e-6 ), vec3( dot( toyInstMat[ 0 ], toyInstMat[ 0 ] ), dot( toyInstMat[ 1 ], toyInstMat[ 1 ] ), dot( toyInstMat[ 2 ], toyInstMat[ 2 ] ) ) );
\ttoyObjNormal = toyInstMat * toyObjNormal;
#endif
\tvToyWorldNormal = normalize( mat3( modelMatrix ) * toyObjNormal );`,
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
\tvec4 toyLocalPos = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
\ttoyLocalPos = instanceMatrix * toyLocalPos;
#endif
\tvToyWorldPos = ( modelMatrix * toyLocalPos ).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        "varying vec3 vToyWorldNormal;\nvarying vec3 vToyWorldPos;\nvoid main() {",
      )
      .replace(
        "#include <opaque_fragment>",
        `
        vec3 toyViewDir = normalize( vViewPosition );
        vec3 toyWorldN = normalize( vToyWorldNormal );
        float toyNdotV = clamp( dot( normal, toyViewDir ), 0.0, 1.0 );

        // 地面伪 AO + 底面轻微柔暗，增强微缩积木立体扎根感
        float toyGroundAo = mix( 0.88, 1.0, smoothstep( -0.02, 0.34, vToyWorldPos.y ) );
        float toyUnderAo = 1.0 - clamp( -toyWorldN.y, 0.0, 1.0 ) * 0.11;
        float toyAoStrength = 0.82 * ( 1.0 - clamp( length( totalEmissiveRadiance ), 0.0, 0.85 ) );
        outgoingLight *= mix( 1.0, toyGroundAo * toyUnderAo, toyAoStrength );

        // 暖色暗部提亮，去除死黑/灰脏暗面
        float toyDirectLum = dot( reflectedLight.directDiffuse, vec3( 0.299, 0.587, 0.114 ) );
        float toyShadowMask = 1.0 - smoothstep( 0.05, 0.50, toyDirectLum );
        outgoingLight += ( diffuseColor.rgb * 0.85 + vec3( 0.04 ) ) * vec3( 0.23, 0.135, 0.155 ) * toyShadowMask * 0.34;

        // 奶油粘土顶部柔光 + 柔和边缘轮光
        float toyTopSheen = smoothstep( 0.28, 0.92, toyWorldN.y );
        float toyRim = smoothstep( 0.58, 0.88, 1.0 - toyNdotV ) * clamp( toyWorldN.y * 0.5 + 0.65, 0.25, 1.0 );
        vec3 toySoftHalf = normalize( toyViewDir + vec3( 0.18, 0.78, 0.35 ) );
        float toySoftSpec = pow( clamp( dot( normal, toySoftHalf ), 0.0, 1.0 ), 8.0 ) * smoothstep( 0.06, 0.68, toyWorldN.y );
        float toyAlbedoLum = dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) );
        float toyBrightGuard = 1.0 - clamp( toyAlbedoLum, 0.0, 1.0 ) * 0.42;

        outgoingLight += diffuseColor.rgb * toyTopSheen * 0.065;
        outgoingLight += vec3( 1.0, 0.97, 0.90 ) * toySoftSpec * toyBrightGuard * 0.072;
        outgoingLight += mix( diffuseColor.rgb, vec3( 1.0, 0.96, 0.89 ), 0.72 ) * toyRim * 0.145;
        #include <opaque_fragment>
        `,
      );
  };
}

export interface ToyMaterialOptions {
  ghost?: "valid" | "invalid";
  emissive?: string;
  emissiveIntensity?: number;
  gradient?: keyof typeof GRADIENT_MAP;
  side?: THREE.Side;
  map?: THREE.Texture | null;
  materialKind?: PartMaterialKind;
  transparent?: boolean;
  opacity?: number;
  depthWrite?: boolean;
}

/**
 * 缓存并返回统一的三渲二玩具材质实例，避免每帧新建材质或重编译着色器。
 */
export function getToyToonMaterial(
  color: string,
  options: ToyMaterialOptions = {},
): THREE.Material {
  const {
    ghost,
    emissive = "#000000",
    emissiveIntensity = 0,
    gradient,
    side = THREE.FrontSide,
    map = null,
    materialKind,
    transparent = false,
    opacity = 1,
    depthWrite = true,
  } = options;

  if (ghost) {
    const ghostKey = `ghost:${ghost}`;
    const existing = materialCache.get(ghostKey);
    if (existing) return existing;

    const isValid = ghost === "valid";
    const ghostMat = new THREE.MeshToonMaterial({
      color: isValid ? "#44a87d" : "#de5440",
      gradientMap: TOON_RAMP_3,
      emissive: isValid ? "#2e7f5c" : "#b83624",
      emissiveIntensity: 0.38,
      transparent: true,
      opacity: isValid ? 0.6 : 0.64,
      depthWrite: false,
    });
    materialCache.set(ghostKey, ghostMat);
    return ghostMat;
  }

  const effectiveMap =
    map ?? (materialKind ? getPartMaterialTexture(materialKind) : null);
  const effectiveGradient =
    gradient ??
    (materialKind === "ceramic" || materialKind === "water" ? "soft" : "4");

  const key = [
    "toon",
    color,
    emissive,
    emissiveIntensity.toFixed(2),
    effectiveGradient,
    side,
    materialKind ?? "matte",
    effectiveMap ? effectiveMap.uuid : "nomap",
    transparent ? "t" : "o",
    opacity.toFixed(2),
    depthWrite ? "dw" : "ndw",
  ].join("|");

  const existing = materialCache.get(key);
  if (existing) return existing;

  const mat = new THREE.MeshToonMaterial({
    color,
    gradientMap: GRADIENT_MAP[effectiveGradient],
    emissive,
    emissiveIntensity,
    side,
    map: effectiveMap,
    transparent,
    opacity,
    depthWrite,
  });
  applyToyToonShader(mat);
  materialCache.set(key, mat);
  return mat;
}

export interface CachedBasicMaterialOptions {
  transparent?: boolean;
  opacity?: number;
  depthWrite?: boolean;
  colorWrite?: boolean;
  side?: THREE.Side;
}

/**
 * 缓存并返回 MeshBasicMaterial，避免舞台氛围与命中平面反复分配未销毁材质。
 */
export function getCachedBasicMaterial(
  color: string,
  options: CachedBasicMaterialOptions = {},
): THREE.MeshBasicMaterial {
  const {
    transparent = false,
    opacity = 1,
    depthWrite = true,
    colorWrite = true,
    side = THREE.FrontSide,
  } = options;

  const key = [
    "basic",
    color,
    transparent ? "t" : "o",
    opacity.toFixed(2),
    depthWrite ? "dw" : "ndw",
    colorWrite ? "cw" : "ncw",
    side,
  ].join("|");

  const existing = materialCache.get(key) as
    | THREE.MeshBasicMaterial
    | undefined;
  if (existing) return existing;

  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent,
    opacity,
    depthWrite,
    colorWrite,
    side,
  });
  materialCache.set(key, mat);
  return mat;
}

export const INVISIBLE_HIT_MATERIAL = getCachedBasicMaterial("#000000", {
  transparent: true,
  opacity: 0,
  depthWrite: false,
  colorWrite: false,
});

const outlineResByGl = new WeakMap<THREE.WebGLRenderer, THREE.Vector2>();
const outlineMatsByGl = new WeakMap<
  THREE.WebGLRenderer,
  Map<string, THREE.ShaderMaterial>
>();

const TOY_OUTLINE_VERTEX = `
#include <common>
#include <clipping_planes_pars_vertex>
uniform float thickness;
uniform vec2 uResolution;
void main() {
  #include <begin_vertex>
  #include <project_vertex>
  #include <clipping_planes_vertex>
  vec4 tNormal = vec4(normal, 0.0);
  vec4 tPosition = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    tNormal = instanceMatrix * tNormal;
    tPosition = instanceMatrix * tPosition;
  #endif
  vec4 clipPosition = projectionMatrix * modelViewMatrix * tPosition;
  vec4 clipNormal = projectionMatrix * modelViewMatrix * tNormal;
  vec2 offset = normalize(clipNormal.xy + vec2(1e-6)) * thickness / max(uResolution, vec2(1.0)) * clipPosition.w * 2.0;
  clipPosition.xy += offset;
  gl_Position = clipPosition;
}
`;

const TOY_OUTLINE_FRAGMENT = `
uniform vec3 color;
uniform float opacity;
#include <clipping_planes_pars_fragment>
void main() {
  #include <clipping_planes_fragment>
  gl_FragColor = vec4(color, opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 同步当前渲染器的绘制缓冲物理像素尺寸到共享 uResolution uniform */
export function syncOutlineResolution(gl: THREE.WebGLRenderer): THREE.Vector2 {
  let res = outlineResByGl.get(gl);
  if (!res) {
    res = new THREE.Vector2(1, 1);
    outlineResByGl.set(gl, res);
  }
  gl.getDrawingBufferSize(res);
  res.x = Math.max(1, res.x);
  res.y = Math.max(1, res.y);
  return res;
}

export interface ToyOutlineMaterialOptions {
  color?: string;
  thickness?: number;
  opacity?: number;
  transparent?: boolean;
}

/**
 * 为指定 WebGLRenderer 返回按状态缓存的共享背面扩边 ShaderMaterial，
 * 全画布仅维护少量描边材质并共享同一个 uResolution 引用。
 */
export function getToyOutlineMaterial(
  gl: THREE.WebGLRenderer,
  options: ToyOutlineMaterialOptions = {},
): THREE.ShaderMaterial {
  const {
    color = TOY_OUTLINE_COLOR,
    thickness = 2.4,
    opacity = 1,
    transparent = false,
  } = options;

  const isTransparent = transparent || opacity < 1;
  const key = `${color}|${thickness.toFixed(2)}|${opacity.toFixed(2)}|${isTransparent ? "t" : "o"}`;
  let cache = outlineMatsByGl.get(gl);
  if (!cache) {
    cache = new Map<string, THREE.ShaderMaterial>();
    outlineMatsByGl.set(gl, cache);
  }
  let mat = cache.get(key);
  if (mat) return mat;

  const uResolution = syncOutlineResolution(gl);
  mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: isTransparent,
    depthWrite: true,
    uniforms: {
      color: { value: new THREE.Color(color) },
      opacity: { value: opacity },
      thickness: { value: thickness },
      uResolution: { value: uResolution },
    },
    vertexShader: TOY_OUTLINE_VERTEX,
    fragmentShader: TOY_OUTLINE_FRAGMENT,
  });
  cache.set(key, mat);
  return mat;
}

export function disposeOutlineMaterialsForGl(gl: THREE.WebGLRenderer): void {
  const cache = outlineMatsByGl.get(gl);
  if (!cache) return;
  for (const mat of cache.values()) {
    mat.dispose();
  }
  cache.clear();
  outlineMatsByGl.delete(gl);
}

let cachedWoodTexture: THREE.CanvasTexture | null = null;
let cachedRoomWallpaperTexture: THREE.CanvasTexture | null = null;
let cachedStationDeckTexture: THREE.CanvasTexture | null = null;
let cachedGrasslandTexture: THREE.CanvasTexture | null = null;

function createTiledCanvasTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * 生成暖屋长条蜂蜜橡木地板贴图（每瓦片 8 条窄长竖木板 + 错缝端接，与 1m 网格对齐）。
 */
export function getWoodFloorTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedWoodTexture) return cachedWoodTexture;

  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#ecd7b6";
  ctx.fillRect(0, 0, size, size);

  const plankPalette = [
    "#f0dec1",
    "#ebd5b4",
    "#eedbb9",
    "#e6d0aa",
    "#f1e0c4",
    "#e9d3af",
  ];
  const cols = 8;
  const colW = size / cols;
  const staggers = [24, 212, 92, 318, 152, 392, 64, 268];

  for (let c = 0; c < cols; c += 1) {
    const x = c * colW;
    const segA = c % 2 === 0 ? 272 : 240;
    const segB = size - segA;
    const lengths = [segA, segB];
    const startY = staggers[c] - size;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, 0, colW, size);
    ctx.clip();

    let cursorY = startY;
    let idx = 0;
    while (cursorY < size) {
      const len = lengths[idx % 2];
      const shade = plankPalette[(c * 5 + idx * 3) % plankPalette.length];
      ctx.fillStyle = shade;
      ctx.fillRect(x, cursorY, colW, len);

      // 柔和蜂蜜橡木曲线纹理
      const gx1 = x + colW * (0.28 + ((c + idx) % 3) * 0.08);
      const gx2 = x + colW * (0.68 - ((c * 2 + idx) % 3) * 0.06);
      ctx.strokeStyle = "rgba(154, 112, 68, 0.1)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(gx1, cursorY + 8);
      ctx.bezierCurveTo(
        gx1 + 7,
        cursorY + len * 0.34,
        gx1 - 6,
        cursorY + len * 0.68,
        gx1 + 2,
        cursorY + len - 8,
      );
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 249, 236, 0.1)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(gx2, cursorY + 14);
      ctx.quadraticCurveTo(
        gx2 - 5,
        cursorY + len * 0.52,
        gx2 + 3,
        cursorY + len - 14,
      );
      ctx.stroke();

      // 端接发丝缝
      ctx.strokeStyle = "rgba(124, 88, 54, 0.24)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, cursorY);
      ctx.lineTo(x + colW, cursorY);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 248, 236, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, cursorY + 1.5);
      ctx.lineTo(x + colW, cursorY + 1.5);
      ctx.stroke();

      cursorY += len;
      idx += 1;
    }

    ctx.restore();
  }

  // 纵向细窄拼缝与微弱高光倒角
  for (let c = 0; c < cols; c += 1) {
    const sx = c * colW;
    ctx.strokeStyle = "rgba(124, 88, 54, 0.22)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, size);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 249, 238, 0.15)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx + 1.5, 0);
    ctx.lineTo(sx + 1.5, size);
    ctx.stroke();
  }

  cachedWoodTexture = createTiledCanvasTexture(canvas, 3, 3);
  return cachedWoodTexture;
}

/**
 * 生成暖屋护墙板上方的低对比绘本风条纹波点壁纸贴图。
 */
export function getRoomWallpaperTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedRoomWallpaperTexture) return cachedRoomWallpaperTexture;

  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#fcf8ef";
  ctx.fillRect(0, 0, size, size);

  const stripes = 16;
  const stripeW = size / stripes;
  for (let s = 0; s < stripes; s += 1) {
    ctx.fillStyle = s % 2 === 0 ? "#fcf8ef" : "#f5eee0";
    ctx.fillRect(s * stripeW, 0, stripeW, size);

    const cx = s * stripeW + stripeW * 0.5;
    const isSage = s % 2 === 0;
    ctx.fillStyle = isSage
      ? "rgba(146, 178, 144, 0.34)"
      : "rgba(232, 194, 108, 0.34)";
    const yOffset = isSage ? 16 : 48;
    for (let y = yOffset; y < size; y += 64) {
      ctx.beginPath();
      ctx.arc(cx, y, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  cachedRoomWallpaperTexture = createTiledCanvasTexture(canvas, 4, 1.18);
  return cachedRoomWallpaperTexture;
}

/**
 * 生成空间站甲板的卡通陶瓷合金面板贴图。
 */
export function getStationDeckTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedStationDeckTexture) return cachedStationDeckTexture;

  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#768796";
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  const shades = ["#b1c0cc", "#a8b8c5", "#b6c5d1", "#acbcca"];

  for (let gx = 0; gx < tiles; gx += 1) {
    for (let gz = 0; gz < tiles; gz += 1) {
      const x = gx * step;
      const y = gz * step;
      ctx.fillStyle = shades[(gx + gz * 2) % shades.length];
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);

      // 顶/左陶瓷倒角高光边
      ctx.strokeStyle = "rgba(236, 246, 255, 0.34)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 2.5, y + step - 2.5);
      ctx.lineTo(x + 2.5, y + 2.5);
      ctx.lineTo(x + step - 2.5, y + 2.5);
      ctx.stroke();

      // 精细内框倒角线
      ctx.strokeStyle = "rgba(224, 239, 250, 0.2)";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 9, y + 9, step - 18, step - 18);

      // 偶发微缩舱板检修百叶刻度
      if ((gx + gz * 3) % 5 === 0) {
        ctx.fillStyle = "rgba(68, 86, 102, 0.2)";
        for (let lv = 0; lv < 3; lv += 1) {
          ctx.fillRect(x + step * 0.36, y + step * 0.44 + lv * 6, step * 0.28, 2);
        }
      }

      // 四角精密铆钉（暗孔座 + 微高光点）
      for (const [rx, ry] of [
        [x + 15, y + 15],
        [x + step - 15, y + 15],
        [x + 15, y + step - 15],
        [x + step - 15, y + step - 15],
      ]) {
        ctx.fillStyle = "rgba(44, 58, 70, 0.42)";
        ctx.beginPath();
        ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(236, 248, 255, 0.58)";
        ctx.beginPath();
        ctx.arc(rx - 0.5, ry - 0.5, 1.05, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  cachedStationDeckTexture = createTiledCanvasTexture(canvas, 4, 4);
  return cachedStationDeckTexture;
}

/**
 * 生成青青草地的有机柔顺草坪贴图（无棋盘格感，带手绘草叶、三叶草与小雏菊簇）。
 */
export function getGrasslandFloorTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedGrasslandTexture) return cachedGrasslandTexture;

  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#f4faee";
  ctx.fillRect(0, 0, size, size);

  const rand = (seed: number) => {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  // 有机柔和渐变草地斑块（跨边无缝平铺，彻底消除方块格感）
  const patchColors = [
    "rgba(255, 253, 238, 0.48)",
    "rgba(218, 236, 206, 0.44)",
    "rgba(202, 226, 188, 0.32)",
  ];
  for (let i = 0; i < 16; i += 1) {
    const px = rand(i * 3 + 1) * size;
    const py = rand(i * 3 + 2) * size;
    const pr = 64 + rand(i * 3 + 3) * 68;
    const tint = patchColors[i % patchColors.length];

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const cx = px + ox;
        const cy = py + oy;
        if (cx + pr < 0 || cx - pr > size || cy + pr < 0 || cy - pr > size) {
          continue;
        }
        const grad = ctx.createRadialGradient(cx, cy, pr * 0.1, cx, cy, pr);
        grad.addColorStop(0, tint);
        grad.addColorStop(1, "rgba(244, 250, 238, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, pr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 柔和散落手绘草叶丛
  ctx.strokeStyle = "rgba(82, 128, 68, 0.16)";
  ctx.lineWidth = 1.9;
  ctx.lineCap = "round";
  for (let i = 0; i < 28; i += 1) {
    const bx = rand(100 + i * 2) * size;
    const by = rand(101 + i * 2) * size;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const x = bx + ox;
        const y = by + oy;
        if (x < -16 || x > size + 16 || y < -16 || y > size + 16) continue;
        ctx.beginPath();
        ctx.moveTo(x, y + 7);
        ctx.quadraticCurveTo(x - 4, y, x - 6, y - 4);
        ctx.moveTo(x + 3, y + 7);
        ctx.quadraticCurveTo(x + 5, y + 1, x + 7, y - 3);
        ctx.stroke();
      }
    }
  }

  // 三叶草嫩叶点缀
  for (let i = 0; i < 7; i += 1) {
    const cx0 = rand(200 + i * 2) * size;
    const cy0 = rand(201 + i * 2) * size;
    ctx.fillStyle = "rgba(108, 162, 88, 0.24)";
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const cx = cx0 + ox;
        const cy = cy0 + oy;
        if (cx < -12 || cx > size + 12 || cy < -12 || cy > size + 12) continue;
        for (let k = 0; k < 3; k += 1) {
          const ang = (k * Math.PI * 2) / 3 + i * 0.4;
          ctx.beginPath();
          ctx.arc(
            cx + Math.cos(ang) * 3.1,
            cy + Math.sin(ang) * 3.1,
            2.4,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }
    }
  }

  // 小雏菊花簇
  for (let i = 0; i < 6; i += 1) {
    const fx0 = rand(300 + i * 2) * size;
    const fy0 = rand(301 + i * 2) * size;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const fx = fx0 + ox;
        const fy = fy0 + oy;
        if (fx < -12 || fx > size + 12 || fy < -12 || fy > size + 12) continue;
        ctx.fillStyle = "rgba(255, 252, 244, 0.86)";
        for (let p = 0; p < 5; p += 1) {
          const ang = (p * Math.PI * 2) / 5 + i * 0.5;
          ctx.beginPath();
          ctx.arc(
            fx + Math.cos(ang) * 2.8,
            fy + Math.sin(ang) * 2.8,
            1.7,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        ctx.fillStyle = "rgba(244, 192, 82, 0.88)";
        ctx.beginPath();
        ctx.arc(fx, fy, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  cachedGrasslandTexture = createTiledCanvasTexture(canvas, 4, 4);
  return cachedGrasslandTexture;
}

const partMaterialTextures = new Map<PartMaterialKind, THREE.CanvasTexture>();

/**
 * 为 PartPrimitive 的 material 字段生成轻量无缝微纹理（明度中性偏高，仅补充手绘质感而不变脏底色）。
 */
export function getPartMaterialTexture(
  kind?: PartMaterialKind,
): THREE.CanvasTexture | null {
  if (!kind || kind === "matte" || kind === "ceramic") return null;
  if (typeof document === "undefined") return null;

  const cached = partMaterialTextures.get(kind);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const rand = (seed: number) => {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  ctx.fillStyle = "#f5f5f3";
  ctx.fillRect(0, 0, size, size);

  if (kind === "foliage") {
    for (let i = 0; i < 42; i += 1) {
      const px = rand(i * 3 + 1) * size;
      const py = rand(i * 3 + 2) * size;
      const pr = 14 + rand(i * 3 + 3) * 20;
      const bright = i % 3 === 0;
      const tint = bright
        ? "rgba(255, 255, 245, 0.28)"
        : i % 2 === 0
          ? "rgba(218, 224, 210, 0.24)"
          : "rgba(232, 238, 224, 0.22)";

      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          const cx = px + ox;
          const cy = py + oy;
          if (cx + pr < 0 || cx - pr > size || cy + pr < 0 || cy - pr > size) {
            continue;
          }
          const grad = ctx.createRadialGradient(cx, cy, pr * 0.12, cx, cy, pr);
          grad.addColorStop(0, tint);
          grad.addColorStop(1, "rgba(245, 245, 243, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, pr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 细腻叶簇微芽与点彩
    for (let i = 0; i < 34; i += 1) {
      const bx = rand(180 + i * 2) * size;
      const by = rand(181 + i * 2) * size;
      ctx.fillStyle =
        i % 2 === 0 ? "rgba(255, 255, 248, 0.34)" : "rgba(196, 206, 186, 0.24)";
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          const x = bx + ox;
          const y = by + oy;
          if (x < -10 || x > size + 10 || y < -10 || y > size + 10) continue;
          ctx.beginPath();
          ctx.ellipse(x, y, 4.2, 2.3, rand(300 + i) * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (kind === "stone") {
    // 温和横向沉积岩层与微砾石颗粒
    for (let y = 0; y < size; y += 32) {
      ctx.fillStyle =
        (y / 32) % 2 === 0
          ? "rgba(224, 218, 210, 0.24)"
          : "rgba(255, 252, 246, 0.2)";
      ctx.fillRect(0, y, size, 14);
    }
    for (let i = 0; i < 48; i += 1) {
      const px = rand(400 + i * 3) * size;
      const py = rand(401 + i * 3) * size;
      const rx = 4 + rand(402 + i * 3) * 9;
      ctx.fillStyle =
        i % 3 === 0
          ? "rgba(255, 253, 248, 0.26)"
          : "rgba(206, 198, 188, 0.24)";
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          const cx = px + ox;
          const cy = py + oy;
          if (cx + rx < 0 || cx - rx > size || cy + rx < 0 || cy - rx > size) {
            continue;
          }
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, rx * 0.68, rand(500 + i) * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (kind === "wood") {
    for (let y = 0; y < size; y += 16) {
      ctx.fillStyle =
        (y / 16) % 2 === 0
          ? "rgba(232, 224, 212, 0.22)"
          : "rgba(255, 252, 246, 0.16)";
      ctx.fillRect(0, y, size, 8);
    }
    ctx.strokeStyle = "rgba(196, 182, 166, 0.24)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 18; i += 1) {
      const y = (i / 18) * size + rand(600 + i) * 6;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(
        size * 0.33,
        y + (rand(620 + i) - 0.5) * 6,
        size * 0.66,
        y - (rand(640 + i) - 0.5) * 6,
        size,
        y,
      );
      ctx.stroke();
    }
  } else if (kind === "fabric") {
    ctx.strokeStyle = "rgba(218, 212, 202, 0.24)";
    ctx.lineWidth = 1;
    for (let i = 0; i < size; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  } else if (kind === "water") {
    for (let i = 0; i < 20; i += 1) {
      const rx = 20 + rand(700 + i) * 28;
      const cx0 = rand(720 + i) * size;
      const cy0 = rand(740 + i) * size;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.34)";
      ctx.lineWidth = 2;
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          const cx = cx0 + ox;
          const cy = cy0 + oy;
          if (cx + rx < 0 || cx - rx > size || cy + rx < 0 || cy - rx > size) {
            continue;
          }
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, rx * 0.48, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  }

  const repeat = kind === "foliage" || kind === "stone" ? 2 : 1;
  const tex = createTiledCanvasTexture(canvas, repeat, repeat);
  partMaterialTextures.set(kind, tex);
  return tex;
}
