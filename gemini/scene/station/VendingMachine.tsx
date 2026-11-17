import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useStationStore } from "../../state/stationStore";
import { soundEngine } from "../../audio/soundEngine";
import {
  PALETTE,
  TOON_GRADIENT_3,
  Toon,
  useCanvasTexture,
} from "../toonMaterials";

const DRINK_ITEMS = [
  { name: "樱花气泡水 (Sakura Soda)", color: "#ff80ab", price: "¥140" },
  { name: "宇治抹茶 (Uji Matcha)", color: "#4caf50", price: "¥160" },
  { name: "皇家奶茶 (Royal Milk Tea)", color: "#ffb74d", price: "¥150" },
  { name: "炭火黑咖啡 (Boss Black Coffee)", color: "#3e2723", price: "¥130" },
  { name: "波子汽水 (Ramune Soda)", color: "#29b6f6", price: "¥120" },
];

function drawVendingHeader(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#d32f2f";
  ctx.font = "bold 26px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("🌸 SAKURA REFRESH", width / 2, 34);

  ctx.fillStyle = "#1976d2";
  ctx.font = "14px sans-serif";
  ctx.fillText("COLD & HOT · つめた〜い / あたたか〜い", width / 2, 58);
}

export function VendingMachine() {
  const dispenseDrink = useStationStore((state) => state.dispenseDrink);
  const timeOfDay = useStationStore((state) => state.timeOfDay);
  const isNight = timeOfDay < 6.5 || timeOfDay > 18.2;

  const headerTex = useCanvasTexture(512, 128, drawVendingHeader);
  const glowLightRef = useRef<THREE.PointLight>(null);

  const handleClickDrink = (drinkName: string) => {
    soundEngine.playCoinAndCanDrop();
    dispenseDrink(drinkName);
  };

  return (
    <group position={[6.4, 0.5, -1.6]} rotation={[0, -0.15, 0]}>
      {/* Main Outer Steel Cabinet */}
      <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.15, 2.1, 0.85]} />
        <Toon color={PALETTE.vendingRed} gradient={TOON_GRADIENT_3} />
      </mesh>

      {/* Top Header Marquee */}
      {headerTex ? (
        <mesh position={[0, 1.88, 0.43]}>
          <planeGeometry args={[1.02, 0.24]} />
          <meshBasicMaterial map={headerTex} />
        </mesh>
      ) : null}

      {/* Glass Display Showcase Window */}
      <mesh position={[0, 1.28, 0.435]}>
        <planeGeometry args={[1.02, 0.88]} />
        <Toon color="#e0f7fa" transparent opacity={0.65} />
      </mesh>
      {/* Interior Showcase Backing */}
      <mesh position={[0, 1.28, 0.38]}>
        <planeGeometry args={[0.98, 0.84]} />
        <Toon
          color="#ffffff"
          emissive="#ffffff"
          emissiveIntensity={isNight ? 0.85 : 0.25}
        />
      </mesh>

      {/* 2 Shelves of Drink Cans */}
      {[1.48, 1.15].map((shelfY, rowIdx) => (
        <group key={rowIdx} position={[0, shelfY, 0.39]}>
          {DRINK_ITEMS.map((item, colIdx) => {
            const canX = -0.38 + colIdx * 0.19;
            return (
              <group
                key={colIdx}
                position={[canX, 0, 0]}
                onClick={(e) => {
                  e.stopPropagation();
                  handleClickDrink(item.name);
                }}
              >
                {/* Miniature Drink Can */}
                <mesh castShadow>
                  <cylinderGeometry args={[0.045, 0.045, 0.16, 12]} />
                  <Toon color={item.color} />
                </mesh>
                {/* Can top rim */}
                <mesh position={[0, 0.08, 0]}>
                  <cylinderGeometry args={[0.042, 0.042, 0.01, 10]} />
                  <Toon color="#cfd8dc" />
                </mesh>
                {/* Push Button below each can */}
                <mesh position={[0, -0.11, 0.03]} castShadow>
                  <boxGeometry args={[0.07, 0.035, 0.02]} />
                  <Toon
                    color={rowIdx === 0 ? "#29b6f6" : "#ff7043"}
                    emissive={rowIdx === 0 ? "#29b6f6" : "#ff7043"}
                    emissiveIntensity={0.65}
                  />
                </mesh>
              </group>
            );
          })}
        </group>
      ))}

      {/* Coin Slot & Keypad panel */}
      <group position={[0.38, 0.72, 0.43]}>
        {/* Black plate */}
        <mesh>
          <planeGeometry args={[0.18, 0.32]} />
          <Toon color="#212121" />
        </mesh>
        {/* Coin Insert Slot */}
        <mesh position={[0, 0.08, 0.01]}>
          <planeGeometry args={[0.05, 0.01]} />
          <Toon color="#cfd8dc" />
        </mesh>
        {/* Digital Price LED Display */}
        <mesh position={[0, 0.02, 0.01]}>
          <planeGeometry args={[0.12, 0.04]} />
          <Toon color="#00e676" emissive="#00e676" emissiveIntensity={1.2} />
        </mesh>
      </group>

      {/* Drink Collection Tray Door (Bottom) */}
      <group
        position={[0, 0.32, 0.435]}
        onClick={(e) => {
          e.stopPropagation();
          handleClickDrink("随机冰爽饮料 (Surprise Cold Drink)");
        }}
      >
        <mesh castShadow>
          <boxGeometry args={[0.68, 0.28, 0.06]} />
          <Toon color="#37474f" />
        </mesh>
        {/* Push Flap (取り出し口) */}
        <mesh position={[0, 0, 0.035]}>
          <planeGeometry args={[0.62, 0.22]} />
          <Toon color="#546e7a" />
        </mesh>
      </group>

      {/* Night Ambient Machine Underglow */}
      {isNight ? (
        <pointLight
          ref={glowLightRef}
          position={[0, 1.2, 0.7]}
          color="#80d8ff"
          intensity={1.9}
          distance={4.5}
        />
      ) : null}
    </group>
  );
}
