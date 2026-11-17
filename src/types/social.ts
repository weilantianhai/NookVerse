import type { EnvId, PartSpec, SceneLayout } from "./scene";

export type ApiMode = "database" | "mock";

export interface PublicUser {
  id: string;
  name: string;
  picture?: string;
}

export interface SceneSummary {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string;
  ownerPicture: string;
  envId: EnvId;
  layout: SceneLayout;
  itemCount: number;
  likeCount: number;
  favoriteCount: number;
  liked: boolean;
  favorited: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GeneratedPart {
  spec: PartSpec;
  source: "deepseek" | "mock";
  warning?: string;
}

export interface SessionInfo {
  mode: ApiMode;
  user: PublicUser;
}

export type SceneScope = "plaza" | "favorites" | "mine";

export type GeneratePartInput = {
  prompt: string;
  layer: PartSpec["layer"];
  footprint: PartSpec["footprint"];
  heightTier: PartSpec["heightTier"];
  category?: string;
};
