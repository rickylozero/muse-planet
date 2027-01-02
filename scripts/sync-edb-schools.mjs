#!/usr/bin/env node
/**
 * Sync Hong Kong EDB official school location CSV (SCH_LOC_EDB.csv)
 * into Supabase `public.schools` using `edb_reg_no` as the upsert conflict key.
 *
 * Replaces the legacy Google Apps Script sync job and preserves all enriched
 * columns (profile_data, school_net, principal_name, aliases, etc.) as well as
 * extra keys inside `metadata` (such as `join_kg_scheme` and `through_train`).
 *
 * Usage:
 *   node scripts/sync-edb-schools.mjs --dry-run
 *   node scripts/sync-edb-schools.mjs --dry-run --limit=10
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/sync-edb-schools.mjs
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/sync-edb-schools.mjs --limit=10
 */

import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const EDB_CSV_URL =
  "https://www.edb.gov.hk/attachment/en/student-parents/sch-info/sch-search/sch-location-info/SCH_LOC_EDB.csv";

const DEFAULT_BATCH_SIZE = 100;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 3000;
const FETCH_TIMEOUT_MS = 30000;
const MIN_EXPECTED_FULL_SYNC_SCHOOLS = 1000;

const REQUIRED_HEADERS = [
  "SCHOOL NO.",
  "中文類別",
  "ENGLISH NAME",
  "中文名稱",
  "ENGLISH ADDRESS",
  "中文地址",
  "LONGITUDE",
  "LATITUDE",
  "就讀學生性別",
  "學校授課時間",
  "分區",
  "資助種類",
  "學校類型",
  "聯絡電話",
  "網頁",
  "宗教",
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function printUsage() {
  console.log(`Usage: node scripts/sync-edb-schools.mjs [options]

Options:
  --dry-run             Download & parse CSV and print mapping summary without writing to Supabase
  --limit=<N>           Only process the first N unique schools (0 = all, default: 0)
  --batch-size=<N>      Number of rows per upsert batch (default: ${DEFAULT_BATCH_SIZE})
  --csv-file=<path>     Read CSV from a local file instead of downloading from EDB
  --help                Show this help message

Environment variables (required when not using --dry-run):
  SUPABASE_URL                Supabase project URL (e.g. https://<project-ref>.supabase.co)
  SUPABASE_SERVICE_ROLE_KEY   Supabase service role / secret key
`);
}

function parseCliArgs(argv) {
  const options = {
    dryRun: false,
    limit: 0,
    batchSize: DEFAULT_BATCH_SIZE,
    csvFile: null,
    help: false,
  };

  for (const arg of argv) {
    if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg.startsWith("--limit=")) {
      const parsed = Number.parseInt(arg.slice("--limit=".length), 10);
      if (!Number.isInteger(parsed) || parsed < 0) {
        throw new Error(`Invalid --limit value: ${arg}`);
      }
      options.limit = parsed;
    } else if (arg.startsWith("--batch-size=")) {
      const parsed = Number.parseInt(arg.slice("--batch-size=".length), 10);
      if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 1000) {
        throw new Error(`Invalid --batch-size value (expected 1..1000): ${arg}`);
      }
      options.batchSize = parsed;
    } else if (arg.startsWith("--csv-file=")) {
      options.csvFile = arg.slice("--csv-file=".length).trim() || null;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }

  return options;
}

function normalizeSupabaseUrl(rawUrl) {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    if (
      parsed.protocol !== "https:" ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash ||
      (cleanPath !== "" && cleanPath !== "/rest/v1")
    ) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

async function withRetry(label, fn, stats) {
  let lastError;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;
      const message =
        error instanceof Error ? error.message : String(error);

      if (attempt < MAX_RETRIES) {
        if (stats) stats.totalRetries += 1;
        console.warn(
          `[sync-schools] ${label} failed (attempt ${attempt + 1}/${MAX_RETRIES + 1}): ${message}. Retrying in ${RETRY_DELAY_MS / 1000}s...`,
        );
        await sleep(RETRY_DELAY_MS);
      } else {
        console.error(
          `[sync-schools] ${label} failed permanently after ${MAX_RETRIES + 1} attempts: ${message}`,
        );
      }
    }
  }
  throw lastError;
}

