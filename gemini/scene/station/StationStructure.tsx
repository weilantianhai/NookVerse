import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useStationStore } from "../../state/stationStore";
import {
  PALETTE,
  TOON_GRADIENT_3,
  TOON_GRADIENT_4,
  Toon,
  useCanvasTexture,
} from "../toonMaterials";

function drawMainStationSign(ctx: CanvasRenderingContext2D, width: number, height: number) {
  // White board with navy blue borders
  ctx.fillStyle = "#fafafa";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "#1a237e";
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, width - 16, height - 16);

  // Top cherry blossom icon
  ctx.fillStyle = "#e91e63";
  ctx.font = "bold 34px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("🌸", width / 2, 48);

  // Main station Kanji
  ctx.fillStyle = "#212121";
  ctx.font = "bold 88px 'Noto Serif JP', 'Yu Mincho', serif";
  ctx.fillText("桜 ノ 花", width / 2, 145);

  // Hiragana
  ctx.fillStyle = "#424242";
  ctx.font = "28px sans-serif";
  ctx.fillText("さくらのはな", width / 2, 185);

  // Romaji
  ctx.fillStyle = "#757575";
  ctx.font = "20px sans-serif";
  ctx.fillText("SAKURANOHANA", width / 2, 215);

  // Horizontal blue arrow band
  ctx.fillStyle = "#1a237e";
  ctx.fillRect(24, 235, width - 48, 4);

  // Next and Previous station indicators
  ctx.font = "bold 20px sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "#1a237e";
  ctx.fillText("◀ かすみがおか (霞ヶ丘)", 36, 270);

  ctx.textAlign = "right";
  ctx.fillText("つきみざか (月見坂) ▶", width - 36, 270);
}

function drawTimetable(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.fillStyle = "#fffdf7";
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#37474f";
  ctx.font = "bold 18px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("時刻表 · TIMETABLE", width / 2, 28);

  ctx.fillStyle = "#00796b";
  ctx.fillRect(16, 36, width - 32, 2);

  const times = [
    ["06", "12  38  54"],
    ["07", "08  22  35  50"],
    ["08", "05  20  42"],
    ["09", "15  45"],
    ["12", "00  30"],
    ["16", "18  42"],
    ["17", "05  24  50"],
    ["18", "12  36"],
    ["21", "04  45"],
  ];

  ctx.textAlign = "left";
  times.forEach(([hour, mins], idx) => {
    const y = 68 + idx * 28;
    ctx.fillStyle = "#e53935";
    ctx.font = "bold 15px monospace";
    ctx.fillText(hour, 24, y);

    ctx.fillStyle = "#263238";
    ctx.font = "14px monospace";
    ctx.fillText(mins, 65, y);
  });
}

function drawClockFace(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const cx = width / 2;
  const cy = height / 2;
  const r = width / 2 - 12;

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#212121";
  ctx.lineWidth = 8;
  ctx.stroke();

  // Hour tick marks
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const len = isMajor ? 16 : 8;
    const x1 = cx + Math.cos(angle) * (r - 4);
    const y1 = cy + Math.sin(angle) * (r - 4);
    const x2 = cx + Math.cos(angle) * (r - 4 - len);
    const y2 = cy + Math.sin(angle) * (r - 4 - len);

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = isMajor ? 5 : 2.5;
    ctx.stroke();
  }
}

