/**
 * 沐智星球（Muse Planet）— Google Sheet 學校開放日／簡介會自動同步腳本
 *
 * 使用方法：
 * 1. 打開你的 Google Sheet（例如《香港沙田區 Band 1-2 中學 2026-2027 年度開放日及中一入學簡介會時間表》）
 * 2. 點選上方選單「擴充功能」➔「Apps Script」，將本檔案內容完整貼入並儲存。
 * 3. 重新整理 Google Sheet，上方會出現「沐智星球」自訂選單：
 *    - 首次使用：點選「沐智星球」➔「設定同步密鑰 (EVENTS_SYNC_SECRET)」，貼上與 Vercel 環境變數一致的密鑰。
 *    - 手動測試：點選「沐智星球」➔「立即同步至網站」。
 * 4. 設定每週自動同步：在 Apps Script 左側點選「觸發條件」➔「新增觸發條件」，
 *    選擇函式 `syncSchoolEventsToMusePlanet`、時間驅動（每週計時器，例如逢星期一早上）。
 */

var MUSE_PLANET_SYNC_ENDPOINT =
  "https://www.muse-planet.com/api/admin/sync-school-events";
var SECRET_PROPERTY_KEY = "EVENTS_SYNC_SECRET";

/**
 * 打開試算表時建立自訂選單
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("沐智星球")
    .addItem("立即同步至網站", "syncSchoolEventsToMusePlanet")
    .addSeparator()
    .addItem("設定同步密鑰 (EVENTS_SYNC_SECRET)", "promptSetSyncSecret")
    .addToUi();
}

/**
 * 透過彈窗安全儲存 EVENTS_SYNC_SECRET 至 Script Properties（不寫死在程式碼內）
 */
function promptSetSyncSecret() {
  var ui = SpreadsheetApp.getUi();
  var response = ui.prompt(
    "設定同步密鑰",
    "請輸入與 Vercel 相同的 EVENTS_SYNC_SECRET：",
    ui.ButtonSet.OK_CANCEL
  );
  if (response.getSelectedButton() !== ui.Button.OK) return;

  var secret = response.getResponseText().trim();
  if (!secret) {
    ui.alert("密鑰不可為空，未作更改。");
    return;
  }
  PropertiesService.getScriptProperties().setProperty(
    SECRET_PROPERTY_KEY,
    secret
  );
  ui.alert("已儲存 EVENTS_SYNC_SECRET！現在可以點選「沐智星球 ➔ 立即同步至網站」。");
}

/**
 * 從 RichTextValue 抽出真實超連結 URL（優先取超連結，無超連結時再檢查純文字是否為網址）
 */
