export type SchoolStageKey =
  | "all"
  | "kindergarten"
  | "primary"
  | "secondary"
  | "special"
  | "international";

export type SchoolQuickTagKey =
  | ""
  | "through-train"
  | "dss"
  | "emi"
  | "free-kg";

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

export type SchoolProfileData = {
  source?: "PSP" | "SSP" | "KGP" | string;
  source_year?: string;
  source_url?: string;
  founded_year?: string;
  sponsoring_body?: string;
  motto?: string;
  principal_name?: string;
  supervisor_name?: string;
  tuition_fee?: string;
  moi?: string;
  language_policy?: string;
  area?: string;
  class_structure?: string;
  total_classes?: string;
  teacher_count?: string;
  teacher_ratio?: string;
  teacher_qualifications?: string;
  classrooms?: string;
  capacity?: string;
  facilities?: string[];
  special_rooms?: string;
  other_facilities?: string;
  linked_schools?: {
    through_train?: string[];
    direct?: string[];
    nominated?: string[];
  };
  kg_type?: string;
  join_kg_scheme?: string;
  curriculum_type?: string;
  summary?: string;
  school_ethos?: string;
  curriculum_plan?: string;
  activities?: string;
  school_hours?: string;
  assessment_info?: string;
  admission_info?: string;
  transport?: string;
  qr_report_url?: string;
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
  gradeSpan: string | null;
  aliases: string[];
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
  sessions: string[];
  principalName: string | null;
  moi: string | null;
  banding: string | null;
  admissionStatus: string | null;
  appEndDate: string | null;
  tuitionFee: string | null;
  progressionPrimary: string[];
  progressionSecondary: string[];
  progressionUni: string[];
  profileData: SchoolProfileData | null;
  profileUpdatedAt: string | null;
  lastUpdated: string | null;
};

export type SchoolSuggestionItem = {
  schoolId: string;
  nameZh: string;
  nameEn: string | null;
  stageKey: SchoolRecord["stageKey"];
  stageLabel: string;
  district: string | null;
  schoolNet: string | null;
  gradeSpan: string | null;
  matchedAlias: string | null;
};

export type ComparableSchoolItem = {
  schoolId: string;
  nameZh: string;
  nameEn: string | null;
  stageKey: SchoolRecord["stageKey"];
  stageLabel: string;
  gradeSpan: string | null;
  district: string | null;
  schoolNet: string | null;
  financeType: string | null;
  moi: string | null;
  tuitionFee: string | null;
  religion: string | null;
  gender: string | null;
  session: string | null;
  linkedSchools: string[];
  foundedYear: string | null;
  sponsoringBody: string | null;
  addressZh: string | null;
};

export function toComparableSchool(school: SchoolRecord): ComparableSchoolItem {
  const linked = Array.from(
    new Set([
      ...(school.profileData?.linked_schools?.through_train ?? []),
      ...(school.profileData?.linked_schools?.direct ?? []),
      ...(school.profileData?.linked_schools?.nominated ?? []),
      ...school.progressionPrimary,
      ...school.progressionSecondary,
    ]),
  );

  return {
    schoolId: school.schoolId,
    nameZh: school.nameZh,
    nameEn: school.nameEn,
    stageKey: school.stageKey,
    stageLabel: school.stageLabel,
    gradeSpan: school.gradeSpan,
    district: school.district,
    schoolNet: school.schoolNet,
    financeType: school.financeType,
    moi: school.moi,
    tuitionFee: school.tuitionFee,
    religion: school.religion,
    gender: school.gender,
    session: school.session,
    linkedSchools: linked,
    foundedYear: school.profileData?.founded_year ?? null,
    sponsoringBody: school.profileData?.sponsoring_body ?? null,
    addressZh: school.addressZh,
  };
}

export type SchoolNetOption = {
  net: string;
  count: number;
  areaLabel: string;
};

export type DistrictStatItem = {
  district: string;
  count: number;
};

export type RegionDistrictStats = {
  region: string;
  tone: "apricot" | "sage" | "ocean";
  total: number;
  districts: DistrictStatItem[];
};