async function loadCsvContent(csvFile, stats) {
  if (csvFile) {
    console.log(`[sync-schools] Reading local CSV file: ${csvFile}`);
    const text = await readFile(csvFile, "utf8");
    return {
      text,
      source: csvFile,
      bytes: Buffer.byteLength(text, "utf8"),
      lastModified: null,
      etag: null,
    };
  }

  console.log(`[sync-schools] Downloading EDB CSV from ${EDB_CSV_URL}`);
  return withRetry(
    "EDB CSV download",
    async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const response = await fetch(EDB_CSV_URL, {
          signal: controller.signal,
          headers: {
            "User-Agent": "muse-planet-edb-schools-sync/1.0",
            Accept: "text/csv,application/octet-stream,*/*",
          },
        });
        if (!response.ok) {
          throw new Error(
            `HTTP ${response.status} ${response.statusText}`,
          );
        }
        const buffer = Buffer.from(await response.arrayBuffer());
        const text = buffer.toString("utf8");
        return {
          text,
          source: EDB_CSV_URL,
          bytes: buffer.byteLength,
          lastModified: response.headers.get("last-modified"),
          etag: response.headers.get("etag"),
        };
      } finally {
        clearTimeout(timeoutId);
      }
    },
    stats,
  );
}

/**
 * RFC 4180 compliant CSV parser that handles UTF-8 BOM, quoted commas,
 * escaped double quotes (""), CRLF/LF line endings, and multiline cells.
 */
function parseCsv(rawText) {
  const text = rawText.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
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
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      // Ignore CR; LF will terminate the row.
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

function normalizeNullableText(value) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).replace(/\s+/g, " ").trim();
  if (!trimmed) return null;
  const upper = trimmed.toUpperCase();
  if (upper === "N.A." || upper === "N/A" || upper === "NA") {
    return null;
  }
  return trimmed;
}

function normalizeReligion(value) {
  const cleaned = normalizeNullableText(value);
  if (!cleaned) return null;
  if (cleaned.toUpperCase() === "PROTESTANTISM / CHRISTIANITY") {
    return "基督教";
  }
  return cleaned;
}

function parseCoordinates(latRaw, lngRaw) {
  const latStr = normalizeNullableText(latRaw);
  const lngStr = normalizeNullableText(lngRaw);
  if (!latStr || !lngStr) return null;

  const lat = Number(latStr);
  const lng = Number(lngStr);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat === 0 && lng === 0) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

  return { lat, lng };
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function buildSchoolRecords(csvRows, syncTimestamp) {
  if (csvRows.length < 2) {
    throw new Error("CSV contains no data rows.");
  }

  const headers = csvRows[0].map((h) => h.trim());
  const headerIndex = new Map();
  headers.forEach((name, idx) => {
    if (!headerIndex.has(name)) {
      headerIndex.set(name, idx);
    }
  });

  const missingHeaders = REQUIRED_HEADERS.filter((h) => !headerIndex.has(h));
  if (missingHeaders.length > 0) {
    throw new Error(
      `EDB CSV is missing expected columns: ${missingHeaders.join(", ")}`,
    );
  }

  const getCell = (row, columnName) => {
    const idx = headerIndex.get(columnName);
    return idx === undefined ? "" : (row[idx] ?? "");
  };

  const dedupedMap = new Map();
  const duplicateRegNos = [];
  let skippedRows = 0;
  let columnMismatchRows = 0;

  for (let i = 1; i < csvRows.length; i += 1) {
    const row = csvRows[i];
    if (row.length !== headers.length) {
      columnMismatchRows += 1;
    }

    const edbRegNo = normalizeNullableText(getCell(row, "SCHOOL NO."));
    if (!edbRegNo || edbRegNo === "0") {
      skippedRows += 1;
      continue;
    }

    const nameEn = normalizeNullableText(getCell(row, "ENGLISH NAME"));
    const nameZh = normalizeNullableText(getCell(row, "中文名稱")) ?? nameEn;
    const category = normalizeNullableText(getCell(row, "學校類型"));
    const fullCategory = normalizeNullableText(getCell(row, "中文類別"));
    const financeType = normalizeNullableText(getCell(row, "資助種類"));
    const district = normalizeNullableText(getCell(row, "分區"));
    const addressZh = normalizeNullableText(getCell(row, "中文地址"));
    const addressEn = normalizeNullableText(getCell(row, "ENGLISH ADDRESS"));
    const phone = normalizeNullableText(getCell(row, "聯絡電話"));
    const website = normalizeNullableText(getCell(row, "網頁"));
    const religion = normalizeReligion(getCell(row, "宗教"));
    const gender = normalizeNullableText(getCell(row, "就讀學生性別"));
    const session = normalizeNullableText(getCell(row, "學校授課時間"));
    const coordinates = parseCoordinates(
      getCell(row, "LATITUDE") || getCell(row, "緯度"),
      getCell(row, "LONGITUDE") || getCell(row, "經度"),
    );

    const csvMetadata = {};
    if (session) csvMetadata.session = session;
    if (fullCategory) csvMetadata.full_category = fullCategory;

    if (dedupedMap.has(edbRegNo)) {
      duplicateRegNos.push(edbRegNo);
    }

    // Only populate CSV-owned columns so enriched fields (profile_data,
    // school_net, principal_name, moi, tuition_fee, aliases, etc.) stay intact.
    dedupedMap.set(edbRegNo, {
      edb_reg_no: edbRegNo,
      name_zh: nameZh,
      name_en: nameEn,
      category,
      finance_type: financeType,
      district,
      address_zh: addressZh,
      address_en: addressEn,
      phone,
      website,
      religion,
      gender,
      coordinates,
      metadata: csvMetadata,
      is_active: true,
      last_updated: syncTimestamp,
    });
  }

  return {
    records: Array.from(dedupedMap.values()),
    rawDataRows: csvRows.length - 1,
    skippedRows,
    duplicateRegNos,
    columnMismatchRows,
  };
}

