export type DeckSourceType = "platform" | "custom";

export type DeckCategory =
  | "verb_table"
  | "writing_upgrade"
  | "spelling_traps"
  | "interview"
  | "grammar_usage"
  | "custom_vocab"
  | "custom_sentence"
  | "custom_verb";

export type DeckLevel = "Level 1" | "Level 2" | "Level 3" | "ALL";

export type LearningItemType = "vocab" | "sentence" | "verb" | "grammar";

export type LearningItem = {
  id: string;
  deckId: string;
  itemType: LearningItemType;
  prompt: string;
  basicWord: string | null;
  meaningZh: string;
  exampleSentence: string | null;
  verbPast: string | null;
  verbPp: string | null;
  verbIng: string | null;
  sortOrder: number;
};

export type LearningDeck = {
  id: string;
  ownerId: string | null;
  sourceType: DeckSourceType;
  category: DeckCategory;
  level: DeckLevel;
  title: string;
  description: string;
  isFreePreview: boolean;
  readPunctuation: boolean;
  ruleTag: string | null;
  ruleTip: string | null;
  groupKey: string | null;
  groupTitle: string | null;
  sortOrder: number;
  createdAt: string;
  items: LearningItem[];
};

export type UserDeckProgress = {
  deckId: string;
  bestScore: number;
  stars: number;
  attempts: number;
  updatedAt: string;
};

export type UserLearningStats = {
  xp: number;
  level: number;
  currentStreak: number;
  lastPracticedAt: string | null;
};

export type UserMistakeEntry = {
  id: string;
  itemId: string;
  wrongCount: number;
  lastWrongAt: string;
  item: LearningItem;
  deckTitle: string;
};

export const LEARNING_LEVELS: ReadonlyArray<{
  level: number;
  title: string;
  minXp: number;
}> = [
  { level: 1, title: "語言萌芽", minXp: 0 },
  { level: 2, title: "詞彙小將", minXp: 200 },
  { level: 3, title: "動詞達人", minXp: 500 },
  { level: 4, title: "串字獵人", minXp: 900 },
  { level: 5, title: "呈分試王者", minXp: 1500 },
];

export function computeLevelInfo(xp: number): {
  level: number;
  title: string;
  currentMinXp: number;
  nextMinXp: number | null;
  progressPct: number;
  isMaxLevel: boolean;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  let current = LEARNING_LEVELS[0];
  let next: (typeof LEARNING_LEVELS)[number] | null = LEARNING_LEVELS[1] ?? null;

  for (let i = 0; i < LEARNING_LEVELS.length; i += 1) {
    if (safeXp >= LEARNING_LEVELS[i].minXp) {
      current = LEARNING_LEVELS[i];
      next = LEARNING_LEVELS[i + 1] ?? null;
    }
  }

  if (!next) {
    return {
      level: current.level,
      title: current.title,
      currentMinXp: current.minXp,
      nextMinXp: null,
      progressPct: 100,
      isMaxLevel: true,
    };
  }

  const span = Math.max(1, next.minXp - current.minXp);
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round(((safeXp - current.minXp) / span) * 100)),
  );

  return {
    level: current.level,
    title: current.title,
    currentMinXp: current.minXp,
    nextMinXp: next.minXp,
    progressPct,
    isMaxLevel: false,
  };
}

export function computeStarsFromScore(scorePct: number): number {
  if (scorePct >= 100) return 3;
  if (scorePct >= 80) return 2;
  if (scorePct >= 60) return 1;
  return 0;
}

