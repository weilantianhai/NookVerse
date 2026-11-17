import {
  BackendError,
  createDatabaseClient,
  createSiteContext,
  errorResponse,
  requireUser,
} from "./_qoder/backend.mjs";
import { application } from "./routes.mjs";

// 平台在启用函数后端时注入 QODER_DATABASE 与 _qoder 模块。
// 没有数据库环境时以 mock 模式启动：前端会自动切到 localStorage 演示。
const hasDatabase = Boolean(Deno.env.get("QODER_DATABASE"));
let db = null;
if (hasDatabase) {
  try {
    db = createDatabaseClient();
  } catch {
    db = null;
  }
}
const mode = db ? "database" : "mock";

const handle = application({
  db,
  requireUser,
  BackendError,
  mode,
  getEnv: (name) => Deno.env.get(name),
});

Deno.serve(async (request) => {
  let context;
  try {
    context = createSiteContext(request);
    return await handle(context);
  } catch (error) {
    return errorResponse(error, context?.requestId);
  }
});
