/**
 * 英文複習網站：成績與錯題回收（Google Apps Script）
 * 部署方式見 README.md「步驟 3」。
 * 會在試算表建立兩個工作表：
 *   Attempts：每次作答一列（總分、時間…）
 *   Items   ：每一題一列（含對錯、學生答案、正確答案、文法點/單字）
 */
const TOKEN = 'CHANGE-ME-123';   // 要和網站 config.js 的 SUBMIT_TOKEN 一樣

const ATTEMPT_HEADERS = ['attemptId','timestamp','class','seat','name','activity','units','mode','score','correct','total','accuracy','durationSec','userAgent'];
const ITEM_HEADERS = ['attemptId','timestamp','class','seat','name','activity','units','itemId','itemType','unit','points','word','prompt','given','answer','isCorrect','usedHint','timeSec','timedOut'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.token !== TOKEN) return json_({ ok: false, error: 'bad token' });
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const att = sheet_(ss, 'Attempts', ATTEMPT_HEADERS);
    const items = sheet_(ss, 'Items', ITEM_HEADERS);
    const s = data.student || {};
    const ts = new Date();
    const units = (data.units || []).join(',');
    att.appendRow([data.attemptId, ts, s.class || '', s.seat || '', s.name || '', data.activity, units, data.mode || '',
      data.score, data.correct, data.total, data.total ? data.correct / data.total : '', data.durationSec, data.userAgent || '']);
    const rows = (data.items || []).map(it => [data.attemptId, ts, s.class || '', s.seat || '', s.name || '', data.activity, units,
      it.id, it.type, it.unit || '', (it.points || []).join(','), it.word || '', it.prompt || '', it.given ?? '', it.answer ?? '',
      it.correct ? 'TRUE' : 'FALSE', it.usedHint ? 'TRUE' : 'FALSE', it.timeSec ?? '', it.timedOut ? 'TRUE' : 'FALSE']);
    if (rows.length) items.getRange(items.getLastRow() + 1, 1, rows.length, ITEM_HEADERS.length).setValues(rows);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet() { return json_({ ok: true, msg: 'English review collector is running.' }); }

function sheet_(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(headers); sh.setFrozenRows(1); }
  return sh;
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
