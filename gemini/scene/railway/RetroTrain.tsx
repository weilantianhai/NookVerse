import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useStationStore } from "../../state/stationStore";
import { soundEngine } from "../../audio/soundEngine";
import {
  PALETTE,
  TOON_GRADIENT_3,
  TOON_GRADIENT_4,
  Toon,
  useCanvasTexture,
} from "../toonMaterials";

const CAR_LENGTH = 6.2;
const CAR_WIDTH = 2.1;
const CAR_HEIGHT = 2.45;
const CAR_BOTTOM_Y = 0.58;
const CAR_CENTER_Y = CAR_BOTTOM_Y + CAR_HEIGHT / 2;

function drawRollSign(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.fillStyle = "#1b2838";
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#ff80ab";
  ctx.font = "bold 26px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("🌸 桜ノ花 行き", width / 2, height / 2 - 2);

  ctx.fillStyle = "#cfd8dc";
  ctx.font = "14px sans-serif";
  ctx.fillText("LOCAL · 普通", width / 2, height / 2 + 22);
}

function Pantograph() {
  return (
    <group position={[0, CAR_BOTTOM_Y + CAR_HEIGHT + 0.1, 0]}>
      {/* 4 Insulators */}
      {[
        [-0.45, -0.35],
        [0.45, -0.35],
        [-0.45, 0.35],
        [0.45, 0.35],
      ].map(([ox, oz], idx) => (
        <mesh key={idx} position={[ox, 0.08, oz]} castShadow>
          <cylinderGeometry args={[0.045, 0.055, 0.16, 8]} />
          <Toon color="#cfd8dc" />
        </mesh>
      ))}

      {/* Base mounting frame */}
      <mesh position={[0, 0.18, 0]} castShadow>
        <boxGeometry args={[1.1, 0.04, 0.85]} />
        <Toon color="#37474f" />
      </mesh>

      {/* Lower arms */}
      <mesh position={[-0.32, 0.45, 0]} rotation={[0, 0, 0.52]} castShadow>
        <boxGeometry args={[0.05, 0.65, 0.05]} />
        <Toon color="#ff5722" />
      </mesh>
      <mesh position={[0.32, 0.45, 0]} rotation={[0, 0, -0.52]} castShadow>
        <boxGeometry args={[0.05, 0.65, 0.05]} />
        <Toon color="#ff5722" />
      </mesh>

      {/* Upper diamond arms */}
      <mesh position={[-0.15, 0.82, 0]} rotation={[0, 0, -0.42]} castShadow>
        <boxGeometry args={[0.04, 0.55, 0.04]} />
        <Toon color="#ff5722" />
      </mesh>
      <mesh position={[0.15, 0.82, 0]} rotation={[0, 0, 0.42]} castShadow>
        <boxGeometry args={[0.04, 0.55, 0.04]} />
        <Toon color="#ff5722" />
      </mesh>

      {/* Collector shoe (Contact wire bar) */}
      <mesh position={[0, 1.05, 0]} castShadow>
        <boxGeometry args={[1.5, 0.05, 0.12]} />
        <Toon color="#e0e0e0" />
      </mesh>
    </group>
  );
}

function BogieWheelSet({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Bogie frame */}
      <mesh position={[0, 0.32, 0]} castShadow>
        <boxGeometry args={[1.8, 0.14, 1.6]} />
        <Toon color={PALETTE.trainUndercarriage} />
      </mesh>

      {/* 4 Wheels */}
      {[-0.65, 0.65].map((wx) =>
        [-0.72, 0.72].map((wz, widx) => (
          <group key={`${wx}-${widx}`} position={[wx, 0.28, wz]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.28, 0.28, 0.08, 16]} />
              <Toon color="#455a64" />
            </mesh>
            {/* Wheel rim flange */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.31, 0.31, 0.02, 16]} />
              <Toon color="#78909c" />
            </mesh>
          </group>
        )),
      )}
    </group>
  );
}

interface TrainCarProps {
  isFront?: boolean;
  hasPantograph?: boolean;
  rollSignTex: THREE.CanvasTexture | null;
}

