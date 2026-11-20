import rugs from "./rugs.json";
import furniture from "./furniture.json";
import props from "./props.json";
import walls from "./walls.json";
import terrain from "./terrain.json";
import outdoor from "./outdoor.json";
import type {
  EnvId,
  PartSpec,
  SceneItem,
  SceneLayout,
  TerrainCell,
  WallItem,
  WallSegment,
} from "@/src/types/scene";

export const PRESET_PARTS: PartSpec[] = [
  ...(terrain as PartSpec[]),
  ...(rugs as PartSpec[]),
  ...(furniture as PartSpec[]),
  ...(props as PartSpec[]),
  ...(outdoor as PartSpec[]),
  ...(walls as PartSpec[]),
];

export const PRESET_BY_ID = new Map(PRESET_PARTS.map((part) => [part.id, part]));

export function presetById(id: string): PartSpec | undefined {
  return PRESET_BY_ID.get(id);
}

function item(
  id: string,
  x: number,
  z: number,
  rotation: SceneItem["rotation"] = 0,
  extra?: Partial<SceneItem>,
): SceneItem {
  const spec = presetById(id);
  if (!spec) throw new Error(`Unknown preset: ${id}`);
  return {
    instanceId: `${id}-starter-${x}-${z}`,
    spec,
    x,
    z,
    rotation,
    ...extra,
  };
}

function wallItem(
  id: string,
  opts:
    | { side: WallItem["side"]; x: number }
    | {
        axis: NonNullable<WallItem["axis"]>;
        line: number;
        face: NonNullable<WallItem["face"]>;
        x: number;
      },
): WallItem {
  const spec = presetById(id);
  if (!spec) throw new Error(`Unknown wall preset: ${id}`);
  return {
    instanceId: `${id}-starter-wall-${opts.x}`,
    spec,
    ...opts,
  };
}

function terrainCell(x: number, z: number, blockIds: string[]): TerrainCell {
  return {
    x,
    z,
    blocks: blockIds.map((id) => {
      const spec = presetById(id);
      if (!spec) throw new Error(`Unknown terrain preset: ${id}`);
      return spec;
    }),
  };
}

function wallSeg(
  axis: WallSegment["axis"],
  line: number,
  start: number,
  styleId = "wall-wood",
  color = "#d9b994",
  trimColor = "#8d674a",
): WallSegment {
  return {
    instanceId: `starter-wall-${axis}-${line}-${start}`,
    axis,
    line,
    start,
    styleId,
    color,
    trimColor,
  };
}

