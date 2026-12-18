// Dán toàn bộ file này vào Code.gs trong trình soạn Apps Script.
// Phần 1: hàm thuần (có test). Phần 2: lớp I/O mỏng gọi dịch vụ Google.

const HEADERS = {
  Lessons: ['lesson_id', 'title', 'source_text', 'level', 'word_count', 'created_at'],
  Words: ['word_id', 'lesson_id', 'headword', 'surface', 'pos', 'ipa', 'audio_url', 'definition_en', 'example_en', 'context_line', 'meaning_vi', 'synonyms', 'dict_definitions', 'cefr', 'status', 'created_at'],
  Progress: ['word_id', 'box', 'due', 'reviews', 'lapses', 'last_review', 'pron_best', 'pron_last', 'spell_right', 'spell_total', 'updated_at'],
};
const NUMERIC_COLUMNS = {
  Lessons: ['word_count'],
  Words: [],
  Progress: ['box', 'reviews', 'lapses', 'pron_best', 'pron_last', 'spell_right', 'spell_total'],
};
const WRITE_ACTIONS = ['addLesson', 'saveProgress', 'setWordStatus'];
const FORMULA_START = /^[=+\-@]/;

function checkSecret(provided, expected) {
  if (typeof expected !== 'string' || expected === '') return false;
  if (typeof provided !== 'string' || provided.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

function sanitizeCell(v) {
  return typeof v === 'string' && FORMULA_START.test(v) ? "'" + v : v;
}

function rowsToObjects(values, numericColumns) {
  if (!values || values.length < 2) return [];
  const headers = values[0].map(String);
  const numeric = numericColumns || [];
  const out = [];
  for (const row of values.slice(1)) {
    if (row.every((c) => c === '' || c === null || c === undefined)) continue;
    const obj = {};
    headers.forEach((h, i) => {
      const v = row[i] === undefined || row[i] === null ? '' : row[i];
      if (numeric.includes(h)) obj[h] = Number(v) || 0;
      else if (v instanceof Date) obj[h] = v.toISOString();
      else {
        const s = String(v);
        obj[h] = s.length > 1 && s[0] === "'" && FORMULA_START.test(s[1]) ? s.slice(1) : s;
      }
    });
    out.push(obj);
  }
  return out;
}

function objectToRow(obj, headers) {
  return headers.map((h) => (obj[h] === undefined || obj[h] === null ? '' : sanitizeCell(obj[h])));
}

function mergeProgress(existing, incoming) {
  const rows = existing.slice();
  const index = new Map(rows.map((r, i) => [r.word_id, i]));
  let saved = 0;
  for (const item of incoming) {
    if (!index.has(item.word_id)) {
      index.set(item.word_id, rows.length);
      rows.push(item);
      saved++;
    } else if (String(item.updated_at) > String(rows[index.get(item.word_id)].updated_at)) {
      rows[index.get(item.word_id)] = item;
      saved++;
    }
  }
  return { rows, saved };
}

const fail_ = (code, error) => ({ ok: false, code, error });
const bad_ = (field) => fail_('BAD_REQUEST', 'Dữ liệu không hợp lệ: ' + field);
const isObj_ = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonEmpty_ = (v) => typeof v === 'string' && v !== '';

function handleRequest(body, env) {
  try {
    if (!isObj_(body)) return fail_('BAD_REQUEST', 'Yêu cầu không hợp lệ');
    if (!checkSecret(body.secret, env.secret)) return fail_('BAD_SECRET', 'Sai mã bí mật');
    if (!body.action) return fail_('BAD_REQUEST', 'Thiếu action');
    const store = env.store;
    switch (body.action) {
      case 'ping':
        return { ok: true, data: { pong: true } };
      case 'getAll':
        return { ok: true, data: {
          lessons: store.read('Lessons'), words: store.read('Words'), progress: store.read('Progress') } };
      case 'addLesson': {
        if (!isObj_(body.lesson) || !nonEmpty_(body.lesson.lesson_id)) return bad_('lesson.lesson_id');
        if (!Array.isArray(body.words)) return bad_('words');
        if (store.read('Lessons').some((l) => l.lesson_id === body.lesson.lesson_id)) {
          return { ok: true, data: { added: false, reason: 'exists' } };
        }
        store.append('Words', body.words);
        store.append('Lessons', [body.lesson]);
        return { ok: true, data: { added: true } };
      }
      case 'saveProgress': {
        if (!Array.isArray(body.items) ||
            !body.items.every((it) => isObj_(it) && nonEmpty_(it.word_id) && nonEmpty_(it.updated_at))) {
          return bad_('items');
        }
        const merged = mergeProgress(store.read('Progress'), body.items);
        if (merged.saved > 0) store.replace('Progress', merged.rows);
        return { ok: true, data: { saved: merged.saved } };
      }
      case 'setWordStatus': {
        if (!nonEmpty_(body.word_id)) return bad_('word_id');
        if (body.status !== 'active' && body.status !== 'known') return bad_('status');
        const updated = store.updateField('Words', 'word_id', body.word_id, 'status', body.status);
        return { ok: true, data: { updated } };
      }
      case 'azureToken': {
        if (!env.azure) return fail_('NOT_CONFIGURED', 'Chưa đặt AZURE_KEY và AZURE_REGION trong Script Properties');
        const t = env.azure();
        return { ok: true, data: { token: t.token, region: t.region, expires_in: 600 } };
      }
      default:
        return fail_('BAD_REQUEST', 'Không rõ action: ' + body.action);
    }
  } catch (err) {
    return fail_('SERVER', err && err.message ? err.message : String(err));
  }
}

// ---------- Lớp I/O (chỉ chạy trong Apps Script; kiểm tra trên bản deploy thật) ----------

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_(bad_('JSON'));
  }
  const props = PropertiesService.getScriptProperties();
  const env = {
    secret: props.getProperty('APP_SECRET') || '',
    store: createSheetStore(SpreadsheetApp.getActiveSpreadsheet()),
    azure: createAzure(props),
  };
  if (body && WRITE_ACTIONS.indexOf(body.action) !== -1) {
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      return json_(handleRequest(body, env));
    } finally {
      lock.releaseLock();
    }
  }
  return json_(handleRequest(body, env));
}

