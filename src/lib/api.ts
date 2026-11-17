import {
  generateMockPart,
  getMockScene,
  listMockParts,
  listMockScenes,
  mockUser,
  removeMockPart,
  saveMockPart,
  saveMockScene,
  toggleMockFavorite,
  toggleMockLike,
} from "@/src/lib/mockDb";
import {
  sceneLayoutSchema,
  validatePartSpec,
  type PartSpec,
  type SceneLayout,
} from "@/src/types/scene";
import type {
  ApiMode,
  GeneratedPart,
  GeneratePartInput,
  PublicUser,
  SceneScope,
  SceneSummary,
} from "@/src/types/social";

const BASE = "/functions/v1/app";

export class ApiError extends Error {
  code: string;
  status: number;
  issues?: string[];

  constructor(message: string, code: string, status = 0, issues?: string[]) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.issues = issues;
  }
}

export interface ResolvedSession {
  mode: ApiMode;
  backendAvailable: boolean;
  user: PublicUser | null;
}

interface HealthInfo {
  ok: boolean;
  mode: ApiMode;
  hasDatabase: boolean;
}

let healthPromise: Promise<HealthInfo | null> | null = null;
let sessionPromise: Promise<ResolvedSession> | null = null;

function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 12_000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...init, signal: controller.signal, credentials: "same-origin" })
    .finally(() => clearTimeout(timer));
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = 12_000,
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  let response: Response;
  try {
    response = await fetchWithTimeout(`${BASE}${path}`, { ...init, headers }, timeoutMs);
  } catch {
    throw new ApiError("无法连接 NookVerse 服务，请检查网络后重试。", "network_error");
  }
  if (response.status === 401 || response.status === 403) {
    throw new ApiError(
      response.status === 401 ? "请登录后继续。" : "当前账号没有访问权限。",
      "access_denied",
      response.status,
    );
  }
  if (
    response.redirected ||
    !response.headers.get("content-type")?.includes("application/json")
  ) {
    throw new ApiError("服务返回了异常响应。", "invalid_response", response.status);
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError("服务返回了无法解析的数据。", "invalid_response", response.status);
  }
  const body =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : null;
  if (!response.ok || body?.ok === false) {
    const code = typeof body?.error === "string" ? body.error : "request_failed";
    const issues = Array.isArray(body?.issues)
      ? body.issues.filter((issue): issue is string => typeof issue === "string")
      : undefined;
    throw new ApiError(
      apiErrorMessage(code),
      code,
      response.status,
      issues,
    );
  }
  return payload as T;
}

export function apiErrorMessage(code: string): string {
  const messages: Record<string, string> = {
    network_error: "无法连接 NookVerse 服务，请检查网络后重试。",
    invalid_response: "服务返回了异常响应，请稍后重试。",
    access_denied: "请登录，或确认当前账号有访问权限。",
    login_required: "请先登录。",
    invalid_input: "请求参数不完整。",
    invalid_prompt: "描述不能为空，且不超过 300 字。",
    invalid_title: "请填写 1–60 字以内的场景名称。",
    invalid_layout: "场景布局不合法，请检查越界或同层重叠。",
    invalid_part: "部件规格未通过校验，请调整尺寸或描述。",
    ai_unavailable: "AI 服务暂时不可用，请稍后再试。",
    ai_invalid_output: "AI 返回的部件未通过边界校验，请换一种描述再试。",
    database_unavailable: "数据库暂时不可用，请稍后再试。",
    database_not_configured: "站点尚未配置数据库。",
    not_found: "没有找到这个场景。",
    payload_too_large: "内容过大，请精简后重试。",
    request_failed: "请求失败，请稍后重试。",
  };
  return messages[code] ?? "操作未完成，请稍后重试。";
}

async function getHealth(): Promise<HealthInfo | null> {
  if (!healthPromise) {
    healthPromise = (async () => {
      try {
        const payload = await requestJson<HealthInfo>("/api/health", {}, 4000);
        if (
          payload &&
          payload.ok === true &&
          (payload.mode === "database" || payload.mode === "mock")
        ) {
          return payload;
        }
        return null;
      } catch {
        return null;
      }
    })();
  }
  return healthPromise;
}

