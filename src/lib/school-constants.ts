export type SchoolStageKey =
  | "all"
  | "kindergarten"
  | "primary"
  | "secondary"
  | "special"
  | "international";

export type SchoolBadgeTone =
  | "apricot"
  | "sage"
  | "ocean"
  | "terracotta"
  | "indigo"
  | "neutral";

export type SchoolCoordinates = {
  lat: number;
  lng: number;
};

export type SchoolRecord = {
  id: string;
  schoolId: string;
  edbRegNo: string | null;
  nameZh: string;
  nameEn: string | null;
  category: string | null;
  fullCategory: string | null;
  stageKey: Exclude<SchoolStageKey, "all"> | "other";
  stageLabel: string;
  financeType: string | null;
  district: string | null;
  schoolNet: string | null;
  addressZh: string | null;
  addressEn: string | null;
  coordinates: SchoolCoordinates | null;
  phone: string | null;
  website: string | null;
  religion: string | null;
  gender: string | null;
  session: string | null;
  principalName: string | null;
  moi: string | null;
  banding: string | null;
  admissionStatus: string | null;
  appEndDate: string | null;
  tuitionFee: string | null;
  progressionPrimary: string[];
  progressionSecondary: string[];
  progressionUni: string[];
  lastUpdated: string | null;
};

export type SchoolStageOption = {
  key: SchoolStageKey;
  label: string;
  shortLabel: string;
  tone: SchoolBadgeTone;
};

export const SCHOOL_STAGE_OPTIONS: ReadonlyArray<SchoolStageOption> = [
  { key: "all", label: "全部學校", shortLabel: "全部", tone: "neutral" },
  { key: "kindergarten", label: "幼稚園", shortLabel: "幼稚園", tone: "apricot" },
  { key: "primary", label: "小學", shortLabel: "小學", tone: "sage" },
  { key: "secondary", label: "中學", shortLabel: "中學", tone: "ocean" },
  { key: "special", label: "特殊學校", shortLabel: "特殊", tone: "terracotta" },
  { key: "international", label: "國際學校", shortLabel: "國際", tone: "indigo" },
];

export type DistrictGroup = {
  region: string;
  districts: ReadonlyArray<string>;
};

export const HK_DISTRICT_GROUPS: ReadonlyArray<DistrictGroup> = [
  {
    region: "香港島",
    districts: ["中西區", "灣仔區", "東區", "南區"],
  },
  {
    region: "九龍",
    districts: ["油尖旺區", "深水埗區", "九龍城區", "黃大仙區", "觀塘區"],
  },
  {
    region: "新界及離島",
    districts: [
      "葵青區",
      "荃灣區",
      "屯門區",
      "元朗區",
      "北區",
      "大埔區",
      "沙田區",
      "西貢區",
      "離島區",
    ],
  },
];

export const ALL_HK_DISTRICTS: ReadonlyArray<string> = HK_DISTRICT_GROUPS.flatMap(
  (group) => group.districts,
);

export const SCHOOL_FINANCE_TYPES: ReadonlyArray<string> = [
  "官立",
  "資助",
  "直接資助計劃",
  "私立",
  "英基學校協會",
  "私立獨立學校計劃",
  "按位津貼",
];

const STAGE_ALIAS_MAP: Record<string, SchoolStageKey> = {
  all: "all",
  全部: "all",
  全部學校: "all",
  kindergarten: "kindergarten",
  kg: "kindergarten",
  幼稚園: "kindergarten",
  幼稚園暨幼兒中心: "kindergarten",
  primary: "primary",
  小學: "primary",
  secondary: "secondary",
  中學: "secondary",
  special: "special",
  特殊: "special",
  特殊學校: "special",
  資助特殊學校: "special",
  international: "international",
  國際: "international",
  國際學校: "international",
};

export function normalizeStageParam(raw?: string | null): SchoolStageKey {
  if (!raw) return "all";
  const key = raw.trim().toLowerCase();
  return STAGE_ALIAS_MAP[key] ?? STAGE_ALIAS_MAP[raw.trim()] ?? "all";
}

export function getStageTone(
  stageKey: SchoolRecord["stageKey"],
): SchoolBadgeTone {
  switch (stageKey) {
    case "kindergarten":
      return "apricot";
    case "primary":
      return "sage";
    case "secondary":
      return "ocean";
    case "special":
      return "terracotta";
    case "international":
      return "indigo";
    default:
      return "neutral";
  }
}

export function getFinanceTone(financeType: string | null): SchoolBadgeTone {
  if (!financeType) return "neutral";
  if (financeType === "官立") return "ocean";
  if (financeType === "資助") return "sage";
  if (financeType === "直接資助計劃") return "apricot";
  if (financeType === "英基學校協會" || financeType === "私立獨立學校計劃") {
    return "indigo";
  }
  return "neutral";
}

export function formatHkPhone(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.length === 8) {
    return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  }
  return phone.trim();
}

export function getDialablePhone(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, "");
  return cleaned || phone.trim();
}

export function formatSchoolUpdatedDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("zh-Hant-HK", {
      timeZone: "Asia/Hong_Kong",
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function getWebsiteDisplayHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return url;
  }
}
