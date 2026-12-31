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
  sortOrder: number;
  createdAt: string;
  items: LearningItem[];
};

export type UserMistakeEntry = {
  id: string;
  itemId: string;
  wrongCount: number;
  lastWrongAt: string;
  item: LearningItem;
  deckTitle: string;
};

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
    subtitle: "不規則動詞原式／過去式／過去分詞／進行式＋高小 Phrasal Verbs",
    badgeTone: "sage",
  },
  {
    key: "writing_upgrade",
    title: "作文「普通字 ➔ 搶分字」升級庫",
    shortTitle: "作文升級庫",
    subtitle: "替換 happy、big、walk 等基礎詞，附萬能例句即時提升英文寫作分數",
    badgeTone: "apricot",
  },
  {
    key: "spelling_traps",
    title: "小學生高頻「串字陷阱／易錯字」",
    shortTitle: "串字陷阱",
    subtitle: "攻克 Wednesday、necessary、quiet/quite 等最易失分雙重字母與易混字",
    badgeTone: "ocean",
  },
  {
    key: "interview",
    title: "升小／升中面試高頻詞句",
    shortTitle: "面試高頻句",
    subtitle: "自我介紹、課外活動、環保與 AI 科技及難忘經歷英語句型聽讀特訓",
    badgeTone: "indigo",
  },
];

export const DECK_LEVEL_LABELS: Record<DeckLevel, string> = {
  "P1-P2": "小一至小二",
  "P2-P3": "小二至小三",
  "P3-P4": "小三至小四",
  "P4-P6": "小四至小六",
  "P5-P6": "小五至小六",
  S1: "升中／中一",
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