export async function resolveSession(force = false): Promise<ResolvedSession> {
  if (force) {
    sessionPromise = null;
    healthPromise = null;
  }
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const health = await getHealth();
      if (!health) {
        return {
          mode: "mock" as const,
          backendAvailable: false,
          user: mockUser(),
        };
      }
      if (health.mode === "mock") {
        return {
          mode: "mock" as const,
          backendAvailable: true,
          user: mockUser(),
        };
      }
      try {
        const me = await requestJson<{
          ok: boolean;
          mode: ApiMode;
          user: PublicUser;
        }>("/api/me");
        if (me?.user && typeof me.user.id === "string") {
          return {
            mode: health.mode,
            backendAvailable: true,
            user: {
              id: me.user.id,
              name: me.user.name || "NookVerse 居民",
              picture: me.user.picture || "",
            },
          };
        }
        return { mode: health.mode, backendAvailable: true, user: null };
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          return { mode: health.mode, backendAvailable: true, user: null };
        }
        return {
          mode: "mock" as const,
          backendAvailable: false,
          user: mockUser(),
        };
      }
    })();
  }
  return sessionPromise;
}

export async function getSessionMode(): Promise<ApiMode> {
  return (await resolveSession()).mode;
}

function asLayout(value: unknown): SceneLayout {
  const parsed = sceneLayoutSchema.safeParse(value);
  if (!parsed.success) {
    throw new ApiError("场景布局数据不完整。", "invalid_response");
  }
  return parsed.data as SceneLayout;
}

function asScene(value: unknown): SceneSummary {
  if (!value || typeof value !== "object") {
    throw new ApiError("场景数据不完整。", "invalid_response");
  }
  const raw = value as Record<string, unknown>;
  if (
    typeof raw.id !== "string" ||
    typeof raw.title !== "string" ||
    typeof raw.ownerId !== "string"
  ) {
    throw new ApiError("场景数据不完整。", "invalid_response");
  }
  const layout = asLayout(raw.layout);
  return {
    id: raw.id,
    title: raw.title,
    ownerId: raw.ownerId,
    ownerName:
      typeof raw.ownerName === "string" && raw.ownerName
        ? raw.ownerName
        : "NookVerse 居民",
    ownerPicture: typeof raw.ownerPicture === "string" ? raw.ownerPicture : "",
    envId: layout.envId,
    layout,
    itemCount:
      typeof raw.itemCount === "number"
        ? raw.itemCount
        : layout.items.length +
          (layout.wallItems?.length ?? 0) +
          (layout.terrain?.reduce(
            (sum, cell) => sum + cell.blocks.length,
            0,
          ) ?? 0) +
          (layout.walls?.length ?? 0),
    likeCount: typeof raw.likeCount === "number" ? raw.likeCount : 0,
    favoriteCount:
      typeof raw.favoriteCount === "number" ? raw.favoriteCount : 0,
    liked: raw.liked === true,
    favorited: raw.favorited === true,
    createdAt:
      typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString(),
    updatedAt:
      typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString(),
  };
}

function asSpec(value: unknown): PartSpec {
  const checked = validatePartSpec(value);
  if (!checked.ok) {
    throw new ApiError("部件规格未通过校验。", "invalid_part");
  }
  return checked.spec;
}

export async function listScenes(
  scope: SceneScope,
): Promise<{ scenes: SceneSummary[]; mode: ApiMode }> {
  const session = await resolveSession();
  if (session.mode === "mock") {
    return { scenes: listMockScenes(scope), mode: "mock" };
  }
  const payload = await requestJson<{
    ok: boolean;
    mode: ApiMode;
    scenes: unknown[];
  }>(`/api/scenes?scope=${scope}`);
  if (!Array.isArray(payload.scenes)) {
    throw new ApiError("场景列表数据异常。", "invalid_response");
  }
  return { scenes: payload.scenes.map(asScene), mode: payload.mode };
}

export async function getScene(
  id: string,
): Promise<{ scene: SceneSummary | null; mode: ApiMode }> {
  const session = await resolveSession();
  if (session.mode === "mock") {
    return { scene: getMockScene(id), mode: "mock" };
  }
  try {
    const payload = await requestJson<{
      ok: boolean;
      mode: ApiMode;
      scene: unknown;
    }>(`/api/scenes/${encodeURIComponent(id)}`);
    return { scene: asScene(payload.scene), mode: payload.mode };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return { scene: null, mode: session.mode };
    }
    throw error;
  }
}