function summarizeCategories(records) {
  const counts = {};
  for (const r of records) {
    const key = r.category ?? "(null)";
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

async function fetchExistingMetadataMap(supabase, regNos, batchLabel, stats) {
  return withRetry(
    `${batchLabel} existing metadata lookup`,
    async () => {
      const { data, error } = await supabase
        .from("schools")
        .select("edb_reg_no, metadata")
        .in("edb_reg_no", regNos);

      if (error) {
        throw new Error(
          `Supabase metadata lookup error (${error.code ?? "unknown"}): ${error.message}`,
        );
      }

      const map = new Map();
      for (const row of data ?? []) {
        if (row?.edb_reg_no) {
          map.set(
            row.edb_reg_no,
            isPlainObject(row.metadata) ? row.metadata : {},
          );
        }
      }
      return map;
    },
    stats,
  );
}

async function main() {
  const startedAt = Date.now();
  const options = parseCliArgs(process.argv.slice(2));

  if (options.help) {
    printUsage();
    return;
  }

  const rawSupabaseUrl =
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseUrl = normalizeSupabaseUrl(rawSupabaseUrl);
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    "";

  if (!options.dryRun) {
    if (!supabaseUrl) {
      console.error(
        "[sync-schools] Missing or invalid SUPABASE_URL environment variable (expected https://<project-ref>.supabase.co).",
      );
      process.exit(1);
    }
    if (!supabaseKey) {
      console.error(
        "[sync-schools] Missing SUPABASE_SERVICE_ROLE_KEY environment variable.",
      );
      process.exit(1);
    }
  }

  const stats = {
    totalRetries: 0,
    batchesTotal: 0,
    batchesSucceeded: 0,
    batchesFailed: 0,
    rowsUpserted: 0,
    rowsFailed: 0,
    existingRowsMatched: 0,
    metadataExtraKeysPreserved: 0,
  };

  console.log(
    `[sync-schools] Starting EDB schools sync (dryRun=${options.dryRun}, batchSize=${options.batchSize}, limit=${options.limit || "ALL"}, maxRetries=${MAX_RETRIES}, retryDelayMs=${RETRY_DELAY_MS})`,
  );
  if (supabaseUrl) {
    console.log(
      `[sync-schools] Target Supabase host: ${new URL(supabaseUrl).host}`,
    );
  }

  const csvAsset = await loadCsvContent(options.csvFile, stats);
  console.log(
    `[sync-schools] Loaded CSV (${(csvAsset.bytes / 1024).toFixed(1)} KB${csvAsset.lastModified ? `, Last-Modified: ${csvAsset.lastModified}` : ""})`,
  );

  const csvRows = parseCsv(csvAsset.text);
  const syncTimestamp = new Date().toISOString();
  const parsed = buildSchoolRecords(csvRows, syncTimestamp);

  console.log(
    `[sync-schools] Parsed CSV: rawDataRows=${parsed.rawDataRows}, uniqueSchools=${parsed.records.length}, duplicatesMerged=${parsed.duplicateRegNos.length}, skippedRows=${parsed.skippedRows}, columnMismatchRows=${parsed.columnMismatchRows}`,
  );
  if (parsed.duplicateRegNos.length > 0) {
    console.log(
      `[sync-schools] Deduplicated SCHOOL NO.s (last-row-wins): ${parsed.duplicateRegNos.join(", ")}`,
    );
  }

  if (
    options.limit === 0 &&
    parsed.records.length < MIN_EXPECTED_FULL_SYNC_SCHOOLS
  ) {
    throw new Error(
      `Parsed only ${parsed.records.length} schools (< ${MIN_EXPECTED_FULL_SYNC_SCHOOLS}); aborting to avoid syncing truncated or invalid EDB data.`,
    );
  }

  const targetRecords =
    options.limit > 0
      ? parsed.records.slice(0, options.limit)
      : parsed.records;

  stats.batchesTotal = Math.ceil(targetRecords.length / options.batchSize);

  console.log(
    `[sync-schools] Category breakdown (target=${targetRecords.length}): ${JSON.stringify(summarizeCategories(targetRecords))}`,
  );

  if (options.dryRun) {
    const sampleCount = Math.min(3, targetRecords.length);
    console.log(
      `[sync-schools] [DRY-RUN] Planned batches: ${stats.batchesTotal} (batchSize=${options.batchSize}). Showing first ${sampleCount} mapped record(s):`,
    );
    for (let i = 0; i < sampleCount; i += 1) {
      console.log(JSON.stringify(targetRecords[i], null, 2));
    }
    const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
    console.log(
      `[sync-schools] [DRY-RUN] Validation complete in ${elapsedSec}s. No rows were written to Supabase.`,
    );
    return;
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  const failedBatches = [];

  for (
    let offset = 0, batchIndex = 1;
    offset < targetRecords.length;
    offset += options.batchSize, batchIndex += 1
  ) {
    const batch = targetRecords.slice(offset, offset + options.batchSize);
    const batchLabel = `Batch ${batchIndex}/${stats.batchesTotal} (${batch.length} rows)`;

    try {
      const regNos = batch.map((r) => r.edb_reg_no);
      const existingMetadataMap = await fetchExistingMetadataMap(
        supabase,
        regNos,
        batchLabel,
        stats,
      );

      let batchPreservedCount = 0;
      const payload = batch.map((record) => {
        const existingMeta = existingMetadataMap.get(record.edb_reg_no);
        if (!existingMeta) {
          return record;
        }
        stats.existingRowsMatched += 1;
        const extraKeys = Object.keys(existingMeta).filter(
          (key) => key !== "session" && key !== "full_category",
        );
        if (extraKeys.length > 0) {
          batchPreservedCount += 1;
          stats.metadataExtraKeysPreserved += 1;
        }
        return {
          ...record,
          metadata: {
            ...existingMeta,
            ...record.metadata,
          },
        };
      });

      await withRetry(
        `${batchLabel} upsert`,
        async () => {
          const { error } = await supabase
            .from("schools")
            .upsert(payload, { onConflict: "edb_reg_no" });

          if (error) {
            throw new Error(
              `Supabase upsert error (${error.code ?? "unknown"}): ${error.message}`,
            );
          }
        },
        stats,
      );

      stats.batchesSucceeded += 1;
      stats.rowsUpserted += batch.length;
      console.log(
        `[sync-schools] ${batchLabel} OK (total synced: ${stats.rowsUpserted}/${targetRecords.length}${batchPreservedCount > 0 ? `, preserved extra metadata on ${batchPreservedCount} rows` : ""})`,
      );
    } catch (error) {
      stats.batchesFailed += 1;
      stats.rowsFailed += batch.length;
      failedBatches.push({
        batchIndex,
        firstRegNo: batch[0]?.edb_reg_no,
        lastRegNo: batch[batch.length - 1]?.edb_reg_no,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
  console.log("[sync-schools] ================= SUMMARY =================");
  console.log(`[sync-schools] Duration: ${elapsedSec}s`);
  console.log(
    `[sync-schools] CSV rows: ${parsed.rawDataRows} raw -> ${parsed.records.length} unique (${parsed.duplicateRegNos.length} duplicates merged, ${parsed.skippedRows} skipped)`,
  );
  console.log(
    `[sync-schools] Target rows: ${targetRecords.length} across ${stats.batchesTotal} batch(es)`,
  );
  console.log(
    `[sync-schools] Upserted: ${stats.rowsUpserted} succeeded, ${stats.rowsFailed} failed`,
  );
  console.log(
    `[sync-schools] Batches: ${stats.batchesSucceeded}/${stats.batchesTotal} succeeded, ${stats.batchesFailed} failed, ${stats.totalRetries} retry attempt(s)`,
  );
  console.log(
    `[sync-schools] Existing rows updated: ${stats.existingRowsMatched} (preserved extra metadata keys on ${stats.metadataExtraKeysPreserved} rows)`,
  );
  console.log("[sync-schools] ===========================================");

  if (failedBatches.length > 0) {
    console.error(
      `[sync-schools] Failed batch details: ${JSON.stringify(failedBatches, null, 2)}`,
    );
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(
    `[sync-schools] Fatal error: ${error instanceof Error ? error.stack || error.message : String(error)}`,
  );
  process.exit(1);
});
