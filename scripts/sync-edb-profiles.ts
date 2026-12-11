#!/usr/bin/env npx tsx
/**
 * Official Hong Kong EDB School Profiles (PSP / SSP / KGP) Sync Script
 *
 * Syncs structured profile data from Hong Kong Education Bureau / CHSC public sources
 * directly into Supabase `public.schools.profile_data` & `profile_updated_at`.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/sync-edb-profiles.ts --limit=100
 *
 * Options:
 *   --limit=<N>      Max number of schools (deduped KG) to sync in this run (default: 100; 0 = unlimited)
 *   --stage=<stage>  Filter stage: all | primary | secondary | kindergarten (default: all)
 *   --delay=<ms>     Delay in ms between profile HTTP requests (default: 400)
 *   --dry-run        Fetch & parse without writing to Supabase
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type SyncStage = "all" | "primary" | "secondary" | "kindergarten";

type DbSchoolRow = {
  school_id: string;
  edb_reg_no: string;
  name_zh: string | null;
  name_en: string | null;
  category: string | null;
  district: string | null;
  address_zh: string | null;
  school_net: string | null;
  principal_name: string | null;
  moi: string | null;
  tuition_fee: string | null;
  app_end_date: string | null;
  progression_primary: string | null;
  progression_secondary: string | null;
  profile_data: Record<string, unknown> | null;
  profile_updated_at: string | null;
};

type ProfilePayload = {
  source: "PSP" | "SSP" | "KGP";
  source_year: string;
  source_url: string;
  school_net?: string;
  founded_year?: string;
  sponsoring_body?: string;
  motto?: string;
  principal_name?: string;
  supervisor_name?: string;
  tuition_fee?: string;
  moi?: string;
  area?: string;
  class_structure?: string;
  total_classes?: string;
  teacher_count?: string;
  teacher_ratio?: string;
  classrooms?: string;
  capacity?: string;
  facilities?: string[];
  special_rooms?: string;
  linked_schools?: {
    through_train?: string[];
    direct?: string[];
    nominated?: string[];
  };
  kg_type?: string;
  join_kg_scheme?: string;
  curriculum_type?: string;
  summary?: string;
  curriculum_plan?: string;
  app_end_date?: string;
  qr_report_url?: string;
};

type ChscDirectoryEntry = {
  schId: string;
  nameZh: string;
  nameEn: string;
  schoolNet?: string;
  detailUrl: string;
  year: string;
};

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const INVALID_VALUES = new Set([
  "",
  "-",
  "--",
  "—",
  "–",
  "0",
  "n.a.",
  "n.a",
  "n/a",
  "na",
  "none",
  "null",
  "nil",
  "不適用",
  "沒有資料",
  "不詳",
  "未有提供",
]);

function parseCliArgs(argv: string[]) {
  let limit = 100;
  let stage: SyncStage = "all";
  let delayMs = 400;
  let dryRun = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg.startsWith("--limit=")) {
      const n = Number.parseInt(arg.slice("--limit=".length), 10);
      if (Number.isFinite(n) && n >= 0) limit = n;
    } else if (arg === "--limit" && argv[i + 1]) {
      const n = Number.parseInt(argv[i + 1], 10);
      if (Number.isFinite(n) && n >= 0) limit = n;
      i += 1;
    } else if (arg.startsWith("--stage=")) {
      const val = arg.slice("--stage=".length).toLowerCase();
      if (
        val === "all" ||
        val === "primary" ||
        val === "secondary" ||
        val === "kindergarten"
      ) {
        stage = val;
      }
    } else if (arg === "--stage" && argv[i + 1]) {
      const val = argv[i + 1].toLowerCase();
      if (
        val === "all" ||
        val === "primary" ||
        val === "secondary" ||
        val === "kindergarten"
      ) {
        stage = val;
      }
      i += 1;
    } else if (arg.startsWith("--delay=")) {
      const n = Number.parseInt(arg.slice("--delay=".length), 10);
      if (Number.isFinite(n) && n >= 100 && n <= 5000) delayMs = n;
    }
  }

  return { limit, stage, delayMs, dryRun };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const num = Number.parseInt(code, 10);
      return Number.isFinite(num) ? String.fromCharCode(num) : "";
    });
}

function stripTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/p>/gi, " ")
      .replace(/<\/li>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

function cleanValue(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const cleaned = decodeHtmlEntities(raw)
    .replace(/^[:：\s]+/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return undefined;
  if (INVALID_VALUES.has(cleaned.toLowerCase())) return undefined;
  return cleaned;
}

function normalizeNameKey(raw: string | null | undefined): string {
  if (!raw) return "";
  return decodeHtmlEntities(raw)
    .replace(/（/g, "(")
    .replace(/）/g, ")")
    .replace(/[·・．.\-—–'"’‘\s]/g, "")
    .toLowerCase();
}

function splitList(raw: string | undefined): string[] | undefined {
  if (!raw) return undefined;
  const items = raw
    .split(/[、,，;；\n]+/)
    .map((part) => cleanValue(part))
    .filter((item): item is string => Boolean(item));
  const unique = Array.from(new Set(items));
  return unique.length > 0 ? unique : undefined;
}

async function fetchTextWithRetry(
  url: string,
  retries = 3,
): Promise<string | null> {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(url, {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,text/csv,application/xhtml+xml,*/*;q=0.8",
          "Accept-Language": "zh-HK,zh-TW;q=0.9,en;q=0.8",
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (res.ok) {
        return await res.text();
      }
      if (res.status === 404) {
        return null;
      }
      if (attempt < retries) {
        await sleep(500 * attempt);
      }
    } catch {
      if (attempt < retries) {
        await sleep(600 * attempt);
      }
    }
  }
  return null;
}

