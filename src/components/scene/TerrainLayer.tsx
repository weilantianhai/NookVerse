import { memo, useMemo } from "react";
import { type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { type NeighborFlags } from "@/src/lib/sceneRules";
import {
  GRID_SIZE,
  TERRAIN_HEIGHT,
  type PartSpec,
  type TerrainCell,
} from "@/src/types/scene";
import { PartRenderer } from "./PartRenderer";
import { getPlaneGeometry } from "./geometryCache";
import { resolveRenderSpec } from "./presetRefresh";
import { INVISIBLE_HIT_MATERIAL } from "./toonMaterials";

export interface TerrainGhostPreview {
  x: number;
  z: number;
  baseY: number;
  valid: boolean;
  mode: "raise" | "lower";
  spec: PartSpec;
}

const UNIT_PLANE_GEO = getPlaneGeometry(1, 1);

function worldCenter(x: number, z: number): [number, number] {
  return [x - GRID_SIZE / 2 + 0.5, z - GRID_SIZE / 2 + 0.5];
}

const TerrainBlocks = memo(function TerrainBlocks({
  terrain,
  interactive,
  onHoverPoint,
  onPickPoint,
}: {
  terrain: TerrainCell[];
  interactive: boolean;
  onHoverPoint?: (point: THREE.Vector3 | null) => void;
  onPickPoint?: (point: THREE.Vector3) => void;
}) {
  const blocks = useMemo(() => {
    const lookup = new Map<string, TerrainCell>();
    for (const cell of terrain) {
      lookup.set(`${cell.x},${cell.z}`, cell);
    }

    const matchAt = (
      x: number,
      z: number,
      level: number,
      group?: string,
    ): boolean => {
      if (!group) return false;
      const adj = lookup.get(`${x},${z}`);
      const adjSpec = adj?.blocks[level];
      return Boolean(adjSpec && adjSpec.connectGroup === group);
    };

    const matchTopAt = (x: number, z: number, level: number): boolean => {
      const adj = lookup.get(`${x},${z}`);
      return Boolean(adj && adj.blocks.length > level + 1);
    };

    return terrain.flatMap((cell) => {
      const [wx, wz] = worldCenter(cell.x, cell.z);
      return cell.blocks.map((spec, index) => {
        const group = spec.connectGroup;
        const neighbors: NeighborFlags = {
          n: matchAt(cell.x, cell.z - 1, index, group),
          s: matchAt(cell.x, cell.z + 1, index, group),
          e: matchAt(cell.x + 1, cell.z, index, group),
          w: matchAt(cell.x - 1, cell.z, index, group),
        };
        const hasTop = index < cell.blocks.length - 1;
        const topNeighbors: NeighborFlags | undefined = hasTop
          ? {
              n: matchTopAt(cell.x, cell.z - 1, index),
              s: matchTopAt(cell.x, cell.z + 1, index),
              e: matchTopAt(cell.x + 1, cell.z, index),
              w: matchTopAt(cell.x - 1, cell.z, index),
            }
          : undefined;
        return {
          key: `${cell.x}-${cell.z}-${index}`,
          spec: resolveRenderSpec(spec),
          x: wx,
          y: index * TERRAIN_HEIGHT,
          z: wz,
          neighbors,
          hasTop,
          topNeighbors,
        };
      });
    });
  }, [terrain]);

  return (
    <group>
      {blocks.map((block) => (
        <group key={block.key} position={[block.x, block.y, block.z]}>
          <PartRenderer
            spec={block.spec}
            raycastable={false}
            neighbors={block.neighbors}
            hasTop={block.hasTop}
            topNeighbors={block.topNeighbors}
          />
          {/* 顶面无叠块时接收指针射线，消除高地地形的斜视角视差偏移 */}
          {interactive && !block.hasTop && (
            <mesh
              position={[0, TERRAIN_HEIGHT + 0.006, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={UNIT_PLANE_GEO}
              material={INVISIBLE_HIT_MATERIAL}
              onPointerMove={(event: ThreeEvent<PointerEvent>) => {
                event.stopPropagation();
                onHoverPoint?.(event.point);
              }}
              onPointerOut={() => onHoverPoint?.(null)}
              onClick={(event: ThreeEvent<MouseEvent>) => {
                if (event.delta > 6) return;
                event.stopPropagation();
                onPickPoint?.(event.point);
              }}
            />
          )}
        </group>
      ))}
    </group>
  );
});

const TerrainGhostView = memo(function TerrainGhostView({
  ghost,
}: {
  ghost: TerrainGhostPreview;
}) {
  const renderSpec = useMemo(() => resolveRenderSpec(ghost.spec), [ghost.spec]);
  return (
    <group
      position={[
        ghost.x - GRID_SIZE / 2 + 0.5,
        ghost.baseY,
        ghost.z - GRID_SIZE / 2 + 0.5,
      ]}
    >
      <PartRenderer
        spec={renderSpec}
        ghost={ghost.valid ? "valid" : "invalid"}
        raycastable={false}
      />
    </group>
  );
});

export const TerrainLayer = memo(function TerrainLayer({
  terrain,
  ghost,
  interactive = false,
  onHoverPoint,
  onPickPoint,
}: {
  terrain: TerrainCell[];
  ghost?: TerrainGhostPreview | null;
  interactive?: boolean;
  onHoverPoint?: (point: THREE.Vector3 | null) => void;
  onPickPoint?: (point: THREE.Vector3) => void;
}) {
  return (
    <group>
      <TerrainBlocks
        terrain={terrain}
        interactive={interactive}
        onHoverPoint={onHoverPoint}
        onPickPoint={onPickPoint}
      />
      {ghost && <TerrainGhostView ghost={ghost} />}
    </group>
  );
});
