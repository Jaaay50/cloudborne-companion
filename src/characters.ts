import gptIdle from "./assets/characters/gpt/idle.png";
import claudeIdle from "./assets/characters/claude/idle.png";
import geminiIdle from "./assets/characters/gemini/idle.png";
import deepseekIdle from "./assets/characters/deepseek/idle.png";
import grokIdle from "./assets/characters/grok/idle.png";

export type CharacterId = "gpt" | "claude" | "grok" | "gemini" | "deepseek";
export const characterIds: readonly CharacterId[] = ["gpt", "claude", "gemini", "deepseek", "grok"];
export type CompanionState =
  | "idle"
  | "refreshing"
  | "happy"
  | "low_balance"
  | "offline"
  | "sleeping";

export interface CharacterDefinition {
  id: CharacterId;
  theme: string;
  name: string;
  englishName: string;
  tagline: string;
  palette: [string, string, string];
  image: string;
  assetStatus: "release-eligible";
  lines: Record<CompanionState, string>;
}

export const characters: CharacterDefinition[] = [
  {
    id: "gpt",
    theme: "GPT 主题",
    name: "环青",
    englishName: "Aoi Loop",
    tagline: "白曜龙娘",
    palette: ["#c9b8ee", "#5a477d", "#fbf9ff"],
    image: gptIdle,
    assetStatus: "release-eligible",
    lines: {
      idle: "余额在这里。",
      refreshing: "我再核对一次。",
      happy: "状态很好，继续吧。",
      low_balance: "余额不多了。",
      offline: "没连上，我保留上次数据。",
      sleeping: "晚点再算……",
    },
  },
  {
    id: "claude",
    theme: "Claude 主题",
    name: "珀页",
    englishName: "Amber Page",
    tagline: "珊瑚水母娘",
    palette: ["#f39a82", "#a84f3f", "#fff4ec"],
    image: claudeIdle,
    assetStatus: "release-eligible",
    lines: {
      idle: "当前余额已记下。",
      refreshing: "正在读取最新记录。",
      happy: "记录正常，余额充足。",
      low_balance: "余额接近提醒线了。",
      offline: "暂时无法读取新数据。",
      sleeping: "书看到这里……",
    },
  },
  {
    id: "grok",
    theme: "Grok 主题",
    name: "霆野",
    englishName: "Nova Rush",
    tagline: "黑羽乌鸦娘",
    palette: ["#74728b", "#24222d", "#edeaf4"],
    image: grokIdle,
    assetStatus: "release-eligible",
    lines: {
      idle: "余额稳着呢。",
      refreshing: "等会儿，我扫一遍。",
      happy: "漂亮，状态拉满。",
      low_balance: "见底前，先补一点。",
      offline: "线路没回应，再试一次。",
      sleeping: "夜航暂停……",
    },
  },
  {
    id: "gemini",
    theme: "Gemini 主题",
    name: "双曜",
    englishName: "Mira Twin",
    tagline: "星辉猫娘",
    palette: ["#5266da", "#252b61", "#f7f2ff"],
    image: geminiIdle,
    assetStatus: "release-eligible",
    lines: {
      idle: "两个视角，同一个余额。",
      refreshing: "我从两边确认一下。",
      happy: "答案一致：状态很好。",
      low_balance: "两边都显示余额偏低。",
      offline: "连接断开，先看缓存。",
      sleeping: "星图休眠中……",
    },
  },
  {
    id: "deepseek",
    theme: "DeepSeek 主题",
    name: "鲸澜",
    englishName: "Lan Whale",
    tagline: "蓝白鲸娘",
    palette: ["#7fa2d9", "#2d4779", "#f4f8ff"],
    image: deepseekIdle,
    assetStatus: "release-eligible",
    lines: {
      idle: "余额还在哦。",
      refreshing: "潜下去查一下……",
      happy: "今天也游得很顺。",
      low_balance: "小鲸鱼要饿啦。",
      offline: "海底信号不见了。",
      sleeping: "Deep Sleep……",
    },
  },
];

export function isCharacterId(value: unknown): value is CharacterId {
  return typeof value === "string" && characterIds.includes(value as CharacterId);
}

export function getCharacter(id: string | null): CharacterDefinition {
  return characters.find((character) => character.id === id) ?? characters[0];
}

export function renderCharacter(character: CharacterDefinition, compact = false): string {
  return `<img class="character-image character-image--${character.id}${compact ? " character-image--compact" : ""}" src="${character.image}" alt="${character.name}，${character.theme}角色" draggable="false" />`;
}