function extractChscKeyValueMap(html: string): Map<string, string> {
  const sanitized = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "");
  const map = new Map<string, string>();
  const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(sanitized)) !== null) {
    const cells = [
      ...rowMatch[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi),
    ]
      .map((cell) => stripTags(cell[1]))
      .filter((text) => text.length > 0 && text !== ":" && text !== "：");

    if (cells.length >= 2) {
      const rawKey = cells[0].replace(/[:：\s]+$/g, "").trim();
      const rawVal = cells[1].replace(/^[:：\s]+/, "").trim();
      if (rawKey && rawVal && !map.has(rawKey)) {
        map.set(rawKey, rawVal);
      }
    }
  }

  return map;
}

function findMapValue(
  map: Map<string, string>,
  candidates: ReadonlyArray<string>,
): string | undefined {
  for (const candidate of candidates) {
    const exact = map.get(candidate);
    if (exact) {
      const cleaned = cleanValue(exact);
      if (cleaned) return cleaned;
    }
  }
  for (const [key, val] of map.entries()) {
    for (const candidate of candidates) {
      if (key.includes(candidate)) {
        const cleaned = cleanValue(val);
        if (cleaned) return cleaned;
      }
    }
  }
  return undefined;
}

function extractSectionSummary(html: string, heading: string): string | undefined {
  const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(
    `${escaped}[\\s\\S]{0,180}?<(?:td|div|p)[^>]*>([\\s\\S]{12,1800}?)<\\/(?:td|div|p)>`,
    "i",
  );
  const match = re.exec(html);
  if (!match) return undefined;
  const text = cleanValue(stripTags(match[1]));
  if (!text || text.length < 8) return undefined;
  return text.slice(0, 600);
}

