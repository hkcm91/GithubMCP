export const GITHUB_USERNAME = Deno.env.get("GITHUB_USERNAME") || "Hkcm91";

export interface RepoInfo {
  name: string;
  fullName: string;
  visibility: string;
  language: string | null;
  hasPages: boolean;
  pagesUrl?: string;
  description: string;
  url: string;
  aliases?: string[];
  note?: string;
}

export const REPOS: Record<string, RepoInfo> = {
  STICKERNEST_V4: {
    name: "StickerNestV4",
    fullName: "Hkcm91/StickerNestV4",
    visibility: "public",
    language: "TypeScript",
    hasPages: false,
    description:
      "Interactive sticker book platform where every sticker is a computer program",
    url: "https://github.com/Hkcm91/StickerNestV4",
  },
  ROMANCE_WRITER: {
    name: "RomanceWriter",
    fullName: "Hkcm91/RomanceWriter",
    visibility: "private",
    language: "TypeScript",
    hasPages: true,
    pagesUrl: "https://hkcm91.github.io/RomanceWriter",
    description: "AI writing analysis tool — AI as analyst, never as author",
    url: "https://github.com/Hkcm91/RomanceWriter",
  },
  AI_DESIGN_FORGE: {
    name: "ai-design-forge",
    fullName: "Hkcm91/ai-design-forge",
    visibility: "private",
    language: "TypeScript",
    hasPages: true,
    pagesUrl: "https://hkcm91.github.io/ai-design-forge",
    description: "VariantForge — AI-powered UI/UX variation generator",
    url: "https://github.com/Hkcm91/ai-design-forge",
    aliases: ["VariantForge", "UXDesigner"],
  },
  APP_BRAINSTORMER: {
    name: "AppBrainstormer",
    fullName: "Hkcm91/AppBrainstormer",
    visibility: "private",
    language: "TypeScript",
    hasPages: true,
    pagesUrl: "https://hkcm91.github.io/AppBrainstormer",
    description:
      "Mindly-style radial mind map for app planning and brainstorming",
    url: "https://github.com/Hkcm91/AppBrainstormer",
  },
  AI_ASSISTANT: {
    name: "AIAssistant",
    fullName: "Hkcm91/AIAssistant",
    visibility: "private",
    language: null,
    hasPages: false,
    description: "Personal assistant Gmail app",
    url: "https://github.com/Hkcm91/AIAssistant",
  },
  BOOKMARK_NEST: {
    name: "bookmark-nest",
    fullName: "Hkcm91/bookmark-nest",
    visibility: "private",
    language: "JavaScript",
    hasPages: false,
    description:
      "Chrome bookmark organizer with innovative desktop grid view",
    url: "https://github.com/Hkcm91/bookmark-nest",
    aliases: ["BookmarkNest"],
  },
  WRITING_ASSIST: {
    name: "WritingAssist",
    fullName: "Hkcm91/WritingAssist",
    visibility: "private",
    language: null,
    hasPages: false,
    description: "Writing assistance tool",
    url: "https://github.com/Hkcm91/WritingAssist",
  },
  BOOKSHELF: {
    name: "Bookshelf",
    fullName: "Hkcm91/Bookshelf",
    visibility: "unknown",
    language: null,
    hasPages: false,
    description: "Reading / book tracking app",
    url: "https://github.com/Hkcm91/Bookshelf",
    note: "May not have a GitHub repo yet — verify on first API call",
  },
};

// Alias resolver map — lets users say "VariantForge" instead of "ai-design-forge"
export const REPO_ALIASES: Record<string, string> = {
  variantforge: "ai-design-forge",
  uxdesigner: "ai-design-forge",
  bookmarknest: "bookmark-nest",
  stickernest: "StickerNestV4",
};

// Notion Projects Hub cross-reference
export const NOTION_PROJECT_PAGES: Record<string, string> = {
  StickerNestV4: "3064701caa2781ba8c91cfb2e6e6685a",
  RomanceWriter: "3064701caa2781998414e4b4b54509bb",
  "ai-design-forge": "3064701caa2781c28cebf25e70064586",
  AppBrainstormer: "3064701caa278155989bebbf131d5a69",
  AIAssistant: "3064701caa2781698591ebc7da5b7084",
  "bookmark-nest": "3064701caa2781959b15f21408839ce6",
  WritingAssist: "3064701caa2781ca91ded475131c1937",
  Bookshelf: "3064701caa27816e8e1fea2d54e7a7ce",
};

export const NOTION_PROJECTS_DB = "5d1309bffdc64979a1311e510304a307";
