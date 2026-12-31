export type DeckSourceType = "platform" | "custom";

export type DeckCategory =
  | "verb_table"
  | "writing_upgrade"
  | "spelling_traps"
  | "interview"
  | "custom_vocab"
  | "custom_sentence"
  | "custom_verb";

export type DeckLevel =
  | "P1-P2"
  | "P2-P3"
  | "P3-P4"
  | "P4-P6"
  | "P5-P6"
  | "S1"
  | "ALL";

export type LearningItemType = "vocab" | "sentence" | "verb";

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

export const GRADE_FILTER_OPTIONS: ReadonlyArray<{
  key: "all" | "P1-P2" | "P3-P4" | "P5-P6";
  label: string;
}> = [
  { key: "all", label: "全部年級" },
  { key: "P1-P2", label: "小一至小二 (P1–P2)" },
  { key: "P3-P4", label: "小三至小四 (P3–P4)" },
  { key: "P5-P6", label: "小五至小六 / 升中 (P5–P6)" },
];

export function matchesGradeFilter(
  deckLevel: DeckLevel,
  filterKey: "all" | "P1-P2" | "P3-P4" | "P5-P6",
): boolean {
  if (filterKey === "all") return true;
  if (filterKey === "P1-P2") {
    return deckLevel === "P1-P2" || deckLevel === "P2-P3";
  }
  if (filterKey === "P3-P4") {
    return deckLevel === "P3-P4";
  }
  return deckLevel === "P5-P6" || deckLevel === "P4-P6" || deckLevel === "S1";
}

export const PLATFORM_CATEGORIES: ReadonlyArray<{
  key: "verb_table" | "writing_upgrade" | "spelling_traps" | "interview";
  title: string;
  shortTitle: string;
  subtitle: string;
  badgeTone: "sage" | "apricot" | "ocean" | "indigo";
}> = [
  {
    key: "verb_table",
    title: "呈分試必考 Verb Table",
    shortTitle: "Verb Table",
    subtitle: "按 6 大規律分級掌握不規則動詞原式／過去式／過去分詞／進行式及 Phrasal Verbs",
    badgeTone: "sage",
  },
  {
    key: "writing_upgrade",
    title: "作文「普通字 ➔ 搶分字」升級庫",
    shortTitle: "作文升級庫",
    subtitle: "由初小至呈分試分級替換普通字，附完整萬能例句即時提升寫作分數",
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
    title: "升小／升中面試高頻詞句",
    shortTitle: "面試高頻句",
    subtitle: "升小自我介紹至名校 AI／環保思辨金句，配合語音跟讀與句子默書特訓",
    badgeTone: "indigo",
  },
];

export const DECK_LEVEL_LABELS: Record<DeckLevel, string> = {
  "P1-P2": "小一至小二 (P1–P2)",
  "P2-P3": "小二至小三 (P2–P3)",
  "P3-P4": "小三至小四 (P3–P4)",
  "P4-P6": "小四至小六 (P4–P6)",
  "P5-P6": "小五至小六 (P5–P6)",
  S1: "升中／中一 (S1)",
  ALL: "全階段適用",
};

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
    default:
      return "默書清單";
  }
}