async function buildChscDirectoryIndex(
  kind: "psp" | "ssp",
  delayMs: number,
): Promise<{
  byZh: Map<string, ChscDirectoryEntry>;
  byEn: Map<string, ChscDirectoryEntry>;
  year: string;
}> {
  const years = kind === "psp" ? ["psp2026", "psp2025"] : ["ssp2026", "ssp2025"];
  let activeYear = years[0];

  for (const candidate of years) {
    const probeUrl =
      kind === "psp"
        ? `https://www.chsc.hk/${candidate}/sch_list.php?district_id=1&lang_id=2&frmMode=pagebreak`
        : `https://www.chsc.hk/${candidate}/sch_list.php?li_id=2&district_id=1&lang_id=2&frmMode=pagebreak`;
    const html = await fetchTextWithRetry(probeUrl, 2);
    if (html && html.includes("sch_detail.php")) {
      activeYear = candidate;
      break;
    }
  }

  const byZh = new Map<string, ChscDirectoryEntry>();
  const byEn = new Map<string, ChscDirectoryEntry>();

  console.log(`[sync] Building ${kind.toUpperCase()} index from ${activeYear}...`);

  for (let districtId = 1; districtId <= 18; districtId += 1) {
    const baseUrl =
      kind === "psp"
        ? `https://www.chsc.hk/${activeYear}/sch_list.php?district_id=${districtId}&lang_id=2&frmMode=pagebreak`
        : `https://www.chsc.hk/${activeYear}/sch_list.php?li_id=2&district_id=${districtId}&lang_id=2&frmMode=pagebreak`;

    const firstHtml = await fetchTextWithRetry(baseUrl);
    if (!firstHtml) continue;

    const pages = new Set<number>([1]);
    for (const pm of firstHtml.matchAll(/page=(\d+)/g)) {
      const p = Number.parseInt(pm[1], 10);
      if (Number.isFinite(p) && p > 1 && p <= 10) pages.add(p);
    }

    for (const page of [...pages].sort((a, b) => a - b)) {
      const pageHtml =
        page === 1
          ? firstHtml
          : await fetchTextWithRetry(`${baseUrl}&page=${page}`);
      if (!pageHtml) continue;

      const linkRe =
        kind === "psp"
          ? /sch_detail\.php\?[^'"]*sch_id=(\d+)[^'"]*['"][^>]*>([^<]*)<br\s*\/?>([^<]*)<\/a><\/td>\s*<td>([^<]*)<\/td>/gi
          : /sch_detail\.php\?[^'"]*sch_id=(\d+)[^'"]*['"][^>]*>([^<]*)<br\s*\/?>([^<]*)<\/a>/gi;

      let m: RegExpExecArray | null;
      while ((m = linkRe.exec(pageHtml)) !== null) {
        const schId = m[1];
        const nameEn = decodeHtmlEntities(m[2]).trim();
        const nameZh = decodeHtmlEntities(m[3]).trim();
        const rawNet = kind === "psp" ? cleanValue(m[4]) : undefined;
        const schoolNet = rawNet && /^\d{2}$/.test(rawNet) ? rawNet : undefined;
        const detailUrl = `https://www.chsc.hk/${activeYear}/sch_detail.php?lang_id=2&sch_id=${schId}`;
        const entry: ChscDirectoryEntry = {
          schId,
          nameZh,
          nameEn,
          schoolNet,
          detailUrl,
          year: activeYear,
        };

        const zhKey = normalizeNameKey(nameZh);
        const enKey = normalizeNameKey(nameEn);
        if (zhKey && !byZh.has(zhKey)) byZh.set(zhKey, entry);
        if (enKey && !byEn.has(enKey)) byEn.set(enKey, entry);
      }

      if (page > 1) await sleep(Math.min(delayMs, 300));
    }

    await sleep(Math.min(delayMs, 250));
  }

  console.log(
    `[sync] Indexed ${byZh.size} ${kind.toUpperCase()} schools (${activeYear}).`,
  );
  return { byZh, byEn, year: activeYear };
}