function getHkDateString(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function computeNextStreak(
  currentStreak: number,
  lastPracticedAt: string | null,
): number {
  const now = new Date();
  const todayStr = getHkDateString(now);

  if (!lastPracticedAt) {
    return 1;
  }

  const lastDate = new Date(lastPracticedAt);
  if (Number.isNaN(lastDate.getTime())) {
    return Math.max(1, currentStreak);
  }

  const lastStr = getHkDateString(lastDate);
  if (lastStr === todayStr) {
    return Math.max(1, currentStreak);
  }

  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const yesterdayStr = getHkDateString(yesterday);
  if (lastStr === yesterdayStr) {
    return Math.max(1, currentStreak) + 1;
  }

  return 1;
}

export type LevelFilterKey = "all" | "Level 1" | "Level 2" | "Level 3";

export const LEVEL_FILTER_OPTIONS: ReadonlyArray<{
  key: LevelFilterKey;
  label: string;
}> = [
  { key: "all", label: "全部等級" },
  { key: "Level 1", label: "Level 1（基礎）" },
  { key: "Level 2", label: "Level 2（進階）" },
  { key: "Level 3", label: "Level 3（高階）" },
];

export function matchesLevelFilter(
  deckLevel: DeckLevel,
  filterKey: LevelFilterKey,
): boolean {
  if (filterKey === "all") return true;
  return deckLevel === filterKey;
}

export const PLATFORM_CATEGORIES: ReadonlyArray<{
  key:
    | "verb_table"
    | "writing_upgrade"
    | "spelling_traps"
    | "interview"
    | "grammar_usage";
  title: string;
  shortTitle: string;
  subtitle: string;
  badgeTone: "sage" | "apricot" | "ocean" | "indigo" | "terracotta";
}> = [
  {
    key: "verb_table",
    title: "核心 Verb Table 規律特訓",
    shortTitle: "Verb Table",
    subtitle: "按 6 大變化規律及高頻 Phrasal Verbs 分級，全欄默寫原式／過去式／過去分詞／進行式",
    badgeTone: "sage",
  },
  {
    key: "writing_upgrade",
    title: "作文「普通字 ➔ 搶分字」升級庫",
    shortTitle: "作文升級庫",
    subtitle: "Level 1–3 階梯式替換普通字，附萬能例句即時提升英文寫作分數",
    badgeTone: "apricot",
  },
  {
    key: "spelling_traps",
    title: "高頻「串字陷阱／易錯字」",
    shortTitle: "串字陷阱",
    subtitle: "攻克靜音字、同音混淆字與雙重字母長字，附易錯位口訣徹底避坑",
    badgeTone: "ocean",
  },
  {
    key: "interview",
    title: "升學面試高頻詞句",
    shortTitle: "面試高頻句",
    subtitle: "由自我介紹至環保／AI 思辨金句，配合語音跟讀與句子默書特訓",
    badgeTone: "indigo",
  },
  {
    key: "grammar_usage",
    title: "文法與介詞／易混詞應用",
    shortTitle: "文法與介詞",
    subtitle: "涵蓋冠詞、指示詞、易混詞與高頻介詞，句型填空溫習及整句語音朗讀",
    badgeTone: "terracotta",
  },
];

export const DECK_LEVEL_LABELS: Record<DeckLevel, string> = {
  "Level 1": "Level 1（基礎）",
  "Level 2": "Level 2（進階）",
  "Level 3": "Level 3（高階）",
  ALL: "綜合等級",
};

export const DECK_LEVEL_SHORT_LABELS: Record<DeckLevel, string> = {
  "Level 1": "Level 1 基礎",
  "Level 2": "Level 2 進階",
  "Level 3": "Level 3 高階",
  ALL: "綜合",
};

export type PlatformDeckGroupEntry = {
  deck: LearningDeck;
  tabLabel: string;
};

export type PlatformDeckGroup = {
  groupKey: string;
  groupTitle: string;
  groupIntro: string;
  category: LearningDeck["category"];
  order: number;
  entries: PlatformDeckGroupEntry[];
};

function resolveDeckGroupMeta(deck: LearningDeck): {
  groupKey: string;
  groupTitle: string;
  groupIntro: string;
  order: number;
  tabLabel: string;
} {
  const gk = deck.groupKey ?? "";
  const rt = deck.ruleTag ?? "";

  if (deck.category === "verb_table") {
    if (
      gk === "verb_regular" ||
      gk === "verb_transform" ||
      rt === "regular_ed" ||
      rt === "y_to_ied_double"
    ) {
      return {
        groupKey: "verb_group_regular",
        groupTitle: "規則與字尾變身（+ed / +d、y→ied / 雙寫）",
        groupIntro:
          "由規則動詞直接加 ed/d 起步，進階掌握輔音+y 轉 ied 及短母音雙寫字尾變化規律。",
        order: 10,
        tabLabel:
          gk === "verb_transform" || rt === "y_to_ied_double"
            ? "y→ied / 雙寫字尾"
            : "+ed / +d 規則",
      };
    }

    if (
      gk === "verb_aaa" ||
      gk === "verb_abb" ||
      gk === "verb_abc" ||
      rt === "aaa_no_change" ||
      rt === "abb_same" ||
      rt === "abc_change"
    ) {
      const tabLabel =
        gk === "verb_aaa" || rt === "aaa_no_change"
          ? "A-A-A 唔變型"
          : gk === "verb_abb" || rt === "abb_same"
            ? "A-B-B 兩段相同"
            : "A-B-C 全身變身";
      return {
        groupKey: "verb_group_irregular",
        groupTitle: "不規則動詞三大規律（A-A-A、A-B-B、A-B-C）",
        groupIntro:
          "將高頻不規則動詞歸納為三態不變、後兩態相同及三態全變三大模型，系統化全欄默寫。",
        order: 20,
        tabLabel,
      };
    }

    return {
      groupKey: "verb_group_phrasal",
      groupTitle: "高頻 Phrasal Verbs",
      groupIntro:
        "由日常必備、考試常考至高階進階動詞短語，逐級打通閱讀理解與寫作配搭。",
      order: 30,
      tabLabel: DECK_LEVEL_SHORT_LABELS[deck.level] ?? deck.level,
    };
  }

  if (deck.category === "writing_upgrade") {
    return {
      groupKey: "writing_upgrade_core",
      groupTitle: "作文「普通字 ➔ 搶分字」升級庫",
      groupIntro:
        "由基礎描寫、情感動作至高階成語修飾，每題附普通字對照與萬能套用例句。",
      order: 40,
      tabLabel: DECK_LEVEL_SHORT_LABELS[deck.level] ?? deck.level,
    };
  }

  if (deck.category === "spelling_traps") {
    return {
      groupKey: "spelling_traps_core",
      groupTitle: "高頻串字陷阱／易錯字",
      groupIntro:
        "針對靜音字母、同音易混字及雙重字母長字逐級特訓，附易錯位口訣徹底避坑。",
      order: 50,
      tabLabel: DECK_LEVEL_SHORT_LABELS[deck.level] ?? deck.level,
    };
  }

  if (deck.category === "interview") {
    return {
      groupKey: "interview_core",
      groupTitle: "升學面試高頻詞句",
      groupIntro:
        "涵蓋自我介紹、校園閱讀合作到環保與 AI 思辨金句，配合語音跟讀與句子默書。",
      order: 60,
      tabLabel: DECK_LEVEL_SHORT_LABELS[deck.level] ?? deck.level,
    };
  }

  if (deck.category === "grammar_usage") {
    if (gk === "grammar_prepositions" || rt.startsWith("grammar_b")) {
      return {
        groupKey: "grammar_prepositions",
        groupTitle: "高頻介詞應用（Prepositions）",
        groupIntro:
          "系統掌握時間地點 in/on/at、方向移動 to/into/onto 及 for/since/during 核心配搭。",
        order: 80,
        tabLabel: DECK_LEVEL_SHORT_LABELS[deck.level] ?? deck.level,
      };
    }

    return {
      groupKey: "grammar_articles_confusables",
      groupTitle: "冠詞、指示詞與易混詞",
      groupIntro:
        "專攻 a/an/the、this/that/these/those、their/there/they're、its/it's 與 much/many 失分位。",
      order: 70,
      tabLabel: DECK_LEVEL_SHORT_LABELS[deck.level] ?? deck.level,
    };
  }

  return {
    groupKey: gk || deck.id,
    groupTitle: deck.groupTitle ?? deck.title,
    groupIntro: deck.description,
    order: 900 + deck.sortOrder,
    tabLabel: DECK_LEVEL_SHORT_LABELS[deck.level] ?? deck.level,
  };
}

export function buildPlatformDeckGroups(
  decks: LearningDeck[],
  selectedCategory: string,
  selectedLevel: LevelFilterKey,
): PlatformDeckGroup[] {
  const filtered = decks.filter((d) => {
    if (selectedCategory !== "all" && d.category !== selectedCategory) {
      return false;
    }
    return matchesLevelFilter(d.level, selectedLevel);
  });

  const byKey = new Map<string, PlatformDeckGroup>();

  for (const deck of filtered) {
    const meta = resolveDeckGroupMeta(deck);
    const existing = byKey.get(meta.groupKey);
    if (existing) {
      existing.entries.push({ deck, tabLabel: meta.tabLabel });
    } else {
      byKey.set(meta.groupKey, {
        groupKey: meta.groupKey,
        groupTitle: meta.groupTitle,
        groupIntro: meta.groupIntro,
        category: deck.category,
        order: meta.order,
        entries: [{ deck, tabLabel: meta.tabLabel }],
      });
    }
  }

  const groups = Array.from(byKey.values());
  for (const g of groups) {
    g.entries.sort((a, b) => a.deck.sortOrder - b.deck.sortOrder);
  }
  groups.sort((a, b) => a.order - b.order);

  return groups;
}

export const SPEECH_RATES: ReadonlyArray<{
  value: number;
  label: string;
  shortLabel: string;
}> = [
  { value: 0.6, label: "0.6x（極慢）", shortLabel: "0.6x" },
  { value: 0.8, label: "0.8x（默書標準）", shortLabel: "0.8x" },
  { value: 1.0, label: "1.0x（正常）", shortLabel: "1.0x" },
  { value: 1.2, label: "1.2x（聽力挑戰）", shortLabel: "1.2x" },
];

/**
 * Normalizes English text for fair dictation answer comparison
 * (ignores leading/trailing spaces, extra spaces, smart quotes, case).
 */
export function normalizeDictationAnswer(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .replace(/\s+([.,!?;:])/g, "$1");
}

/**
 * Converts punctuation marks into spoken English cues for HK school sentence dictation.
 */
export function expandPunctuationForSpeech(text: string): string {
  return text
    .replace(/,/g, ", comma, ")
    .replace(/\./g, ", full stop. ")
    .replace(/\?/g, ", question mark. ")
    .replace(/!/g, ", exclamation mark. ")
    .replace(/;/g, ", semicolon, ")
    .replace(/:/g, ", colon, ")
    .replace(/\s+/g, " ")
    .trim();
}

export function getCustomCategoryLabel(category: DeckCategory): string {
  switch (category) {
    case "custom_vocab":
      return "自訂詞語";
    case "custom_sentence":
      return "自訂句子";
    case "custom_verb":
      return "自訂 Verb Table";
    case "verb_table":
      return "Verb Table";
    case "writing_upgrade":
      return "作文升級庫";
    case "spelling_traps":
      return "串字陷阱";
    case "interview":
      return "面試詞句";
    case "grammar_usage":
      return "文法與介詞";
    default:
      return "默書清單";
  }
}
