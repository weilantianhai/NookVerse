import { toast } from "sonner";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { EnvId } from "@/src/types/scene";

export type AchievementId =
  | "first_place"
  | "connect_fusion"
  | "terrain_sculptor"
  | "wall_architect"
  | "interactive_spark"
  | "eco_grazing"
  | "eco_headbutt"
  | "multi_scene_explorer"
  | "ai_creator"
  | "master_collector";

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  hint: string;
  emoji: string;
  accent: string;
  bg: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: "first_place",
    title: "初入奇遇角落",
    description: "第一次亲手在沙盘中安放部件",
    hint: "点右上角「建造」挑选任意部件放到沙盘上",
    emoji: "🧁",
    accent: "#d96b4b",
    bg: "#fde8e0",
  },
  {
    id: "connect_fusion",
    title: "无缝拼接大师",
    description: "第一次触发同组部件相邻自动无缝融合",
    hint: "把两块地毯、栅栏或草方块紧挨着摆放在一起",
    emoji: "🧩",
    accent: "#3f8d65",
    bg: "#dcefe2",
  },
  {
    id: "terrain_sculptor",
    title: "奶油造山师",
    description: "在青青草地堆叠出 3 层立体高坡或雕琢溪流池塘",
    hint: "使用草皮方块在草地同一格连叠 3 层达到 1.5m 高度",
    emoji: "⛰️",
    accent: "#5d7d4c",
    bg: "#e3eddb",
  },
  {
    id: "wall_architect",
    title: "微缩建筑师",
    description: "沿网格边亲手搭建至少 4 段自由隔断墙",
    hint: "切换到「墙体」分类，沿着网格线连续搭建 4 段墙",
    emoji: "🧱",
    accent: "#8d674a",
    bg: "#f2e5d4",
  },
  {
    id: "interactive_spark",
    title: "赋予生命之手",
    description: "第一次触发交互道具的魔法瞬间",
    hint: "点击篝火、风车、留声机、奶油喷泉或全息星图仪触发动态效果",
    emoji: "✨",
    accent: "#c97a16",
    bg: "#fef1d4",
  },
  {
    id: "eco_grazing",
    title: "大自然的干饭王",
    description: "观察到微缩生物主动前往草垛、花丛、蛋糕或能量桩互动",
    hint: "让小羊靠近草垛/花丛、让小猫靠近蛋糕，或让巡游车靠近星图仪",
    emoji: "🍰",
    accent: "#b9412c",
    bg: "#fde2d8",
  },
  {
    id: "eco_headbutt",
    title: "不打不相识",
    description: "观察到两只小动物或巡游车相遇触发顶牛/贴贴互动",
    hint: "在同一个沙盘里放上两只小羊、两只布偶猫或两台星际巡游车",
    emoji: "💞",
    accent: "#d95b84",
    bg: "#fce3ec",
  },
  {
    id: "multi_scene_explorer",
    title: "跨界时空旅人",
    description: "在暖屋、空间站、青青草地三个舞台都留下了建造足迹",
    hint: "点左上角世界名片切换三个环境场景并分别布置部件",
    emoji: "🛸",
    accent: "#4a6b82",
    bg: "#dfeef8",
  },
  {
    id: "ai_creator",
    title: "神笔造物主",
    description: "借助 AI 造物工坊亲手捏出了一件专属微缩部件",
    hint: "点击右上角「造物」输入描述生成并收入「我的」部件库",
    emoji: "🪄",
    accent: "#7b53a6",
    bg: "#efe6fa",
  },
  {
    id: "master_collector",
    title: "满屋奇遇",
    description: "单座沙盘累计布置超过 18 件物品并保存到广场",
    hint: "精心布置一座至少 18 件（含地形/墙体）的沙盘并点击保存",
    emoji: "🏆",
    accent: "#9b5b16",
    bg: "#fae7c3",
  },
];

const ACHIEVEMENT_MAP = new Map(ACHIEVEMENTS.map((def) => [def.id, def]));

export function getAchievementRank(unlockedCount: number): string {
  if (unlockedCount >= 10) return "传奇微缩造物神";
  if (unlockedCount >= 7) return "奇遇角落主理人";
  if (unlockedCount >= 4) return "奶油沙盘巧匠";
  if (unlockedCount >= 1) return "见习微缩玩家";
  return "新来的好奇旅人";
}

interface AchievementState {
  unlocked: Partial<Record<AchievementId, string>>;
  editedEnvs: EnvId[];
  unreadCount: number;
  unlock: (id: AchievementId) => boolean;
  recordEnvEdited: (envId: EnvId) => void;
  markAllRead: () => void;
}

export const useAchievementStore = create<AchievementState>()(
  persist(
    (set, get) => ({
      unlocked: {},
      editedEnvs: [],
      unreadCount: 0,

      unlock: (id) => {
        const state = get();
        if (state.unlocked[id]) return false;
        const def = ACHIEVEMENT_MAP.get(id);
        if (!def) return false;
        const now = new Date().toISOString();
        set({
          unlocked: { ...state.unlocked, [id]: now },
          unreadCount: state.unreadCount + 1,
        });
        if (typeof window !== "undefined") {
          toast.success(`🏆 解锁成就：${def.emoji} ${def.title}`, {
            description: def.description,
            duration: 4200,
          });
        }
        return true;
      },

      recordEnvEdited: (envId) => {
        const state = get();
        if (state.editedEnvs.includes(envId)) return;
        const next = [...state.editedEnvs, envId];
        set({ editedEnvs: next });
        if (
          next.includes("room") &&
          next.includes("station") &&
          next.includes("grassland")
        ) {
          get().unlock("multi_scene_explorer");
        }
      },

      markAllRead: () => set({ unreadCount: 0 }),
    }),
    {
      name: "xiaowu-achievements-v1",
      version: 1,
      partialize: (state) => ({
        unlocked: state.unlocked,
        editedEnvs: state.editedEnvs,
        unreadCount: state.unreadCount,
      }),
    },
  ),
);
