-- 奇遇角落 · NookVerse：场景、个人部件库与社交关系。
-- 通过 Qoder Sites 数据库迁移流程在 app schema 下执行。
-- 所有写操作都经由 Edge Function，且 owner/user 一律取服务端访客身份。
-- 注：迁移器只支持受限 SQL 子集，因此 CHECK / ON DELETE / DESC 索引不在此处声明。

CREATE TABLE app.scenes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id text NOT NULL,
  owner_name text NOT NULL DEFAULT '',
  owner_picture text NOT NULL DEFAULT '',
  title text NOT NULL,
  env_id text NOT NULL,
  layout jsonb NOT NULL,
  item_count integer NOT NULL DEFAULT 0,
  visibility text NOT NULL DEFAULT 'public',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX scenes_public_updated_idx ON app.scenes (visibility, updated_at);
CREATE INDEX scenes_owner_updated_idx ON app.scenes (owner_id, updated_at);

CREATE TABLE app.custom_parts (
  id text PRIMARY KEY,
  owner_id text NOT NULL,
  spec jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX custom_parts_owner_created_idx ON app.custom_parts (owner_id, created_at);

CREATE TABLE app.scene_likes (
  scene_id uuid NOT NULL REFERENCES app.scenes (id),
  user_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (scene_id, user_id)
);

CREATE INDEX scene_likes_user_idx ON app.scene_likes (user_id, created_at);

CREATE TABLE app.scene_favorites (
  scene_id uuid NOT NULL REFERENCES app.scenes (id),
  user_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (scene_id, user_id)
);

CREATE INDEX scene_favorites_user_idx ON app.scene_favorites (user_id, created_at);