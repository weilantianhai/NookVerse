import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";

/**
 * Creates step-gradient textures for Toon (Cel) Shading
 */
function makeGradient(steps: number[]): THREE.DataTexture {
  const data = new Uint8Array(steps);
  const texture = new THREE.DataTexture(data, steps.length, 1, THREE.RedFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

export const TOON_GRADIENT_3 = makeGradient([86, 172, 255]);
export const TOON_GRADIENT_4 = makeGradient([64, 128, 196, 255]);
export const TOON_GRADIENT_SOFT = makeGradient([90, 150, 210, 255]);

export const OUTLINE_COLOR = "#34262d";

export const PALETTE = {
  // Skies & Sun
  skyDayTop: "#56a0df",
  skyDayMid: "#9bcbf0",
  skyDayLow: "#eef6fa",
  skySunsetTop: "#3b3464",
  skySunsetMid: "#c6637b",
  skySunsetLow: "#f9a26c",
  skyNightTop: "#080d1e",
  skyNightMid: "#141c38",
  skyNightLow: "#252b48",
  sunWarm: "#fff6dc",
  sunDusk: "#ff7744",
  sunNight: "#b6caff",

  // Mountains & Fields
  mountainFar: "#8ca89d",
  mountainNear: "#769e7e",
  grassPrimary: "#7cb342",
  grassLight: "#9ccc65",
  grassDark: "#558b2f",
  fieldFlowerWhite: "#ffffff",
  fieldFlowerYellow: "#ffeb3b",
  fieldFlowerPink: "#f48fb1",
  ballastGravel: "#b0a597",
  ballastDark: "#948a7d",

  // Railway
  railSteel: "#a2aab2",
  railDark: "#606870",
  railTieWood: "#5d4838",
  railFastener: "#45484c",

  // Platform & Architecture
  platformConcrete: "#ded5c6",
  platformEdgeYellow: "#f5cb42",
  platformTactile: "#fbc02d",
  stationWallWood: "#eddcc5",
  stationPostDark: "#5c3d2e",
  stationRoofGreen: "#4d736c",
  stationRoofDark: "#37524d",
  stationTileRoof: "#4a535e",
  lanternGlow: "#ffa726",
  lanternGlass: "#fff3e0",

  // Retro Japanese Train (Classic Enoden / Rural EMU)
  trainBodyCream: "#fdf8ec",
  trainGreen: "#396552",
  trainGreenDark: "#264437",
  trainSakuraPink: "#f8bbd0",
  trainStripeAccent: "#d32f2f",
  trainRoofGray: "#d5d5d5",
  trainUndercarriage: "#383634",
  trainWindowGlass: "#607d8b",
  trainWindowNightGlow: "#ffe082",
  trainHeadlight: "#fff9c4",
  trainTaillight: "#ff1744",

  // Sakura Cherry Blossoms
  sakuraTrunk: "#5c3d2e",
  sakuraBranch: "#724e3d",
  sakuraBlush: "#fce4ec",
  sakuraPink: "#f8bbd0",
  sakuraVibrant: "#f06292",
  sakuraDeep: "#e91e63",
  sakuraPetalTip: "#ffffff",

  // Crossing & Signs
  crossingYellow: "#ffcc00",
  crossingBlack: "#212121",
  crossingRedBeacon: "#ff1744",
  signWhite: "#fdfdfd",
  signNavy: "#1a237e",
  signWoodBoard: "#795548",

  // Cat & Small Props
  catWhite: "#ffffff",
  catOrange: "#ef6c00",
  catBlack: "#263238",
  vendingRed: "#d32f2f",
  vendingBlue: "#1976d2",
  postboxRed: "#e53935",
  postboxCap: "#b71c1c",
} as const;

interface ToonProps {
  color?: string;
  gradient?: THREE.Texture;
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  map?: THREE.Texture | null;
  depthWrite?: boolean;
  roughness?: number;
}

export function Toon({
  color = "#ffffff",
  gradient = TOON_GRADIENT_3,
  emissive = "#000000",
  emissiveIntensity = 0,
  transparent = false,
  opacity = 1,
  side = THREE.FrontSide,
  map = null,
  depthWrite = true,
}: ToonProps) {
  return (
    <meshToonMaterial
      color={color}
      gradientMap={gradient}
      emissive={emissive}
      emissiveIntensity={emissiveIntensity}
      transparent={transparent}
      opacity={opacity}
      side={side}
      map={map}
      depthWrite={depthWrite}
    />
  );
}

/**
 * Reusable helper hook to draw crisp 2D textures onto Canvas in 3D
 */
export function useCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
  deps: unknown[] = [],
): THREE.CanvasTexture | null {
  const [texture, setTexture] = useState<THREE.CanvasTexture | null>(null);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    draw(ctx, width, height);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    setTexture(tex);

    return () => {
      tex.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height, ...deps]);

  return texture;
}