function extractRichTextUrl_(richText, fallbackDisplay) {
  if (richText) {
    var directUrl = richText.getLinkUrl();
    if (directUrl) return directUrl.trim();

    var runs = richText.getRuns();
    for (var i = 0; i < runs.length; i++) {
      var runUrl = runs[i].getLinkUrl();
      if (runUrl) return runUrl.trim();
    }
  }

  var text = String(fallbackDisplay || "").trim();
  var match = text.match(/https?:\/\/[^\s"'<>]+/i);
  return match ? match[0] : "";
}

/**
 * 依標題關鍵字尋找欄位索引（0-based）
 */
function findColIndex_(headers, patterns) {
  for (var p = 0; p < patterns.length; p++) {
    var re = patterns[p];
    for (var c = 0; c < headers.length; c++) {
      if (re.test(headers[c])) return c;
    }
  }
  return -1;
}

/**
 * 主同步函式：支援手動選單點擊與每週定時觸發器
 */
function syncSchoolEventsToMusePlanet() {
  var secret =
    PropertiesService.getScriptProperties().getProperty(SECRET_PROPERTY_KEY);
  var ui = null;
  try {
    ui = SpreadsheetApp.getUi();
  } catch (e) {
    // 背景定時觸發器執行時沒有 UI，正常忽略
  }

  if (!secret) {
    var msg =
      "尚未設定 EVENTS_SYNC_SECRET，請先點選「沐智星球 ➔ 設定同步密鑰」。";
    Logger.log(msg);
    if (ui) ui.alert(msg);
    return;
  }

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 2) {
    Logger.log("工作表沒有足夠資料列。");
    return;
  }

  var fullRange = sheet.getRange(1, 1, lastRow, lastCol);
  var displayValues = fullRange.getDisplayValues();
  var richTextValues = fullRange.getRichTextValues();

  // 自動定位包含「學校名稱」的標題列（搜尋前 20 列）
  var headerRowIdx = -1;
  var scanLimit = Math.min(displayValues.length, 20);
  for (var r = 0; r < scanLimit; r++) {
    var rowJoined = displayValues[r].join(" ");
    if (rowJoined.indexOf("學校名稱") !== -1) {
      headerRowIdx = r;
      break;
    }
  }

  if (headerRowIdx === -1) {
    var errMsg = "找不到包含「學校名稱」的標題列，請檢查工作表格式。";
    Logger.log(errMsg);
    if (ui) ui.alert(errMsg);
    return;
  }

  var headers = displayValues[headerRowIdx].map(function (h) {
    return String(h || "").replace(/\s+/g, "").trim();
  });

  var colSchoolName = findColIndex_(headers, [/學校名稱/, /中文校名/, /校名/]);
  var colEnglishName = findColIndex_(headers, [/英文名稱/, /英文校名/, /English/i]);
  var colOpenDay = findColIndex_(headers, [/開放日/, /簡介會日期/, /活動日期/, /日期/]);
  var colTimeDetail = findColIndex_(headers, [/時間/, /時段/, /詳情/]);
  var colStatus = findColIndex_(headers, [/狀態/, /報名狀況/, /進度/]);
  var colNotes = findColIndex_(headers, [/備註/, /面試/, /重點/, /說明/]);
  var colWebsite = findColIndex_(headers, [/官方網站/, /官網/, /學校網頁/]);
  var colEventUrl = findColIndex_(headers, [/活動/, /招生/, /報名.*連結/, /專頁/]);
  var colLastUpdated = findColIndex_(headers, [/最後更新/, /更新日期/, /更新時間/]);

  if (colSchoolName === -1) {
    var colErr = "無法辨識「學校名稱」欄位。";
    Logger.log(colErr);
    if (ui) ui.alert(colErr);
    return;
  }

  var payload = [];
  for (var i = headerRowIdx + 1; i < displayValues.length; i++) {
    var rowDisp = displayValues[i];
    var rowRich = richTextValues[i];
    var schoolName = String(rowDisp[colSchoolName] || "").trim();

    // 跳過空白列或附註分隔列
    if (!schoolName || /^註[:：]|^備註[:：]|^資料來源/.test(schoolName)) {
      continue;
    }

    var item = {
      schoolName: schoolName,
      englishName:
        colEnglishName >= 0 ? String(rowDisp[colEnglishName] || "").trim() : "",
      openDayDateRaw:
        colOpenDay >= 0 ? String(rowDisp[colOpenDay] || "").trim() : "",
      timeDetail:
        colTimeDetail >= 0 ? String(rowDisp[colTimeDetail] || "").trim() : "",
      status: colStatus >= 0 ? String(rowDisp[colStatus] || "").trim() : "",
      notes: colNotes >= 0 ? String(rowDisp[colNotes] || "").trim() : "",
      websiteUrl:
        colWebsite >= 0
          ? extractRichTextUrl_(rowRich[colWebsite], rowDisp[colWebsite])
          : "",
      eventUrl:
        colEventUrl >= 0
          ? extractRichTextUrl_(rowRich[colEventUrl], rowDisp[colEventUrl])
          : "",
      lastUpdated:
        colLastUpdated >= 0 ? String(rowDisp[colLastUpdated] || "").trim() : ""
    };

    payload.push(item);
  }

  if (payload.length === 0) {
    var emptyMsg = "標題列下方沒有可同步的有效學校資料。";
    Logger.log(emptyMsg);
    if (ui) ui.alert(emptyMsg);
    return;
  }

  var response = UrlFetchApp.fetch(MUSE_PLANET_SYNC_ENDPOINT, {
    method: "post",
    contentType: "application/json",
    headers: {
      Authorization: "Bearer " + secret
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  var code = response.getResponseCode();
  var text = response.getContentText();
  Logger.log("Sync HTTP " + code + ": " + text);

  if (code >= 200 && code < 300) {
    var result = JSON.parse(text);
    var summaryMsg =
      "同步完成！\n" +
      "・讀取試算表學校：" + result.receivedRows + " 間\n" +
      "・成功配對資料庫：" + result.matchedSchools + " 間\n" +
      "・寫入／更新活動：" + result.upsertedEvents + " 項\n" +
      "  （開放日 " + result.breakdown.open_day +
      "／簡介會 " + result.breakdown.info_session +
      "／報名截止 " + result.breakdown.admission_deadline +
      "／面試 " + result.breakdown.interview + "）" +
      (result.unmatchedSchools && result.unmatchedSchools.length > 0
        ? "\n・未配對校名：" + result.unmatchedSchools.join("、")
        : "");
    Logger.log(summaryMsg);
    if (ui) ui.alert(summaryMsg);
  } else {
    var failMsg = "同步失敗（HTTP " + code + "）：" + text;
    Logger.log(failMsg);
    if (ui) ui.alert(failMsg);
  }
}
