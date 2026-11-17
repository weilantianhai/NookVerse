import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useStationStore } from "../../state/stationStore";
import { PALETTE, TOON_GRADIENT_4, Toon } from "../toonMaterials";

interface SkyPresetKey {
  h: number;
  skyTop: string;
  skyMid: string;
  skyLow: string;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  fogColor: string;
  isNight: number;
}

const SKY_KEYS: SkyPresetKey[] = [
  {
    h: 0, // Midnight
    skyTop: "#060914",
    skyMid: "#10162a",
    skyLow: "#1e2742",
    sunColor: "#98b6f5",
    sunIntensity: 0.35,
    hemiSky: "#1d294d",
    hemiGround: "#0a0e18",
    fogColor: "#101728",
    isNight: 1,
  },
  {
    h: 5.5, // Dawn
    skyTop: "#33416b",
    skyMid: "#826a85",
    skyLow: "#e09f87",
    sunColor: "#ffaa70",
    sunIntensity: 1.0,
    hemiSky: "#5b6e9e",
    hemiGround: "#2a1e22",
    fogColor: "#6c5970",
    isNight: 0.4,
  },
  {
    h: 7.5, // Early Morning
    skyTop: "#56a0df",
    skyMid: "#beddf5",
    skyLow: "#ffe7d0",
    sunColor: "#ffdfa8",
    sunIntensity: 1.8,
    hemiSky: "#b5d8f6",
    hemiGround: "#635848",
    fogColor: "#e6d5cb",
    isNight: 0,
  },
  {
    h: 12.0, // Midday Spring
    skyTop: "#4d9ee6",
    skyMid: "#aee0f7",
    skyLow: "#edf7fa",
    sunColor: "#fffbe8",
    sunIntensity: 2.2,
    hemiSky: "#c6e5ff",
    hemiGround: "#7b725c",
    fogColor: "#dbeef5",
    isNight: 0,
  },
  {
    h: 17.2, // Golden Sunset / Twilight (Signature anime magic hour)
    skyTop: "#363363",
    skyMid: "#ba5878",
    skyLow: "#fca36d",
    sunColor: "#ff914d",
    sunIntensity: 2.0,
    hemiSky: "#df9baf",
    hemiGround: "#5a3a41",
    fogColor: "#f7bfab",
    isNight: 0.2,
  },
  {
    h: 19.5, // Dusk to Evening
    skyTop: "#171a38",
    skyMid: "#3d3257",
    skyLow: "#7b4f62",
    sunColor: "#d96f5b",
    sunIntensity: 0.7,
    hemiSky: "#3d3b63",
    hemiGround: "#1b1420",
    fogColor: "#2f2845",
    isNight: 0.8,
  },
  {
    h: 24, // Midnight wrap
    skyTop: "#060914",
    skyMid: "#10162a",
    skyLow: "#1e2742",
    sunColor: "#98b6f5",
    sunIntensity: 0.35,
    hemiSky: "#1d294d",
    hemiGround: "#0a0e18",
    fogColor: "#101728",
    isNight: 1,
  },
];

function lerpColor(c1: string, c2: string, t: number): THREE.Color {
  const colA = new THREE.Color(c1);
  const colB = new THREE.Color(c2);
  return colA.lerp(colB, t);
}

function sampleSky(time: number) {
  const t = (time % 24 + 24) % 24;
  let idx = 0;
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    if (t >= SKY_KEYS[i].h && t <= SKY_KEYS[i + 1].h) {
      idx = i;
      break;
    }
  }
  const k0 = SKY_KEYS[idx];
  const k1 = SKY_KEYS[idx + 1];
  const alpha = (t - k0.h) / (k1.h - k0.h);

  return {
    skyTop: lerpColor(k0.skyTop, k1.skyTop, alpha),
    skyMid: lerpColor(k0.skyMid, k1.skyMid, alpha),
    skyLow: lerpColor(k0.skyLow, k1.skyLow, alpha),
    sunColor: lerpColor(k0.sunColor, k1.sunColor, alpha),
    sunIntensity: THREE.MathUtils.lerp(k0.sunIntensity, k1.sunIntensity, alpha),
    hemiSky: lerpColor(k0.hemiSky, k1.hemiSky, alpha),
    hemiGround: lerpColor(k0.hemiGround, k1.hemiGround, alpha),
    fogColor: lerpColor(k0.fogColor, k1.fogColor, alpha),
    isNight: THREE.MathUtils.lerp(k0.isNight, k1.isNight, alpha),
  };
}