function doGet() {
  return json_({ ok: true, data: { pong: true } });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function createSheetStore(ss) {
  const sheet = (tab) => {
    const s = ss.getSheetByName(tab);
    if (!s) throw new Error('Thiếu tab ' + tab + ' (chạy setup())');
    return s;
  };
  const write = (s, tab, objs, startRow) => {
    if (!objs.length) return;
    const rows = objs.map((o) => objectToRow(o, HEADERS[tab]));
    const lastNeeded = startRow + rows.length - 1;
    if (lastNeeded > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), lastNeeded - s.getMaxRows());
    formatTextColumns_(s, tab, startRow, rows.length);
    s.getRange(startRow, 1, rows.length, HEADERS[tab].length).setValues(rows);
  };
  return {
    read: (tab) => rowsToObjects(sheet(tab).getDataRange().getValues(), NUMERIC_COLUMNS[tab]),
    append: (tab, objs) => {
      const s = sheet(tab);
      write(s, tab, objs, s.getLastRow() + 1);
    },
    replace: (tab, objs) => {
      const s = sheet(tab);
      if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, s.getMaxColumns()).clearContent();
      write(s, tab, objs, 2);
    },
    updateField: (tab, keyCol, keyVal, col, value) => {
      const s = sheet(tab);
      const values = s.getDataRange().getValues();
      const kc = values[0].indexOf(keyCol);
      const c = values[0].indexOf(col);
      if (kc < 0 || c < 0) throw new Error('Thiếu cột ' + (kc < 0 ? keyCol : col));
      for (let r = 1; r < values.length; r++) {
        if (String(values[r][kc]) === keyVal) {
          s.getRange(r + 1, c + 1).setValue(sanitizeCell(value));
          return true;
        }
      }
      return false;
    },
  };
}

// Đặt định dạng văn bản '@' cho các cột không phải cột số trong vùng đã cho,
// để Sheets không tự đổi chuỗi giống ngày tháng thành Date.
function formatTextColumns_(sheet, tab, startRow, numRows) {
  HEADERS[tab].forEach((h, i) => {
    if (NUMERIC_COLUMNS[tab].indexOf(h) === -1) sheet.getRange(startRow, i + 1, numRows, 1).setNumberFormat('@');
  });
}

function createAzure(props) {
  const key = props.getProperty('AZURE_KEY');
  const region = props.getProperty('AZURE_REGION');
  if (!key || !region) return null;
  return () => {
    const res = UrlFetchApp.fetch('https://' + region + '.api.cognitive.microsoft.com/sts/v1.0/issueToken', {
      method: 'post', headers: { 'Ocp-Apim-Subscription-Key': key }, muteHttpExceptions: true });
    const code = res.getResponseCode();
    if (code !== 200) throw new Error('Azure từ chối cấp token (HTTP ' + code + ')');
    return { token: res.getContentText(), region };
  };
}

// Chạy một lần trong trình soạn Apps Script: tạo tab, tiêu đề và APP_SECRET.
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(HEADERS).forEach((tab) => {
    const headers = HEADERS[tab];
    const s = ss.getSheetByName(tab) || ss.insertSheet(tab);
    s.setFrozenRows(1);
    formatTextColumns_(s, tab, 1, s.getMaxRows());
    s.getRange(1, 1, 1, headers.length).setValues([headers]);
  });
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('APP_SECRET')) props.setProperty('APP_SECRET', Utilities.getUuid());
  Logger.log('APP_SECRET = ' + props.getProperty('APP_SECRET'));
}

if (typeof module !== 'undefined') {
  module.exports = {
    HEADERS, NUMERIC_COLUMNS, WRITE_ACTIONS,
    checkSecret, sanitizeCell, rowsToObjects, objectToRow, mergeProgress, handleRequest, createSheetStore,
  };
}