export function StationStructure() {
  const timeOfDay = useStationStore((state) => state.timeOfDay);
  const isNight = timeOfDay < 6.5 || timeOfDay > 18.2;

  const clockHandRef = useRef<THREE.Group>(null);
  const signTex = useCanvasTexture(512, 300, drawMainStationSign);
  const timetableTex = useCanvasTexture(256, 360, drawTimetable);
  const clockFaceTex = useCanvasTexture(256, 256, drawClockFace);

  useFrame((state) => {
    if (clockHandRef.current) {
      // Rotate second hand
      clockHandRef.current.rotation.z = -state.clock.elapsedTime * 0.8;
    }
  });

  return (
    <group>
      {/* ----------------- Concrete Raised Platform ----------------- */}
      <group position={[0, 0, -0.6]}>
        {/* Main Platform Deck (Length 20m, Depth 3.6m, Height 0.5m) */}
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[20.5, 0.5, 3.8]} />
          <Toon color={PALETTE.platformConcrete} gradient={TOON_GRADIENT_4} />
        </mesh>

        {/* Yellow Tactile Safety Warning Strip along platform track edge */}
        <mesh position={[0, 0.51, 1.45]} receiveShadow>
          <boxGeometry args={[20.4, 0.02, 0.35]} />
          <Toon color={PALETTE.platformEdgeYellow} />
        </mesh>
        {/* White Safety Line */}
        <mesh position={[0, 0.515, 1.15]} receiveShadow>
          <boxGeometry args={[20.4, 0.015, 0.08]} />
          <Toon color="#ffffff" />
        </mesh>

        {/* Access stairs at platform ends */}
        <mesh position={[-10.6, 0.12, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.7, 0.25, 3.8]} />
          <Toon color={PALETTE.platformConcrete} />
        </mesh>
        <mesh position={[10.6, 0.12, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.7, 0.25, 3.8]} />
          <Toon color={PALETTE.platformConcrete} />
        </mesh>
      </group>

      {/* ----------------- Traditional Japanese Wooden Waiting Shelter ----------------- */}
      <group position={[0, 0.5, -1.8]}>
        {/* Timber Post Columns */}
        {[-5.5, -2.0, 2.0, 5.5].map((px, idx) => (
          <group key={idx} position={[px, 0, 0]}>
            {/* Front Post */}
            <mesh position={[0, 1.45, 0.9]} castShadow>
              <boxGeometry args={[0.18, 2.9, 0.18]} />
              <Toon color={PALETTE.stationPostDark} />
            </mesh>
            {/* Rear Post */}
            <mesh position={[0, 1.45, -0.9]} castShadow>
              <boxGeometry args={[0.18, 2.9, 0.18]} />
              <Toon color={PALETTE.stationPostDark} />
            </mesh>
            {/* Angle Brackets */}
            <mesh position={[0, 2.65, 0]} rotation={[0.45, 0, 0]} castShadow>
              <boxGeometry args={[0.12, 0.8, 0.12]} />
              <Toon color={PALETTE.stationPostDark} />
            </mesh>
          </group>
        ))}

        {/* Longitudinal Roof Beams */}
        <mesh position={[0, 2.9, 0.9]} castShadow>
          <boxGeometry args={[13.2, 0.18, 0.16]} />
          <Toon color={PALETTE.stationPostDark} />
        </mesh>
        <mesh position={[0, 2.9, -0.9]} castShadow>
          <boxGeometry args={[13.2, 0.18, 0.16]} />
          <Toon color={PALETTE.stationPostDark} />
        </mesh>

        {/* Slanted Traditional Tiled Roof Canopy */}
        <mesh
          position={[0, 3.25, 0.1]}
          rotation={[0.16, 0, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[13.6, 0.14, 2.6]} />
          <Toon color={PALETTE.stationTileRoof} gradient={TOON_GRADIENT_4} />
        </mesh>

        {/* Rear Weathered Wooden Windbreak Wall (Shelter back) */}
        <mesh position={[0, 1.35, -0.92]} castShadow receiveShadow>
          <boxGeometry args={[8.8, 2.1, 0.08]} />
          <Toon color={PALETTE.stationWallWood} />
        </mesh>

        {/* Timetable Board on wall */}
        {timetableTex ? (
          <mesh position={[-2.8, 1.4, -0.86]}>
            <planeGeometry args={[0.85, 1.2]} />
            <meshBasicMaterial map={timetableTex} />
          </mesh>
        ) : null}

        {/* Nostalgic Anime Travel Poster ("青春18きっぷ · 花吹雪") */}
        <mesh position={[2.8, 1.4, -0.86]}>
          <planeGeometry args={[0.85, 1.2]} />
          <Toon color="#ffd6e0" />
        </mesh>
        <mesh position={[2.8, 1.8, -0.85]}>
          <planeGeometry args={[0.75, 0.2]} />
          <Toon color="#c2185b" />
        </mesh>

        {/* Hanging Station Lanterns under the roof */}
        {[-3.8, 0, 3.8].map((lx, idx) => (
          <group key={idx} position={[lx, 2.7, 0]}>
            {/* Hanging rod */}
            <mesh position={[0, 0.15, 0]} castShadow>
              <cylinderGeometry args={[0.015, 0.015, 0.32, 8]} />
              <Toon color="#263238" />
            </mesh>
            {/* Lantern Cap */}
            <mesh position={[0, -0.02, 0]} castShadow>
              <coneGeometry args={[0.22, 0.12, 12]} />
              <Toon color="#37474f" />
            </mesh>
            {/* Glowing Amber Bulb */}
            <mesh position={[0, -0.12, 0]}>
              <sphereGeometry args={[0.085, 12, 10]} />
              <Toon
                color={PALETTE.lanternGlow}
                emissive={PALETTE.lanternGlow}
                emissiveIntensity={isNight ? 2.5 : 0.4}
              />
            </mesh>
            {/* Night Warm PointLight */}
            {isNight ? (
              <pointLight
                position={[0, -0.2, 0]}
                color="#ffa726"
                intensity={1.8}
                distance={5.5}
                castShadow
              />
            ) : null}
          </group>
        ))}

        {/* Vintage Double-Sided Station Clock */}
        <group position={[0, 2.5, 0.95]}>
          {/* Iron mounting bracket */}
          <mesh position={[0, 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 0.5, 8]} />
            <Toon color="#263238" />
          </mesh>
          {/* Circular Clock Drum */}
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.34, 0.34, 0.12, 24]} />
            <Toon color="#37474f" />
          </mesh>
          {/* Clock Dial Facing Platform */}
          {clockFaceTex ? (
            <mesh position={[0, 0, 0.065]}>
              <planeGeometry args={[0.62, 0.62]} />
              <meshBasicMaterial map={clockFaceTex} transparent />
            </mesh>
          ) : null}
          {/* Clock Dial Facing Back */}
          {clockFaceTex ? (
            <mesh position={[0, 0, -0.065]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[0.62, 0.62]} />
              <meshBasicMaterial map={clockFaceTex} transparent />
            </mesh>
          ) : null}
          {/* Animated Second Hand */}
          <group ref={clockHandRef} position={[0, 0, 0.07]}>
            <mesh position={[0, 0.11, 0]}>
              <boxGeometry args={[0.015, 0.22, 0.005]} />
              <Toon color="#d32f2f" />
            </mesh>
          </group>
        </group>
      </group>

      {/* ----------------- Handcrafted Wooden Station Name Signboard ----------------- */}
      <group position={[0, 0.5, 0.6]}>
        {/* Signboard Board Structure */}
        {signTex ? (
          <mesh position={[0, 1.85, 0]} castShadow>
            <boxGeometry args={[2.4, 1.45, 0.06]} />
            <Toon color="#ffffff" />
          </mesh>
        ) : null}
        {signTex ? (
          <mesh position={[0, 1.85, 0.035]}>
            <planeGeometry args={[2.3, 1.35]} />
            <meshBasicMaterial map={signTex} />
          </mesh>
        ) : null}
        {signTex ? (
          <mesh position={[0, 1.85, -0.035]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[2.3, 1.35]} />
            <meshBasicMaterial map={signTex} />
          </mesh>
        ) : null}
        {/* Two Cedar Supporting Legs */}
        {[-0.95, 0.95].map((legX, idx) => (
          <mesh key={idx} position={[legX, 0.95, 0]} castShadow>
            <cylinderGeometry args={[0.065, 0.065, 1.9, 10]} />
            <Toon color={PALETTE.stationPostDark} />
          </mesh>
        ))}
      </group>

      {/* ----------------- Iconic Japanese Round Red Postbox (丸型郵便ポスト) ----------------- */}
      <group position={[-7.5, 0.5, 0.2]}>
        {/* Base Rim */}
        <mesh position={[0, 0.08, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.28, 0.16, 16]} />
          <Toon color="#263238" />
        </mesh>
        {/* Main Red Cylindrical Body */}
        <mesh position={[0, 0.65, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.24, 1.0, 16]} />
          <Toon color={PALETTE.postboxRed} />
        </mesh>
        {/* Domed Cap */}
        <mesh position={[0, 1.22, 0]} castShadow>
          <sphereGeometry args={[0.26, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <Toon color={PALETTE.postboxCap} />
        </mesh>
        {/* Mail Drop Slot */}
        <mesh position={[0, 0.88, 0.23]} castShadow>
          <boxGeometry args={[0.22, 0.04, 0.04]} />
          <Toon color="#212121" />
        </mesh>
        {/* "〒" (Japanese Postal Symbol) */}
        <mesh position={[0, 0.72, 0.242]}>
          <boxGeometry args={[0.12, 0.02, 0.01]} />
          <Toon color="#ffffff" />
        </mesh>
        <mesh position={[0, 0.64, 0.242]}>
          <boxGeometry args={[0.02, 0.14, 0.01]} />
          <Toon color="#ffffff" />
        </mesh>
      </group>

      {/* ----------------- Commuter Bicycle ----------------- */}
      <group position={[-5.8, 0.5, -2.1]} rotation={[0, 0.35, 0.1]}>
        {/* Wheels */}
        {[-0.6, 0.6].map((bx, idx) => (
          <mesh key={idx} position={[bx, 0.35, 0]} rotation={[0, 0, 0]} castShadow>
            <torusGeometry args={[0.34, 0.025, 8, 20]} />
            <Toon color="#37474f" />
          </mesh>
        ))}
        {/* Diamond Frame */}
        <mesh position={[0, 0.45, 0]} rotation={[0, 0, 0.35]} castShadow>
          <cylinderGeometry args={[0.02, 0.02, 0.65, 6]} />
          <Toon color="#00897b" />
        </mesh>
        <mesh position={[-0.28, 0.45, 0]} rotation={[0, 0, -0.45]} castShadow>
          <cylinderGeometry args={[0.02, 0.02, 0.65, 6]} />
          <Toon color="#00897b" />
        </mesh>
        {/* Handlebars & Basket */}
        <mesh position={[0.55, 0.75, 0]} castShadow>
          <boxGeometry args={[0.04, 0.04, 0.45]} />
          <Toon color="#b0bec5" />
        </mesh>
        <mesh position={[0.62, 0.68, 0]} castShadow>
          <boxGeometry args={[0.24, 0.18, 0.3]} />
          <Toon color="#78909c" />
        </mesh>
        {/* Seat */}
        <mesh position={[-0.22, 0.72, 0]} castShadow>
          <boxGeometry args={[0.22, 0.05, 0.15]} />
          <Toon color="#263238" />
        </mesh>
      </group>
    </group>
  );
}
