import { generatePart, AiError } from "./ai.mjs";
import {
  normalizeTitle,
  validateLayout,
  validatePartSpec,
  validatePrompt,
  MAX_ITEMS,
} from "./schema.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ROTATIONS = new Set([0, 90, 180, 270]);

const json = (value, status = 200, extra = {}) =>
  Response.json(value, {
    status,
    headers: { "cache-control": "no-store", ...extra },
  });

function viewerOf(user) {
  return {
    id: user?.id ?? user?.user_id,
    name: typeof user?.name === "string" ? user.name : "",
    picture: typeof user?.picture === "string" ? user.picture : "",
  };
}

/**
 * 单入口业务路由。依赖注入让平台数据库/访客身份与本地测试共用同一套路由。
 * 所有权一律来自服务端 requireUser，浏览器提交的 owner 字段会被忽略。
 */
export function application({
  db,
  requireUser,
  BackendError,
  mode = "database",
  getEnv = () => undefined,
  fetchImpl,
}) {
  const fail = (code, status = 400, extra = {}) => {
    const error = new BackendError(code, status);
    Object.assign(error, extra);
    throw error;
  };
  const hasDb = Boolean(db);
  const dbRequired = () => {
    if (!hasDb) fail("database_not_configured", 503);
    return db;
  };
  const rows = (result) => {
    if (result?.error) fail("database_unavailable", 503);
    return Array.isArray(result?.data) ? result.data : [];
  };
  const isConflict = (error) =>
    error?.status === 409 || error?.code === "23505" || error?.code === "conflict";

  async function readInput(request, maxBytes) {
    const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (type !== "application/json") fail("invalid_input", 415);
    const reader = request.body?.getReader();
    if (!reader) fail("invalid_input", 400);
    let size = 0;
    const chunks = [];
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > maxBytes) {
          await reader.cancel();
          fail("payload_too_large", 413);
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    try {
      return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    } catch {
      fail("invalid_input", 400);
    }
  }

  async function sceneLikeRows(sceneId) {
    return rows(
      await dbRequired()
        .from("scene_likes")
        .select("user_id")
        .eq("scene_id", sceneId)
        .limit(100),
    );
  }

  async function sceneFavoriteRows(sceneId) {
    return rows(
      await dbRequired()
        .from("scene_favorites")
        .select("user_id")
        .eq("scene_id", sceneId)
        .limit(100),
    );
  }

  async function scenePayload(row, user) {
    const likes = await sceneLikeRows(row.id);
    const favorites = await sceneFavoriteRows(row.id);
    const viewer = viewerOf(user);
    return {
      id: row.id,
      title: row.title,
      ownerId: row.owner_id,
      ownerName: row.owner_name,
      ownerPicture: row.owner_picture || "",
      envId: row.env_id,
      layout: row.layout,
      itemCount: row.item_count,
      likeCount: likes.length,
      favoriteCount: favorites.length,
      liked: likes.some((like) => like.user_id === viewer.id),
      favorited: favorites.some((favorite) => favorite.user_id === viewer.id),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  async function listScenes(url, user) {
    const database = dbRequired();
    const scope = url.searchParams.get("scope") ?? "plaza";
    if (!["plaza", "favorites", "mine"].includes(scope)) {
      fail("invalid_input", 400);
    }

    let favoriteOrder = null;
    let sceneRows;
    if (scope === "favorites") {
      const favorites = rows(
        await database
          .from("scene_favorites")
          .select("scene_id,created_at")
          .eq("user_id", viewerOf(user).id)
          .order("created_at", { ascending: false })
          .limit(60),
      );
      if (favorites.length === 0) return [];
      const ids = favorites.map((favorite) => favorite.scene_id);
      favoriteOrder = new Map(ids.map((id, index) => [id, index]));
      const found = [];
      for (const id of ids) {
        const one = rows(
          await database
            .from("scenes")
            .select("*")
            .eq("visibility", "public")
            .eq("id", id)
            .limit(1),
        );
        if (one[0]) found.push(one[0]);
      }
      sceneRows = found;
    } else if (scope === "mine") {
      sceneRows = rows(
        await database
          .from("scenes")
          .select("*")
          .eq("owner_id", viewerOf(user).id)
          .order("updated_at", { ascending: false })
          .limit(20),
      );
    } else {
      sceneRows = rows(
        await database
          .from("scenes")
          .select("*")
          .eq("visibility", "public")
          .order("updated_at", { ascending: false })
          .limit(60),
      );
    }

    if (sceneRows.length === 0) return [];
    const ids = new Set(sceneRows.map((row) => row.id));
    const allLikes = rows(
      await database
        .from("scene_likes")
        .select("scene_id,user_id")
        .limit(1000),
    );
    const allFavorites = rows(
      await database
        .from("scene_favorites")
        .select("scene_id,user_id")
        .limit(1000),
    );
    const likes = allLikes.filter((row) => ids.has(row.scene_id));
    const favorites = allFavorites.filter((row) => ids.has(row.scene_id));
    const viewer = viewerOf(user);
    const likeMap = new Map();
    const favoriteMap = new Map();
    for (const like of likes) {
      const entry = likeMap.get(like.scene_id) ?? { count: 0, mine: false };
      entry.count += 1;
      if (like.user_id === viewer.id) entry.mine = true;
      likeMap.set(like.scene_id, entry);
    }
    for (const favorite of favorites) {
      const entry = favoriteMap.get(favorite.scene_id) ?? { count: 0, mine: false };
      entry.count += 1;
      if (favorite.user_id === viewer.id) entry.mine = true;
      favoriteMap.set(favorite.scene_id, entry);
    }

    const mapped = sceneRows.map((row) => {
      const like = likeMap.get(row.id) ?? { count: 0, mine: false };
      const favorite = favoriteMap.get(row.id) ?? { count: 0, mine: false };
      return {
        id: row.id,
        title: row.title,
        ownerId: row.owner_id,
        ownerName: row.owner_name,
        ownerPicture: row.owner_picture || "",
        envId: row.env_id,
        layout: row.layout,
        itemCount: row.item_count,
        likeCount: like.count,
        favoriteCount: favorite.count,
        liked: like.mine,
        favorited: favorite.mine,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });

    if (scope === "favorites" && favoriteOrder) {
      mapped.sort(
        (a, b) => (favoriteOrder.get(a.id) ?? 0) - (favoriteOrder.get(b.id) ?? 0),
      );
    } else if (scope === "plaza") {
      mapped.sort(
        (a, b) =>
          b.likeCount - a.likeCount ||
          String(b.updatedAt).localeCompare(String(a.updatedAt)),
      );
    }
    return mapped;
  }

  return async (ctx) => {
    const request = ctx.request;
    const url = new URL(request.url);
    const pathname = url.pathname;
    const prefixed = pathname.match(
      /^\/(?:functions\/v1\/)?(?:app|app-d[0-9a-f]{32})(\/.*)?$/,
    );
    let path;
    if (prefixed) path = prefixed[1] || "/";
    else if (pathname.startsWith("/api/")) path = pathname;
    else fail("not_found", 404);

    if (path === "/api/health") {
      if (request.method !== "GET") {
        return json({ ok: false, error: "method_not_allowed" }, 405, { Allow: "GET" });
      }
      return json({ ok: true, service: "nookverse", mode, hasDatabase: hasDb });
    }

    const user = requireUser(ctx);
    const viewer = viewerOf(user);
    if (!viewer.id) fail("login_required", 401);

    if (path === "/api/me") {
      if (request.method !== "GET") {
        return json({ ok: false, error: "method_not_allowed" }, 405, { Allow: "GET" });
      }
      return json({ ok: true, mode, user: viewer });
    }

    if (path === "/api/ai/generate-part") {
      if (request.method !== "POST") {
        return json({ ok: false, error: "method_not_allowed" }, 405, { Allow: "POST" });
      }
      if (mode === "mock") {
        // AI 代理不依赖数据库；无 DB 也可通过后端生成。
      }
      const body = await readInput(request, 16 * 1024);
      const checkedPrompt = validatePrompt(body?.prompt);
      if (!checkedPrompt.ok) fail("invalid_prompt", 400);
      const layer = body?.layer;
      if (!["rug", "furniture", "prop"].includes(layer)) fail("invalid_input", 400);
      const footprint = body?.footprint;
      if (
        !Array.isArray(footprint) ||
        !["1,1", "2,1", "2,2"].includes(footprint.join(","))
      ) {
        fail("invalid_input", 400);
      }
      const heightTier = body?.heightTier;
      if (!["flat", "low", "medium", "high"].includes(heightTier)) {
        fail("invalid_input", 400);
      }
      const category =
        typeof body?.category === "string" ? body.category.trim().slice(0, 20) : "";
      try {
        const generated = await generatePart(
          {
            prompt: checkedPrompt.value,
            layer,
            footprint,
            heightTier: layer === "rug" ? "flat" : heightTier,
            category,
          },
          {
            apiKey: getEnv("DEEPSEEK_API_KEY"),
            baseUrl: getEnv("DEEPSEEK_BASE_URL"),
            model: getEnv("DEEPSEEK_MODEL"),
            fetchImpl,
          },
        );
        const spec = {
          ...generated.spec,
          id: `ai-${crypto.randomUUID().slice(0, 8)}`,
          source: "parametric",
          prompt: checkedPrompt.value,
          createdAt: new Date().toISOString(),
        };
        return json({
          ok: true,
          mode,
          spec,
          source: generated.source,
          ...(generated.warning ? { warning: generated.warning } : {}),
        });
      } catch (error) {
        if (error instanceof AiError) {
          return json(
            {
              ok: false,
              error: error.code,
              ...(error.issues ? { issues: error.issues.slice(0, 8) } : {}),
            },
            error.status,
          );
        }
        throw error;
      }
    }

    if (path === "/api/parts") {
      if (request.method === "GET") {
        const parts = rows(
          await dbRequired()
            .from("custom_parts")
            .select("spec,created_at")
            .eq("owner_id", viewer.id)
            .order("created_at", { ascending: false })
            .limit(100),
        );
        return json({
          ok: true,
          mode,
          parts: parts.map((row) => row.spec).filter(Boolean),
        });
      }
      if (request.method === "POST") {
        const body = await readInput(request, 64 * 1024);
        const checked = validatePartSpec(body?.spec);
        if (!checked.ok) {
          return json({ ok: false, error: "invalid_part", issues: checked.issues.slice(0, 8) }, 400);
        }
        const spec = {
          ...checked.spec,
          id: `lib-${crypto.randomUUID().slice(0, 8)}`,
          source: "parametric",
          createdAt: new Date().toISOString(),
        };
        rows(
          await dbRequired()
            .from("custom_parts")
            .insert({
              id: spec.id,
              owner_id: viewer.id,
              spec,
              created_at: new Date().toISOString(),
            })
            .select("id"),
        );
        return json({ ok: true, mode, part: spec }, 201);
      }
      return json({ ok: false, error: "method_not_allowed" }, 405, {
        Allow: "GET, POST",
      });
    }

    const partIdMatch = path.match(/^\/api\/parts\/([A-Za-z0-9_-]{2,80})$/);
    if (partIdMatch) {
      if (request.method !== "DELETE") {
        return json({ ok: false, error: "method_not_allowed" }, 405, {
          Allow: "DELETE",
        });
      }
      const deleted = rows(
        await dbRequired()
          .from("custom_parts")
          .delete()
          .eq("id", partIdMatch[1])
          .eq("owner_id", viewer.id)
          .select("id"),
      );
      if (deleted.length === 0) fail("not_found", 404);
      return json({ ok: true, mode });
    }

    if (path === "/api/debug/scenes" && request.method === "GET") {
      const database = dbRequired();
      const out = {};
      try {
        const result = await database
          .from("scenes")
          .select("*")
          .eq("visibility", "public")
          .order("updated_at", { ascending: false })
          .limit(60);
        out.scenes = {
          error: result?.error?.code ?? null,
          count: Array.isArray(result?.data) ? result.data.length : null,
        };
      } catch (error) {
        out.scenes = { throw: error?.code ?? error?.name ?? "unknown" };
      }
      try {
        const result = await database
          .from("scene_likes")
          .select("scene_id,user_id")
          .limit(100);
        out.likes = {
          error: result?.error?.code ?? null,
          count: Array.isArray(result?.data) ? result.data.length : null,
        };
      } catch (error) {
        out.likes = { throw: error?.code ?? error?.name ?? "unknown" };
      }
      try {
        const result = await database
          .from("scene_favorites")
          .select("scene_id,user_id")
          .limit(100);
        out.favorites = {
          error: result?.error?.code ?? null,
          count: Array.isArray(result?.data) ? result.data.length : null,
        };
      } catch (error) {
        out.favorites = { throw: error?.code ?? error?.name ?? "unknown" };
      }
      return json({ ok: true, mode, out });
    }

    if (path === "/api/scenes") {
      if (request.method === "GET") {
        try {
          const scenes = await listScenes(url, user);
          return json({ ok: true, mode, scenes });
        } catch (error) {
          return json(
            {
              ok: false,
              error: "list_debug",
              name: error?.name ?? "unknown",
              code: error?.code ?? "",
              message: String(error?.message ?? "").slice(0, 200),
            },
            500,
          );
        }
      }
      if (request.method !== "POST") {
        return json({ ok: false, error: "method_not_allowed" }, 405, {
          Allow: "GET, POST",
        });
      }
      const body = await readInput(request, 512 * 1024);
      const title = normalizeTitle(body?.title);
      if (!title) fail("invalid_title", 400);
      const checked = validateLayout(body?.layout);
      if (!checked.ok) {
        return json(
          { ok: false, error: "invalid_layout", issues: checked.issues.slice(0, 8) },
          400,
        );
      }
      if (checked.layout.items.length > MAX_ITEMS) fail("invalid_layout", 400);
      const totalItems =
        checked.layout.items.length +
        (checked.layout.wallItems?.length ?? 0) +
        (checked.layout.terrain?.reduce(
          (sum, cell) => sum + cell.blocks.length,
          0,
        ) ?? 0) +
        (checked.layout.walls?.length ?? 0);
      const database = dbRequired();
      const now = new Date().toISOString();
      const ownerName = (viewer.name || "NookVerse 居民").slice(0, 40);
      const values = {
        title,
        env_id: checked.layout.envId,
        layout: checked.layout,
        item_count: totalItems,
        owner_name: ownerName,
        owner_picture: viewer.picture || "",
        updated_at: now,
      };

      if (body?.id !== undefined) {
        if (typeof body.id !== "string" || !UUID.test(body.id)) fail("invalid_input", 400);
        const updated = rows(
          await database
            .from("scenes")
            .update(values)
            .eq("id", body.id)
            .eq("owner_id", viewer.id)
            .select(
              "id,title,owner_id,owner_name,owner_picture,env_id,layout,item_count,visibility,created_at,updated_at",
            ),
        );
        if (updated.length === 0) fail("not_found", 404);
        return json({ ok: true, mode, scene: await scenePayload(updated[0], user) });
      }

      const id = crypto.randomUUID();
      const inserted = rows(
        await database
          .from("scenes")
          .insert({
            id,
            owner_id: viewer.id,
            visibility: "public",
            created_at: now,
            ...values,
          })
          .select(
            "id,title,owner_id,owner_name,owner_picture,env_id,layout,item_count,visibility,created_at,updated_at",
          ),
      );
      if (inserted.length === 0) fail("database_unavailable", 503);
      return json(
        { ok: true, mode, scene: await scenePayload(inserted[0], user) },
        201,
      );
    }

    const sceneIdMatch = path.match(/^\/api\/scenes\/([0-9a-f-]{36})$/);
    if (sceneIdMatch && UUID.test(sceneIdMatch[1])) {
      const id = sceneIdMatch[1];
      if (request.method === "GET") {
        const found = rows(
          await dbRequired()
            .from("scenes")
            .select("*")
            .eq("id", id)
            .limit(1),
        );
        if (found.length === 0) fail("not_found", 404);
        if (found[0].visibility !== "public" && found[0].owner_id !== viewer.id) {
          fail("not_found", 404);
        }
        return json({
          ok: true,
          mode,
          scene: await scenePayload(found[0], user),
        });
      }
      return json({ ok: false, error: "method_not_allowed" }, 405, {
        Allow: "GET",
      });
    }

    const socialMatch = path.match(
      /^\/api\/scenes\/([0-9a-f-]{36})\/(like|favorite)$/,
    );
    if (socialMatch && UUID.test(socialMatch[1])) {
      if (request.method !== "POST") {
        return json({ ok: false, error: "method_not_allowed" }, 405, {
          Allow: "POST",
        });
      }
      const database = dbRequired();
      const sceneId = socialMatch[1];
      const found = rows(
        await database.from("scenes").select("id").eq("id", sceneId).limit(1),
      );
      if (found.length === 0) fail("not_found", 404);

      if (socialMatch[2] === "favorite") {
        const existing = rows(
          await database
            .from("scene_favorites")
            .select("scene_id")
            .eq("scene_id", sceneId)
            .eq("user_id", viewer.id)
            .limit(1),
        );
        if (existing.length > 0) {
          rows(
            await database
              .from("scene_favorites")
              .delete()
              .eq("scene_id", sceneId)
              .eq("user_id", viewer.id),
          );
        } else {
          const inserted = await database.from("scene_favorites").insert({
            scene_id: sceneId,
            user_id: viewer.id,
            created_at: new Date().toISOString(),
          });
          if (inserted.error && !isConflict(inserted.error)) {
            fail("database_unavailable", 503);
          }
        }
        const remaining = await sceneFavoriteRows(sceneId);
        return json({
          ok: true,
          favorited: existing.length === 0,
          favoriteCount: remaining.length,
        });
      }

      const existing = rows(
        await database
          .from("scene_likes")
          .select("scene_id")
          .eq("scene_id", sceneId)
          .eq("user_id", viewer.id)
          .limit(1),
      );
      if (existing.length > 0) {
        rows(
          await database
            .from("scene_likes")
            .delete()
            .eq("scene_id", sceneId)
            .eq("user_id", viewer.id),
        );
      } else {
        const inserted = await database.from("scene_likes").insert({
          scene_id: sceneId,
          user_id: viewer.id,
          created_at: new Date().toISOString(),
        });
        if (inserted.error && !isConflict(inserted.error)) {
          fail("database_unavailable", 503);
        }
      }
      const remaining = await sceneLikeRows(sceneId);
      return json({
        ok: true,
        liked: existing.length === 0,
        likeCount: remaining.length,
      });
    }

    fail("not_found", 404);
  };
}