export const DEFAULT_LAYOUTS_BY_ENV: Record<EnvId, SceneLayout> = {
  room: {
    version: 1,
    envId: "room",
    items: [
      item("rug-dune", 2, 4),
      item("furn-cotton-sofa", 2, 4),
      item("furn-side-table", 1, 4),
      item("prop-ceramic-lamp", 1, 4),
      item("furn-long-table", 4, 7),
      item("prop-berry-cake", 4, 7),
      item("prop-tea-cup", 5, 7),
      item("furn-dessert-cart", 7, 4),
      item("prop-phonograph", 7, 4),
      item("furn-lattice-shelf", 9, 1),
      item("prop-book-stack", 9, 1, 0, {
        instanceId: "prop-book-stack-starter-shelf-upper",
        supportId: "upper",
      }),
      item("prop-tall-vase", 10, 1, 0, {
        instanceId: "prop-tall-vase-starter-shelf-middle",
        supportId: "middle",
      }),
      item("furn-tatami-bed", 9, 8),
      item("prop-leaf-plant", 8, 6),
      item("furn-low-console", 4, 0),
      item("prop-paper-speaker", 4, 0),
      item("prop-photo-frame", 5, 0),
      item("prop-pet-cat", 3, 8, 0, { instanceId: "prop-pet-cat-starter-1" }),
      item("prop-pet-cat", 6, 8, 90, { instanceId: "prop-pet-cat-starter-2" }),
    ],
    wallItems: [
      wallItem("wall-photo-frame", { side: "back", x: 1.5 }),
      wallItem("wall-berry-garland", { side: "back", x: 7.5 }),
      wallItem("wall-tv", { side: "left", x: 4 }),
    ],
    terrain: [],
    walls: [],
  },
  station: {
    version: 1,
    envId: "station",
    items: [
      item("rug-holo-pad", 5, 5),
      item("prop-holo-globe", 6, 5),
      item("furn-station-console", 5, 1),
      item("prop-brass-globe", 5, 1),
      item("prop-paper-speaker", 6, 1),
      item("furn-bio-pod", 2, 2),
      item("furn-bio-pod", 9, 2, 90, { instanceId: "furn-bio-pod-starter-2" }),
      item("furn-work-desk", 1, 6, 90),
      item("prop-ceramic-lamp", 1, 6),
      item("furn-lattice-shelf", 9, 7),
      item("prop-book-stack", 9, 7, 0, {
        instanceId: "prop-book-stack-station-upper",
        supportId: "upper",
      }),
      item("furn-side-table", 3, 9),
      item("prop-leaf-plant", 3, 9),
      item("prop-space-rover", 4, 4, 0, {
        instanceId: "prop-space-rover-starter-1",
      }),
      item("prop-space-rover", 8, 5, 180, {
        instanceId: "prop-space-rover-starter-2",
      }),
    ],
    wallItems: [],
    terrain: [],
    walls: [],
  },
  grassland: {
    version: 1,
    envId: "grassland",
    items: [
      item("prop-windmill", 1, 6),
      item("prop-garden-fountain", 8, 2),
      item("furn-lush-bush", 1, 3, 90, { instanceId: "furn-lush-bush-starter-3" }),
      item("furn-lush-bush", 9, 5, 0, { instanceId: "furn-lush-bush-starter-1" }),
      item("furn-lush-bush", 9, 6, 0, { instanceId: "furn-lush-bush-starter-2" }),
      item("furn-wood-fence", 1, 9),
      item("furn-wood-fence", 3, 9, 0, {
        instanceId: "furn-wood-fence-starter-2",
      }),
      item("rug-picnic", 5, 5),
      item("prop-berry-cake", 5, 5),
      item("prop-tea-cup", 6, 6),
      item("prop-campfire", 2, 4),
      item("prop-haystack", 6, 3),
      item("prop-flower-patch", 4, 3),
      item("prop-sheep", 5, 2, 0, { instanceId: "prop-sheep-starter-1" }),
      item("prop-sheep", 7, 3, 180, { instanceId: "prop-sheep-starter-2" }),
    ],
    terrain: [
      terrainCell(2, 2, ["terrain-grass", "terrain-grass"]),
      terrainCell(3, 2, ["terrain-grass"]),
      terrainCell(2, 3, ["terrain-grass"]),
      terrainCell(3, 3, ["terrain-grass"]),
      terrainCell(4, 8, ["terrain-soil"]),
      terrainCell(5, 8, ["terrain-soil"]),
      terrainCell(7, 8, ["terrain-water"]),
      terrainCell(8, 8, ["terrain-water"]),
      terrainCell(7, 9, ["terrain-water"]),
      terrainCell(8, 9, ["terrain-water"]),
    ],
    walls: [wallSeg("x", 1, 6), wallSeg("x", 1, 7)],
    wallItems: [
      wallItem("wall-window", {
        axis: "x",
        line: 1,
        face: "positive",
        x: 6,
      }),
    ],
  },
};

export function cloneSceneSnapshot(layout: SceneLayout) {
  return structuredClone({
    items: layout.items,
    wallItems: layout.wallItems ?? [],
    terrain: layout.terrain ?? [],
    walls: layout.walls ?? [],
  });
}

/** 获取指定环境的默认样板间（默认暖屋）。 */
export function makeStarterLayout(envId: EnvId = "room"): SceneLayout {
  return structuredClone(DEFAULT_LAYOUTS_BY_ENV[envId]);
}
