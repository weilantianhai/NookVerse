import {
  GRID_SIZE,
  TERRAIN_HEIGHT,
  type PartBehavior,
  type PartSpec,
  type SceneItem,
  type TerrainCell,
  type WallSegment,
} from "@/src/types/scene";
import {
  getSurfaceY,
  itemRect,
  terrainCellAt,
} from "@/src/lib/sceneRules";

export type CreatureMode = "idle" | "walk" | "eating" | "fighting";
export type EcosystemEventKind = "eat" | "social";

export interface CreatureRuntime {
  instanceId: string;
  spec: PartSpec;
  behavior: PartBehavior;
  /** 世界坐标（沙盘中心为原点）。 */
  x: number;
  z: number;
  y: number;
  cellX: number;
  cellZ: number;
  targetX: number;
  targetZ: number;
  facing: number;
  mode: CreatureMode;
  timer: number;
  pace: number;
  /** 渲染用的小步态相位。 */
  gait: number;
}

interface Cell {
  x: number;
  z: number;
}

const TARGET_FEEDER: Partial<Record<PartBehavior, PartBehavior>> = {
  sheep: "haystack",
  pet_cat: "cat_bowl",
  rover: "energy_pod",
};

export function isMoverBehavior(
  behavior?: PartBehavior,
): behavior is "sheep" | "pet_cat" | "rover" {
  return Boolean(behavior && behavior in TARGET_FEEDER);
}

const DIRECTIONS: Cell[] = [
  { x: 0, z: -1 },
  { x: 1, z: 0 },
  { x: 0, z: 1 },
  { x: -1, z: 0 },
];

function cellKey(x: number, z: number): string {
  return `${x},${z}`;
}

function clampCell(value: number): number {
  return Math.max(0, Math.min(GRID_SIZE - 1, value));
}

function worldOfCell(x: number, z: number): [number, number] {
  return [x - GRID_SIZE / 2 + 0.5, z - GRID_SIZE / 2 + 0.5];
}

function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function angleTo(fromX: number, fromZ: number, toX: number, toZ: number): number {
  return Math.atan2(toX - fromX, toZ - fromZ);
}

/**
 * 轻量多场景生态引擎：
 * - 草地绵羊（sheep）寻找草垛/花丛（haystack）吃草，双羊相遇顶牛
 * - 暖屋布偶猫（pet_cat）寻找蛋糕/食盆（cat_bowl）干饭，双猫相遇贴贴
 * - 空间站巡游车（rover）寻找全息星图仪（energy_pod）充能，双车相遇通讯闪烁
 * 遵循地形高度差限制（最大单步 0.5m，不穿模爬陡崖）、水面阻挡与墙体/家具避障。
 */
export class SimulationEngine {
  readonly states: CreatureRuntime[] = [];
  private readonly blocked = new Set<string>();
  private readonly creatureCells = new Map<string, Cell>();
  private readonly wallKeys = new Set<string>();
  private readonly terrain: TerrainCell[] | undefined;
  private readonly random: () => number;
  private readonly feeders = new Map<PartBehavior, Cell[]>();

  constructor(
    items: SceneItem[],
    terrain: TerrainCell[] | undefined,
    walls: WallSegment[] | undefined,
    seed = 20261118,
  ) {
    this.terrain = terrain;
    this.random = makeRandom(seed);
    for (const wall of walls ?? []) {
      this.wallKeys.add(`${wall.axis}:${wall.line}:${wall.start}`);
    }

    for (const item of items) {
      if (isMoverBehavior(item.spec.behavior)) continue;
      if (item.spec.layer === "furniture" || item.spec.layer === "prop") {
        this.markItemCells(item);
      }
      if (item.spec.behavior) {
        const list = this.feeders.get(item.spec.behavior) ?? [];
        list.push(this.centerCell(item));
        this.feeders.set(item.spec.behavior, list);
      }
    }

    const movers = items.filter((item) => isMoverBehavior(item.spec.behavior));
    movers.forEach((item, index) => {
      const behavior = item.spec.behavior!;
      const preferred = this.centerCell(item);
      const cell = this.findFreeCell(preferred, index);
      this.creatureCells.set(item.instanceId, cell);
      const [wx, wz] = worldOfCell(cell.x, cell.z);
      const basePace =
        behavior === "rover" ? 1.1 : behavior === "pet_cat" ? 0.95 : 0.88;
      this.states.push({
        instanceId: item.instanceId,
        spec: item.spec,
        behavior,
        x: wx,
        z: wz,
        y: getSurfaceY(cell.x, cell.z, this.terrain),
        cellX: cell.x,
        cellZ: cell.z,
        targetX: wx,
        targetZ: wz,
        facing: this.random() * Math.PI * 2,
        mode: "idle",
        timer: 0.3 + this.random() * 1.1,
        pace: basePace + this.random() * 0.22,
        gait: this.random() * Math.PI * 2,
      });
    });
  }