function TrainCar({ isFront = false, hasPantograph = false, rollSignTex }: TrainCarProps) {
  const trainState = useStationStore((state) => state.trainState);
  const timeOfDay = useStationStore((state) => state.timeOfDay);
  const leftDoorRef = useRef<THREE.Mesh>(null);
  const rightDoorRef = useRef<THREE.Mesh>(null);

  const isDark = timeOfDay < 6.5 || timeOfDay > 18.2;

  useFrame(() => {
    const doorOpenDist = trainState.doors * 0.42;
    if (leftDoorRef.current) leftDoorRef.current.position.x = -1.55 - doorOpenDist;
    if (rightDoorRef.current) rightDoorRef.current.position.x = -1.15 + doorOpenDist;
  });

  return (
    <group>
      {/* Undercarriage Bogies */}
      <BogieWheelSet position={[-1.8, 0, 0]} />
      <BogieWheelSet position={[1.8, 0, 0]} />

      {/* Main Body - Cream Top Half */}
      <mesh position={[0, CAR_CENTER_Y + 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[CAR_LENGTH, CAR_HEIGHT * 0.58, CAR_WIDTH]} />
        <Toon color={PALETTE.trainBodyCream} gradient={TOON_GRADIENT_4} />
      </mesh>

      {/* Main Body - Classic Retro Green Lower Half */}
      <mesh position={[0, CAR_CENTER_Y - 0.48, 0]} castShadow receiveShadow>
        <boxGeometry args={[CAR_LENGTH, CAR_HEIGHT * 0.46, CAR_WIDTH + 0.02]} />
        <Toon color={PALETTE.trainGreen} gradient={TOON_GRADIENT_3} />
      </mesh>

      {/* Gold Trim Line dividing cream and green */}
      <mesh position={[0, CAR_CENTER_Y - 0.18, 0]}>
        <boxGeometry args={[CAR_LENGTH + 0.01, 0.06, CAR_WIDTH + 0.03]} />
        <Toon color="#ffd54f" />
      </mesh>

      {/* Rounded Arched Roof */}
      <mesh position={[0, CAR_BOTTOM_Y + CAR_HEIGHT + 0.08, 0]} castShadow>
        <boxGeometry args={[CAR_LENGTH - 0.2, 0.22, CAR_WIDTH - 0.15]} />
        <Toon color={PALETTE.trainRoofGray} />
      </mesh>

      {/* Front Cab Details (if isFront) */}
      {isFront ? (
        <group position={[-CAR_LENGTH / 2, CAR_CENTER_Y, 0]}>
          {/* Rounded Nose Cap */}
          <mesh position={[-0.15, 0, 0]} scale={[0.35, 1, 1]} castShadow>
            <sphereGeometry args={[1.05, 16, 12]} />
            <Toon color={PALETTE.trainGreen} />
          </mesh>

          {/* Front Curved Windshield */}
          <mesh position={[-0.22, 0.32, 0]}>
            <boxGeometry args={[0.08, 0.72, 1.3]} />
            <Toon
              color={PALETTE.trainWindowGlass}
              transparent
              opacity={0.88}
              emissive={isDark ? PALETTE.trainWindowNightGlow : "#000000"}
              emissiveIntensity={isDark ? 0.35 : 0}
            />
          </mesh>

          {/* Destination Roll Sign (行先表示器) */}
          {rollSignTex ? (
            <mesh position={[-0.26, 0.88, 0]} rotation={[0, -Math.PI / 2, 0]}>
              <planeGeometry args={[0.9, 0.32]} />
              <meshBasicMaterial map={rollSignTex} />
            </mesh>
          ) : null}

          {/* Dual Headlights */}
          <group position={[-0.32, -0.15, 0]}>
            {[-0.45, 0.45].map((zPos, idx) => (
              <group key={idx} position={[0, 0, zPos]}>
                <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.11, 0.13, 0.15, 12]} />
                  <Toon color="#37474f" />
                </mesh>
                <mesh position={[-0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <circleGeometry args={[0.09, 12]} />
                  <Toon
                    color={PALETTE.trainHeadlight}
                    emissive={PALETTE.trainHeadlight}
                    emissiveIntensity={isDark ? 2.5 : 0.6}
                  />
                </mesh>
                {/* Night Headlight Cone / Spotlight */}
                {isDark ? (
                  <spotLight
                    position={[-0.1, 0, 0]}
                    target-position={[-18, -0.5, zPos]}
                    color="#fff9c4"
                    intensity={2.8}
                    angle={0.42}
                    penumbra={0.5}
                    distance={26}
                  />
                ) : null}
              </group>
            ))}
          </group>

          {/* Center Pilot Cowcatcher / Snowplow */}
          <mesh position={[-0.25, -CAR_HEIGHT / 2 + 0.18, 0]} castShadow>
            <boxGeometry args={[0.2, 0.28, 1.5]} />
            <Toon color="#263238" />
          </mesh>
        </group>
      ) : null}

      {/* Side Passenger Windows (Platform side z = -CAR_WIDTH/2) */}
      {[-2.0, -0.6, 0.6, 2.0].map((xOffset, idx) => (
        <group key={idx} position={[xOffset, CAR_CENTER_Y + 0.28, -CAR_WIDTH / 2 - 0.01]}>
          <mesh>
            <planeGeometry args={[0.78, 0.68]} />
            <Toon
              color={PALETTE.trainWindowGlass}
              emissive={isDark ? PALETTE.trainWindowNightGlow : "#000000"}
              emissiveIntensity={isDark ? 0.75 : 0}
            />
          </mesh>
        </group>
      ))}

      {/* Passenger Cabin Interior Glow PointLight at night */}
      {isDark ? (
        <pointLight
          position={[0, CAR_CENTER_Y + 0.2, 0]}
          color="#ffe082"
          intensity={1.8}
          distance={5.5}
        />
      ) : null}

      {/* Animated Passenger Double Sliding Doors (Platform side) */}
      <group position={[0, CAR_CENTER_Y - 0.05, -CAR_WIDTH / 2 - 0.02]}>
        {/* Door Frame */}
        <mesh position={[-1.35, 0, 0]}>
          <planeGeometry args={[0.95, 1.55]} />
          <Toon color="#37474f" />
        </mesh>
        {/* Left Sliding Leaf */}
        <mesh ref={leftDoorRef} position={[-1.55, 0, 0.01]} castShadow>
          <planeGeometry args={[0.42, 1.48]} />
          <Toon color={PALETTE.trainGreen} />
        </mesh>
        {/* Right Sliding Leaf */}
        <mesh ref={rightDoorRef} position={[-1.15, 0, 0.01]} castShadow>
          <planeGeometry args={[0.42, 1.48]} />
          <Toon color={PALETTE.trainGreen} />
        </mesh>
      </group>

      {/* Pantograph on roof */}
      {hasPantograph ? <Pantograph /> : null}
    </group>
  );
}

export function RetroTrain() {
  const trainState = useStationStore((state) => state.trainState);
  const setTrainState = useStationStore((state) => state.setTrainState);
  const trainSpeedMult = useStationStore((state) => state.trainSpeedMult);
  const whistleTrigger = useStationStore((state) => state.whistleTrigger);

  const groupRef = useRef<THREE.Group>(null);
  const rollSignTex = useCanvasTexture(512, 128, drawRollSign);

  const lastWhistle = useRef(0);
  const lastClickClack = useRef(0);

  // Trigger whistle when button clicked
  useFrame(() => {
    if (whistleTrigger !== lastWhistle.current) {
      lastWhistle.current = whistleTrigger;
      soundEngine.playTrainWhistle();
    }
  });

  useFrame((state, delta) => {
    const cycleDur = 56 / trainSpeedMult;
    let cycle = (trainState.cycleTime + delta) % cycleDur;

    let posX = 26;
    let phase = trainState.phase;
    let doors = 0;
    let barrier = 0;
    let crossingBlink = false;

    // Timeline of train movement:
    // 0s - 12s: Approaching station from right (+26m) to platform stop (0m)
    // 12s - 36s: Dwelling at platform (doors open, passengers board)
    // 36s - 48s: Departing station to left (0m to -26m)
    // 48s - 56s: Reset / Waiting for next train
    if (cycle < 12) {
      phase = "arriving";
      const t = cycle / 12;
      // Ease out cubic deceleration
      posX = 26 * Math.pow(1 - t, 3);
      doors = 0;
      barrier = t > 0.25 ? 1 : t * 4;
      crossingBlink = true;

      // Play click-clack track sounds periodically
      if (cycle - lastClickClack.current > 1.8) {
        lastClickClack.current = cycle;
        soundEngine.playRailClickClack();
      }
    } else if (cycle < 36) {
      phase = "dwelling";
      posX = 0;
      barrier = 1;
      crossingBlink = true;

      if (cycle < 16) {
        // Doors smoothly sliding open
        doors = (cycle - 12) / 4;
      } else if (cycle < 32) {
        doors = 1.0;
      } else {
        // Doors closing
        doors = 1.0 - (cycle - 32) / 4;
      }
    } else if (cycle < 48) {
      phase = "departing";
      const t = (cycle - 36) / 12;
      // Ease in cubic acceleration
      posX = -26 * Math.pow(t, 2.5);
      doors = 0;
      barrier = t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) * 3);
      crossingBlink = t < 0.7;

      if (cycle - lastClickClack.current > 1.6) {
        lastClickClack.current = cycle;
        soundEngine.playRailClickClack();
      }
    } else {
      phase = "off";
      posX = -26;
      doors = 0;
      barrier = 0;
      crossingBlink = false;
    }

    setTrainState({
      x: posX,
      doors,
      phase,
      cycleTime: cycle,
      crossingBarrier: barrier,
      crossingBlink,
    });

    if (groupRef.current) {
      groupRef.current.position.x = posX;
      // Subtle dynamic body bounce
      const speed = Math.abs(posX - (groupRef.current.userData.lastX ?? posX)) / delta;
      groupRef.current.userData.lastX = posX;
      groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 14) * Math.min(0.015, speed * 0.003);
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, 2.8]}>
      {/* Lead Front Car (With Pantograph & Cab Nose) */}
      <group position={[-3.3, 0, 0]}>
        <TrainCar isFront hasPantograph rollSignTex={rollSignTex} />
      </group>

      {/* Trailing Second Car */}
      <group position={[3.3, 0, 0]}>
        <TrainCar rollSignTex={rollSignTex} />
      </group>

      {/* Flexible Car Coupler / Gangway accordion connection */}
      <mesh position={[0, CAR_CENTER_Y, 0]} castShadow>
        <boxGeometry args={[0.55, 1.8, 1.3]} />
        <Toon color="#212121" />
      </mesh>
    </group>
  );
}
