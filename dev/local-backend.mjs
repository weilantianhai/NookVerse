// 本地 Node 后端：用内存表跑真实 routes.mjs，方便无 Deno 环境联调。
// 用法：npm run dev:function（另开终端 npm run dev）。
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { application } from "../functions/routes.mjs";

class LocalError extends Error {
  constructor(code, status = 400, issues) {
    super(code);
    this.code = code;
    this.status = status;
    this.issues = issues;
  }
}

const TABLES = ["scenes", "custom_parts", "scene_likes", "scene_favorites"];
const tables = Object.fromEntries(TABLES.map((name) => [name, []]));

const demoUser = {
  id: "local-demo-user",
  name: "本地访客",
  picture: "",
};

function createMemoryDb() {
  return {
    from(table) {
      if (!TABLES.includes(table)) throw new LocalError("invalid_table", 400);
      let mode = "read";
      let values = null;
      let columns = "*";
      let limit = 500;
      let filters = [];
      let orders = [];

      const query = {
        select(value = "*") {
          columns = value;
          return query;
        },
        eq(key, value) {
          filters.push((row) => row[key] === value);
          return query;
        },
        in(key, list) {
          const allowed = new Set(list);
          filters.push((row) => allowed.has(row[key]));
          return query;
        },
        order(key, options = {}) {
          orders.push([key, options.ascending !== false]);
          return query;
        },
        limit(value) {
          limit = value;
          return query;
        },
        insert(value) {
          mode = "insert";
          values = value;
          return query;
        },
        update(value) {
          mode = "update";
          values = value;
          return query;
        },
        delete() {
          mode = "delete";
          return query;
        },
        then(resolve, reject) {
          return Promise.resolve()
            .then(() => {
              let result;
              if (mode === "insert") {
                const rows = Array.isArray(values) ? values : [values];
                for (const row of rows) {
                  if (
                    table === "scene_likes" ||
                    table === "scene_favorites"
                  ) {
                    const conflict = tables[table].some(
                      (existing) =>
                        existing.scene_id === row.scene_id &&
                        existing.user_id === row.user_id,
                    );
                    if (conflict) {
                      return { data: null, error: { code: "23505", status: 409 } };
                    }
                  }
                  tables[table].push({ ...row });
                }
                result = rows.map((row) => ({ ...row }));
              } else {
                result = tables[table].filter((row) =>
                  filters.every((filter) => filter(row)),
                );
                if (mode === "update") {
                  for (const row of result) Object.assign(row, values);
                }
                if (mode === "delete") {
                  tables[table] = tables[table].filter(
                    (row) => !result.includes(row),
                  );
                }
                result = result.map((row) => ({ ...row }));
              }

              for (const [key, ascending] of [...orders].reverse()) {
                result = [...result].sort((a, b) => {
                  if (a[key] < b[key]) return ascending ? -1 : 1;
                  if (a[key] > b[key]) return ascending ? 1 : -1;
                  return 0;
                });
              }
              result = result.slice(0, limit);
              if (columns !== "*") {
                const keys = columns.split(",").map((key) => key.trim());
                result = result.map((row) =>
                  Object.fromEntries(keys.map((key) => [key, row[key]])),
                );
              }
              return { data: result, error: null };
            })
            .then(resolve, reject);
        },
      };
      return query;
    },
  };
}

function resetTables() {
  for (const name of TABLES) tables[name] = [];
}

const handle = application({
  db: createMemoryDb(),
  requireUser(ctx) {
    if (!ctx.user) throw new LocalError("login_required", 401);
    return ctx.user;
  },
  BackendError: LocalError,
  mode: "database",
  getEnv: (name) => process.env[name],
});

const PORT = Number(process.env.PORT || 8000);
const server = createServer(async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url, `http://${incoming.headers.host}`);
    if (!["127.0.0.1", "localhost"].includes(url.hostname)) {
      throw new LocalError("invalid_host", 403);
    }
    if (url.pathname === "/__local/reset" && incoming.method === "POST") {
      resetTables();
      outgoing.writeHead(200, { "content-type": "application/json" });
      outgoing.end(JSON.stringify({ ok: true }));
      return;
    }

    const chunks = [];
    let size = 0;
    for await (const chunk of incoming) {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) throw new LocalError("payload_too_large", 413);
      chunks.push(chunk);
    }
    const request = new Request(url, {
      method: incoming.method,
      headers: incoming.headers,
      ...(chunks.length > 0 ? { body: Buffer.concat(chunks) } : {}),
    });
    const response = await handle({
      request,
      user: demoUser,
      requestId: randomUUID(),
    });
    outgoing.writeHead(response.status, {
      ...Object.fromEntries(response.headers),
      "cache-control": "no-store",
    });
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    const status = error instanceof LocalError ? error.status : 500;
    const code = error instanceof LocalError ? error.code : "local_failure";
    if (!(error instanceof LocalError)) console.error(error);
    outgoing.writeHead(status, {
      "content-type": "application/json",
      "cache-control": "no-store",
    });
    outgoing.end(JSON.stringify({ ok: false, error: code }));
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[nookverse] local function backend http://127.0.0.1:${PORT}/functions/v1/app/api/health`);
  console.log("[nookverse] 内存数据，重启清空；POST /__local/reset 可手动清空。");
});