  get sheepCount(): number {
    return this.states.length;
  }

  step(
    delta: number,
    onEvent?: (kind: EcosystemEventKind, behavior: PartBehavior) => void,
  ): void {
    if (this.states.length === 0) return;
    const dt = Math.min(Math.max(delta, 0), 0.08);
    for (let index = 0; index < this.states.length; index += 1) {
      const creature = this.states[index];
      creature.gait += dt * (creature.mode === "walk" ? 8 : 2.2);
      this.updateSocialState(creature, index, onEvent);
      if (creature.mode === "fighting" || creature.mode === "eating") {
        creature.timer -= dt;
        if (creature.timer <= 0) {
          creature.mode = "idle";
          creature.timer = 0.25 + this.random() * 0.9;
        }
        continue;
      }
      if (creature.mode === "walk") {
        this.stepWalk(creature, dt);
        continue;
      }
      creature.timer -= dt;
      if (creature.timer > 0) continue;
      this.chooseNext(creature, index);
    }
  }

  private centerCell(item: SceneItem): Cell {
    const rect = itemRect(item);
    return {
      x: clampCell(Math.floor(rect.x + rect.w / 2)),
      z: clampCell(Math.floor(rect.z + rect.d / 2)),
    };
  }

  private markItemCells(item: SceneItem): void {
    const rect = itemRect(item);
    const startX = clampCell(Math.floor(rect.x + 0.0001));
    const endX = clampCell(Math.ceil(rect.x + rect.w - 0.0001) - 1);
    const startZ = clampCell(Math.floor(rect.z + 0.0001));
    const endZ = clampCell(Math.ceil(rect.z + rect.d - 0.0001) - 1);
    for (let x = startX; x <= endX; x += 1) {
      for (let z = startZ; z <= endZ; z += 1) {
        this.blocked.add(cellKey(x, z));
      }
    }
  }