export type FinanceBreakdownItem = {
  key: string;
  label: string;
  filterValue: string;
  count: number;
  percentage: number;
  tone: SchoolBadgeTone;
};

export type QuickShortcutCounts = {
  throughTrain: number;
  dss: number;
  emi: number;
  freeKg: number;
};

export type SchoolAnalyticsData = {
  total: number;
  kindergarten: number;
  primary: number;
  secondary: number;
  special: number;
  international: number;
  internationalAndSpecial: number;
  maxDistrictCount: number;
  districtsByRegion: RegionDistrictStats[];
  availableSchoolNets: SchoolNetOption[];
  popularSchoolNets: SchoolNetOption[];
  financeBreakdown: FinanceBreakdownItem[];
  quickShortcuts: QuickShortcutCounts;
  unavailable: boolean;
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

export const SCHOOL_QUICK_TAG_LABELS: Record<
  Exclude<SchoolQuickTagKey, "">,
  string
> = {
  "through-train": "一條龍學校",
  dss: "直資學校",
  emi: "英文中學",
  "free-kg": "免費幼稚園",
};

export function normalizeQuickTagParam(raw?: string | null): SchoolQuickTagKey {
  if (!raw) return "";
  const val = raw.trim().toLowerCase();
  if (
    val === "through-train" ||
    val === "dss" ||
    val === "emi" ||
    val === "free-kg"
  ) {
    return val;
  }
  return "";
}

export type DistrictGroup = {
  region: string;
  tone: "apricot" | "sage" | "ocean";
  districts: ReadonlyArray<string>;
};

export const HK_DISTRICT_GROUPS: ReadonlyArray<DistrictGroup> = [
  {
    region: "香港島",
    tone: "apricot",
    districts: ["中西區", "灣仔區", "東區", "南區"],
  },
  {
    region: "九龍",
    tone: "sage",
    districts: ["油尖旺區", "深水埗區", "九龍城區", "黃大仙區", "觀塘區"],
  },
  {
    region: "新界及離島",
    tone: "ocean",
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

export const SCHOOL_NET_AREA_LABELS: Record<string, string> = {
  "11": "中環・上環・西環・山頂",
  "12": "灣仔・銅鑼灣・跑馬地",
  "14": "北角・鰂魚涌・太古",
  "16": "筲箕灣・柴灣・杏花邨",
  "18": "香港仔・鴨脷洲・薄扶林",
  "31": "尖沙咀・油麻地・佐敦",
  "32": "旺角・大角咀",
  "34": "何文田・土瓜灣・啟德",
  "35": "紅磡・黃埔",
  "40": "深水埗・長沙灣・美孚",
  "41": "九龍塘・九龍城・筆架山",
  "43": "黃大仙・樂富・新蒲崗",
  "45": "慈雲山・鑽石山・彩虹",
  "46": "九龍灣・牛頭角・啟業",
  "48": "觀塘・藍田・油塘",
  "62": "荃灣・深井",
  "64": "葵涌（石蔭・石籬）",
  "65": "葵芳・荔景・大窩口",
  "66": "青衣",
  "70": "屯門西",
  "71": "屯門東",
  "72": "天水圍・洪水橋・元朗西",
  "73": "元朗西・朗屏",
  "74": "元朗東・錦田・八鄉",
  "80": "上水",
  "81": "粉嶺",
  "83": "沙頭角・打鼓嶺",
  "84": "大埔",
  "88": "大圍",
  "89": "馬鞍山",
  "91": "沙田・火炭・第一城",
  "95": "將軍澳・西貢",
  "96": "南丫島",
  "97": "長洲",
  "98": "東涌・大嶼山",
  "99": "坪洲・愉景灣",
};

export const POPULAR_SCHOOL_NET_CODES: ReadonlyArray<string> = [
  "11",
  "12",
  "34",
  "41",
  "91",
  "14",
  "31",
  "95",
];

export function getSchoolNetAreaLabel(net: string): string {
  return SCHOOL_NET_AREA_LABELS[net.trim()] ?? "香港小一校網";
}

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
