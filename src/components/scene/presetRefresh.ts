import { presetById } from "@/src/data/presets";
import type { PartSpec, PartSurface } from "@/src/types/scene";

function sameOptionalNumber(a?: number, b?: number): boolean {
  if (a === undefined && b === undefined) return true;
  if (a === undefined || b === undefined) return false;
  return Math.abs(a - b) < 1e-6;
}

function surfacesMatch(a?: PartSurface[], b?: PartSurface[]): boolean {
  const listA = a ?? [];
  const listB = b ?? [];
  if (listA.length !== listB.length) return false;
  return listA.every(
    (surface, index) =>
      surface.id === listB[index]?.id &&
      Math.abs(surface.height - listB[index].height) < 1e-6,
  );
}

/**
 * 仅针对内置预设部件（source === "preset"）执行渲染期模型刷新：
 * 当最新预设仍满足旧存档的层级、占地、高度档、墙面挂载与台面高度契约时，
 * 返回最新精细化预设，否则原样回退至存档快照。
 */
export function resolveRenderSpec(spec: PartSpec): PartSpec {
  if (spec.source !== "preset") return spec;
  const fresh = presetById(spec.id);
  if (!fresh) return spec;
  if (
    fresh.layer !== spec.layer ||
    fresh.footprint[0] !== spec.footprint[0] ||
    fresh.footprint[1] !== spec.footprint[1] ||
    fresh.heightTier !== spec.heightTier ||
    (fresh.mount ?? "floor") !== (spec.mount ?? "floor") ||
    !sameOptionalNumber(fresh.surfaceHeight, spec.surfaceHeight) ||
    !surfacesMatch(fresh.surfaces, spec.surfaces)
  ) {
    return spec;
  }
  return fresh;
}