function parseChscDetailPage(
  html: string,
  entry: ChscDirectoryEntry,
  kind: "PSP" | "SSP",
): ProfilePayload {
  const kv = extractChscKeyValueMap(html);

  const netMatch = html.match(/校網編號[^0-9]{0,20}(\d{2})/);
  const schoolNet = entry.schoolNet ?? (netMatch ? netMatch[1] : undefined);

  const foundedYearRaw = findMapValue(kv, ["創校年份"]);
  const foundedYear = foundedYearRaw?.match(/\d{4}/)?.[0] ?? foundedYearRaw;

  const sponsoringBody = findMapValue(kv, ["辦學團體"]);
  const motto = findMapValue(kv, ["校訓"]);
  const principalName = findMapValue(kv, ["校長（附學歷", "校長"]);
  const supervisorName = findMapValue(kv, ["校監／", "校監/"]);
  const moi = findMapValue(kv, ["教學語言"]);
  const area = findMapValue(kv, ["學校佔地面積"]);
  const rawTuitionFee = findMapValue(kv, ["學費"]);
  const tuitionFee =
    rawTuitionFee && !/^(?:堂費|學費)\s*[（(]?\s*\$?\s*[)）]?$/.test(rawTuitionFee)
      ? rawTuitionFee
      : undefined;
  const teacherCount = findMapValue(kv, ["全校教師總人數"]);
  const classrooms = findMapValue(kv, ["課室數目"]);
  const totalClasses = findMapValue(kv, ["總數"]);

  const facilities: string[] = [];
  const hallCount = findMapValue(kv, ["禮堂數目"]);
  const playgroundCount = findMapValue(kv, ["操場數目"]);
  const libraryCount = findMapValue(kv, ["圖書館數目"]);
  if (classrooms) facilities.push(`課室 ${classrooms} 間`);
  if (hallCount) facilities.push(`禮堂 ${hallCount} 個`);
  if (playgroundCount) facilities.push(`操場 ${playgroundCount} 個`);
  if (libraryCount) facilities.push(`圖書館 ${libraryCount} 個`);

  const specialRooms = findMapValue(kv, ["特別室", "學校設施"]);
  const senFacilities = findMapValue(kv, ["支援有特殊教育需要學生的設施"]);
  if (senFacilities) {
    facilities.push("支援特殊教育需要設施");
  }

  const throughTrain = splitList(
    findMapValue(kv, ["一條龍中學", "一條龍小學"]),
  );
  const direct = splitList(findMapValue(kv, ["直屬中學", "直屬小學"]));
  const nominated = splitList(findMapValue(kv, ["聯繫中學", "聯繫小學"]));

  const summary =
    findMapValue(kv, ["辦學宗旨"]) ?? extractSectionSummary(html, "辦學宗旨");

  const payload: ProfilePayload = {
    source: kind,
    source_year: entry.year,
    source_url: entry.detailUrl,
    ...(schoolNet ? { school_net: schoolNet } : {}),
    ...(foundedYear ? { founded_year: foundedYear } : {}),
    ...(sponsoringBody ? { sponsoring_body: sponsoringBody } : {}),
    ...(motto ? { motto } : {}),
    ...(principalName ? { principal_name: principalName } : {}),
    ...(supervisorName ? { supervisor_name: supervisorName } : {}),
    ...(tuitionFee ? { tuition_fee: tuitionFee } : {}),
    ...(moi ? { moi } : {}),
    ...(area ? { area } : {}),
    ...(totalClasses ? { total_classes: totalClasses } : {}),
    ...(teacherCount ? { teacher_count: teacherCount } : {}),
    ...(classrooms ? { classrooms } : {}),
    ...(facilities.length > 0 ? { facilities } : {}),
    ...(specialRooms ? { special_rooms: specialRooms } : {}),
    ...(throughTrain || direct || nominated
      ? {
          linked_schools: {
            ...(throughTrain ? { through_train: throughTrain } : {}),
            ...(direct ? { direct } : {}),
            ...(nominated ? { nominated } : {}),
          },
        }
      : {}),
    ...(summary ? { summary } : {}),
  };

  return payload;
}

/**
 * Parses a caret-delimited (`^`) CSV with standard double-quote escaping
 * as published by Hong Kong EDB for KGP_2026_tc.csv / KGP_2025_tc.csv.
 */
function parseDelimitedCsv(content: string, delimiter = "^"): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < content.length; i += 1) {
    const ch = content[i];
    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      // Ignore CR; handle on LF.
    } else if (ch === "\n") {
      row.push(field);
      if (row.some((cell) => cell.trim().length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim().length > 0)) {
      rows.push(row);
    }
  }

  return rows;
}

type KgpIndex = {
  byRegPrefix: Map<string, ProfilePayload>;
  byNameDistrict: Map<string, ProfilePayload>;
  year: string;
};

