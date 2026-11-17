import { memo, useMemo } from "react";
import * as THREE from "three";
import {
  GRID_SIZE,
  WALL_SEGMENT_HEIGHT,
  WALL_SEGMENT_THICKNESS,
  type TerrainCell,
  type WallSegment,
} from "@/src/types/scene";
import { wallSegmentBaseY } from "@/src/lib/sceneRules";
import { NO_RAYCAST, getBoxGeometry, getRoundedBoxGeometry } from "./geometryCache";
import { ToyOutline } from "./ToyOutline";
import {
  TOY_OUTLINE_COLOR,
  getCachedBasicMaterial,
  getToyToonMaterial,
} from "./toonMaterials";

export interface WallSegmentGhostPreview {
  axis: "x" | "z";
  line: number;
  start: number;
  mode: "add" | "remove";
  valid: boolean;
  baseY: number;
}

interface WallRunView {
  axis: "x" | "z";
  line: number;
  start: number;
  end: number;
  baseY: number;
  color: string;
  trimColor: string;
}

function groupWalls(
  walls: WallSegment[],
  terrain?: TerrainCell[],
): WallRunView[] {
  const groups = new Map<string, WallSegment[]>();
  for (const wall of walls) {
    const baseY = wallSegmentBaseY(wall, terrain);
    const key = `${wall.axis}:${wall.line}:${baseY}:${wall.color}:${wall.trimColor}`;
    const list = groups.get(key) ?? [];
    list.push(wall);
    groups.set(key, list);
  }
  const runs: WallRunView[] = [];
  for (const list of groups.values()) {
    list.sort((a, b) => a.start - b.start);
    let runStart = list[0].start;
    let runEnd = runStart + 1;
    for (let index = 1; index < list.length; index += 1) {
      const wall = list[index];
      if (wall.start === runEnd) {
        runEnd = wall.start + 1;
      } else {
        runs.push({
          axis: list[0].axis,
          line: list[0].line,
          start: runStart,
          end: runEnd,
          baseY: wallSegmentBaseY(list[0], terrain),
          color: list[0].color,
          trimColor: list[0].trimColor,
        });
        runStart = wall.start;
        runEnd = wall.start + 1;
      }
    }
    runs.push({
      axis: list[0].axis,
      line: list[0].line,
      start: runStart,
      end: runEnd,
      baseY: wallSegmentBaseY(list[0], terrain),
      color: list[0].color,
      trimColor: list[0].trimColor,
    });
  }
  return runs;
}

const WallRun = memo(function WallRun({ run }: { run: WallRunView }) {
  const length = run.end - run.start;
  const isX = run.axis === "x";
  const mainMat = useMemo(
    () => getToyToonMaterial(run.color, { gradient: "4" }),
    [run.color],
  );
  const trimMat = useMemo(
    () => getToyToonMaterial(run.trimColor, { gradient: "4" }),
    [run.trimColor],
  );
  const bodyGeo = useMemo(
    () =>
      getRoundedBoxGeometry(
        length,
        WALL_SEGMENT_HEIGHT,
        WALL_SEGMENT_THICKNESS,
        0.035,
      ),
    [length],
  );
  const crownGeo = useMemo(
    () =>
      getRoundedBoxGeometry(
        length + 0.015,
        0.08,
        WALL_SEGMENT_THICKNESS + 0.035,
        0.02,
      ),
    [length],
  );
  const skirtGeo = useMemo(
    () =>
      getRoundedBoxGeometry(
        length,
        0.14,
        WALL_SEGMENT_THICKNESS + 0.03,
        0.02,
      ),
    [length],
  );
  const centerX = isX
    ? (run.start + run.end) / 2 - GRID_SIZE / 2
    : run.line - GRID_SIZE / 2;
  const centerZ = isX
    ? run.line - GRID_SIZE / 2
    : (run.start + run.end) / 2 - GRID_SIZE / 2;
  const rotationY = isX ? 0 : Math.PI / 2;

  return (
    <group
      position={[centerX, run.baseY, centerZ]}
      rotation={[0, rotationY, 0]}
    >
      <mesh
        geometry={bodyGeo}
        material={mainMat}
        position={[0, WALL_SEGMENT_HEIGHT / 2, 0]}
        castShadow
        receiveShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={bodyGeo}
          thickness={2.4}
          color={TOY_OUTLINE_COLOR}
          angle={0}
        />
      </mesh>
      <mesh
        geometry={crownGeo}
        material={trimMat}
        position={[0, WALL_SEGMENT_HEIGHT - 0.04, 0]}
        castShadow
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={crownGeo}
          thickness={2}
          color={TOY_OUTLINE_COLOR}
          angle={0}
        />
      </mesh>
      <mesh
        geometry={skirtGeo}
        material={trimMat}
        position={[0, 0.07, 0]}
        raycast={NO_RAYCAST}
      >
        <ToyOutline
          geometry={skirtGeo}
          thickness={2}
          color={TOY_OUTLINE_COLOR}
          angle={0}
        />
      </mesh>
    </group>
  );
});