export async function saveScene(input: {
  id?: string;
  title: string;
  layout: SceneLayout;
}): Promise<SceneSummary> {
  const session = await resolveSession();
  if (session.mode === "mock") {
    return saveMockScene(input);
  }
  const payload = await requestJson<{
    ok: boolean;
    mode: ApiMode;
    scene: unknown;
  }>("/api/scenes", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return asScene(payload.scene);
}

export async function toggleLike(
  id: string,
): Promise<{ liked: boolean; likeCount: number }> {
  const session = await resolveSession();
  if (session.mode === "mock") return toggleMockLike(id);
  const payload = await requestJson<{
    ok: boolean;
    liked: boolean;
    likeCount: number;
  }>(`/api/scenes/${encodeURIComponent(id)}/like`, { method: "POST" });
  if (typeof payload.liked !== "boolean" || typeof payload.likeCount !== "number") {
    throw new ApiError("点赞结果异常。", "invalid_response");
  }
  return { liked: payload.liked, likeCount: payload.likeCount };
}

export async function toggleFavorite(
  id: string,
): Promise<{ favorited: boolean; favoriteCount: number }> {
  const session = await resolveSession();
  if (session.mode === "mock") return toggleMockFavorite(id);
  const payload = await requestJson<{
    ok: boolean;
    favorited: boolean;
    favoriteCount: number;
  }>(`/api/scenes/${encodeURIComponent(id)}/favorite`, { method: "POST" });
  if (
    typeof payload.favorited !== "boolean" ||
    typeof payload.favoriteCount !== "number"
  ) {
    throw new ApiError("收藏结果异常。", "invalid_response");
  }
  return {
    favorited: payload.favorited,
    favoriteCount: payload.favoriteCount,
  };
}

export async function generatePart(
  input: GeneratePartInput,
): Promise<GeneratedPart & { mode: ApiMode }> {
  const session = await resolveSession();
  if (session.backendAvailable) {
    try {
      const payload = await requestJson<{
        ok: boolean;
        mode: ApiMode;
        spec: unknown;
        source: "deepseek" | "mock";
        warning?: string;
      }>(
        "/api/ai/generate-part",
        {
          method: "POST",
          body: JSON.stringify(input),
        },
        50_000,
      );
      const spec = asSpec(payload.spec);
      return {
        spec,
        source: payload.source === "deepseek" ? "deepseek" : "mock",
        ...(typeof payload.warning === "string" ? { warning: payload.warning } : {}),
        mode: payload.mode,
      };
    } catch (error) {
      if (session.mode === "database") throw error;
      // 本地 mock 模式下后端 AI 失败时仍允许前端兜底。
    }
  }
  const fallback = generateMockPart(input);
  const checked = validatePartSpec(fallback.spec);
  if (!checked.ok) {
    throw new ApiError("部件生成失败，请重试。", "invalid_part");
  }
  return {
    spec: checked.spec,
    source: "mock",
    warning: fallback.warning,
    mode: "mock",
  };
}

export async function listMyParts(): Promise<PartSpec[]> {
  const session = await resolveSession();
  if (session.mode === "mock") return listMockParts();
  const payload = await requestJson<{
    ok: boolean;
    parts: unknown[];
  }>("/api/parts");
  if (!Array.isArray(payload.parts)) {
    throw new ApiError("部件库数据异常。", "invalid_response");
  }
  return payload.parts.map(asSpec);
}

export async function saveMyPart(spec: PartSpec): Promise<PartSpec> {
  const session = await resolveSession();
  if (session.mode === "mock") return saveMockPart(spec);
  const payload = await requestJson<{
    ok: boolean;
    part: unknown;
  }>("/api/parts", {
    method: "POST",
    body: JSON.stringify({ spec }),
  });
  return asSpec(payload.part);
}

export async function deleteMyPart(id: string): Promise<void> {
  const session = await resolveSession();
  if (session.mode === "mock") {
    removeMockPart(id);
    return;
  }
  await requestJson<{ ok: boolean }>(
    `/api/parts/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}