export function SkyAndAtmosphere() {
  const timeOfDay = useStationStore((state) => state.timeOfDay);
  const autoTime = useStationStore((state) => state.autoTime);
  const setTimeOfDay = useStationStore((state) => state.setTimeOfDay);
  const timeSpeed = useStationStore((state) => state.timeSpeed);

  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const cloudGroupRef = useRef<THREE.Group>(null);
  const starPointsRef = useRef<THREE.Points>(null);
  const firefliesRef = useRef<THREE.Points>(null);

  const skyCanvas = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 512;
    return canvas;
  }, []);

  const skyTexture = useMemo(() => {
    const tex = new THREE.CanvasTexture(skyCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    return tex;
  }, [skyCanvas]);

  // Stars geometry
  const starGeo = useMemo(() => {
    const count = 1200;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.95 + 0.05); // Dome only
      const r = 90 + Math.random() * 8;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  // Fireflies geometry
  const firefliesGeo = useMemo(() => {
    const count = 48;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 36;
      positions[i * 3 + 1] = 0.5 + Math.random() * 2.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 20;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  // Procedural Clouds layout
  const clouds = useMemo(() => {
    return [
      { x: -32, y: 19, z: -48, s: 1.4 },
      { x: -14, y: 22, z: -55, s: 1.8 },
      { x: 12, y: 18, z: -50, s: 1.3 },
      { x: 34, y: 23, z: -56, s: 1.7 },
      { x: -4, y: 15, z: -42, s: 1.1 },
    ].map((c) => ({
      ...c,
      blobs: [
        { dx: -2.8, dy: -0.2, dz: 0, sx: 2.4, sy: 0.9, sz: 1.8 },
        { dx: -0.8, dy: 0.7, dz: 0.3, sx: 2.8, sy: 1.3, sz: 2.2 },
        { dx: 1.6, dy: 0.3, dz: -0.2, sx: 2.5, sy: 1.0, sz: 1.9 },
        { dx: 3.2, dy: -0.3, dz: 0.1, sx: 2.0, sy: 0.8, sz: 1.6 },
      ],
    }));
  }, []);

  useFrame((state, delta) => {
    if (autoTime) {
      const nextTime = (timeOfDay + delta * 0.45 * timeSpeed) % 24;
      setTimeOfDay(nextTime);
    }

    const current = sampleSky(timeOfDay);

    // Update gradient texture on sky canvas
    const ctx = skyCanvas.getContext("2d");
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, current.skyTop.getStyle());
      grad.addColorStop(0.55, current.skyMid.getStyle());
      grad.addColorStop(1, current.skyLow.getStyle());
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 512);
      skyTexture.needsUpdate = true;
    }

    // Update scene fog
    state.scene.fog = new THREE.Fog(current.fogColor.getHex(), 38, 125);

    // Calculate Sun position
    const sunAngle = ((timeOfDay - 6) / 24) * Math.PI * 2;
    const sunDist = 58;
    const sunX = Math.cos(sunAngle) * sunDist * 0.9;
    const sunY = Math.sin(sunAngle) * sunDist;
    const sunZ = -24;

    if (sunLightRef.current) {
      sunLightRef.current.position.set(sunX, Math.max(2, sunY), sunZ);
      sunLightRef.current.color.copy(current.sunColor);
      sunLightRef.current.intensity = current.sunIntensity;
    }

    if (hemiLightRef.current) {
      hemiLightRef.current.color.copy(current.hemiSky);
      hemiLightRef.current.groundColor.copy(current.hemiGround);
    }

    // Animate drifting clouds
    if (cloudGroupRef.current) {
      cloudGroupRef.current.position.x += delta * 0.18;
      if (cloudGroupRef.current.position.x > 50) {
        cloudGroupRef.current.position.x = -50;
      }
    }

    // Stars opacity
    if (starPointsRef.current) {
      const mat = starPointsRef.current.material as THREE.PointsMaterial;
      mat.opacity = THREE.MathUtils.clamp((current.isNight - 0.2) * 1.3, 0, 1);
    }

    // Fireflies floating animation
    if (firefliesRef.current) {
      const mat = firefliesRef.current.material as THREE.PointsMaterial;
      mat.opacity = THREE.MathUtils.clamp(current.isNight * 0.9, 0, 0.85);
      const pos = firefliesGeo.attributes.position;
      const t = state.clock.elapsedTime;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        pos.setY(i, y + Math.sin(t * 1.8 + i) * 0.003);
      }
      pos.needsUpdate = true;
    }
  });

  const skySample = sampleSky(timeOfDay);
  const isNightTime = skySample.isNight > 0.45;

  return (
    <group>
      {/* Dynamic Sky Sphere */}
      <mesh scale={[-1, 1, 1]} rotation={[0, 0, 0]}>
        <sphereGeometry args={[95, 32, 24]} />
        <meshBasicMaterial map={skyTexture} side={THREE.BackSide} />
      </mesh>

      {/* Sun / Moon Orb */}
      <group
        position={[
          Math.cos(((timeOfDay - 6) / 24) * Math.PI * 2) * 58,
          Math.sin(((timeOfDay - 6) / 24) * Math.PI * 2) * 58,
          -26,
        ]}
      >
        <mesh>
          <sphereGeometry args={[isNightTime ? 2.6 : 3.8, 24, 20]} />
          <meshBasicMaterial
            color={isNightTime ? "#e6efff" : "#fff8e1"}
            transparent
            opacity={0.95}
          />
        </mesh>
      </group>

      {/* Twinkling Stars */}
      <points ref={starPointsRef} geometry={starGeo}>
        <pointsMaterial
          size={1.6}
          color="#ffffff"
          transparent
          opacity={0}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

      {/* Fireflies / Glow Spores */}
      <points ref={firefliesRef} geometry={firefliesGeo}>
        <pointsMaterial
          size={2.2}
          color="#ffe082"
          transparent
          opacity={0}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

      {/* Drifting Clouds */}
      <group ref={cloudGroupRef}>
        {clouds.map((c, idx) => (
          <group key={idx} position={[c.x, c.y, c.z]} scale={c.s}>
            {c.blobs.map((b, bIdx) => (
              <mesh
                key={bIdx}
                position={[b.dx, b.dy, b.dz]}
                scale={[b.sx, b.sy, b.sz]}
                castShadow={false}
              >
                <sphereGeometry args={[1.5, 14, 10]} />
                <Toon
                  color={bIdx % 2 === 0 ? "#ffffff" : "#f5e6eb"}
                  gradient={TOON_GRADIENT_4}
                />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Lighting Rig */}
      <directionalLight
        ref={sunLightRef}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={0.5}
        shadow-camera-far={120}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={24}
        shadow-camera-bottom={-16}
        shadow-bias={-0.0004}
      />
      <hemisphereLight ref={hemiLightRef} intensity={0.9} />
      <ambientLight intensity={0.35} />
    </group>
  );
}