const WallRuns = memo(function WallRuns({
  walls,
  terrain,
}: {
  walls: WallSegment[];
  terrain?: TerrainCell[];
}) {
  const runs = useMemo(() => groupWalls(walls, terrain), [walls, terrain]);
  return (
    <group>
      {runs.map((run, index) => (
        <WallRun key={`${run.axis}-${run.line}-${run.start}-${index}`} run={run} />
      ))}
    </group>
  );
});

export const WallGhost = memo(function WallGhost({
  ghost,
}: {
  ghost: WallSegmentGhostPreview;
}) {
  const isX = ghost.axis === "x";
  const centerX = isX
    ? ghost.start - GRID_SIZE / 2 + 0.5
    : ghost.line - GRID_SIZE / 2;
  const centerZ = isX
    ? ghost.line - GRID_SIZE / 2
    : ghost.start - GRID_SIZE / 2 + 0.5;
  const color =
    ghost.mode === "remove"
      ? ghost.valid
        ? "#e6a23c"
        : "#df513e"
      : ghost.valid
        ? "#39a273"
        : "#df513e";

  const bodyMat = useMemo(
    () =>
      getCachedBasicMaterial(color, {
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [color],
  );
  const capMat = useMemo(
    () =>
      getCachedBasicMaterial(color, {
        transparent: true,
        opacity: 0.7,
      }),
    [color],
  );
  const bodyGeo = useMemo(
    () => getBoxGeometry(1, WALL_SEGMENT_HEIGHT, WALL_SEGMENT_THICKNESS),
    [],
  );
  const capGeo = useMemo(
    () => getBoxGeometry(1.02, 0.08, WALL_SEGMENT_THICKNESS + 0.04),
    [],
  );

  return (
    <group
      position={[centerX, ghost.baseY, centerZ]}
      rotation={[0, isX ? 0 : Math.PI / 2, 0]}
    >
      <mesh
        position={[0, WALL_SEGMENT_HEIGHT / 2, 0]}
        geometry={bodyGeo}
        material={bodyMat}
        raycast={NO_RAYCAST}
      />
      <mesh
        position={[0, WALL_SEGMENT_HEIGHT - 0.04, 0]}
        geometry={capGeo}
        material={capMat}
        raycast={NO_RAYCAST}
      />
    </group>
  );
});

export const WallLayer = memo(function WallLayer({
  walls,
  terrain,
  ghost,
}: {
  walls: WallSegment[];
  terrain?: TerrainCell[];
  ghost?: WallSegmentGhostPreview | null;
}) {
  return (
    <group>
      <WallRuns walls={walls} terrain={terrain} />
      {ghost && <WallGhost ghost={ghost} />}
    </group>
  );
});