async function loadEdbKindergartenProfiles(): Promise<KgpIndex> {
  const candidates = [
    {
      year: "KGP2026/27",
      url: "https://www.edb.gov.hk/attachment/tc/edu-system/preprimary-kindergarten/free-quality-kg-edu/KGP_2026_tc.csv",
    },
    {
      year: "KGP2025/26",
      url: "https://www.edb.gov.hk/attachment/tc/edu-system/preprimary-kindergarten/free-quality-kg-edu/KGP_2025_tc.csv",
    },
  ];

  let csvText: string | null = null;
  let activeYear = candidates[0].year;
  let activeUrl = candidates[0].url;

  for (const item of candidates) {
    const text = await fetchTextWithRetry(item.url, 3);
    if (text && text.includes("學校編號^")) {
      csvText = text.replace(/^\uFEFF/, "");
      activeYear = item.year;
      activeUrl = item.url;
      break;
    }
  }

  const byRegPrefix = new Map<string, ProfilePayload>();
  const byNameDistrict = new Map<string, ProfilePayload>();

  if (!csvText) {
    console.warn("[sync] Could not fetch official EDB KGP CSV.");
    return { byRegPrefix, byNameDistrict, year: activeYear };
  }

  const rows = parseDelimitedCsv(csvText, "^");
  if (rows.length < 2) {
    return { byRegPrefix, byNameDistrict, year: activeYear };
  }

  const header = rows[0].map((col) => col.trim());
  const colIndex = new Map<string, number>();
  header.forEach((col, idx) => colIndex.set(col, idx));

  const getCol = (r: string[], name: string): string | undefined => {
    const idx = colIndex.get(name);
    if (idx === undefined) return undefined;
    return cleanValue(r[idx]);
  };

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const schNo = getCol(r, "學校編號");
    const locNo = getCol(r, "校址編號");
    const nameZh = getCol(r, "學校名稱");
    const district = getCol(r, "地區");
    if (!nameZh) continue;

    const principalBase = getCol(r, "校長姓名");
    const principalTitle = getCol(r, "校長稱謂");
    const principalName = principalBase
      ? `${principalBase}${principalTitle ?? ""}`
      : undefined;

    const supervisorBase = getCol(r, "校監姓名");
    const supervisorTitle = getCol(r, "校監稱謂");
    const supervisorName = supervisorBase
      ? `${supervisorBase}${supervisorTitle ?? ""}`
      : undefined;

    const halfFee = getCol(r, "收費水平全年_半日");
    const fullFee = getCol(r, "收費水平全年_全日");
    const feeParts: string[] = [];
    if (halfFee && halfFee !== "沒有開辦") feeParts.push(`半日：${halfFee}`);
    if (fullFee && fullFee !== "沒有開辦") feeParts.push(`全日：${fullFee}`);
    const tuitionFee = feeParts.length > 0 ? feeParts.join("；") : undefined;

    const facilities: string[] = [];
    if (getCol(r, "戶外遊戲場地") === "有") facilities.push("戶外遊戲場地");
    if (getCol(r, "室內遊戲場地") === "有") facilities.push("室內遊戲場地");
    if (getCol(r, "音樂室") === "有") facilities.push("音樂室");
    if (getCol(r, "提供暫托服務") === "有") facilities.push("暫託服務");
    if (getCol(r, "提供延長服務時間") === "有") facilities.push("延長時間服務");

    const amRatio = getCol(r, "上午時段師生比例");
    const pmRatio = getCol(r, "下午時段師生比例");
    const ratioParts = [
      amRatio ? `上午 ${amRatio}` : null,
      pmRatio ? `下午 ${pmRatio}` : null,
    ].filter((part): part is string => Boolean(part));

    const payload: ProfilePayload = {
      source: "KGP",
      source_year: activeYear,
      source_url: activeUrl,
      founded_year: getCol(r, "創校年份"),
      kg_type: getCol(r, "學校類別"),
      join_kg_scheme: getCol(r, "參加幼稚園教育計劃"),
      principal_name: principalName,
      supervisor_name: supervisorName,
      tuition_fee: tuitionFee,
      classrooms: getCol(r, "註冊課室數目"),
      capacity: getCol(r, "已使用課室的總容額"),
      teacher_count: getCol(r, "校長及教學人員_總人數"),
      teacher_ratio: ratioParts.length > 0 ? ratioParts.join("／") : undefined,
      facilities: facilities.length > 0 ? facilities : undefined,
      special_rooms: getCol(r, "其他特別室"),
      curriculum_type: getCol(r, "課程類別"),
      summary: getCol(r, "學校使命及抱負")?.slice(0, 600),
      curriculum_plan: getCol(r, "課程規劃")?.slice(0, 600),
      app_end_date: getCol(r, "結束申請日期"),
      qr_report_url: getCol(r, "質素評核報告_中文"),
    };

    if (schNo && locNo) {
      byRegPrefix.set(`${schNo}${locNo}`, payload);
    }
    if (schNo && !byRegPrefix.has(schNo)) {
      byRegPrefix.set(schNo, payload);
    }
    const nameKey = `${normalizeNameKey(nameZh)}::${normalizeNameKey(district)}`;
    byNameDistrict.set(nameKey, payload);
  }

  console.log(
    `[sync] Loaded ${rows.length - 1} official EDB Kindergarten profiles (${activeYear}).`,
  );
  return { byRegPrefix, byNameDistrict, year: activeYear };
}

