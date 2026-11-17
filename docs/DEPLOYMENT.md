# 部署与更新 · Qoder Sites

更新：2026-11-18

## 当前线上状态

- 站点名称：奇遇角落 · NookVerse
- 地址：`https://nookverse-bio51t1eoic.qoder.zone`
- 访问范围：私有（需要 Qoder 登录）
- 运行模式：静态部署，前端自动降级到 `localStorage` 本地演示模式
- 未开通：数据库、Functions 函数后端、`DEEPSEEK_API_KEY` Secret

## 结论：代码修改不会自动同步

| 操作 | 是否更新线上 |
| --- | --- |
| 修改本地源码 / 保存文件 | 否 |
| `npm run dev` 本地预览 | 否 |
| `git commit` / `git push` | 否 |
| GitHub Actions CI | 否，只做 `npm run build` 校验 |
| 通过 Qoder Sites 重新构建并发布 | 是 |

Qoder Sites 发布的是一个不可变构建快照。源码、Git 仓库和线上版本是三条独立的链路；
**只有重新构建并通过 Qoder Sites 发布流程生成新版本，线上才会变化。**

## 修改后的标准发布流程

1. 从最新 `main` 开始，按团队约定先 `git pull --rebase`。
2. 如依赖变化，运行 `npm ci`。
3. 运行 `npm run build`：
   - TypeScript 检查
   - 预设 JSON 边界校验
   - 输出 `dist/`
4. 在本地 `npm run dev` 验证关键玩法（见 `docs/VISUAL_HANDOFF.md` 的验收清单）。
5. 通过 Qoder Sites 工作台/发布流程发布新的 `dist/` 构建：
   - 沿用当前 Project 与 Site，不要误建第二个站点。
   - 当前站点是 SPA 路由，发布时必须保留 `index.html` fallback。
   - 源码已变化时不要复用旧的发布快照；必须生成新的发布版本。
6. 确认发布状态为已发布，再在线上域名验证。

## 不要提交的产物

- `dist/`、`node_modules/`、`.qoder-sites/`
- `.qoder.site` 站点描述文件（由 Qoder 工具生成与维护，不要手改）
- 任何 Secret、`.env`、访问令牌

## 域名与站点名

- 站点后缀 `-bio51t1eoic.qoder.zone` 由 Qoder 账号固定分配，**不能去掉或自定义**。
- 可修改的是地址前缀：当前为 `nookverse`。
- 修改域名会改变网址，旧链接会失效；需要提前通知协作成员。
- 修改名称/地址应通过 Qoder Sites 管理工具完成，不要直接编辑 `.qoder.site`。
- 站点当前为私有；公开访问或添加访客需要在 Sites 权限设置中单独操作。

## 从本地演示升级到云端数据模式

当前静态站点对每个浏览器使用独立的 `localStorage` 数据，不能跨用户共享场景/点赞/收藏。
如需开启完整云端能力，需要额外完成：

1. 为站点开通 Functions 与数据库后端（function-backend 模式）。
2. 通过数据库迁移流程应用仓库内 `db/schema.sql`。
3. 在 Qoder Sites Secret 中配置 `DEEPSEEK_API_KEY`（可选 `DEEPSEEK_BASE_URL`、`DEEPSEEK_MODEL`）。
4. 发布时携带函数目录与数据库只读/读写依赖。
5. 在线上验证 `/functions/v1/app/api/health` 返回 database 模式，以及保存、点赞、收藏和 AI 接口。

Secret 值只进入 Qoder Sites Secret 输入，不写入仓库、构建产物或聊天记录。

## CI 说明

`.github/workflows/ci.yml` 目前仅执行构建校验，不包含部署凭据和部署步骤。
推送 GitHub 只代表源码通过 CI，不代表 Qoder Sites 已更新。