  private findFreeCell(preferred: Cell, index: number): Cell {
    if (this.canOccupy(preferred.x, preferred.z, index)) return preferred;
    for (let radius = 1; radius < GRID_SIZE; radius += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        for (let dz = -radius; dz <= radius; dz += 1) {
          const x = clampCell(preferred.x + dx);
          const z = clampCell(preferred.z + dz);
          if (this.canOccupy(x, z, index)) return { x, z };
        }
      }
    }
    return preferred;
  }

  private canOccupy(x: number, z: number, ignoreIndex?: number): boolean {
    if (x < 0 || z < 0 || x >= GRID_SIZE || z >= GRID_SIZE) return false;
    if (this.blocked.has(cellKey(x, z))) return false;
    const cell = terrainCellAt(this.terrain, x, z);
    if (cell?.blocks[cell.blocks.length - 1]?.terrainKind === "water") {
      return false;
    }
    for (let index = 0; index < this.states.length; index += 1) {
      if (index === ignoreIndex) continue;
      const other = this.creatureCells.get(this.states[index].instanceId);
      if (other && other.x === x && other.z === z) return false;
    }
    return true;
  }

  private isStepClimbable(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
  ): boolean {
    const fromY = getSurfaceY(fromX, fromZ, this.terrain);
    const toY = getSurfaceY(toX, toZ, this.terrain);
    return Math.abs(toY - fromY) <= TERRAIN_HEIGHT + 0.01;
  }

  private crossesWall(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
  ): boolean {
    if (toX === fromX + 1) {
      return this.wallKeys.has(`z:${toX}:${fromZ}`);
    }
    if (toX === fromX - 1) {
      return this.wallKeys.has(`z:${fromX}:${fromZ}`);
    }
    if (toZ === fromZ + 1) {
      return this.wallKeys.has(`x:${toZ}:${fromX}`);
    }
    if (toZ === fromZ - 1) {
      return this.wallKeys.has(`x:${fromZ}:${fromX}`);
    }
    return false;
  }

  private canMove(
    creature: CreatureRuntime,
    index: number,
    target: Cell,
  ): boolean {
    if (!this.canOccupy(target.x, target.z, index)) return false;
    if (!this.isStepClimbable(creature.cellX, creature.cellZ, target.x, target.z)) {
      return false;
    }
    return !this.crossesWall(
      creature.cellX,
      creature.cellZ,
      target.x,
      target.z,
    );
  }

  private updateSocialState(
    creature: CreatureRuntime,
    index: number,
    onEvent?: (kind: EcosystemEventKind, behavior: PartBehavior) => void,
  ): void {
    if (creature.mode === "fighting") return;
    for (let otherIndex = 0; otherIndex < this.states.length; otherIndex += 1) {
      if (otherIndex === index) continue;
      const other = this.states[otherIndex];
      if (other.behavior !== creature.behavior) continue;
      const distance = Math.hypot(creature.x - other.x, creature.z - other.z);
      if (
        distance < 1.1 &&
        other.mode !== "fighting" &&
        this.areAdjacent(creature, other) &&
        this.isStepClimbable(creature.cellX, creature.cellZ, other.cellX, other.cellZ)
      ) {
        const first = index < otherIndex;
        creature.mode = "fighting";
        creature.timer = 1.5 + this.random() * 0.8;
        creature.facing = angleTo(creature.x, creature.z, other.x, other.z);
        if (first) {
          other.mode = "fighting";
          other.timer = creature.timer;
          other.facing = angleTo(other.x, other.z, creature.x, creature.z);
          onEvent?.("social", creature.behavior);
        }
        return;
      }
    }
    const nearFeeder = this.nearestFeeder(creature);
    if (
      nearFeeder &&
      nearFeeder.distance < 1.25 &&
      creature.mode !== "eating" &&
      this.isStepClimbable(
        creature.cellX,
        creature.cellZ,
        nearFeeder.cell.x,
        nearFeeder.cell.z,
      )
    ) {
      creature.mode = "eating";
      creature.timer = 1.7 + this.random() * 1.2;
      creature.facing = angleTo(creature.x, creature.z, nearFeeder.x, nearFeeder.z);
      onEvent?.("eat", creature.behavior);
    }
  }

  private areAdjacent(a: CreatureRuntime, b: CreatureRuntime): boolean {
    return (
      Math.max(Math.abs(a.cellX - b.cellX), Math.abs(a.cellZ - b.cellZ)) <= 1
    );
  }

  private nearestFeeder(creature: CreatureRuntime): {
    x: number;
    z: number;
    distance: number;
    cell: Cell;
  } | null {
    const targetKind = TARGET_FEEDER[creature.behavior];
    if (!targetKind) return null;
    const cells = this.feeders.get(targetKind) ?? [];
    let best: { x: number; z: number; distance: number; cell: Cell } | null =
      null;
    for (const cell of cells) {
      const [x, z] = worldOfCell(cell.x, cell.z);
      const distance = Math.hypot(creature.x - x, creature.z - z);
      if (!best || distance < best.distance) {
        best = { x, z, distance, cell };
      }
    }
    return best;
  }

  private chooseNext(creature: CreatureRuntime, index: number): void {
    const nearFeeder = this.nearestFeeder(creature);
    let target: Cell | null = null;
    if (nearFeeder && nearFeeder.distance < 5.5) {
      const approach = this.approachCell(nearFeeder.cell, creature, index);
      if (approach) target = this.stepToward(creature, approach, index);
    }
    if (!target) {
      const options = DIRECTIONS.map((direction) => ({
        x: creature.cellX + direction.x,
        z: creature.cellZ + direction.z,
      })).filter((cell) => this.canMove(creature, index, cell));
      if (options.length > 0 && this.random() > 0.2) {
        target = options[Math.floor(this.random() * options.length)];
      }
    }
    if (!target) {
      creature.mode = "idle";
      creature.timer = 0.5 + this.random() * 1.1;
      return;
    }
    const [tx, tz] = worldOfCell(target.x, target.z);
    creature.targetX = tx;
    creature.targetZ = tz;
    creature.facing = angleTo(creature.x, creature.z, tx, tz);
    creature.mode = "walk";
    creature.timer = 0;
  }

  private approachCell(
    feeder: Cell,
    creature: CreatureRuntime,
    index: number,
  ): Cell | null {
    const options = DIRECTIONS.map((direction) => ({
      x: feeder.x + direction.x,
      z: feeder.z + direction.z,
    }))
      .filter(
        (cell) =>
          this.canOccupy(cell.x, cell.z, index) &&
          this.isStepClimbable(feeder.x, feeder.z, cell.x, cell.z),
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - creature.cellX, a.z - creature.cellZ) -
          Math.hypot(b.x - creature.cellX, b.z - creature.cellZ),
      );
    return options[0] ?? null;
  }

  private stepToward(
    creature: CreatureRuntime,
    target: Cell,
    index: number,
  ): Cell | null {
    const queue: Cell[] = [{ x: creature.cellX, z: creature.cellZ }];
    const visited = new Set<string>([cellKey(creature.cellX, creature.cellZ)]);
    const parent = new Map<string, Cell>();
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current.x === target.x && current.z === target.z) {
        let step = current;
        while (parent.has(cellKey(step.x, step.z))) {
          const previous = parent.get(cellKey(step.x, step.z))!;
          if (previous.x === creature.cellX && previous.z === creature.cellZ) {
            return step;
          }
          step = previous;
        }
        return null;
      }
      for (const direction of DIRECTIONS) {
        const next = {
          x: current.x + direction.x,
          z: current.z + direction.z,
        };
        const key = cellKey(next.x, next.z);
        if (visited.has(key)) continue;
        if (next.x < 0 || next.z < 0 || next.x >= GRID_SIZE || next.z >= GRID_SIZE) {
          continue;
        }
        if (!this.canOccupy(next.x, next.z, index)) continue;
        if (!this.isStepClimbable(current.x, current.z, next.x, next.z)) continue;
        if (this.crossesWall(current.x, current.z, next.x, next.z)) continue;
        visited.add(key);
        parent.set(key, current);
        queue.push(next);
      }
    }
    return null;
  }

  private stepWalk(creature: CreatureRuntime, dt: number): void {
    const dx = creature.targetX - creature.x;
    const dz = creature.targetZ - creature.z;
    const distance = Math.hypot(dx, dz);
    const step = creature.pace * dt;
    if (distance <= step + 0.002) {
      creature.x = creature.targetX;
      creature.z = creature.targetZ;
      creature.cellX = clampCell(Math.floor(creature.x + GRID_SIZE / 2));
      creature.cellZ = clampCell(Math.floor(creature.z + GRID_SIZE / 2));
      this.creatureCells.set(creature.instanceId, {
        x: creature.cellX,
        z: creature.cellZ,
      });
      creature.y = getSurfaceY(creature.cellX, creature.cellZ, this.terrain);
      creature.mode = "idle";
      creature.timer = 0.15 + this.random() * 0.85;
      return;
    }
    creature.x += (dx / distance) * step;
    creature.z += (dz / distance) * step;
    const targetY = getSurfaceY(
      clampCell(Math.floor(creature.x + GRID_SIZE / 2)),
      clampCell(Math.floor(creature.z + GRID_SIZE / 2)),
      this.terrain,
    );
    creature.y += (targetY - creature.y) * Math.min(1, dt * 10);
    creature.facing = angleTo(0, 0, dx, dz);
  }
}