async function fetchPendingSchools(
  supabase: SupabaseClient,
  stage: SyncStage,
  limit: number,
): Promise<DbSchoolRow[]> {
  const cutoffIso = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000,
  ).toISOString();

  const allPending: DbSchoolRow[] = [];
  const chunkSize = 1000;

  for (let offset = 0; offset < 4000; offset += chunkSize) {
    let query = supabase
      .from("schools")
      .select(
        "school_id,edb_reg_no,name_zh,name_en,category,district,address_zh,school_net,principal_name,moi,tuition_fee,app_end_date,progression_primary,progression_secondary,profile_data,profile_updated_at",
      )
      .eq("is_active", true)
      .neq("edb_reg_no", "0")
      .or(
        `profile_data.is.null,profile_updated_at.is.null,profile_updated_at.lt.${cutoffIso}`,
      )
      .order("profile_updated_at", { ascending: true, nullsFirst: true })
      .order("school_id", { ascending: true })
      .range(offset, offset + chunkSize - 1);

    if (stage === "primary") {
      query = query.eq("category", "小學");
    } else if (stage === "secondary") {
      query = query.eq("category", "中學");
    } else if (stage === "kindergarten") {
      query = query.in("category", ["幼稚園", "幼稚園暨幼兒中心"]);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(`Failed to fetch pending schools: ${error.message}`);
    }
    const batch = (data ?? []) as DbSchoolRow[];
    allPending.push(...batch);
    if (batch.length < chunkSize) break;
  }

  // Deduplicate kindergartens in the queue so one sync updates all sibling session rows.
  const seenKg = new Set<string>();
  const deduped: DbSchoolRow[] = [];

  for (const row of allPending) {
    if (row.category === "幼稚園" || row.category === "幼稚園暨幼兒中心") {
      const key = `${normalizeNameKey(row.name_zh)}::${normalizeNameKey(row.address_zh)}`;
      if (seenKg.has(key)) continue;
      seenKg.add(key);
    }
    deduped.push(row);
    if (limit > 0 && deduped.length >= limit) break;
  }

  return deduped;
}

async function main() {
  const startedAt = Date.now();
  const { limit, stage, delayMs, dryRun } = parseCliArgs(process.argv.slice(2));

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error(
      "[sync] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable.",
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  console.log(
    `[sync] Starting EDB profile sync (stage=${stage}, limit=${limit || "ALL"}, delay=${delayMs}ms, dryRun=${dryRun})`,
  );

  const pendingSchools = await fetchPendingSchools(supabase, stage, limit);
  console.log(`[sync] Found ${pendingSchools.length} schools queued for sync.`);

  if (pendingSchools.length === 0) {
    console.log("[sync] All schools are up to date (updated within 30 days).");
    return;
  }

  const needPrimary = pendingSchools.some((s) => s.category === "小學");
  const needSecondary = pendingSchools.some((s) => s.category === "中學");
  const needKg = pendingSchools.some(
    (s) => s.category === "幼稚園" || s.category === "幼稚園暨幼兒中心",
  );

  const pspIndex = needPrimary
    ? await buildChscDirectoryIndex("psp", delayMs)
    : null;
  const sspIndex = needSecondary
    ? await buildChscDirectoryIndex("ssp", delayMs)
    : null;
  const kgpIndex = needKg ? await loadEdbKindergartenProfiles() : null;

  let updated = 0;
  let skipped = 0;
  let failed = 0;

  for (let idx = 0; idx < pendingSchools.length; idx += 1) {
    const school = pendingSchools[idx];
    const label = `[${idx + 1}/${pendingSchools.length}] ${school.name_zh ?? school.name_en ?? school.school_id}`;

    try {
      let profile: ProfilePayload | null = null;
      let isChscFetch = false;

      if (school.category === "小學" && pspIndex) {
        const entry =
          pspIndex.byZh.get(normalizeNameKey(school.name_zh)) ??
          pspIndex.byEn.get(normalizeNameKey(school.name_en));
        if (entry) {
          isChscFetch = true;
          const html = await fetchTextWithRetry(entry.detailUrl, 3);
          if (html) {
            profile = parseChscDetailPage(html, entry, "PSP");
          }
        }
      } else if (school.category === "中學" && sspIndex) {
        const entry =
          sspIndex.byZh.get(normalizeNameKey(school.name_zh)) ??
          sspIndex.byEn.get(normalizeNameKey(school.name_en));
        if (entry) {
          isChscFetch = true;
          const html = await fetchTextWithRetry(entry.detailUrl, 3);
          if (html) {
            profile = parseChscDetailPage(html, entry, "SSP");
          }
        }
      } else if (
        (school.category === "幼稚園" ||
          school.category === "幼稚園暨幼兒中心") &&
        kgpIndex
      ) {
        const reg10 = school.edb_reg_no.slice(0, 10);
        const reg6 = school.edb_reg_no.slice(0, 6);
        const nameDistKey = `${normalizeNameKey(school.name_zh)}::${normalizeNameKey(school.district)}`;
        profile =
          kgpIndex.byRegPrefix.get(reg10) ??
          kgpIndex.byRegPrefix.get(reg6) ??
          kgpIndex.byNameDistrict.get(nameDistKey) ??
          null;
      }

      if (!profile) {
        skipped += 1;
        if (isChscFetch) await sleep(delayMs);
        continue;
      }

      const nowIso = new Date().toISOString();
      const updatePatch: Record<string, unknown> = {
        profile_data: profile,
        profile_updated_at: nowIso,
      };

      if (profile.school_net && !school.school_net) {
        updatePatch.school_net = profile.school_net;
      }
      if (profile.principal_name) {
        updatePatch.principal_name = profile.principal_name;
      }
      if (profile.moi) {
        updatePatch.moi = profile.moi;
      }
      if (profile.tuition_fee) {
        updatePatch.tuition_fee = profile.tuition_fee;
      }
      if (profile.app_end_date) {
        updatePatch.app_end_date = profile.app_end_date;
      }

      if (profile.linked_schools) {
        const linkedAll = [
          ...(profile.linked_schools.through_train ?? []),
          ...(profile.linked_schools.direct ?? []),
          ...(profile.linked_schools.nominated ?? []),
        ];
        if (linkedAll.length > 0) {
          const joined = Array.from(new Set(linkedAll)).join("、");
          if (school.category === "小學") {
            updatePatch.progression_secondary = joined;
          } else if (school.category === "中學") {
            updatePatch.progression_primary = joined;
          }
        }
      }

      if (!dryRun) {
        if (
          (school.category === "幼稚園" ||
            school.category === "幼稚園暨幼兒中心") &&
          school.name_zh &&
          school.address_zh
        ) {
          const { error } = await supabase
            .from("schools")
            .update(updatePatch)
            .in("category", ["幼稚園", "幼稚園暨幼兒中心"])
            .eq("name_zh", school.name_zh)
            .eq("address_zh", school.address_zh);
          if (error) throw new Error(error.message);
        } else {
          const { error } = await supabase
            .from("schools")
            .update(updatePatch)
            .eq("school_id", school.school_id);
          if (error) throw new Error(error.message);
        }
      }

      updated += 1;
      if (updated <= 10 || updated % 25 === 0) {
        console.log(
          `[sync] OK ${label} (${profile.source}, founded=${profile.founded_year ?? "-"}, net=${profile.school_net ?? "-"})`,
        );
      }

      if (isChscFetch) {
        await sleep(delayMs);
      }
    } catch (err) {
      failed += 1;
      console.error(
        `[sync] FAIL ${label}:`,
        err instanceof Error ? err.message : String(err),
      );
      await sleep(delayMs);
    }
  }

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log("========================================");
  console.log(`[sync] Finished in ${elapsedSec}s`);
  console.log(
    `[sync] Processed: ${pendingSchools.length} | Updated: ${updated} | Skipped: ${skipped} | Failed: ${failed}`,
  );
  console.log("========================================");

  if (updated === 0 && failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("[sync] Fatal error:", err);
  process.exit(1);
});
