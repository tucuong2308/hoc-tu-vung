# App học từ vựng tiếng Anh — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dán lời bài hát hoặc đoạn văn trên máy tính, rồi học bài từ vựng sinh ra (flashcard, nối từ, nghe-viết, chấm phát âm từng âm) trên điện thoại và máy tính, hoàn toàn miễn phí.

**Architecture:** Phần `desktop/` (Python) gọi Gemini đúng 1 lượt, tra Free Dictionary rồi đẩy bài lên Google Sheet qua `apps-script/`. Apps Script là web app giữ `APP_SECRET` và khóa Azure. Phần `app/` là PWA (Preact + TypeScript) chạy trên GitHub Pages: lưu đệm trong IndexedDB, đồng bộ tiến độ theo lô, chấm phát âm bằng Azure Speech SDK với token 10 phút.

**Tech Stack:**
- Python ≥ 3.11: requests, python-dotenv, Flask; test bằng pytest và responses.
- Apps Script V8; test bằng `node --test`.
- Vite + Preact + TypeScript: idb-keyval, microsoft-cognitiveservices-speech-sdk, vite-plugin-pwa; test bằng Vitest + happy-dom + @testing-library/preact.
- GitHub Actions deploy lên GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-18-english-lesson-app-design.md`

## Global Constraints

**Khóa và bí mật**
- Không có khóa API hay secret nào trong code hoặc repo.
- Khóa Gemini chỉ nằm trong `desktop/.env` (đã có trong `.gitignore`).
- Khóa Azure chỉ nằm trong Script Properties; app chỉ nhận token 10 phút.
- `APP_SECRET` chỉ nằm trong `.env` và trong localStorage của từng thiết bị.

**Môi trường và ngôn ngữ**
- Python ≥ 3.11 (máy hiện có 3.13), Node 22, npm 10.
- Giao diện và thông báo lỗi bằng tiếng Việt. Phát âm, IPA và audio dùng tiếng Anh Mỹ (en-US).

**Tạo bài (Python)**
- Mặc định `LEVEL=B1`, `MAX_WORDS=15` (cho phép 1–50). Gemini được xin `ceil(1.5 × MAX_WORDS)` mục.
- Mỗi bài gọi Gemini 1 lượt. Chỉ gọi thêm khi: JSON sai thì thử lại 1 lần trên cùng model; gặp 429 thì chuyển sang model kế tiếp trong `GEMINI_MODELS`.
- Khóa lọc trùng là `headword` viết thường (nháy cong `’` đổi thành `'`) cộng `pos`. Lọc trên mọi từ trong Sheet, kể cả từ có status `known`.
- `source_text` cắt ở 45.000 ký tự.

**Apps Script**
- Mọi action gửi bằng POST, `Content-Type: text/plain;charset=utf-8`, thân là JSON `{action, secret, …}`.
- Mọi action ghi đều chạy trong `LockService`.

**Ôn tập, luyện tập, phát âm**
- Leitner: hộp 0 là thẻ mới. Khoảng cách theo hộp: 1 → 1 ngày, 2 → 3, 3 → 7, 4 → 14, 5 → 30.
- Tối đa 10 thẻ mới mỗi ngày (đổi được trong Cài đặt).
- Một từ "đã thuộc" khi ở hộp ≥ 4 hoặc có status `known`.
- Nối từ: 5 cặp mỗi lượt, tối thiểu 3.
- Phát âm: en-US, thang 100, chấm đến từng âm, bảng chữ IPA, lấy 5 âm nghe được (NBest).
  - Màu: ≥ 80 xanh, 60–79 vàng, < 60 đỏ.
  - Tự dừng thu âm sau 5 giây. Giữ token Azure 540.000 ms.

**Đồng bộ và chạy**
- Gửi tiến độ khi xong phiên, khi mở app, và 30 giây một lần khi còn thay đổi chưa gửi. Bản có `updated_at` mới hơn thắng.
- Trang nội bộ Python: `http://localhost:8765`, chỉ bind `127.0.0.1`.
- Lệnh chạy dùng Git Bash.
  - Python: `cd desktop && .venv/Scripts/python -m pytest`
  - App: `cd app && npm test`
  - Apps Script: `node --test apps-script/tests/code.test.js`
- Mỗi commit message kết thúc bằng dòng trống rồi `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Micro bị chặn, không có micro, hoặc người dùng im lặng** → báo lỗi tiếng Việt dễ hiểu, không treo nút thu âm. Test ở Task 17.
2. **Câu bắt đầu bằng `=`, `+`, `-`, `@`** (như "- Chorus -") → Sheet lưu nguyên văn, không biến thành công thức. Đọc lại phải ra đúng chuỗi cũ. Test ở Task 1; chuỗi giống ngày tháng được kiểm tra tay ở Task 19.
3. **Nháy cong/thẳng và chữ hoa** ("don’t" và "don't", "Diverged") → câu gốc tô đậm đúng từ; nghe-viết chấp nhận cả hai kiểu nháy. Test ở Task 12 và Task 16.
4. **UTF-8 trên Windows** → tiếng Việt không vỡ khi in ra console (kể cả khi output bị chuyển hướng), khi ghi file JSON và khi gửi lên Apps Script. Test ở Task 5, 6, 7.
5. **Mất mạng hoặc gửi tiến độ thất bại** → tiến độ chưa gửi vẫn còn sau khi tải lại app và được gửi ở lần sau. Test ở Task 10.

## Bản đồ file

```
.gitignore  README.md  .github/workflows/deploy-app.yml
apps-script/Code.js              # dán vào file Code.gs trong trình soạn Apps Script; gồm hàm thuần và lớp I/O mỏng
apps-script/tests/code.test.js
desktop/requirements.txt  requirements-dev.txt  pytest.ini  .env.example
desktop/lesson_maker/__init__.py  __main__.py
  config.py      # .env → Settings
  models.py      # tiêu đề các tab, dataclass
  gemini.py      # 1 lượt Gemini → Extraction
  dictionary.py  # dictionaryapi.dev → DictInfo
  backend.py     # client Apps Script
  pipeline.py    # lọc trùng, ghép dòng, lưu JSON, đẩy lên Sheet
  cli.py         # create / push / serve / check / models
  web.py  templates/index.html   # trang nội bộ
desktop/tests/test_*.py  tests/fixtures/
app/package.json  vite.config.ts  tsconfig.json  index.html  scripts/make-icons.mjs  public/icons/
app/src/main.tsx  app.tsx  styles.css  services.ts  router.ts  hooks.ts
  types.ts settings.ts api.ts demo.ts parse.ts kv.ts store.ts            # dữ liệu và đồng bộ
  dates.ts srs.ts session.ts daily.ts                                    # lịch ôn tập
  highlight.ts random.ts matching.ts spelling.ts                         # logic luyện tập
  audio.ts azure.ts wav.ts recorder.ts phonemes.ts                       # âm thanh và phát âm
  screens/Home.tsx LessonView.tsx Settings.tsx Flashcards.tsx Matching.tsx Spelling.tsx Pronounce.tsx
  components/WordFront.tsx AudioButton.tsx
  test/setup.ts fakes.tsx fixtures/*.json   # test đặt cạnh code: foo.ts ↔ foo.test.ts
```

## Hợp đồng dữ liệu (cả 3 phần dùng chung)

**Cột của các tab** (đúng thứ tự này):

| Tab | Cột |
|---|---|
| Lessons | `lesson_id, title, source_text, level, word_count, created_at` |
| Words | `word_id, lesson_id, headword, surface, pos, ipa, audio_url, definition_en, example_en, context_line, meaning_vi, synonyms, dict_definitions, cefr, status, created_at` |
| Progress | `word_id, box, due, reviews, lapses, last_review, pron_best, pron_last, spell_right, spell_total, updated_at` |

**Kiểu giá trị**
- Cột số: `word_count, box, reviews, lapses, pron_best, pron_last, spell_right, spell_total`. Các cột còn lại là chuỗi; trên Sheet chúng được định dạng văn bản `@`.
- `synonyms` là chuỗi JSON của một mảng chuỗi.
- `dict_definitions` là chuỗi JSON `{"definitions": [tối đa 3 chuỗi], "example": chuỗi | null}`.
- `status` là `active` hoặc `known`.
- `due` có dạng `YYYY-MM-DD`; rỗng nghĩa là thẻ mới.
- `created_at`, `updated_at`, `last_review` theo ISO 8601. App dùng `toISOString()`.
- ID: `l_` hoặc `w_` cộng 8 ký tự hex.

**Giao thức**
- Phản hồi thành công: `{"ok":true,"data":…}`.
- Phản hồi lỗi: `{"ok":false,"code":…,"error":"thông báo tiếng Việt"}`.
  - `code` do Apps Script trả: `BAD_REQUEST | BAD_SECRET | NOT_CONFIGURED | SERVER`.
  - Client tự thêm `NETWORK` và `BAD_RESPONSE`.

| action | dữ liệu gửi | `data` trả về |
|---|---|---|
| `ping` | — | `{pong:true}` |
| `getAll` | — | `{lessons, words, progress}` (mảng object, khóa là tên cột) |
| `addLesson` | `{lesson, words}` | `{added:true}` hoặc `{added:false, reason:"exists"}` |
| `saveProgress` | `{items: Progress[]}` | `{saved: số dòng được ghi}` |
| `setWordStatus` | `{word_id, status}` | `{updated: boolean}` |
| `azureToken` | — | `{token, region, expires_in: 600}` |

---

### Task 1: Apps Script (Sheet API)

**Files:**
- Create: `.gitignore`, `apps-script/Code.js`, `apps-script/tests/code.test.js`

**Interfaces:**
- Produces:
  - `HEADERS`: object literal `{ Lessons: ['lesson_id', …], Words: [...], Progress: [...] }`, mỗi tab trên một dòng, tên cột trong nháy đơn. Task 2 và Task 10 đọc nó bằng regex `Tab:\s*\[([^\]]*)\]`.
  - `NUMERIC_COLUMNS` và `WRITE_ACTIONS = ['addLesson','saveProgress','setWordStatus']`.
  - `handleRequest(body, env) → {ok, …}`. `env = {secret: string, store, azure: (() => {token, region}) | null}`.
  - `store` có các hàm: `read(tab) → object[]`, `append(tab, objs)`, `replace(tab, objs)`, `updateField(tab, keyCol, keyVal, col, value) → boolean`.

- [ ] **Step 1: Khởi tạo repo**

`git init -b main`. Tạo `.gitignore` với các dòng: `desktop/.env`, `desktop/output/`, `desktop/.venv/`, `__pycache__/`, `.pytest_cache/`, `*.pyc`, `app/node_modules/`, `app/dist/`. Commit `.gitignore` và `docs/` với message `docs: spec and plan`.

- [ ] **Step 2: Viết test (phải fail)** — `apps-script/tests/code.test.js`

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../Code.js');

const memStore = (init = {}) => {
  const t = { Lessons: [], Words: [], Progress: [], ...structuredClone(init) };
  return { t, read: (tab) => structuredClone(t[tab]),
    append: (tab, rows) => { t[tab].push(...structuredClone(rows)); },
    replace: (tab, rows) => { t[tab] = structuredClone(rows); },
    updateField: (tab, kc, kv, col, v) => { const r = t[tab].find((o) => o[kc] === kv); if (r) r[col] = v; return !!r; } };
};
const run = (body, env = {}) =>
  C.handleRequest({ secret: 's3', ...body }, { secret: 's3', store: memStore(), azure: null, ...env });

test('checkSecret', () => {
  assert.equal(C.checkSecret('a', 'a'), true);
  assert.equal(C.checkSecret('a', 'b'), false);
  assert.equal(C.checkSecret('', ''), false); // chưa đặt APP_SECRET thì luôn từ chối
});
test('sanitizeCell chặn công thức', () => {
  assert.equal(C.sanitizeCell('- Chorus -'), "'- Chorus -");
  for (const s of ['=SUM(A1)', '+1', '@me']) assert.equal(C.sanitizeCell(s), "'" + s);
  assert.equal(C.sanitizeCell('hello'), 'hello');
  assert.equal(C.sanitizeCell(3), 3);
});
test('rowsToObjects: Date → ISO, cột số → Number, bỏ dòng trống, gỡ nháy chặn công thức', () => {
  const d = new Date('2026-12-18T10:00:00Z');
  assert.deepEqual(
    C.rowsToObjects([['word_id', 'box', 'due', 'updated_at', 'x'],
      ['w1', '2', '2026-12-18', d, "'- Chorus -"], ['', '', '', '', '']], ['box']),
    [{ word_id: 'w1', box: 2, due: '2026-12-18', updated_at: '2026-12-18T10:00:00.000Z', x: '- Chorus -' }]);
});
test('objectToRow', () => assert.deepEqual(C.objectToRow({ b: '=x', a: 1 }, ['a', 'b', 'c']), [1, "'=x", '']));
test('mergeProgress: updated_at mới hơn thắng, giữ thứ tự cũ, thêm dòng mới', () => {
  const T = (h) => `2026-12-18T0${h}:00:00.000Z`;
  const r = C.mergeProgress(
    [{ word_id: 'w1', box: 1, updated_at: T(1) }, { word_id: 'w2', box: 2, updated_at: T(5) }],
    [{ word_id: 'w1', box: 3, updated_at: T(2) }, { word_id: 'w2', box: 0, updated_at: T(4) },
     { word_id: 'w3', box: 1, updated_at: T(3) }]);
  assert.deepEqual(r.rows.map((x) => [x.word_id, x.box]), [['w1', 3], ['w2', 2], ['w3', 1]]);
  assert.equal(r.saved, 2);
});
test('yêu cầu sai', () => {
  assert.deepEqual(run({ action: 'ping', secret: 'x' }), { ok: false, code: 'BAD_SECRET', error: 'Sai mã bí mật' });
  assert.equal(run({}).error, 'Thiếu action');
  assert.equal(run({ action: 'x' }).error, 'Không rõ action: x');
  assert.equal(C.handleRequest(null, { secret: 's3' }).code, 'BAD_REQUEST');
  assert.deepEqual(run({ action: 'ping' }), { ok: true, data: { pong: true } });
});
test('getAll + addLesson không thêm trùng', () => {
  const store = memStore();
  const body = { action: 'addLesson', lesson: { lesson_id: 'l1', title: 'T' },
    words: [{ word_id: 'w1', lesson_id: 'l1', headword: 'reckless' }] };
  assert.deepEqual(run(body, { store }).data, { added: true });
  assert.deepEqual(run(body, { store }).data, { added: false, reason: 'exists' });
  const all = run({ action: 'getAll' }, { store }).data;
  assert.equal(all.lessons.length, 1); assert.equal(all.words.length, 1); assert.deepEqual(all.progress, []);
  assert.equal(run({ action: 'addLesson', lesson: {}, words: [] }).code, 'BAD_REQUEST');
});
test('saveProgress + setWordStatus', () => {
  const store = memStore({ Words: [{ word_id: 'w1', status: 'active' }] });
  assert.deepEqual(run({ action: 'saveProgress', items: [{ word_id: 'w1', box: 1, updated_at: 'T' }] }, { store }).data, { saved: 1 });
  assert.equal(run({ action: 'saveProgress', items: 'x' }).code, 'BAD_REQUEST');
  assert.deepEqual(run({ action: 'setWordStatus', word_id: 'w1', status: 'known' }, { store }).data, { updated: true });
  assert.equal(store.t.Words[0].status, 'known');
  assert.equal(run({ action: 'setWordStatus', word_id: 'w1', status: 'foo' }, { store }).code, 'BAD_REQUEST');
  assert.deepEqual(run({ action: 'setWordStatus', word_id: 'nope', status: 'known' }, { store }).data, { updated: false });
});
test('azureToken + lỗi máy chủ', () => {
  assert.deepEqual(run({ action: 'azureToken' }),
    { ok: false, code: 'NOT_CONFIGURED', error: 'Chưa đặt AZURE_KEY và AZURE_REGION trong Script Properties' });
  assert.deepEqual(run({ action: 'azureToken' }, { azure: () => ({ token: 'tok', region: 'southeastasia' }) }).data,
    { token: 'tok', region: 'southeastasia', expires_in: 600 });
  const store = { ...memStore(), read: () => { throw new Error('boom'); } };
  assert.deepEqual(run({ action: 'getAll' }, { store }), { ok: false, code: 'SERVER', error: 'boom' });
});
```

- [ ] **Step 3: Chạy test để xác nhận fail**

Chạy `node --test apps-script/tests/code.test.js`. Kết quả mong đợi: FAIL với lỗi `Cannot find module '../Code.js'`.

- [ ] **Step 4: Viết các hàm thuần trong `apps-script/Code.js`**

Các hàm:
- `checkSecret(provided, expected) → boolean`
- `sanitizeCell(v)`: thêm `'` vào trước chuỗi bắt đầu bằng `= + - @`.
- `rowsToObjects(values, numericColumns) → object[]`
  - Hàng đầu là tiêu đề.
  - Ô `Date` → `toISOString()`. Cột số → `Number(v) || 0`. Ô khác → `String`.
  - Gỡ 1 dấu `'` ở đầu nếu ký tự sau nó là `= + - @`.
  - Bỏ dòng mà mọi ô đều rỗng.
- `objectToRow(obj, headers) → any[]`: ô thiếu là `''`; mọi ô đi qua `sanitizeCell`.
- `mergeProgress(existing, incoming) → {rows, saved}`: so chuỗi `updated_at`.
- `handleRequest(body, env)`:
  - Kiểm tra theo thứ tự: body → secret → action → dữ liệu.
  - Dữ liệu thiếu hoặc sai → `BAD_REQUEST` với thông báo `Dữ liệu không hợp lệ: <trường>`. Các trường được kiểm tra: `lesson.lesson_id`, `words`, `items` (mảng object có `word_id` và `updated_at`), `word_id`, `status`.
  - Bao toàn bộ trong `try/catch`; exception → `SERVER` kèm `err.message`.

Cuối file thêm: `if (typeof module !== 'undefined') module.exports = {…}`. File không dùng `import`/`export` và không động đến biến toàn cục của Apps Script khi nạp.

- [ ] **Step 5: Viết lớp I/O trong cùng file** (không unit test; Task 7 `check` và Task 19 kiểm tra trên bản deploy thật)

- `doPost(e)`:
  - Parse `e.postData.contents`. Lỗi parse → `BAD_REQUEST` `Dữ liệu không hợp lệ: JSON`.
  - Lấy `env`: `secret` từ Script Property `APP_SECRET`, `store = createSheetStore(SpreadsheetApp.getActiveSpreadsheet())`, `azure = createAzure(props)`.
  - Action thuộc `WRITE_ACTIONS` thì chạy trong `LockService.getScriptLock().waitLock(20000)` … `releaseLock()` (trong `finally`).
  - Trả `json_(result)`.
- `doGet()` → `{ok:true, data:{pong:true}}`.
- `json_(o)`: `ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON)`.
- `createSheetStore(ss)`: đọc bằng `getDataRange().getValues()` qua `rowsToObjects`; ghi bằng `setValues` theo thứ tự `HEADERS[tab]`. `replace` xóa nội dung từ dòng 2 rồi ghi lại.
- `createAzure(props)`:
  - Thiếu `AZURE_KEY` hoặc `AZURE_REGION` → trả `null`.
  - Ngược lại trả hàm gọi `UrlFetchApp.fetch('https://'+region+'.api.cognitive.microsoft.com/sts/v1.0/issueToken', {method:'post', headers:{'Ocp-Apim-Subscription-Key': key}, muteHttpExceptions:true})`.
  - HTTP khác 200 → `throw new Error('Azure từ chối cấp token (HTTP '+code+')')`.
- `setup()`:
  - Tạo các tab còn thiếu kèm hàng tiêu đề; cố định hàng 1.
  - Đặt `setNumberFormat('@')` cho mọi cột không phải cột số.
  - Nếu chưa có `APP_SECRET` thì tạo bằng `Utilities.getUuid()`, rồi `Logger.log` ra để người dùng chép.

- [ ] **Step 6: Chạy lại test**

Chạy `node --test apps-script/tests/code.test.js`. Kết quả mong đợi: PASS 9/9.

- [ ] **Step 7: Commit**

Message: `feat(apps-script): sheet API with secret, lock, idempotent addLesson`

### Task 2: Python — cấu hình và kiểu dữ liệu

**Files:**
- Create: `desktop/requirements.txt` (`requests>=2.31`, `python-dotenv>=1.0`, `flask>=3.0`)
- Create: `desktop/requirements-dev.txt` (`-r requirements.txt`, `pytest>=8`, `responses>=0.25`)
- Create: `desktop/pytest.ini` (`[pytest]`, `testpaths = tests`, `pythonpath = .`)
- Create: `desktop/.env.example`, `desktop/lesson_maker/__init__.py`, `config.py`, `models.py`
- Test: `desktop/tests/test_config.py`, `desktop/tests/test_models.py`

**Interfaces:**
- Consumes: `HEADERS` trong `apps-script/Code.js` (Task 1).
- Produces:
  - `config.py`:
    - Hằng số: `DESKTOP_DIR`, `LEVELS = ("A1","A2","B1","B2","C1")`, `DEFAULT_MODELS = ("gemini-flash-latest","gemini-flash-lite-latest")`.
    - `ConfigError(Exception)`.
    - `@dataclass(frozen=True) Settings(gemini_api_key: str, gemini_models: tuple[str, ...], apps_script_url: str, app_secret: str, level: str = "B1", max_words: int = 15, output_dir: Path = DESKTOP_DIR / "output")`.
    - `load_settings(env_file: Path | None = None, *, environ: Mapping[str, str] | None = None, need_gemini: bool = True, need_backend: bool = True) -> Settings`.
  - `models.py`:
    - Tuple tiêu đề: `LESSON_HEADERS`, `WORD_HEADERS`, `PROGRESS_HEADERS`.
    - `POS_VALUES = ("noun","verb","adjective","adverb","pronoun","preposition","conjunction","determiner","phrasal verb","idiom","phrase")`.
    - `CEFR_RANK = {"A1":1,"A2":2,"B1":3,"B2":4,"C1":5,"C2":6}`.
    - Dataclass frozen:
      - `ExtractedItem(headword, surface, pos, context_line, definition_en, meaning_vi, example_en, synonyms: tuple[str, ...], ipa, cefr)`
      - `Extraction(title: str, items: tuple[ExtractedItem, ...])`
      - `DictInfo(ipa: str | None, audio_url: str | None, definitions: tuple[str, ...], example: str | None)`

- [ ] **Step 1: Tạo môi trường ảo và cài thư viện**

Chạy `cd desktop && python -m venv .venv && .venv/Scripts/python -m pip install -r requirements-dev.txt`. Kết quả mong đợi: cài xong, không lỗi.

- [ ] **Step 2: Viết test (phải fail)**

```python
# desktop/tests/test_config.py
import pytest
from lesson_maker.config import load_settings, ConfigError, DEFAULT_MODELS

FULL = "GEMINI_API_KEY=k\nAPPS_SCRIPT_URL=https://x/exec\nAPP_SECRET=s\n"

def env_file(tmp_path, text):
    p = tmp_path / ".env"; p.write_text(text, encoding="utf-8"); return p

def test_reads_file_and_parses_lists(tmp_path):
    s = load_settings(env_file(tmp_path, FULL + "GEMINI_MODELS= a , b,,\nLEVEL=b2\nMAX_WORDS=20\n"), environ={})
    assert (s.gemini_models, s.level, s.max_words, s.app_secret) == (("a", "b"), "B2", 20, "s")

def test_defaults_and_environ_override(tmp_path):
    s = load_settings(env_file(tmp_path, FULL), environ={})
    assert (s.gemini_models, s.level, s.max_words) == (DEFAULT_MODELS, "B1", 15)
    assert load_settings(env_file(tmp_path, FULL), environ={"LEVEL": "C1"}).level == "C1"

def test_missing_keys_listed_together(tmp_path):
    with pytest.raises(ConfigError) as e:
        load_settings(env_file(tmp_path, ""), environ={})
    assert all(k in str(e.value) for k in ("GEMINI_API_KEY", "APPS_SCRIPT_URL", "APP_SECRET"))

def test_optional_parts(tmp_path):
    assert load_settings(env_file(tmp_path, "GEMINI_API_KEY=k\n"), environ={}, need_backend=False).apps_script_url == ""
    assert load_settings(env_file(tmp_path, "APPS_SCRIPT_URL=u\nAPP_SECRET=s\n"), environ={}, need_gemini=False).gemini_api_key == ""

@pytest.mark.parametrize("extra,word", [("LEVEL=Z\n", "LEVEL"), ("MAX_WORDS=0\n", "MAX_WORDS"), ("MAX_WORDS=abc\n", "MAX_WORDS")])
def test_bad_values(tmp_path, extra, word):
    with pytest.raises(ConfigError, match=word):
        load_settings(env_file(tmp_path, FULL + extra), environ={})
```

```python
# desktop/tests/test_models.py
import re
from pathlib import Path
from lesson_maker.models import LESSON_HEADERS, WORD_HEADERS, PROGRESS_HEADERS

CODE = (Path(__file__).resolve().parents[2] / "apps-script" / "Code.js").read_text(encoding="utf-8")

def headers(tab):
    return tuple(re.findall(r"'([^']+)'", re.search(tab + r":\s*\[([^\]]*)\]", CODE).group(1)))

def test_headers_match_apps_script():
    assert (headers("Lessons"), headers("Words"), headers("Progress")) == (LESSON_HEADERS, WORD_HEADERS, PROGRESS_HEADERS)
```

- [ ] **Step 3: Chạy test để xác nhận fail**

Chạy `cd desktop && .venv/Scripts/python -m pytest tests/test_config.py tests/test_models.py -q`. Kết quả mong đợi: FAIL với `ModuleNotFoundError: lesson_maker`.

- [ ] **Step 4: Viết `config.py`, `models.py` và `.env.example`**

`load_settings`:
- Đọc file (mặc định `DESKTOP_DIR / ".env"`) bằng `dotenv_values`, rồi ghi đè bằng `environ` (mặc định `os.environ`).
- Các khóa bắt buộc:
  - `GEMINI_API_KEY` khi `need_gemini`.
  - `APPS_SCRIPT_URL` và `APP_SECRET` khi `need_backend`.
- Thiếu khóa → một `ConfigError` duy nhất liệt kê đủ các khóa thiếu: `"Thiếu trong desktop/.env: A, B"`.
- `GEMINI_MODELS`: tách theo dấu phẩy, bỏ khoảng trắng và mục rỗng.
- `LEVEL`: đổi sang chữ hoa, phải thuộc `LEVELS`.
- `MAX_WORDS`: số nguyên từ 1 đến 50.
- Thông báo lỗi giá trị: `"LEVEL phải là một trong A1, A2, B1, B2, C1"` và `"MAX_WORDS phải là số từ 1 đến 50"`.

`.env.example` gồm đủ các khóa, mỗi khóa một dòng chú thích tiếng Việt:
- `GEMINI_API_KEY=`: lấy ở aistudio.google.com/apikey.
- `GEMINI_MODELS=gemini-flash-latest,gemini-flash-lite-latest`: kiểm tra tên bằng `python -m lesson_maker models`.
- `APPS_SCRIPT_URL=`: URL kết thúc bằng `/exec`.
- `APP_SECRET=`: chép từ log của `setup()`.
- `LEVEL=B1`, `MAX_WORDS=15`.

- [ ] **Step 5: Chạy lại test**

Chạy lại lệnh ở Step 3. Kết quả mong đợi: PASS.

- [ ] **Step 6: Commit**

Message: `feat(desktop): settings and shared data models`

### Task 3: Gemini — trích từ khó bằng 1 lượt gọi

**Files:**
- Create: `desktop/lesson_maker/gemini.py`
- Test: `desktop/tests/test_gemini.py`

**Interfaces:**
- Consumes: `ExtractedItem`, `Extraction`, `POS_VALUES` (Task 2).
- Produces:
  - Hằng số: `API_BASE = "https://generativelanguage.googleapis.com/v1beta"`, `RESPONSE_SCHEMA: dict`.
  - Exception: `ExtractionError(Exception)`, `InvalidJSON(ExtractionError)`, `QuotaExhausted(Exception)`.
  - Hàm:
    - `build_prompt(text: str, level: str, max_items: int) -> str`
    - `parse_extraction(payload: dict) -> Extraction`
    - `extract(text: str, *, level: str, max_items: int, models: Sequence[str], api_key: str, session: requests.Session | None = None) -> Extraction`
    - `list_models(api_key: str, *, session=None) -> list[str]`

- [ ] **Step 1: Viết test (phải fail)** — `desktop/tests/test_gemini.py`

```python
import json, pytest, responses
from lesson_maker import gemini
from lesson_maker.gemini import (extract, parse_extraction, build_prompt, list_models,
                                 QuotaExhausted, ExtractionError, InvalidJSON)

URL = gemini.API_BASE + "/models/{}:generateContent"
ITEM = {"headword": "reckless", "surface": "reckless", "pos": "adjective", "context_line": "my reckless heart",
        "definition_en": "not caring about danger", "meaning_vi": "liều lĩnh",
        "example_en": "He was fined for reckless driving.", "ipa": "/ˈrɛkləs/", "cefr": "b2",
        "synonyms": ["Careless", "reckless", "rash", "wild", "bold"]}
def payload(obj):
    text = obj if isinstance(obj, str) else json.dumps(obj)
    return {"candidates": [{"content": {"parts": [{"text": text}]}}]}
GOOD = payload({"title": "Someone Like You", "items": [ITEM]})
CALL = dict(level="B1", max_items=23, models=("m1", "m2"), api_key="SECRETKEY")

def test_build_prompt_mentions_inputs_and_rules():
    assert all(s in build_prompt("I ran away", "B1", 23) for s in ("I ran away", "B1", "23", "gonna"))

def test_parse_cleans_synonyms_and_cefr():
    ex = parse_extraction(GOOD)
    assert ex.title == "Someone Like You"
    assert ex.items[0].synonyms == ("Careless", "rash", "wild") and ex.items[0].cefr == "B2"

def test_parse_errors():
    with pytest.raises(InvalidJSON):
        parse_extraction(payload("not json"))
    with pytest.raises(ExtractionError) as e:
        parse_extraction({"promptFeedback": {"blockReason": "SAFETY"}})
    assert not isinstance(e.value, InvalidJSON) and "SAFETY" in str(e.value)

@responses.activate
def test_extract_sends_key_in_header_and_schema():
    responses.post(URL.format("m1"), json=GOOD)
    assert extract("text", **CALL).items[0].headword == "reckless"
    req = responses.calls[0].request
    cfg = json.loads(req.body)["generationConfig"]
    assert req.headers["x-goog-api-key"] == "SECRETKEY" and "SECRETKEY" not in req.url
    assert cfg["responseMimeType"] == "application/json" and cfg["responseJsonSchema"] == gemini.RESPONSE_SCHEMA

@responses.activate
def test_429_falls_back_then_quota_message():
    responses.post(URL.format("m1"), status=429, json={})
    responses.post(URL.format("m2"), json=GOOD)
    assert extract("t", **CALL).title == "Someone Like You" and len(responses.calls) == 2
    responses.replace(responses.POST, URL.format("m2"), status=429, json={})
    with pytest.raises(QuotaExhausted, match="Hết lượt Gemini"):
        extract("t", **CALL)

@responses.activate
def test_bad_json_retried_once_on_same_model():
    responses.post(URL.format("m1"), json=payload("oops"))
    responses.post(URL.format("m1"), json=GOOD)
    assert extract("t", **CALL).items and len(responses.calls) == 2

@responses.activate
def test_bad_json_twice_fails():
    responses.post(URL.format("m1"), json=payload("oops"))
    with pytest.raises(ExtractionError):
        extract("t", **CALL)

@responses.activate
def test_unknown_model_named_in_error():
    responses.post(URL.format("m1"), status=404, json={"error": {"message": "not found"}})
    with pytest.raises(ExtractionError, match="m1.*models"):
        extract("t", **CALL)

@responses.activate
def test_list_models_keeps_generate_content_only():
    responses.get(gemini.API_BASE + "/models", json={"models": [
        {"name": "models/a", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/b", "supportedGenerationMethods": ["embedContent"]}]})
    assert list_models("k") == ["a"]
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Chạy `.venv/Scripts/python -m pytest tests/test_gemini.py -q`. Kết quả mong đợi: FAIL với `ModuleNotFoundError: lesson_maker.gemini`.

- [ ] **Step 3: Viết `gemini.py`**

`RESPONSE_SCHEMA` là JSON Schema:
- `{title: string, items: array}`, cả hai đều `required`.
- Mỗi item có đủ 10 trường của `ExtractedItem`, tất cả `required`.
- `pos` là enum `POS_VALUES`; `cefr` là enum A1–C2; `synonyms` là mảng chuỗi.

`build_prompt` dặn Gemini bằng tiếng Anh:
- Chọn đúng `max_items` mục khó so với trình độ `level`. Gồm cả từ đơn, cụm động từ và thành ngữ.
- Bỏ qua tên riêng, thán từ và dạng nói tắt (ví dụ "gonna").
- `headword` là dạng gốc.
- `definition_en` viết bằng từ dễ và đúng nghĩa trong văn bản; `meaning_vi` cũng đúng nghĩa trong văn bản.
- `example_en` là câu mới, không lấy từ văn bản.
- `synonyms` gồm 1–3 từ cùng nghĩa, ưu tiên từ dễ hơn.
- `ipa` theo giọng Mỹ.
- `title` là tên bài ngắn.
- Văn bản đặt cuối prompt, giữa hai dấu phân cách.

`parse_extraction(payload)`:
- Payload có `promptFeedback.blockReason` → `ExtractionError("Gemini từ chối xử lý văn bản (lý do: X)")`.
- Không có text, hoặc `json.loads` lỗi, hoặc thiếu trường → `InvalidJSON`.
- Chuẩn hóa từng mục:
  - Bỏ mục có `headword` rỗng.
  - `pos` đổi sang chữ thường.
  - `synonyms`: bỏ mục rỗng, bỏ mục trùng `headword` (không phân biệt hoa thường), bỏ trùng lặp, giữ tối đa 3.
  - `cefr` đổi sang chữ hoa; giá trị lạ thì để `""`.

`extract(...)`:
- Lần lượt từng model, gửi `POST {API_BASE}/models/{model}:generateContent`.
  - Header: `x-goog-api-key`.
  - Thân: `{"contents":[{"role":"user","parts":[{"text": prompt}]}], "generationConfig":{"responseMimeType":"application/json","responseJsonSchema":RESPONSE_SCHEMA,"temperature":0.3}}`.
  - `timeout=120`.
- Xử lý kết quả:
  - 429 → sang model kế tiếp.
  - 404 → `ExtractionError(f'Model "{m}" không tồn tại hoặc không dùng được. Xem danh sách: python -m lesson_maker models')`.
  - Mã lỗi khác → `ExtractionError(f"Gemini lỗi HTTP {code}: {error.message}")`.
  - `InvalidJSON` → gọi lại 1 lần trên cùng model. Lần hai vẫn lỗi → `ExtractionError("Gemini trả dữ liệu sai định dạng hai lần liền")`.
  - `requests.RequestException` → `ExtractionError("Không kết nối được Gemini: …")`.
- Mọi model đều 429 → `QuotaExhausted("Hết lượt Gemini miễn phí hôm nay (đã thử: m1, m2). Thử lại sau hoặc thêm model khác vào GEMINI_MODELS.")`.

`list_models`:
- `GET {API_BASE}/models?pageSize=1000`, đi hết các trang theo `nextPageToken`.
- Chỉ giữ model có `generateContent`; bỏ tiền tố `models/`.

- [ ] **Step 4: Chạy lại test**

Chạy lại lệnh ở Step 2. Kết quả mong đợi: PASS.

- [ ] **Step 5: Commit**

Message: `feat(desktop): gemini extraction with fallback models`

### Task 4: Từ điển (dictionaryapi.dev)

**Files:**
- Create: `desktop/lesson_maker/dictionary.py`
- Create: `desktop/tests/fixtures/dict_reckless.json`
  - Đây là phản hồi thật đã lấy bằng curl: `[{"word":"reckless","phonetic":"/ˈɹɛkləs/","phonetics":[{"text":"/ˈɹɛkləs/","audio":""}],"meanings":[{"partOfSpeech":"adjective","definitions":[{"definition":"Careless or heedless; headstrong or rash.","synonyms":[],"antonyms":[]},{"definition":"Indifferent to danger or the consequences.","synonyms":[],"antonyms":[]}],"synonyms":[],"antonyms":["reckful"]}],"license":{"name":"CC BY-SA 3.0","url":"https://creativecommons.org/licenses/by-sa/3.0"},"sourceUrls":["https://en.wiktionary.org/wiki/reckless"]}]`
- Create: `desktop/tests/fixtures/dict_run.json` (dữ liệu tự tạo)
  - `phonetic` là `"/ɹʌn/"`.
  - `phonetics` gồm 2 mục:
    - `{"text":"/ɹʌn/","audio":"//ssl.gstatic.com/dictionary/static/sounds/oxford/run--_gb_1.mp3"}`
    - `{"text":"/rʌn/","audio":"https://api.dictionaryapi.dev/media/pronunciations/en/run-us.mp3"}`
  - Nghĩa danh từ: `"An act of running."`, ví dụ `"I went for a run."`.
  - Nghĩa động từ:
    - `"To move swiftly on foot."`
    - `"To flee."`, ví dụ `"He ran from the police."`
    - `"To manage or control."`
    - `"To be a candidate."`
- Test: `desktop/tests/test_dictionary.py`

**Interfaces:**
- Consumes: `DictInfo` (Task 2).
- Produces:
  - `API = "https://api.dictionaryapi.dev/api/v2/entries/en/"`
  - `POS_MATCH = {"phrasal verb": {"verb"}, "idiom": {"idiom","phrase","proverb"}, "phrase": {"idiom","phrase","proverb"}}`
  - `pick_dict_info(entries: list[dict], pos: str) -> DictInfo`
  - `lookup(word: str, pos: str, *, session=None, sleep=time.sleep) -> DictInfo | None`

- [ ] **Step 1: Viết test (phải fail)** — `desktop/tests/test_dictionary.py`

```python
import json, requests, responses
from pathlib import Path
from lesson_maker.dictionary import API, pick_dict_info, lookup
from lesson_maker.models import DictInfo

FIX = Path(__file__).parent / "fixtures"
def load(name): return json.loads((FIX / name).read_text(encoding="utf-8"))

def test_reckless_has_no_audio_or_example():
    assert pick_dict_info(load("dict_reckless.json"), "adjective") == DictInfo(
        ipa="/ˈɹɛkləs/", audio_url=None, example=None,
        definitions=("Careless or heedless; headstrong or rash.", "Indifferent to danger or the consequences."))

def test_prefers_us_audio_and_its_ipa():
    info = pick_dict_info(load("dict_run.json"), "verb")
    assert info.audio_url.endswith("run-us.mp3") and info.ipa == "/rʌn/"
    assert info.definitions == ("To move swiftly on foot.", "To flee.", "To manage or control.")
    assert info.example == "He ran from the police."

def test_other_audio_gets_https_and_first_ipa():
    entries = load("dict_run.json"); del entries[0]["phonetics"][1]
    info = pick_dict_info(entries, "verb")
    assert info.audio_url == "https://ssl.gstatic.com/dictionary/static/sounds/oxford/run--_gb_1.mp3"
    assert info.ipa == "/ɹʌn/"

def test_phrasal_verb_uses_verb_meanings_and_empty_input():
    assert pick_dict_info(load("dict_run.json"), "phrasal verb").definitions[0] == "To move swiftly on foot."
    assert pick_dict_info([], "noun") == DictInfo(None, None, (), None)

@responses.activate
def test_lookup_not_found_and_url_quoting():
    responses.get(API + "give%20up", status=404, json={"title": "No Definitions Found"})
    assert lookup("give up", "phrasal verb") is None

@responses.activate
def test_lookup_retries_once_then_gives_up():
    sleeps = []
    responses.get(API + "run", status=500)
    responses.get(API + "run", json=load("dict_run.json"))
    assert lookup("run", "verb", sleep=sleeps.append).ipa == "/rʌn/" and sleeps == [1.0]
    responses.get(API + "fail", body=requests.ConnectionError("x"))
    assert lookup("fail", "verb", sleep=lambda s: None) is None
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Chạy `.venv/Scripts/python -m pytest tests/test_dictionary.py -q`. Kết quả mong đợi: FAIL (thiếu module).

- [ ] **Step 3: Viết `dictionary.py`**

`pick_dict_info` gom phonetics và meanings của mọi entry, giữ nguyên thứ tự:
- **Audio:** lấy mục có audio kết thúc bằng `-us.mp3`; nếu không có thì lấy audio không rỗng đầu tiên. Audio bắt đầu bằng `//` thì thêm `https:` phía trước.
- **IPA** (đúng thứ tự spec §8):
  1. `text` của phonetic có audio `-us.mp3`.
  2. `phonetic` của entry đầu.
  3. `text` không rỗng đầu tiên.
  4. Không có gì → `None`.
- **Định nghĩa:** lấy từ các nghĩa có `partOfSpeech` thuộc `POS_MATCH.get(pos, {pos})`, tối đa 3 định nghĩa.
- **Ví dụ:** `example` đầu tiên trong số các định nghĩa vừa khớp.

`lookup`:
- `GET API + urllib.parse.quote(word)` với `timeout=15`.
- 404 → `None`.
- Trạng thái khác 200, JSON lỗi, hoặc `RequestException` → `sleep(1.0)` rồi thử lại đúng 1 lần. Vẫn lỗi → `None`.

- [ ] **Step 4: Chạy lại test**

Chạy lại lệnh ở Step 2. Kết quả mong đợi: PASS.

- [ ] **Step 5: Commit**

Message: `feat(desktop): dictionary lookup preferring US audio`

### Task 5: Client gọi Apps Script

**Files:**
- Create: `desktop/lesson_maker/backend.py`
- Test: `desktop/tests/test_backend.py`

**Interfaces:**
- Produces:
  - `BackendError(Exception)`: `__init__(code: str, message: str)`, có thuộc tính `.code`; `str(e)` trả về message.
  - `Backend(url: str, secret: str, *, session=None, timeout: float = 60)` với các phương thức:
    - `call(action: str, **data) -> Any`: trả về phần `data` của phản hồi.
    - `ping() -> bool`
    - `get_all() -> dict`
    - `add_lesson(lesson: dict, words: list[dict]) -> bool`: trả về `data["added"]`.
    - `azure_token() -> dict`

- [ ] **Step 1: Viết test (phải fail)** — `desktop/tests/test_backend.py`

```python
import json, pytest, requests, responses
from lesson_maker.backend import Backend, BackendError

URL = "https://script.google.com/macros/s/X/exec"
ECHO = "https://script.googleusercontent.com/macros/echo?user_content_key=abc"

@responses.activate
def test_posts_utf8_text_plain_with_secret():
    responses.post(URL, json={"ok": True, "data": {"added": True}})
    assert Backend(URL, "s").add_lesson({"lesson_id": "l1", "title": "Bài học"}, []) is True
    req = responses.calls[0].request
    assert req.headers["Content-Type"].startswith("text/plain") and "Bài học".encode("utf-8") in req.body
    assert json.loads(req.body.decode("utf-8")) == {"action": "addLesson", "secret": "s",
                                                    "lesson": {"lesson_id": "l1", "title": "Bài học"}, "words": []}

@responses.activate
def test_follows_302_to_echo_url():
    responses.post(URL, status=302, headers={"Location": ECHO})
    responses.get(ECHO, json={"ok": True, "data": {"pong": True}})
    assert Backend(URL, "s").ping() is True

@responses.activate
def test_errors():
    responses.post(URL, json={"ok": False, "code": "BAD_SECRET", "error": "Sai mã bí mật"})
    with pytest.raises(BackendError, match="Sai mã bí mật") as e:
        Backend(URL, "x").get_all()
    assert e.value.code == "BAD_SECRET"
    responses.replace(responses.POST, URL, body="<html>Sign in</html>", content_type="text/html")
    with pytest.raises(BackendError) as e:
        Backend(URL, "s").ping()
    assert e.value.code == "BAD_RESPONSE"
    responses.replace(responses.POST, URL, body=requests.ConnectionError("down"))
    with pytest.raises(BackendError) as e:
        Backend(URL, "s").ping()
    assert e.value.code == "NETWORK"
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Chạy `.venv/Scripts/python -m pytest tests/test_backend.py -q`. Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết `backend.py`**

`call`:
- Gửi POST với thân `json.dumps({"action", "secret", **data}, ensure_ascii=False).encode("utf-8")` và header `Content-Type: text/plain;charset=utf-8`. Để `requests` tự theo redirect 302.
- Đọc phản hồi bằng `json.loads(r.content.decode("utf-8"))`.
  - Không đọc được → `BackendError("BAD_RESPONSE", "Apps Script trả về trang HTML thay vì JSON — kiểm tra URL (phải kết thúc bằng /exec) và quyền truy cập 'Anyone'")`.
- `RequestException` → `BackendError("NETWORK", "Không kết nối được Apps Script: …")`.
- `ok` là false → `BackendError(code, error)`.

- [ ] **Step 4: Chạy lại test**

Chạy lại lệnh ở Step 2. Kết quả mong đợi: PASS.

- [ ] **Step 5: Commit**

Message: `feat(desktop): apps script client`

### Task 6: Quy trình tạo bài (pipeline)

**Files:**
- Create: `desktop/lesson_maker/pipeline.py`
- Test: `desktop/tests/test_pipeline.py`

**Interfaces:**
- Consumes:
  - `Settings` (Task 2), `extract` (Task 3), `lookup` (Task 4).
  - `Backend` và `BackendError` (Task 5).
  - Hằng số tiêu đề và dataclass trong `models` (Task 2).
- Produces:
  - Hằng số: `OVERSAMPLE = 1.5`, `SOURCE_TEXT_LIMIT = 45_000`.
  - `PipelineError(Exception)`.
  - `@dataclass LessonResult(lesson: dict, words: list[dict], json_path: Path, pushed: bool)`.
  - Các hàm:
    - `item_key(headword: str, pos: str) -> tuple[str, str]`
    - `existing_keys(snapshot: dict) -> set[tuple[str, str]]`
    - `select_items(items, existing: set, max_words: int) -> list[ExtractedItem]`
    - `build_rows(*, title, text, level, items, infos, now: datetime, new_id: Callable[[str], str]) -> tuple[dict, list[dict]]`
    - `save_json(lesson: dict, words: list[dict], output_dir: Path, now: datetime) -> Path`
    - `make_lesson(text, *, settings, backend, existing: set, title=None, level=None, max_words=None, dry_run=False, extract_fn=gemini.extract, lookup_fn=dictionary.lookup, sleep=time.sleep, now_fn=…, on_step=lambda s: None, new_id=…) -> LessonResult`
    - `push_json(path: Path, backend) -> bool`

- [ ] **Step 1: Viết test (phải fail)** — `desktop/tests/test_pipeline.py`

```python
import json
from datetime import datetime, timezone, timedelta
import pytest
from lesson_maker import pipeline as P
from lesson_maker.backend import BackendError
from lesson_maker.config import Settings
from lesson_maker.models import ExtractedItem, Extraction, DictInfo, LESSON_HEADERS, WORD_HEADERS

NOW = datetime(2026, 12, 18, 9, 30, tzinfo=timezone(timedelta(hours=7)))
def item(h, cefr="B1", pos="noun", syn=("a",)):
    return ExtractedItem(h, h, pos, f"line with {h}", f"def {h}", f"nghĩa {h}", f"ex {h}", syn, f"/{h}/", cefr)

def test_select_items_dedupes_prefers_higher_cefr_keeps_text_order():
    items = [item("a", "B1"), item("b", "C1"), item("c", "A2"), item("A", "B1"), item("d", "B2"), item("e", "B2")]
    assert [i.headword for i in P.select_items(items, {("e", "noun")}, 3)] == ["a", "b", "d"]

def test_item_key_normalizes_case_and_apostrophe():
    assert P.item_key(" Don’t ", "Phrase") == ("don't", "phrase")

def test_build_rows():
    ids = iter(["l_1", "w_1", "w_2"])
    lesson, words = P.build_rows(title="T", text="x" * 50_000, level="B1", now=NOW, new_id=lambda p: next(ids),
        items=[item("run", pos="verb", syn=("café",)), item("hence")],
        infos=[DictInfo("/rʌn/", "https://a/run-us.mp3", ("To move.",), "He ran."), None])
    assert list(lesson) == list(LESSON_HEADERS) and all(list(w) == list(WORD_HEADERS) for w in words)
    assert (len(lesson["source_text"]), lesson["word_count"], lesson["created_at"]) == (45_000, 2, "2026-12-18T09:30:00+07:00")
    assert [(w["ipa"], w["audio_url"]) for w in words] == [("/rʌn/", "https://a/run-us.mp3"), ("/hence/", "")]
    assert json.loads(words[0]["dict_definitions"]) == {"definitions": ["To move."], "example": "He ran."}
    assert json.loads(words[1]["dict_definitions"]) == {"definitions": [], "example": None}
    assert words[0]["synonyms"] == '["café"]' and words[0]["status"] == "active" and words[0]["lesson_id"] == "l_1"

def test_save_json_utf8_and_slug(tmp_path):
    path = P.save_json({"title": "Bài học: Đêm"}, [], tmp_path / "out", NOW)
    assert path.name == "20261218-093000-bai-hoc-dem.json"
    assert '"Bài học: Đêm"' in path.read_text(encoding="utf-8")

class FakeBackend:
    def __init__(self, fail=False): self.calls, self.fail = [], fail
    def add_lesson(self, lesson, words):
        if self.fail: raise BackendError("NETWORK", "mất mạng")
        self.calls.append((lesson, words)); return True

def run(tmp_path, *, backend, ext_title="Song", dry_run=False, existing=None):
    seen, steps, sleeps = {}, [], []
    def fake_extract(text, **kw):
        seen.update(kw); return Extraction(ext_title, tuple(item(h) for h in "abc"))
    res = P.make_lesson("some text", settings=Settings("k", ("m1",), "u", "s", output_dir=tmp_path),
        backend=backend, existing=set() if existing is None else existing, dry_run=dry_run,
        extract_fn=fake_extract, lookup_fn=lambda w, pos: DictInfo("/x/", None, (), None) if w == "a" else None,
        sleep=sleeps.append, now_fn=lambda: NOW, on_step=steps.append)
    return res, seen, steps, sleeps

def test_make_lesson_happy_path(tmp_path):
    b, existing = FakeBackend(), set()
    res, seen, steps, sleeps = run(tmp_path, backend=b, existing=existing)
    assert seen["max_items"] == 23 and seen["models"] == ("m1",)
    assert steps == ["gemini", "dictionary", "saving", "done"] and sleeps == [0.2, 0.2]
    assert len(b.calls) == 1 and b.calls[0][0]["word_count"] == 3 and res.pushed and res.json_path.exists()
    assert {("a", "noun"), ("b", "noun"), ("c", "noun")} <= existing

def test_default_title_and_dry_run(tmp_path):
    res, *_ = run(tmp_path, backend=None, ext_title="", dry_run=True)
    assert res.lesson["title"] == "Bài học 2026-12-18" and res.pushed is False

def test_backend_failure_keeps_json_and_explains_push(tmp_path):
    existing = set()
    with pytest.raises(P.PipelineError) as e:
        run(tmp_path, backend=FakeBackend(fail=True), existing=existing)
    [saved] = list(tmp_path.glob("*.json"))
    assert str(saved) in str(e.value) and "push" in str(e.value) and existing == set()

def test_no_new_words(tmp_path):
    with pytest.raises(P.PipelineError, match="Không còn từ mới"):
        run(tmp_path, backend=None, dry_run=True, existing={("a", "noun"), ("b", "noun"), ("c", "noun")})

def test_push_json(tmp_path):
    res, *_ = run(tmp_path, backend=None, dry_run=True)
    b = FakeBackend()
    assert P.push_json(res.json_path, b) is True and b.calls[0][0] == res.lesson
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Chạy `.venv/Scripts/python -m pytest tests/test_pipeline.py -q`. Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết `pipeline.py`**

`item_key`: `strip()`, `lower()`, và đổi `’` thành `'` cho `headword`; `pos` chỉ `strip().lower()`.

`select_items`:
- Bỏ mục có khóa đã nằm trong `existing`, và mục trùng nhau trong cùng danh sách (giữ mục đầu tiên).
- Còn nhiều hơn `max_words` thì giữ `max_words` mục có `CEFR_RANK` cao nhất (sắp xếp ổn định; mục có hạng bằng nhau giữ thứ tự cũ).
- Trả về theo thứ tự xuất hiện trong văn bản.

`build_rows`:
- Khóa của từng dict theo đúng thứ tự tiêu đề trong `models`.
- `ipa = info.ipa or item.ipa`; `audio_url = info.audio_url or ""`.
- Hai cột JSON viết bằng `json.dumps(..., ensure_ascii=False)`. Khi `info` là `None`, `dict_definitions` là `{"definitions": [], "example": null}`.
- `created_at = now.isoformat(timespec="seconds")`.
- `new_id` mặc định: `lambda p: f"{p}_{secrets.token_hex(4)}"`, với `p` là `"l"` hoặc `"w"`.

`save_json`:
- Tên file: `f"{now:%Y%m%d-%H%M%S}-{slug}.json"`.
  - `slug`: bỏ dấu tiếng Việt (`unicodedata` NFKD, đổi `đ` thành `d`), viết thường, ký tự không phải chữ/số thành `-`, dài tối đa 40, rỗng thì dùng `bai-hoc`.
- Nội dung `{"lesson": …, "words": […]}`, mã hóa UTF-8, `ensure_ascii=False`, `indent=2`. Tự tạo thư mục nếu chưa có.

`make_lesson`, theo thứ tự:
1. Văn bản rỗng → `PipelineError("Văn bản trống.")`.
2. `on_step("gemini")`, rồi `extract_fn(text, level=…, max_items=ceil(max_words * OVERSAMPLE), models=settings.gemini_models, api_key=settings.gemini_api_key)`. `level` và `max_words` lấy từ `settings` khi không truyền vào.
3. `select_items`. Không còn mục nào → `PipelineError("Không còn từ mới nào trong văn bản này (các từ khó đều đã có trong Sheet hoặc đã đánh dấu đã biết).")`.
4. `on_step("dictionary")`. Gọi `lookup_fn(headword, pos)` lần lượt từng mục, `sleep(0.2)` giữa hai lần gọi.
5. Tên bài: `title or extraction.title or f"Bài học {now:%Y-%m-%d}"`.
6. `on_step("saving")`, `build_rows`, `save_json`.
7. Nếu không phải `dry_run`: gọi `backend.add_lesson`.
   - Gặp `BackendError` → `PipelineError(f"Không lưu được lên Google Sheet ({e}). Bản JSON đã lưu ở {path} — đẩy lại bằng: python -m lesson_maker push \"{path}\"")`.
8. Chỉ khi thành công mới thêm khóa của các mục vào `existing` (sửa trực tiếp tập này). Nhờ vậy khi chạy hàng loạt, file sau thấy từ của file trước.
9. `on_step("done")`.

`QuotaExhausted` và `ExtractionError` được để nguyên cho tầng gọi xử lý.

`push_json`: đọc file JSON (UTF-8) rồi gọi `add_lesson`.

- [ ] **Step 4: Chạy lại test**

Chạy lại lệnh ở Step 2. Kết quả mong đợi: PASS.

- [ ] **Step 5: Commit**

Message: `feat(desktop): lesson pipeline with dedupe, JSON backup, push`

### Task 7: Lệnh CLI

**Files:**
- Create: `desktop/lesson_maker/cli.py`, `desktop/lesson_maker/__main__.py` (chỉ có `raise SystemExit(main())`)
- Test: `desktop/tests/test_cli.py`

**Interfaces:**
- Consumes: các Task 2–6. Lệnh `serve` dùng `web.serve` (Task 8), import khi chạy lệnh.
- Produces:
  - `main(argv: list[str] | None = None, *, load=config.load_settings, make=pipeline.make_lesson, backend_cls=backend.Backend, models_fn=gemini.list_models, serve_fn=None) -> int`
  - Mã thoát: 0 là ổn, 1 là có lỗi, 2 là hết quota Gemini.

- [ ] **Step 1: Viết test (phải fail)** — `desktop/tests/test_cli.py`

```python
import os, subprocess, sys
from pathlib import Path
from lesson_maker import cli
from lesson_maker.config import Settings
from lesson_maker.gemini import QuotaExhausted
from lesson_maker.pipeline import PipelineError, LessonResult

DESKTOP = Path(__file__).resolve().parents[1]
def settings(url="u"): return Settings("k", ("m1",), url, "s")

class FakeBackend:
    def __init__(self, url, secret): pass
    def get_all(self): return {"lessons": [], "words": [{"headword": "old", "pos": "noun"}], "progress": []}
    def ping(self): return True
    def azure_token(self): return {"token": "t", "region": "southeastasia", "expires_in": 600}

def files(tmp_path, *names):
    for n in names: (tmp_path / n).write_text("text " + n, encoding="utf-8")
    return [str(tmp_path / n) for n in names]
def result(tmp_path):
    return LessonResult({"title": "T"}, [{"headword": "reckless", "meaning_vi": "liều lĩnh"}], tmp_path / "x.json", True)

def test_title_with_many_files_rejected(capsys):
    called = []
    assert cli.main(["create", "a.txt", "b.txt", "--title", "X"], load=lambda **k: called.append(1)) == 1
    assert "--title chỉ dùng khi tạo một bài" in capsys.readouterr().err and not called

def test_batch_stops_on_quota_and_lists_remaining(tmp_path, capsys):
    seen = []
    def make(text, **kw):
        seen.append(kw["existing"])
        if len(seen) == 2: raise QuotaExhausted("Hết lượt Gemini miễn phí hôm nay")
        return result(tmp_path)
    fs = files(tmp_path, "a.txt", "b.txt", "c.txt")
    assert cli.main(["create", *fs], load=lambda **k: settings(), make=make, backend_cls=FakeBackend) == 2
    out = capsys.readouterr().out
    assert "Hết lượt Gemini" in out and "c.txt" in out and len(seen) == 2
    assert seen[0] is seen[1] and ("old", "noun") in seen[0]

def test_batch_continues_after_error(tmp_path, capsys):
    def make(text, **kw):
        if "a.txt" in text: raise PipelineError("Không còn từ mới")
        return result(tmp_path)
    fs = files(tmp_path, "a.txt", "b.txt")
    assert cli.main(["create", *fs], load=lambda **k: settings(), make=make, backend_cls=FakeBackend) == 1
    out = capsys.readouterr().out
    assert "✗" in out and "✓" in out and "liều lĩnh" in out

def test_dry_run_without_backend(tmp_path):
    seen, load_kw = {}, {}
    def make(text, **kw): seen.update(kw); return result(tmp_path)
    def load(**k): load_kw.update(k); return settings(url="")
    assert cli.main(["create", "--dry-run", *files(tmp_path, "a.txt")], load=load, make=make, backend_cls=FakeBackend) == 0
    assert load_kw["need_backend"] is False and seen["backend"] is None and seen["dry_run"] is True

def test_check(capsys):
    assert cli.main(["check"], load=lambda **k: settings(), backend_cls=FakeBackend) == 0
    out = capsys.readouterr().out
    assert "Apps Script: OK" in out and "Azure: OK (southeastasia)" in out

def test_help_is_utf8_when_piped():
    env = {k: v for k, v in os.environ.items() if k not in ("PYTHONIOENCODING", "PYTHONUTF8")}
    r = subprocess.run([sys.executable, "-m", "lesson_maker", "--help"], capture_output=True, cwd=DESKTOP, env=env)
    assert r.returncode == 0 and "Tạo bài học" in r.stdout.decode("utf-8")
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Chạy `.venv/Scripts/python -m pytest tests/test_cli.py -q`. Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết `cli.py`**

Việc đầu tiên trong `main`: với cả `sys.stdout` và `sys.stderr`, gọi `reconfigure(encoding="utf-8", errors="replace")`, bỏ qua `AttributeError`/`ValueError`.

argparse: `prog="lesson_maker"`, `description="Tạo bài học từ vựng tiếng Anh từ bài hát hoặc đoạn văn."`. Các lệnh con:

- **`create FILES… [--title] [--level] [--max-words] [--dry-run]`**
  1. Kiểm tra trước khi nạp cấu hình: có `--title` mà nhiều hơn 1 file → in ra stderr rồi trả về 1.
  2. `load(need_gemini=True, need_backend=not dry_run)`.
  3. Có URL thì tạo `backend_cls(url, secret)` và lấy `existing_keys(backend.get_all())`.
     - Không có URL thì dùng tập rỗng và in `"Chưa cấu hình Apps Script: bỏ qua bước lọc từ đã có."`.
  4. Đọc từng file bằng `utf-8-sig`, rồi lần lượt:
     - In `▶ file`.
     - Gọi `make(...)` với `backend=None` khi `--dry-run`. Truyền cùng một tập `existing` cho mọi file, và `on_step` để in tên bước.
     - Thành công → in `✓ {title}: {n} từ`, rồi từng dòng `• headword — meaning_vi`, rồi `JSON: path`.
     - `QuotaExhausted` → in thông báo và `Chưa xử lý: …` (các file còn lại), rồi trả về 2.
     - `PipelineError`, `ExtractionError` hoặc lỗi đọc file → in `✗ file: lỗi`, rồi chạy tiếp file sau.
  5. Trả về 1 nếu có file lỗi, ngược lại trả về 0.
- **`push FILE`**: `load(need_gemini=False)`. In `"Đã đẩy lên Sheet"` hoặc `"Bài này đã có trên Sheet (bỏ qua)"`.
- **`check`**: `load(need_gemini=False)`.
  - Gọi lần lượt `ping`, `get_all`, `azure_token` và in `Apps Script: OK`, `Sheet: {a} bài, {b} từ`, `Azure: OK ({region})`.
  - Lỗi ở bước nào thì in `"<Tên>: lỗi — {e}"` cho bước đó; khi đó mã thoát là 1.
  - Đây là "script gọi thử từng action" của spec §13, dành cho các action đọc. Các action ghi (`addLesson`, `saveProgress`, `setWordStatus`) được thử trên bản deploy thật qua danh sách đầu-cuối ở Task 19, để không ghi dữ liệu thử vào Sheet của bạn.
- **`models`**: `load(need_backend=False)`, in mỗi tên model trên một dòng.
- **`serve [--port 8765] [--no-browser]`**: gọi `(serve_fn or web.serve)(settings, port, open_browser)`.

`ConfigError` và `BackendError` → in thông báo rồi trả về 1. Kết quả và tiến trình in ra stdout; lỗi dùng sai tham số in ra stderr.

- [ ] **Step 4: Chạy lại test**

Chạy lại lệnh ở Step 2. Kết quả mong đợi: PASS.

- [ ] **Step 5: Commit**

Message: `feat(desktop): CLI create/push/check/models/serve`

### Task 8: Trang web nội bộ

**Files:**
- Create: `desktop/lesson_maker/web.py`, `desktop/lesson_maker/templates/index.html`
- Test: `desktop/tests/test_web.py`

**Interfaces:**
- Consumes: `make_lesson`, `existing_keys`, `LessonResult` (Task 6); `Backend` (Task 5); `LEVELS` (Task 2).
- Produces:
  - `create_app(settings, *, backend_factory: Callable[[], Backend], make_lesson_fn=pipeline.make_lesson, run_async: bool = True) -> Flask`
  - `serve(settings, port: int = 8765, open_browser: bool = True) -> None`

- [ ] **Step 1: Viết test (phải fail)** — `desktop/tests/test_web.py`

```python
from lesson_maker.config import Settings
from lesson_maker.gemini import QuotaExhausted
from lesson_maker.pipeline import LessonResult
from lesson_maker.web import create_app

class FakeBackend:
    def get_all(self): return {"lessons": [], "words": [{"headword": "Old", "pos": "noun"}], "progress": []}
def client(make):
    return create_app(Settings("k", ("m1",), "u", "s"), backend_factory=FakeBackend,
                      make_lesson_fn=make, run_async=False).test_client()

def test_index_has_form_and_default_level():
    html = client(None).get("/").get_data(as_text=True)
    assert "Tạo bài học" in html and '<option value="B1" selected' in html

def test_empty_text_rejected():
    r = client(None).post("/api/lessons", json={"text": "   "})
    assert r.status_code == 400 and r.get_json()["error"] == "Bạn chưa dán văn bản."

def test_job_runs_and_reports_result(tmp_path):
    seen = {}
    def make(text, **kw):
        seen.update(kw); kw["on_step"]("gemini"); kw["on_step"]("done")
        return LessonResult({"title": "Song"}, [{"headword": "reckless", "meaning_vi": "liều lĩnh"}], tmp_path / "x.json", True)
    c = client(make)
    r = c.post("/api/lessons", json={"text": "hello", "title": "", "level": "B2", "max_words": 10})
    assert r.status_code == 202
    job = c.get(f"/api/jobs/{r.get_json()['job_id']}").get_json()
    assert (job["status"], job["step"], job["result"]["word_count"]) == ("done", "done", 1)
    assert job["result"]["words"] == [{"headword": "reckless", "meaning_vi": "liều lĩnh"}]
    assert ("old", "noun") in seen["existing"] and seen["title"] is None and (seen["level"], seen["max_words"]) == ("B2", 10)

def test_job_error_and_unknown_job():
    def make(text, **kw): raise QuotaExhausted("Hết lượt Gemini miễn phí hôm nay")
    c = client(make)
    job = c.get(f"/api/jobs/{c.post('/api/lessons', json={'text': 'hi'}).get_json()['job_id']}").get_json()
    assert job["status"] == "error" and "Hết lượt Gemini" in job["error"]
    assert c.get("/api/jobs/nope").status_code == 404
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Chạy `.venv/Scripts/python -m pytest tests/test_web.py -q`. Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết `web.py`**

- Danh sách job giữ trong bộ nhớ, có khóa (lock). Mỗi job: `{status: running|done|error, step, result, error}`.
- `POST /api/lessons`:
  - `text` rỗng → 400 `{"error":"Bạn chưa dán văn bản."}`.
  - `level` hoặc `max_words` sai → 400 kèm thông báo.
  - Đang có job chạy → 409 `"Đang tạo một bài khác, đợi xong đã."`.
  - Ngược lại trả 202 `{job_id}` (uuid4 hex).
- Worker:
  - `existing_keys(backend_factory().get_all())`.
  - Gọi `make_lesson_fn(text, settings=…, backend=…, existing=…, title=title or None, level=…, max_words=…, on_step=…)`. `on_step` ghi vào `job.step`.
  - Thành công → `result = {title, word_count, words: [{headword, meaning_vi}], json_path, pushed}`.
  - Mọi exception → `status="error"` và `error=str(e)`. Exception ngoài các loại đã biết thì thêm tiền tố `"Lỗi không mong đợi: "`.
  - `run_async=True` thì chạy worker trong `threading.Thread(daemon=True)`.
- `GET /api/jobs/<id>`: không có id → 404.
- `serve`: tạo app với `backend_factory=lambda: Backend(settings.apps_script_url, settings.app_secret)`. In `"Mở http://localhost:{port} — Ctrl+C để dừng"`. Mở trình duyệt sau 1 giây bằng `threading.Timer` + `webbrowser.open`. Chạy `app.run(host="127.0.0.1", port=port)`.

- [ ] **Step 4: Viết `templates/index.html`**

Phần form:
- `textarea` để dán văn bản.
- Ô tên bài, placeholder `Bỏ trống để Gemini tự đặt`.
- `select` trình độ: chọn sẵn mức trong cấu hình, có thuộc tính `selected`.
- Ô số từ tối đa, `type=number`, `min=1`, `max=50`.
- Nút `Tạo bài học`.

JS thuần:
- POST JSON, rồi hỏi trạng thái mỗi 1,5 giây. Trong lúc chạy thì khóa nút.
- Nhãn từng bước:
  - `gemini` → `Đang phân tích văn bản bằng Gemini…`
  - `dictionary` → `Đang tra từ điển…`
  - `saving` → `Đang lưu lên Google Sheet…`
  - `done` → `Xong!`
- Xong thì hiện danh sách `headword — meaning_vi`. Lỗi thì hiện chữ đỏ.

- [ ] **Step 5: Chạy lại test và toàn bộ test Python**

Chạy `.venv/Scripts/python -m pytest -q`. Kết quả mong đợi: PASS hết.

- [ ] **Step 6: Commit**

Message: `feat(desktop): local web page for creating lessons`

### Task 9: Khung app, API client, chế độ demo, màn Cài đặt

**Files:**
- Create:
  - `app/package.json`, `app/tsconfig.json`, `app/vite.config.ts`, `app/index.html`
  - `app/src/main.tsx`, `app.tsx`, `styles.css`, `types.ts`, `settings.ts`, `api.ts`, `demo.ts`, `router.ts`, `services.ts`
  - `app/src/screens/Settings.tsx`, `app/src/test/setup.ts`, `app/src/test/fakes.tsx`
- Test: `app/src/settings.test.ts`, `api.test.ts`, `router.test.ts`, `screens/Settings.test.tsx`

**Interfaces:**
- Produces:
  - `types.ts`:
    - `Lesson`, `Word`, `Progress`, `Snapshot {lessons, words, progress}`.
    - `RawRow = Record<string, unknown>`, `RawSnapshot = {lessons: RawRow[]; words: RawRow[]; progress: RawRow[]}`.
    - `WORD_FIELDS`, `PROGRESS_FIELDS`: tên cột thô theo đúng thứ tự Sheet.
    - `newProgress(word_id): Progress`: `box` 0, `due` `''`, các số bằng 0, các chuỗi rỗng.
    - `Word` có các trường chuỗi giống cột Sheet. Riêng `synonyms: string[]`, `dict: {definitions: string[]; example: string | null}` (thay cho `dict_definitions`) và `status: 'active' | 'known'`.
  - `settings.ts`:
    - `AppSettings {url, secret, newPerDay}` và `DEFAULT_SETTINGS = {url: '', secret: '', newPerDay: 10}`.
    - `loadSettings(storage = localStorage)` và `saveSettings(s, storage = localStorage)`, dùng khóa `settings.v1`.
  - `api.ts`:
    - `ApiErrorCode`; `ApiError extends Error {code}`.
    - `Api {ping(): Promise<boolean>; getAll(): Promise<RawSnapshot>; saveProgress(items: Progress[]): Promise<number>; setWordStatus(word_id, status): Promise<boolean>; azureToken(): Promise<{token, region, expires_in}>}`.
    - `createApi(cfg: {url, secret}, fetchFn = fetch): Api`.
  - `demo.ts`: `DEMO_URL = 'demo'`, `DEMO_RAW: RawSnapshot`, `createDemoApi(raw = DEMO_RAW): Api`.
  - `router.ts`:
    - `Route = {name:'home'} | {name:'settings'} | {name:'review'} | {name:'lesson'|'cards'|'match'|'spell'|'speak', id: string}`.
    - `parseRoute(hash): Route`, `href(r): string`, `useRoute(): Route`.
  - `services.ts`:
    - `Services {settings: AppSettings; saveSettings(s): void; makeApi(cfg): Api; today(): string; now(): string}`. Task 10 thêm `store`, Task 13 thêm `audio`, Task 17 thêm `speech`.
    - `today()` trả ngày theo giờ máy, dạng `YYYY-MM-DD`; `now()` trả `new Date().toISOString()`.
    - `ServicesContext`, `useServices()`.
    - `makeApiFor(cfg)`: URL bằng `DEMO_URL` thì dùng `createDemoApi()`, ngược lại dùng `createApi(cfg)`.
  - `test/fakes.tsx`:
    - Hằng số `TODAY = '2026-12-18'`, `NOW = '2026-12-18T09:00:00.000Z'`.
    - `fakeServices(over?: Partial<Services>): Services`, `renderWith(ui, services)`.
    - Mặc định của `fakeServices`: `settings = {url: 'demo', secret: '', newPerDay: 10}`, `makeApi = makeApiFor`, `saveSettings = vi.fn()`, `today = () => TODAY`, `now = () => NOW`.
    - `makeWord(p?: Partial<Word>)`, `makeLesson(p?: Partial<Lesson>)`.

- [ ] **Step 1: Dựng khung dự án**

```bash
mkdir app && cd app && npm init -y
npm install preact idb-keyval microsoft-cognitiveservices-speech-sdk
npm install -D vite @preact/preset-vite typescript vitest happy-dom @testing-library/preact @testing-library/jest-dom
```

`package.json`:
- `"type": "module"`, `"private": true`.
- Scripts:
  - `dev`: `vite`
  - `build`: `tsc --noEmit && vite build`
  - `preview`: `vite preview`
  - `test`: `vitest run`

`vite.config.ts`:
- Lấy `defineConfig` từ `vitest/config`.
- `base: './'`, `plugins: [preact()]`.
- `test: {environment: 'happy-dom', setupFiles: ['./src/test/setup.ts']}`.

`tsconfig.json`:
- `strict`, `jsx: react-jsx`, `jsxImportSource: preact`, `moduleResolution: bundler`, `resolveJsonModule`, `skipLibCheck`, `noEmit`, `types: ["vite/client"]`.
- `include: ["src"]`; `exclude` các file `*.test.ts(x)` và thư mục `src/test`. Test không đi qua `tsc` khi build.

`test/setup.ts`:
- `import '@testing-library/jest-dom/vitest'`.
- `afterEach`: `cleanup()` và `localStorage.clear()`.

- [ ] **Step 2: Viết test (phải fail)**

```ts
// src/settings.test.ts
import { it, expect } from 'vitest';
import { loadSettings, saveSettings, DEFAULT_SETTINGS } from './settings';
it('settings: mặc định, lưu và đọc lại, JSON hỏng', () => {
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  expect(DEFAULT_SETTINGS.newPerDay).toBe(10);
  saveSettings({ url: 'https://x/exec', secret: 's', newPerDay: 5 });
  expect(loadSettings()).toEqual({ url: 'https://x/exec', secret: 's', newPerDay: 5 });
  localStorage.setItem('settings.v1', '{oops');
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
});
```

```ts
// src/api.test.ts
import { it, expect, vi } from 'vitest';
import { createApi } from './api';
const cfg = { url: 'https://x/exec', secret: 's' };
const reply = (body: string) => vi.fn(async (_u: string, _i: any) => new Response(body)) as any;

it('gửi POST text/plain kèm action và secret', async () => {
  const f = reply(JSON.stringify({ ok: true, data: { pong: true } }));
  expect(await createApi(cfg, f).ping()).toBe(true);
  const [url, init] = f.mock.calls[0];
  expect([url, init.method]).toEqual([cfg.url, 'POST']);
  expect(init.headers['Content-Type']).toMatch(/^text\/plain/);
  expect(JSON.parse(init.body)).toEqual({ action: 'ping', secret: 's' });
});
it('ánh xạ lỗi', async () => {
  await expect(createApi(cfg, reply('{"ok":false,"code":"BAD_SECRET","error":"Sai mã bí mật"}')).getAll())
    .rejects.toMatchObject({ code: 'BAD_SECRET', message: 'Sai mã bí mật' });
  await expect(createApi(cfg, reply('<html>')).ping()).rejects.toMatchObject({ code: 'BAD_RESPONSE' });
  const down = vi.fn(async () => { throw new TypeError('Failed to fetch'); }) as any;
  await expect(createApi(cfg, down).ping()).rejects.toMatchObject({ code: 'NETWORK' });
});
```

```ts
// src/router.test.ts
import { it, expect } from 'vitest';
import { parseRoute, href, type Route } from './router';
it('parseRoute và href là nghịch đảo của nhau', () => {
  const routes: Route[] = [{ name: 'home' }, { name: 'settings' }, { name: 'review' }, { name: 'lesson', id: 'l 1' },
    { name: 'cards', id: 'l1' }, { name: 'match', id: 'l1' }, { name: 'spell', id: 'l1' }, { name: 'speak', id: 'l1' }];
  for (const r of routes) expect(parseRoute(href(r))).toEqual(r);
  expect(href({ name: 'cards', id: 'l1' })).toBe('#/lesson/l1/cards');
  expect(parseRoute('#/nope')).toEqual({ name: 'home' });
  expect(parseRoute('')).toEqual({ name: 'home' });
});
```

```tsx
// src/screens/Settings.test.tsx
import { it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/preact';
import { Settings } from './Settings';
import { renderWith, fakeServices } from '../test/fakes';
import { ApiError } from '../api';

it('thử kết nối thành công rồi lưu', async () => {
  const s = fakeServices({ makeApi: vi.fn(() => ({ ping: async () => true }) as any), saveSettings: vi.fn() });
  renderWith(<Settings />, s);
  fireEvent.input(screen.getByLabelText('URL Apps Script'), { target: { value: 'https://x/exec' } });
  fireEvent.input(screen.getByLabelText('Mã bí mật'), { target: { value: 'abc' } });
  fireEvent.click(screen.getByText('Thử kết nối'));
  expect(await screen.findByText('Kết nối thành công')).toBeInTheDocument();
  expect(s.makeApi).toHaveBeenCalledWith({ url: 'https://x/exec', secret: 'abc' });
  fireEvent.click(screen.getByText('Lưu'));
  expect(s.saveSettings).toHaveBeenCalledWith({ url: 'https://x/exec', secret: 'abc', newPerDay: 10 });
});
it('hiện lỗi tiếng Việt', async () => {
  const s = fakeServices({ makeApi: () => ({ ping: async () => { throw new ApiError('BAD_SECRET', 'Sai mã bí mật'); } }) as any });
  renderWith(<Settings />, s);
  fireEvent.click(screen.getByText('Thử kết nối'));
  expect(await screen.findByText('Sai mã bí mật')).toBeInTheDocument();
});
```

- [ ] **Step 3: Chạy test để xác nhận fail**

Chạy `cd app && npm test`. Kết quả mong đợi: FAIL vì chưa có module.

- [ ] **Step 4: Viết các module ở mục Interfaces**

`api.ts`:
- Gửi POST tới `cfg.url` với header `'Content-Type': 'text/plain;charset=utf-8'` và `body: JSON.stringify({action, secret, ...data})`.
- Lỗi:
  - `fetch` ném lỗi → `NETWORK`, `'Không kết nối được máy chủ. Kiểm tra mạng.'`.
  - Phản hồi không phải JSON → `BAD_RESPONSE`, `'Máy chủ trả dữ liệu lạ — kiểm tra URL Apps Script (phải kết thúc bằng /exec).'`.
  - `ok:false` → `ApiError(code, error)`.

`demo.ts`:
- `DEMO_RAW` gồm bài `l_demo` tên `The Road Not Taken (Robert Frost)` (thơ năm 1916, đã thuộc phạm vi công cộng):
  - `level` `B1`, `created_at` `2026-12-01T00:00:00.000Z`.
  - `source_text` là các câu thơ chứa từ.
- 6 từ, mọi cột là chuỗi giống dữ liệu thật từ Sheet; `audio_url` `''`; `status` `active`; `dict_definitions` `{"definitions":[],"example":null}`:

  | id | headword (surface) | meaning_vi | synonyms | context_line |
  |---|---|---|---|---|
  | w1 | diverge (diverged) | rẽ ra, tách ra | split, branch, fork | Two roads diverged in a yellow wood, |
  | w2 | undergrowth | bụi cây thấp | bushes, brush | To where it bent in the undergrowth; |
  | w3 | tread (trodden) | giẫm lên | step, walk | In leaves no step had trodden black. |
  | w4 | hence | kể từ bây giờ | from now | Somewhere ages and ages hence: |
  | w5 | sigh | tiếng thở dài | (rỗng) | I shall be telling this with a sigh |
  | w6 | fair | đẹp, tốt | beautiful, pleasant | Then took the other, as just as fair, |

  - `definition_en` của w1 là `to split and go in different directions`.
  - IPA: `/daɪˈvɝdʒ/`, `/ˈʌndɚˌɡroʊθ/`, `/trɛd/`, `/hɛns/`, `/saɪ/`, `/fɛr/`.
- `createDemoApi` giữ dữ liệu trong bộ nhớ:
  - `saveProgress` dùng cùng luật "`updated_at` mới hơn thắng".
  - `azureToken` ném `ApiError('NOT_CONFIGURED', 'Chế độ demo không có Azure')`.

`Settings.tsx`:
- Các ô nhập có nhãn `URL Apps Script`, `Mã bí mật` (type `password`), `Số thẻ mới mỗi ngày`.
- Gợi ý: `Nhập demo vào ô URL để dùng thử với dữ liệu mẫu.`
- Nút `Thử kết nối`:
  - Gọi `makeApi(cfg).ping()`.
  - Thành công → hiện `Kết nối thành công`. Lỗi → hiện `message` của lỗi.
- Nút `Lưu` gọi `saveSettings`.

`main.tsx`:
- Tạo services thật.
- `saveSettings` thật: lưu, đặt `location.hash = '#/'`, rồi `location.reload()`. Tải lại để store và API dựng lại với cấu hình mới.

`app.tsx`:
- Chọn màn hình theo `useRoute()`; màn nào chưa có thì tạm hiện Home.
- Thanh trên cùng có link `⚙` tới Cài đặt.

- [ ] **Step 5: Chạy test và build**

Chạy `npm test && npm run build`. Kết quả mong đợi: test PASS, build thành công.

- [ ] **Step 6: Commit**

Message: `feat(app): scaffold, API client, demo data, settings screen`

### Task 10: Lưu offline và đồng bộ tiến độ

**Files:**
- Create: `app/src/parse.ts`, `kv.ts`, `store.ts`, `hooks.ts`
- Modify: `services.ts` (thêm `store`), `main.tsx` (nối store), `test/fakes.tsx`
- Test: `app/src/parse.test.ts`, `app/src/store.test.ts`

**Interfaces:**
- Consumes: `Api`, `ApiError`, `createDemoApi`, các type trong `types.ts` (Task 9).
- Produces:
  - `parse.ts`: `normalizeSnapshot(raw: RawSnapshot): Snapshot`.
  - `kv.ts`: `KV {get<T>(k): Promise<T | undefined>; set(k, v): Promise<void>}`, `idbKV`, `memoryKV()`.
  - `store.ts`:
    - `StoreState {snapshot, progress: Map<string, Progress>, pending: number, syncing: boolean, lastSync: string | null, error: string | null}`.
    - `Store` gồm:
      - `init(): Promise<void>`
      - `getState(): StoreState`
      - `subscribe(fn): () => void`
      - `refresh(): Promise<void>`
      - `record(p: Progress): Promise<void>`
      - `setStatus(word_id, status): Promise<void>`
      - `flush(): Promise<void>`
      - `pendingCount(): number`
    - `createStore(deps: {kv: KV; api: () => Api | null; now: () => string}): Store`.
    - `mergeProgress(server: Progress[], local: Progress[]): Progress[]`.
    - `startAutoSync(store, opts?: {intervalMs?: number}): () => void`.
  - `hooks.ts`: `useStoreState(): StoreState`, đăng ký lại render qua `subscribe`.
  - `fakes.tsx`:
    - `fakeServices` có thêm `store` mặc định: `createStore({kv: memoryKV(), api: () => createDemoApi(), now: () => NOW})`.
    - `demoServices(over?): Promise<Services>`: gọi `init()` rồi `refresh()` sẵn.

- [ ] **Step 1: Viết test (phải fail)**

```ts
// src/parse.test.ts
import { readFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import { normalizeSnapshot } from './parse';
import { WORD_FIELDS, PROGRESS_FIELDS } from './types';
import { DEMO_RAW } from './demo';

const code = readFileSync(new URL('../../apps-script/Code.js', import.meta.url), 'utf8');
const cols = (tab: string) =>
  [...code.match(new RegExp(tab + ':\\s*\\[([^\\]]*)\\]'))![1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

it('tên cột khớp Apps Script', () => {
  expect(cols('Words')).toEqual([...WORD_FIELDS]);
  expect(cols('Progress')).toEqual([...PROGRESS_FIELDS]);
});
it('chịu được ô JSON hỏng và dòng mồ côi', () => {
  const raw = structuredClone(DEMO_RAW);
  raw.words[0].synonyms = '[oops';
  raw.words[1].dict_definitions = '{"definitions":["a",3],"example":"b"}';
  raw.words.push({ ...raw.words[2], word_id: 'w_orphan', lesson_id: 'l_gone' });
  raw.progress = [{ word_id: 'w1', box: '3', due: '2026-12-18T00:00:00.000Z' }, { word_id: 'w_deleted', box: 1 }];
  const s = normalizeSnapshot(raw);
  expect(s.words.map((w) => w.word_id)).not.toContain('w_orphan');
  expect(s.words[0].synonyms).toEqual([]);
  expect(s.words[1].dict).toEqual({ definitions: ['a'], example: 'b' });
  expect(s.progress).toEqual([expect.objectContaining({ word_id: 'w1', box: 3, due: '2026-12-18', reviews: 0 })]);
});
```

```ts
// src/store.test.ts
import { it, expect, vi } from 'vitest';
import { createStore, mergeProgress, startAutoSync } from './store';
import { memoryKV } from './kv';
import { createDemoApi } from './demo';
import { ApiError } from './api';
import { newProgress } from './types';

const P = (id: string, box: number, at: string) => ({ ...newProgress(id), box, updated_at: at });
const setup = (kv = memoryKV(), api = createDemoApi()) =>
  ({ kv, api, store: createStore({ kv, api: () => api, now: () => '2026-12-18T09:00:00.000Z' }) });

it('refresh tải dữ liệu; record rồi flush thì gửi tiến độ', async () => {
  const { store, api } = setup();
  const save = vi.spyOn(api, 'saveProgress');
  await store.init(); await store.refresh();
  expect(store.getState().snapshot.words).toHaveLength(6);
  await store.record(P('w1', 1, '2026-12-18T09:00:00.000Z'));
  expect(store.pendingCount()).toBe(1);
  await store.flush();
  expect(save).toHaveBeenCalledWith([expect.objectContaining({ word_id: 'w1', box: 1 })]);
  expect(store.pendingCount()).toBe(0);
});
it('mất mạng: tiến độ chờ gửi còn nguyên sau khi mở lại app', async () => {
  const kv = memoryKV(), api = createDemoApi();
  const save = vi.spyOn(api, 'saveProgress')
    .mockRejectedValueOnce(new ApiError('NETWORK', 'Không kết nối được máy chủ. Kiểm tra mạng.'));
  const a = setup(kv, api).store;
  await a.init(); await a.refresh();
  await a.record(P('w1', 2, '2026-12-18T09:00:00.000Z'));
  await a.flush();
  expect(a.pendingCount()).toBe(1);
  expect(a.getState().error).toMatch('Kiểm tra mạng');
  const b = setup(kv, api).store;   // mở lại app
  await b.init();
  expect(b.pendingCount()).toBe(1);
  await b.flush();
  expect(b.pendingCount()).toBe(0);
  expect(save).toHaveBeenCalledTimes(2);
});
it('thay đổi xảy ra trong lúc đang gửi thì vẫn ở trạng thái chờ gửi', async () => {
  const { store, api } = setup();
  let release!: () => void;
  vi.spyOn(api, 'saveProgress').mockImplementationOnce(() => new Promise((r) => { release = () => r(1); }));
  await store.init();
  await store.record(P('w1', 1, '2026-12-18T09:00:00.000Z'));
  const f = store.flush();
  await store.record(P('w1', 2, '2026-12-18T09:00:01.000Z'));
  release(); await f;
  expect(store.pendingCount()).toBe(1);
});
it('refresh giữ bản cục bộ mới hơn; setStatus khi mất mạng thì gửi lại sau', async () => {
  const { store, api } = setup();
  await store.init(); await store.refresh();
  await store.record(P('w1', 1, '2026-12-18T09:00:00.000Z')); await store.flush();
  await store.record(P('w1', 4, '2026-12-18T10:00:00.000Z'));
  await store.refresh();
  expect(store.getState().progress.get('w1')?.box).toBe(4);
  const set = vi.spyOn(api, 'setWordStatus').mockRejectedValueOnce(new ApiError('NETWORK', 'x'));
  await store.setStatus('w2', 'known');
  expect(store.getState().snapshot.words.find((w) => w.word_id === 'w2')?.status).toBe('known');
  await store.flush();
  expect(set).toHaveBeenCalledTimes(2);
  expect(set).toHaveBeenLastCalledWith('w2', 'known');
});
it('mergeProgress; tự đồng bộ sau 30 giây', async () => {
  expect(mergeProgress([P('w1', 1, 'a'), P('w2', 1, 'c')], [P('w1', 2, 'b'), P('w2', 2, 'b')]).map((p) => p.box)).toEqual([2, 1]);
  vi.useFakeTimers();
  const { store } = setup();
  const flush = vi.spyOn(store, 'flush');
  const stop = startAutoSync(store);
  await store.record(P('w1', 1, 'x'));
  await vi.advanceTimersByTimeAsync(30_000);
  expect(flush).toHaveBeenCalled();
  stop(); vi.useRealTimers();
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Chạy `npm test`. Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết `parse.ts`, `kv.ts`, `store.ts`, `hooks.ts`**

`normalizeSnapshot`:
- Chuyển kiểu:
  - Chuỗi: `String(v ?? '')`.
  - Cột số: `Number(v) || 0`.
  - `due`: lấy 10 ký tự đầu.
  - `status`: bằng `'known'` thì giữ, còn lại là `'active'`.
- Cột JSON: ô hỏng hoặc sai kiểu thì dùng giá trị mặc định (`[]` hoặc `{definitions: [], example: null}`). Trong mảng chỉ giữ phần tử là chuỗi.
- Loại bỏ:
  - Dòng có ID rỗng.
  - Từ có `lesson_id` không còn trong danh sách bài.
  - Dòng Progress có `word_id` không còn trong danh sách từ.

`store`:
- Khóa KV:
  - `snapshot.v1`: Snapshot đã chuẩn hóa.
  - `pending.v1`: `Progress[]`.
  - `pendingStatus.v1`: mảng `[word_id, status]`.
- `init()`: đọc KV; `progress = mergeProgress(snapshot.progress, pending)`.
- `refresh()`:
  - Gọi `getAll`, rồi `normalizeSnapshot`.
  - Áp các `pendingStatus` vào từ; `progress = mergeProgress(server, pending)`.
  - Lưu `snapshot.v1`.
  - API là `null` → `error = 'Chưa kết nối — vào Cài đặt'`.
  - Lỗi → giữ dữ liệu cũ và đặt `error = e.message`.
- `record(p)`: cập nhật `progress` và `pending` theo `word_id`, ghi KV, báo cho subscriber.
- `setStatus(word_id, status)`:
  - Cập nhật ngay trên máy, rồi gọi API.
  - API lỗi → đưa vào `pendingStatus`.
- `flush()`:
  - Đang gửi dở → trả lại chính promise đó.
  - Gửi toàn bộ `pending` bằng một lần `saveProgress`. Thành công → chỉ xóa những mục có `updated_at` còn bằng bản vừa gửi.
  - Sau đó gửi từng mục `pendingStatus`.
  - Lỗi → giữ nguyên và đặt `error`. Thành công → `error = null`, `lastSync = now()`.
  - Ghi KV và báo cho subscriber.
- `startAutoSync`:
  - `setInterval` 30.000 ms: nếu `pendingCount() > 0` thì `flush()`.
  - Cũng `flush()` khi có sự kiện `online` và khi `visibilitychange` chuyển sang `hidden`.
  - Trả về hàm dừng.

`main.tsx`:
- Tạo store với `idbKV` và API theo `settings.url`; URL rỗng thì API là `null`.
- `store.init().then(() => { store.refresh(); store.flush(); })`.
- `startAutoSync(store)`.

- [ ] **Step 4: Chạy lại test**

Chạy `npm test`. Kết quả mong đợi: PASS.

- [ ] **Step 5: Commit**

Message: `feat(app): offline store with batched progress sync`

### Task 11: Lịch ôn tập Leitner

**Files:**
- Create: `app/src/dates.ts`, `srs.ts`, `session.ts`, `daily.ts`
- Test: `app/src/srs.test.ts`, `session.test.ts`, `daily.test.ts`

**Interfaces:**
- Consumes: `Word`, `Progress`, `Snapshot`, `newProgress` (Task 9).
- Produces:
  - `dates.ts`:
    - `todayLocal(d = new Date()): string`: ngày theo giờ máy, dạng `YYYY-MM-DD`.
    - `addDays(day: string, n: number): string`: tính theo UTC để tránh lệch giờ mùa hè.
  - `srs.ts`:
    - `INTERVALS = {1: 1, 2: 3, 3: 7, 4: 14, 5: 30}`, `type Grade = 'again' | 'hard' | 'good'`.
    - `review(p: Progress, g: Grade, today: string, now: string): Progress`.
    - `isMastered(p: Progress | undefined, w: Word): boolean`.
    - `todayQueue(s: Snapshot, progress: Map<string, Progress>, today: string, newLimit: number): Word[]`.
  - `session.ts`: `Session {current(): Word | null; answer(g: Grade): void; skip(): void; done(): boolean; reviewed(): number; remaining(): number}` và `createSession(words: Word[]): Session`.
  - `daily.ts`: `newIntroducedToday(today, storage = localStorage): number` và `markNewIntroduced(today, storage = localStorage): void`, dùng khóa `newIntroduced.v1` lưu `{date, count}`.

- [ ] **Step 1: Viết test (phải fail)**

```ts
// src/srs.test.ts
import { it, expect } from 'vitest';
import { review, isMastered, todayQueue, INTERVALS } from './srs';
import { addDays } from './dates';
import { newProgress } from './types';
import { makeWord, makeLesson } from './test/fakes';

const T = '2026-12-18', NOW = '2026-12-18T09:00:00.000Z';
const at = (box: number, p = {}) => ({ ...newProgress('w'), box, ...p });

it('addDays qua năm mới', () => expect(addDays('2026-12-30', 3)).toBe('2027-01-02'));
it('Nhớ: lên một hộp, hẹn theo khoảng cách của hộp mới', () => {
  expect([0, 1, 2, 3, 4, 5].map((b) => { const r = review(at(b), 'good', T, NOW); return [r.box, r.due]; }))
    .toEqual([[1, '2026-12-19'], [2, '2026-12-21'], [3, '2026-12-25'], [4, '2027-01-01'], [5, '2027-01-17'], [5, '2027-01-17']]);
  expect(INTERVALS).toEqual({ 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 });
});
it('Quên và Khó', () => {
  expect(review(at(3), 'again', T, NOW)).toMatchObject({ box: 1, due: T, lapses: 1, reviews: 1, last_review: NOW, updated_at: NOW });
  expect(review(at(0), 'hard', T, NOW)).toMatchObject({ box: 1, due: '2026-12-19' });
  expect(review(at(3), 'hard', T, NOW)).toMatchObject({ box: 3, due: '2026-12-19' });
});
it('isMastered: hộp 4 trở lên hoặc đã biết', () => {
  expect(isMastered(at(4), makeWord())).toBe(true);
  expect(isMastered(at(3), makeWord())).toBe(false);
  expect(isMastered(undefined, makeWord({ status: 'known' }))).toBe(true);
});
it('todayQueue: thẻ đến hạn trước, rồi thẻ mới của bài cũ trước, có giới hạn thẻ mới', () => {
  const lessons = [makeLesson({ lesson_id: 'new', created_at: '2026-12-10T00:00:00.000Z' }),
                   makeLesson({ lesson_id: 'old', created_at: '2026-12-01T00:00:00.000Z' })];
  const w = (id: string, lesson_id: string, status: 'active' | 'known' = 'active') => makeWord({ word_id: id, lesson_id, status });
  const words = [w('n1', 'new'), w('n2', 'new'), w('o1', 'old'), w('o2', 'old'), w('o3', 'old'),
                 w('due', 'new'), w('later', 'old'), w('k', 'old', 'known')];
  const progress = new Map([['due', at(2, { word_id: 'due', due: '2026-12-17' })],
                            ['later', at(2, { word_id: 'later', due: '2026-12-20' })]]);
  expect(todayQueue({ lessons, words, progress: [] }, progress, T, 4).map((x) => x.word_id))
    .toEqual(['due', 'o1', 'o2', 'o3', 'n1']);
});
```

```ts
// src/session.test.ts
import { it, expect } from 'vitest';
import { createSession } from './session';
import { makeWord } from './test/fakes';
it('Quên đưa thẻ về cuối phiên; skip (Đã biết) bỏ thẻ mà không tính lượt ôn', () => {
  const s = createSession(['a', 'b', 'c'].map((id) => makeWord({ word_id: id })));
  s.answer('again'); expect(s.current()?.word_id).toBe('b');
  s.answer('good'); s.skip(); expect(s.current()?.word_id).toBe('a');
  s.answer('hard'); expect(s.done()).toBe(true);
  expect(s.reviewed()).toBe(3);
});
```

```ts
// src/daily.test.ts
import { it, expect } from 'vitest';
import { newIntroducedToday, markNewIntroduced } from './daily';
it('đếm số thẻ mới đã học theo từng ngày', () => {
  markNewIntroduced('2026-12-18'); markNewIntroduced('2026-12-18');
  expect(newIntroducedToday('2026-12-18')).toBe(2);
  expect(newIntroducedToday('2026-12-19')).toBe(0);
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Chạy `npm test`. Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết `dates.ts`, `srs.ts`, `session.ts`, `daily.ts`**

`review`:
- Mọi mức đều `reviews + 1`, `last_review = now`, `updated_at = now`.
- `again`: `box 1`, `due = today`, `lapses + 1`.
- `hard`: `box = max(1, box)`, `due = today + 1`.
- `good`: `box = min(5, box + 1)`, `due = today + INTERVALS[box mới]`.

`todayQueue`, chỉ xét từ `active`:
- **Đến hạn:** `box ≥ 1` và `due ≤ today`, sắp theo `due` tăng dần.
- **Mới:** chưa có progress hoặc `box 0`. Sắp theo `created_at` của bài tăng dần, trong cùng một bài giữ thứ tự dòng. Lấy tối đa `newLimit` thẻ.
- Trả về `[...đến hạn, ...mới]`.

`createSession`:
- Giữ một hàng đợi.
- `again` đưa thẻ hiện tại xuống cuối; `hard` và `good` bỏ thẻ ra khỏi hàng.
- Mỗi lần `answer` cộng 1 vào `reviewed`. `skip` bỏ thẻ mà không đếm.

- [ ] **Step 4: Chạy lại test**

Chạy `npm test`. Kết quả mong đợi: PASS.

- [ ] **Step 5: Commit**

Message: `feat(app): leitner scheduling, sessions, daily new-card cap`

### Task 12: Trang chủ và trang bài học

**Files:**
- Create: `app/src/highlight.ts`, `app/src/screens/Home.tsx`, `app/src/screens/LessonView.tsx`
- Modify: `app/src/app.tsx` (thêm route `home` và `lesson`)
- Test: `app/src/highlight.test.ts`, `screens/Home.test.tsx`, `screens/LessonView.test.tsx`

**Interfaces:**
- Consumes:
  - `useStoreState`, `demoServices` (Task 10).
  - `todayQueue`, `isMastered` (Task 11); `newIntroducedToday` (Task 11).
  - `href` (Task 9).
- Produces:
  - `splitHighlight(line: string, targets: string[]): {text: string; hit: boolean}[]`. Task 14 dùng nó.
  - `<Home />` và `<LessonView lessonId />`.

- [ ] **Step 1: Viết test (phải fail)**

```ts
// src/highlight.test.ts
import { it, expect } from 'vitest';
import { splitHighlight } from './highlight';
it('tô đậm đúng từ, không phân biệt hoa thường hay kiểu nháy, không bắt nửa từ', () => {
  expect(splitHighlight('Two roads diverged in a yellow wood', ['diverged'])).toEqual([
    { text: 'Two roads ', hit: false }, { text: 'diverged', hit: true }, { text: ' in a yellow wood', hit: false }]);
  expect(splitHighlight('I don’t know', ["don't"]).find((p) => p.hit)?.text).toBe('don’t');
  expect(splitHighlight('Diverged roads', ['diverged'])[0]).toEqual({ text: 'Diverged', hit: true });
  expect(splitHighlight('An affair to remember', ['fair'])).toEqual([{ text: 'An affair to remember', hit: false }]);
  expect(splitHighlight('I ran away', ['run', 'ran']).find((p) => p.hit)?.text).toBe('ran');
});
```

```tsx
// src/screens/Home.test.tsx
import { it, expect } from 'vitest';
import { screen } from '@testing-library/preact';
import { Home } from './Home';
import { demoServices, fakeServices, renderWith, NOW } from '../test/fakes';
import { newProgress } from '../types';

it('số thẻ ôn hôm nay, tiến độ từng bài, số thay đổi chưa gửi', async () => {
  const s = await demoServices();
  await s.store.record({ ...newProgress('w1'), box: 4, due: '2026-12-30', updated_at: NOW });
  renderWith(<Home />, s);
  expect(screen.getByText('Ôn tập hôm nay: 5 thẻ')).toBeInTheDocument();
  expect(screen.getByText('1/6')).toBeInTheDocument();
  expect(screen.getByText('Chưa đồng bộ: 1 thay đổi')).toBeInTheDocument();
});
it('chưa cài đặt thì nhắc vào Cài đặt', () => {
  renderWith(<Home />, fakeServices({ settings: { url: '', secret: '', newPerDay: 10 } }));
  expect(screen.getByText('Chưa kết nối — vào Cài đặt')).toBeInTheDocument();
});
```

```tsx
// src/screens/LessonView.test.tsx
import { it, expect } from 'vitest';
import { screen, fireEvent, within, waitFor } from '@testing-library/preact';
import { LessonView } from './LessonView';
import { demoServices, renderWith } from '../test/fakes';

it('danh sách từ, Đã biết, bộ lọc và Học lại', async () => {
  const s = await demoServices();
  renderWith(<LessonView lessonId="l_demo" />, s);
  expect(screen.getByText('6 từ · đã thuộc 0')).toBeInTheDocument();
  fireEvent.click(within(screen.getByText('diverge').closest('li')!).getByText('Đã biết'));
  await waitFor(() => expect(screen.queryByText('diverge')).toBeNull());
  expect(screen.getByText('6 từ · đã thuộc 1')).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Hiện từ đã biết'));
  fireEvent.click(within(screen.getByText('diverge').closest('li')!).getByText('Học lại'));
  await waitFor(() => expect(s.store.getState().snapshot.words[0].status).toBe('active'));
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Chạy `npm test`. Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết `highlight.ts`, `Home.tsx`, `LessonView.tsx`**

`splitHighlight`:
- So khớp trên bản đã chuẩn hóa: đổi `’‘` thành `'` và viết thường. Hai bản dài bằng nhau nên cắt chuỗi gốc theo đúng vị trí tìm được.
- Ký tự ngay trước và ngay sau chỗ khớp không được là chữ cái (`/\p{L}/u`).
- Thử lần lượt từng `targets`, dùng target đầu tiên tìm thấy.
- Kết quả không có phần tử rỗng.

`Home`:
- Dòng `Ôn tập hôm nay: N thẻ` kèm nút `▶` dẫn tới `#/review`; nút mờ khi N = 0.
  - `N = todayQueue(...).length` với `newLimit = max(0, settings.newPerDay − newIntroducedToday(today))`.
- Mục `Bài học`: bài mới nhất ở trên. Mỗi dòng gồm tên bài (link `#/lesson/:id`) và `đã thuộc/tổng`.
- Có thay đổi chưa gửi → hiện `Chưa đồng bộ: N thay đổi`. Có lỗi → hiện `state.error`.
- `settings.url` rỗng → chỉ hiện link `Chưa kết nối — vào Cài đặt`.

`LessonView`:
- Đầu trang: tên bài và `N từ · đã thuộc M` (N đếm cả từ đã biết).
- 4 nút link: `Flashcard`, `Nối từ`, `Nghe-viết`, `Phát âm` (route `cards`, `match`, `spell`, `speak`).
- Danh sách `<li>`: `headword`, `meaning_vi` và nút `Đã biết`.
- Checkbox có nhãn `Hiện từ đã biết`: khi bật thì hiện thêm các từ `known`, mỗi từ có nút `Học lại`.
- Cả hai nút đều gọi `store.setStatus`.

- [ ] **Step 4: Chạy lại test**

Chạy `npm test`. Kết quả mong đợi: PASS.

- [ ] **Step 5: Commit**

Message: `feat(app): home and lesson screens`

### Task 13: Phát âm thanh (từ điển → Azure TTS → giọng trình duyệt)

**Files:**
- Create: `app/src/azure.ts` (phần token và giọng đọc), `app/src/audio.ts`
- Modify: `services.ts` (thêm `audio`), `main.tsx`, `test/fakes.tsx` (mặc định `audio: {play: vi.fn(async () => {})}`)
- Test: `app/src/azure.test.ts`, `app/src/audio.test.ts`

**Interfaces:**
- Consumes: `Api.azureToken` (Task 9), `KV` (Task 10).
- Produces:
  - `azure.ts`:
    - `TokenCache {get(): Promise<{token, region}>; clear(): void}`.
    - `createTokenCache(fetchToken, now = Date.now, ttlMs = 540_000): TokenCache`.
    - `synthesize(text, tok, voice = 'en-US-JennyNeural'): Promise<ArrayBuffer>`.
  - `audio.ts`:
    - `AudioDeps {playUrl(url); playBlob(data: ArrayBuffer); cacheGet(key); cacheSet(key, data); tts(text): Promise<ArrayBuffer>; speakBrowser(text)}`, mọi hàm đều trả Promise.
    - `ttsKey(text, voice = 'en-US-JennyNeural'): string`.
    - `AudioPlayer {play(text: string, url?: string): Promise<void>}`.
    - `createAudio(deps): AudioPlayer`.
    - `browserAudioDeps({kv, tokens}): AudioDeps`.

- [ ] **Step 1: Viết test (phải fail)**

```ts
// src/azure.test.ts
import { it, expect, vi } from 'vitest';
import { createTokenCache } from './azure';
it('giữ token 540 giây, gộp các lần gọi cùng lúc, không giữ lại lỗi', async () => {
  let t = 0;
  const fetchToken = vi.fn().mockRejectedValueOnce(new Error('mạng')).mockResolvedValue({ token: 'a', region: 'r' });
  const c = createTokenCache(fetchToken, () => t);
  await expect(c.get()).rejects.toThrow('mạng');
  const [x, y] = await Promise.all([c.get(), c.get()]);
  expect(x).toEqual({ token: 'a', region: 'r' }); expect(y).toBe(x);
  expect(fetchToken).toHaveBeenCalledTimes(2);
  t = 539_999; await c.get(); expect(fetchToken).toHaveBeenCalledTimes(2);
  t = 540_000; await c.get(); expect(fetchToken).toHaveBeenCalledTimes(3);
});
```

```ts
// src/audio.test.ts
import { it, expect, vi } from 'vitest';
import { createAudio, ttsKey } from './audio';
const deps = (over = {}) => ({
  playUrl: vi.fn(async () => {}), playBlob: vi.fn(async () => {}),
  cacheGet: vi.fn(async () => undefined), cacheSet: vi.fn(async () => {}),
  tts: vi.fn(async () => new ArrayBuffer(4)), speakBrowser: vi.fn(async () => {}), ...over }) as any;

it('có audio_url thì chỉ phát file đó', async () => {
  const d = deps(); await createAudio(d).play('run', 'https://a/run-us.mp3');
  expect(d.playUrl).toHaveBeenCalledWith('https://a/run-us.mp3'); expect(d.tts).not.toHaveBeenCalled();
});
it('file lỗi thì dùng Azure TTS và lưu đệm theo nội dung + giọng', async () => {
  const d = deps({ playUrl: vi.fn(async () => { throw new Error('404'); }) });
  await createAudio(d).play('run', 'https://a/x.mp3');
  expect(ttsKey('run')).toBe('tts:en-US-JennyNeural:run');
  expect(d.tts).toHaveBeenCalledWith('run');
  expect(d.cacheSet).toHaveBeenCalledWith(ttsKey('run'), expect.any(ArrayBuffer));
  expect(d.playBlob).toHaveBeenCalled();
});
it('có bản đệm thì không gọi Azure; Azure lỗi thì dùng giọng trình duyệt', async () => {
  const cached = new ArrayBuffer(8);
  const d1 = deps({ cacheGet: vi.fn(async () => cached) });
  await createAudio(d1).play('hello');
  expect(d1.playBlob).toHaveBeenCalledWith(cached); expect(d1.tts).not.toHaveBeenCalled();
  const d2 = deps({ tts: vi.fn(async () => { throw new Error('offline'); }) });
  await createAudio(d2).play('hello');
  expect(d2.speakBrowser).toHaveBeenCalledWith('hello');
});
it('trình duyệt chặn tự phát (NotAllowedError) thì báo lỗi luôn, không thử cách khác', async () => {
  const d = deps({ playUrl: vi.fn(async () => { throw new DOMException('blocked', 'NotAllowedError'); }) });
  await expect(createAudio(d).play('run', 'https://a/x.mp3')).rejects.toMatchObject({ name: 'NotAllowedError' });
  expect(d.tts).not.toHaveBeenCalled(); expect(d.speakBrowser).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Chạy `npm test`. Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết code**

`createTokenCache`:
- Lưu `{value, expiresAt = now() + ttlMs}`.
- Các lần gọi cùng lúc dùng chung một promise đang chạy.
- Lỗi thì xóa promise, không lưu lại.

`synthesize` (không unit test; Task 19 kiểm tra trên điện thoại):
- `SpeechConfig.fromAuthorizationToken(token, region)`.
- `speechSynthesisVoiceName = voice`, `speechSynthesisOutputFormat = SpeechSynthesisOutputFormat.Audio16Khz32KBitRateMonoMp3`.
- `new SpeechSynthesizer(config, null)`: không phát ra loa.
- `speakTextAsync`:
  - `reason === ResultReason.SynthesizingAudioCompleted` → trả `result.audioData`.
  - Ngược lại → ném lỗi kèm `errorDetails`.
- Luôn `close()`.

`createAudio(d).play(text, url)`:
1. Có `url` → `playUrl`.
2. Không có `url` hoặc `playUrl` lỗi:
   - Có bản đệm `ttsKey(text)` → `playBlob`.
   - Không có → `tts(text)`, `cacheSet`, rồi `playBlob`.
3. `tts` lỗi → `speakBrowser(text)`.

Lỗi có `name === 'NotAllowedError'` ở bất kỳ bước nào thì ném ra ngay, không thử bước sau.

`browserAudioDeps`:
- `playUrl` và `playBlob`: dùng `new Audio(src).play()`. Blob có kiểu `audio/mpeg`.
- Bộ đệm dùng `kv`.
- `tts`: `synthesize(text, await tokens.get())`.
- `speakBrowser`: `SpeechSynthesisUtterance` với `lang = 'en-US'`. Trình duyệt không có `speechSynthesis` thì ném lỗi.

`main.tsx`:
- `tokens = createTokenCache(() => api.azureToken())`, chỉ tạo khi có API. Task 17 dùng lại `tokens`.
- `audio = createAudio(browserAudioDeps({kv: idbKV, tokens}))`.

- [ ] **Step 4: Chạy lại test**

Chạy `npm test`. Kết quả mong đợi: PASS.

- [ ] **Step 5: Commit**

Message: `feat(app): audio fallback chain with cached Azure TTS`

### Task 14: Flashcard và "Ôn tập hôm nay"

**Files:**
- Create: `app/src/components/AudioButton.tsx`, `components/WordFront.tsx`, `screens/Flashcards.tsx`
- Modify: `app/src/app.tsx` (route `review` → `<Flashcards />`; route `cards` → `<Flashcards lessonId />`)
- Test: `app/src/screens/Flashcards.test.tsx`

**Interfaces:**
- Consumes:
  - `splitHighlight` (Task 12).
  - `review`, `todayQueue`, `createSession`, `newIntroducedToday`, `markNewIntroduced` (Task 11).
  - `Store` (Task 10), `AudioPlayer` (Task 13).
- Produces:
  - `<AudioButton text url? label="Nghe" />`.
  - `<WordFront word />`: Task 16 và Task 17 dùng lại.
  - `<Flashcards lessonId? />`: không truyền `lessonId` nghĩa là chế độ ôn tập hôm nay.

- [ ] **Step 1: Viết test (phải fail)** — `src/screens/Flashcards.test.tsx`

```tsx
import { it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/preact';
import { Flashcards } from './Flashcards';
import { demoServices, renderWith } from '../test/fakes';

const flipAnd = (grade: string) => { fireEvent.click(screen.getByText('Lật thẻ')); fireEvent.click(screen.getByText(grade)); };

it('lật thẻ, chấm Nhớ, Quên đưa thẻ về cuối, xong thì gửi tiến độ', async () => {
  const s = await demoServices();
  const record = vi.spyOn(s.store, 'record'); const flush = vi.spyOn(s.store, 'flush');
  renderWith(<Flashcards lessonId="l_demo" />, s);
  expect(screen.getByText('diverge')).toBeInTheDocument();
  expect(screen.getByText('diverged').tagName).toBe('STRONG');
  fireEvent.click(screen.getByText('Lật thẻ'));
  expect(screen.getByText('rẽ ra, tách ra')).toBeInTheDocument();
  expect(screen.getByText('Đồng nghĩa: split, branch, fork')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Nhớ'));
  expect(record).toHaveBeenLastCalledWith(expect.objectContaining({ word_id: 'w1', box: 1, due: '2026-12-19' }));
  expect(screen.getByText('undergrowth')).toBeInTheDocument();
  flipAnd('Quên');                                   // undergrowth xuống cuối phiên
  for (let i = 0; i < 5; i++) flipAnd('Nhớ');
  expect(await screen.findByText('Xong! Đã ôn 7 thẻ')).toBeInTheDocument();
  expect(flush).toHaveBeenCalled();
});
it('Ôn tập hôm nay: giới hạn thẻ mới; Đã biết bỏ thẻ', async () => {
  const s = await demoServices({ settings: { url: 'demo', secret: '', newPerDay: 2 } });
  const setStatus = vi.spyOn(s.store, 'setStatus');
  renderWith(<Flashcards />, s);
  fireEvent.click(screen.getByText('Đã biết'));
  expect(setStatus).toHaveBeenCalledWith('w1', 'known');
  flipAnd('Nhớ');
  expect(await screen.findByText('Xong! Đã ôn 1 thẻ')).toBeInTheDocument();
  expect(localStorage.getItem('newIntroduced.v1')).toContain('"count":1');
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Chạy `npm test`. Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết các component**

`WordFront`:
- Dòng đầu: `headword`, `(pos)`, `ipa` và `AudioButton` cho từ (`text = headword`, `url = audio_url`).
- `definition_en`.
- `VD: {example_en}` và `AudioButton` cho câu ví dụ (không có `url`).
- `Trong bài: ` + `context_line`. Phần khớp với `[surface, headword]` bọc trong `<strong>`.

`AudioButton`:
- Gọi `audio.play`.
- Gặp `NotAllowedError` → hiện `Chạm lần nữa để phát`. Lỗi khác thì bỏ qua.

`Flashcards`:
- Danh sách thẻ:
  - Có `lessonId` → mọi từ `active` của bài, theo thứ tự trong bài.
  - Không có → `todayQueue(..., newLimit = max(0, newPerDay − newIntroducedToday))`.
  - Danh sách được chốt một lần lúc mở màn hình.
- Mặt trước: `WordFront`, nút `Lật thẻ`, nút `Đã biết`.
- Mặt sau:
  - `meaning_vi`.
  - `Đồng nghĩa: a, b` (chỉ khi có đồng nghĩa).
  - `<details><summary>Xem thêm trong từ điển</summary>` liệt kê `dict.definitions` và `dict.example` (chỉ khi có định nghĩa), kèm dòng nhỏ `Nguồn: Wiktionary (CC BY-SA 3.0)` để ghi công theo giấy phép.
  - Các nút `Quên` / `Khó` / `Nhớ`, tương ứng `again` / `hard` / `good`.
- Khi chấm:
  - `store.record(review(progress ?? newProgress(id), grade, today(), now()))`.
  - Thẻ mới (chưa có progress hoặc `box 0`) → `markNewIntroduced(today)`.
- `Đã biết`: `store.setStatus(id, 'known')` rồi `session.skip()`.
- Hết phiên: hiện `Xong! Đã ôn {reviewed} thẻ` và link về trang chủ; gọi `store.flush()` một lần.
- Không có thẻ nào ngay từ đầu → `Không có thẻ nào cần ôn hôm nay.`

- [ ] **Step 4: Chạy lại test**

Chạy `npm test`. Kết quả mong đợi: PASS.

- [ ] **Step 5: Commit**

Message: `feat(app): flashcards and today's review`

### Task 15: Nối từ đồng nghĩa

**Files:**
- Create: `app/src/random.ts`, `app/src/matching.ts`, `app/src/screens/Matching.tsx`
- Modify:
  - `screens/LessonView.tsx`: nút `Nối từ` có `aria-disabled="true"`, class `disabled` và không có `href` khi `!canPlayMatching`.
  - `app.tsx`: route `match`.
- Test: `app/src/matching.test.ts`, `screens/Matching.test.tsx`, thêm 1 test vào `screens/LessonView.test.tsx`

**Interfaces:**
- Produces:
  - `shuffle<T>(arr: T[], rng = Math.random): T[]`: Fisher–Yates chạy từ cuối mảng, `j = floor(rng() * (i + 1))`, trả về mảng mới. Task 16 dùng lại.
  - `MatchPair {word_id, left, right}`.
  - `buildRound(words: Word[], size = 5, rng = Math.random): {pairs: MatchPair[]; rights: string[]}`.
  - `canPlayMatching(words: Word[]): boolean`.
  - `<Matching lessonId rng? />`.

- [ ] **Step 1: Viết test (phải fail)**

```ts
// src/matching.test.ts
import { it, expect } from 'vitest';
import { buildRound, canPlayMatching } from './matching';
import { normalizeSnapshot } from './parse';
import { DEMO_RAW } from './demo';
import { makeWord } from './test/fakes';

const demo = normalizeSnapshot(DEMO_RAW).words;
const w = (headword: string, synonyms: string[]) => makeWord({ word_id: headword, headword, synonyms });

it('bài demo cho 5 cặp; bỏ từ không có đồng nghĩa', () => {
  const { pairs, rights } = buildRound(demo, 5, () => 0.3);
  expect(pairs.map((p) => p.left).sort()).toEqual(['diverge', 'fair', 'hence', 'tread', 'undergrowth']);
  for (const p of pairs) expect(demo.find((x) => x.headword === p.left)!.synonyms).toContain(p.right);
  expect([...rights].sort()).toEqual(pairs.map((p) => p.right).sort());
});
it('không trùng đáp án, không lấy headword khác làm đáp án, vẫn ghép được khi hai từ chung đồng nghĩa', () => {
  const words = [w('a', ['step']), w('b', ['step', 'walk']), w('big', ['large', 'huge']), w('large', ['big']), w('c', ['x'])];
  for (const r of [0, 0.5, 0.99]) {
    const right = Object.fromEntries(buildRound(words, 5, () => r).pairs.map((p) => [p.left, p.right]));
    expect(right).toEqual({ a: 'step', b: 'walk', big: 'huge', c: 'x' });
  }
});
it('dưới 3 cặp thì không chơi; tối đa size cặp', () => {
  expect(buildRound([w('a', ['x']), w('b', ['y'])]).pairs).toEqual([]);
  expect(canPlayMatching([w('a', ['x']), w('b', ['y'])])).toBe(false);
  const many = 'abcdefgh'.split('').map((h) => w(h, [h + 'x']));
  expect(buildRound(many, 5).pairs).toHaveLength(5);
  expect(canPlayMatching(many)).toBe(true);
});
```

```tsx
// src/screens/Matching.test.tsx
import { it, expect } from 'vitest';
import { screen, fireEvent } from '@testing-library/preact';
import { Matching } from './Matching';
import { demoServices, renderWith } from '../test/fakes';

it('nối sai thì rung, nối đúng thì mờ, xong thì Hoàn thành!', async () => {
  renderWith(<Matching lessonId="l_demo" rng={() => 0.5} />, await demoServices());
  const btn = (t: string) => screen.getByRole('button', { name: t });
  fireEvent.click(btn('diverge')); fireEvent.click(btn('bushes'));
  expect(btn('diverge')).toHaveClass('shake');
  const answers = { diverge: 'split', undergrowth: 'bushes', tread: 'step', hence: 'from now', fair: 'beautiful' };
  for (const [l, r] of Object.entries(answers)) { fireEvent.click(btn(l)); fireEvent.click(btn(r)); }
  expect(btn('diverge')).toHaveClass('matched');
  expect(screen.getByText('Hoàn thành!')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Lượt mới'));
  expect(screen.queryByText('Hoàn thành!')).toBeNull();
});
```

```tsx
// thêm vào src/screens/LessonView.test.tsx (import thêm createStore, memoryKV, createDemoApi, DEMO_RAW, NOW)
it('Nối từ bị mờ khi bài có dưới 3 cặp', async () => {
  const raw = structuredClone(DEMO_RAW);
  raw.words.forEach((w, i) => { if (i > 1) w.synonyms = '[]'; });
  const s = await demoServices({ store: createStore({ kv: memoryKV(), api: () => createDemoApi(raw), now: () => NOW }) });
  renderWith(<LessonView lessonId="l_demo" />, s);
  expect(screen.getByText('Nối từ')).toHaveAttribute('aria-disabled', 'true');
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Chạy `npm test`. Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết `random.ts`, `matching.ts`, `Matching.tsx` và sửa `LessonView`**

`buildRound`:
1. Lấy các từ `active`. Với mỗi từ, lọc ra các đồng nghĩa hợp lệ: không trùng (không phân biệt hoa thường) với bất kỳ `headword` nào trong `words`. Bỏ các từ không còn đồng nghĩa hợp lệ nào.
2. Xáo thứ tự các từ bằng `shuffle(…, rng)`.
3. Duyệt lần lượt. Một từ chỉ được thêm vào lượt nếu cả nhóm vẫn ghép được với các đồng nghĩa khác nhau. Dùng ghép cặp hai phía bằng đường tăng (thuật toán Kuhn); mỗi từ thử đồng nghĩa theo thứ tự đã lưu. Dừng khi đủ `size` cặp.
4. Ít hơn 3 cặp → `{pairs: [], rights: []}`.
5. `rights = shuffle(các đáp án, rng)`.

`canPlayMatching(words)` = `buildRound(words, 5).pairs.length >= 3`.

`Matching`:
- Hai cột nút: trái là các `left`, phải là `rights`.
- Chạm một nút bên trái rồi một nút bên phải:
  - Đúng → cả hai nút có class `matched` và `disabled`.
  - Sai → cả hai có class `shake` trong 400 ms.
- Ghép hết → `Hoàn thành!` và nút `Lượt mới` (gọi lại `buildRound`).
- Kết quả nối từ không lưu tiến độ.

- [ ] **Step 4: Chạy lại test**

Chạy `npm test`. Kết quả mong đợi: PASS.

- [ ] **Step 5: Commit**

Message: `feat(app): synonym matching game`

### Task 16: Nghe-viết

**Files:**
- Create: `app/src/spelling.ts`, `app/src/screens/Spelling.tsx`
- Modify: `app.tsx` (route `spell`)
- Test: `app/src/spelling.test.ts`, `screens/Spelling.test.tsx`

**Interfaces:**
- Consumes: `shuffle` (Task 15), `AudioPlayer` (Task 13), `Store.record` (Task 10), `newProgress` (Task 9).
- Produces:
  - `SpellState {answer: string; revealed: number; hintsUsed: number}`.
  - Các hàm:
    - `normalizeAnswer(s): string`
    - `initSpell(answer): SpellState`
    - `revealNext(s): SpellState`
    - `maskView(s): string[]`
    - `checkAnswer(s, input): boolean`
    - `letterBank(answer, rng = Math.random, extra = 3): string[]`
    - `countsAsRight(s, correct): boolean`
  - `<Spelling lessonId rng? />`.

- [ ] **Step 1: Viết test (phải fail)**

```ts
// src/spelling.test.ts
import { it, expect } from 'vitest';
import { initSpell, revealNext, maskView, checkAnswer, letterBank, countsAsRight } from './spelling';

it('ô trống: chữ đầu hiện sẵn, khoảng trắng của cụm từ hiện sẵn', () => {
  expect(maskView(initSpell('reckless'))).toEqual(['r', '_', '_', '_', '_', '_', '_', '_']);
  expect(maskView(initSpell('give up'))).toEqual(['g', '_', '_', '_', ' ', '_', '_']);
});
it('Gợi ý mở thêm một chữ, không vượt quá độ dài', () => {
  let s = revealNext(initSpell('give up'));
  expect(maskView(s)).toEqual(['g', 'i', '_', '_', ' ', '_', '_']);
  expect(s.hintsUsed).toBe(1);
  for (let i = 0; i < 10; i++) s = revealNext(s);
  expect(maskView(s).join('')).toBe('give up');
});
it('so đáp án không phân biệt hoa thường, khoảng trắng thừa, kiểu nháy', () => {
  expect(checkAnswer(initSpell("don't"), ' Don’t ')).toBe(true);
  expect(checkAnswer(initSpell('give up'), '  Give  Up')).toBe(true);
  expect(checkAnswer(initSpell('reckless'), 'reckles')).toBe(false);
});
it('bàn phím chữ; chỉ tính đúng khi không dùng gợi ý', () => {
  const bank = letterBank('give up', () => 0);
  expect(bank).toHaveLength(9);
  for (const ch of 'giveup') expect(bank).toContain(ch);
  expect(countsAsRight(initSpell('a'), true)).toBe(true);
  expect(countsAsRight(revealNext(initSpell('ab')), true)).toBe(false);
  expect(countsAsRight(initSpell('a'), false)).toBe(false);
});
```

```tsx
// src/screens/Spelling.test.tsx
import { it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/preact';
import { Spelling } from './Spelling';
import { demoServices, renderWith } from '../test/fakes';

it('tự phát audio; đúng thì tính đúng; dùng gợi ý thì không tính đúng', async () => {
  const s = await demoServices();
  const record = vi.spyOn(s.store, 'record');
  renderWith(<Spelling lessonId="l_demo" rng={() => 0.99} />, s);   // rng 0.99 thì giữ nguyên thứ tự
  const type = (v: string) => fireEvent.input(screen.getByLabelText('Gõ từ bạn nghe'), { target: { value: v } });
  expect(s.audio.play).toHaveBeenCalledWith('diverge', '');
  expect(screen.getByText('rẽ ra, tách ra')).toBeInTheDocument();
  expect(screen.getByTestId('mask').textContent).toBe('d______');
  type('x'); fireEvent.click(screen.getByText('Kiểm tra'));
  expect(screen.getByText('Chưa đúng, thử lại')).toBeInTheDocument();
  type('Diverge'); fireEvent.click(screen.getByText('Kiểm tra'));
  expect(screen.getByText('Chính xác!')).toBeInTheDocument();
  expect(record).toHaveBeenLastCalledWith(expect.objectContaining({ word_id: 'w1', spell_right: 1, spell_total: 1 }));
  fireEvent.click(screen.getByText('Tiếp'));
  fireEvent.click(screen.getByText('Gợi ý'));
  type('undergrowth'); fireEvent.click(screen.getByText('Kiểm tra'));
  expect(record).toHaveBeenLastCalledWith(expect.objectContaining({ word_id: 'w2', spell_right: 0, spell_total: 1 }));
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Chạy `npm test`. Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết `spelling.ts` và `Spelling.tsx`**

`spelling.ts`:
- Đáp án là `headword`.
- `normalizeAnswer`: `trim`, viết thường, đổi `’‘` thành `'`, gộp nhiều khoảng trắng thành một.
- `revealed` đếm số chữ cái đã hiện, bắt đầu từ 1 (chữ đầu).
- `revealNext`: hiện thêm 1 chữ và `hintsUsed + 1`. Đã hiện hết thì trả lại state cũ.
- `maskView`: khoảng trắng, `'` và `-` luôn hiện; chữ chưa mở là `_`.
- `letterBank`: các chữ cái của đáp án (viết thường, bỏ khoảng trắng và dấu) cộng `extra` chữ nhiễu ngẫu nhiên a–z, rồi xáo trộn.
- `countsAsRight` = `correct && hintsUsed === 0`. Gõ sai rồi mới đúng vẫn tính đúng, theo spec §10.

`Spelling.tsx`:
- Các từ `active` của bài, xáo bằng `shuffle(…, rng)`.
- Mỗi từ mới:
  - Tự gọi `audio.play(headword, audio_url)`.
  - Gặp `NotAllowedError` → hiện `Chạm "Nghe lại" để phát`.
- Màn hình gồm:
  - `meaning_vi`.
  - Ô trống trong `data-testid="mask"`, mỗi ký tự một `<span>`.
  - Ô nhập có nhãn `Gõ từ bạn nghe`.
  - Bàn phím chữ: chạm một chữ thì nối vào ô nhập.
  - Các nút `Gợi ý`, `Nghe lại`, `Kiểm tra`.
- `Kiểm tra`:
  - Sai → `Chưa đúng, thử lại`, kèm nút `Xem đáp án` (bấm thì hiện đáp án và kết thúc từ này, tính sai).
  - Đúng → `Chính xác!` và nút `Tiếp`.
- Kết thúc một từ: `store.record({...(progress ?? newProgress(id)), spell_total: +1, spell_right: +(countsAsRight ? 1 : 0), updated_at: now()})`.
- Hết bài: `Xong! Đúng {r}/{n} từ`, rồi `store.flush()`.

- [ ] **Step 4: Chạy lại test**

Chạy `npm test`. Kết quả mong đợi: PASS.

- [ ] **Step 5: Commit**

Message: `feat(app): listen-and-spell practice`

### Task 17: Luyện phát âm (Azure, chấm từng âm)

**Files:**
- Create:
  - `app/src/wav.ts`, `recorder.ts`, `phonemes.ts`, `screens/Pronounce.tsx`
  - `app/src/test/fixtures/assess-think.json`: kết quả mẫu của Azure.
    - `RecognitionStatus` `Success`, `DisplayText` `Tink.`
    - `NBest[0].PronunciationAssessment`: `AccuracyScore` 58, `PronScore` 66.
    - Một `Words[0]` là `think`, gồm 4 `Phonemes`; mỗi âm có `PronunciationAssessment.{AccuracyScore, NBestPhonemes[{Phoneme, Score}]}`:

      | Âm | AccuracyScore | NBestPhonemes |
      |---|---|---|
      | θ | 12 | t 92, θ 20 |
      | ɪ | 95 | ɪ 95 |
      | ŋ | 72 | n 60, ŋ 55 |
      | k | 90 | k 90 |
  - `app/src/test/fixtures/assess-nomatch.json`: `{"RecognitionStatus":"NoMatch"}`.
- Modify:
  - `azure.ts`: thêm `assessPronunciation`.
  - `services.ts`: thêm `speech`.
  - `main.tsx`, `app.tsx`: route `speak`.
  - `test/fakes.tsx`: `speech` mặc định ném lỗi.
- Test: `app/src/wav.test.ts`, `phonemes.test.ts`, `screens/Pronounce.test.tsx`

**Interfaces:**
- Consumes: `TokenCache` (Task 13), `WordFront`/`AudioButton` (Task 14), `Store.record` (Task 10), `ApiError` (Task 9).
- Produces:
  - `wav.ts`: `encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer` và `resampleLinear(input: Float32Array, from: number, to: number): Float32Array`.
  - `recorder.ts`:
    - `Recording {wav: ArrayBuffer; blobUrl: string}`.
    - `MicError extends Error {kind: 'blocked' | 'missing' | 'unsupported'}`.
    - `startRecording(maxMs: number): Promise<{stop(): void; result: Promise<Recording>}>`.
  - `phonemes.ts`:
    - `Color = 'good' | 'ok' | 'bad'` và `colorFor(score): Color`.
    - `PhonemeResult {phoneme, score, color, heardAs: string | null, isFinal: boolean}`.
    - `Assessment {overall: number; phonemes: PhonemeResult[]; display: string}`.
    - `NoSpeechError`.
    - `parseAssessment(json): Assessment`.
    - `tipFor(phoneme, heardAs, isFinal): string | null`.
  - `azure.ts`: `assessPronunciation(wav: ArrayBuffer, referenceText: string, tok): Promise<unknown>`, trả về JSON thô.
  - `services.ts`: `SpeechService {record(maxMs): Promise<{stop(): void; result: Promise<Recording>}>; assess(wav, referenceText): Promise<Assessment>}`.

- [ ] **Step 1: Viết test (phải fail)**

```ts
// src/wav.test.ts
import { it, expect } from 'vitest';
import { encodeWav, resampleLinear } from './wav';
it('WAV 16-bit mono: header 44 byte, kẹp biên độ', () => {
  const buf = encodeWav(new Float32Array([1, -1, 0, 2]), 16000);
  const v = new DataView(buf);
  const tag = (o: number) => String.fromCharCode(...new Uint8Array(buf, o, 4));
  expect([tag(0), tag(8), tag(12), tag(36)]).toEqual(['RIFF', 'WAVE', 'fmt ', 'data']);
  expect([buf.byteLength, v.getUint16(22, true), v.getUint32(24, true), v.getUint16(34, true)]).toEqual([52, 1, 16000, 16]);
  expect([0, 1, 2, 3].map((i) => v.getInt16(44 + 2 * i, true))).toEqual([32767, -32768, 0, 32767]);
});
it('resampleLinear 48 kHz → 16 kHz', () => {
  const out = resampleLinear(Float32Array.from({ length: 48 }, (_, i) => i), 48000, 16000);
  expect(out).toHaveLength(16);
  expect(out[1]).toBeCloseTo(3);
});
```

```ts
// src/phonemes.test.ts
import { it, expect } from 'vitest';
import { colorFor, parseAssessment, tipFor, NoSpeechError } from './phonemes';
import think from './test/fixtures/assess-think.json';
import nomatch from './test/fixtures/assess-nomatch.json';

it('màu theo điểm', () => expect([80, 79, 60, 59].map(colorFor)).toEqual(['good', 'ok', 'ok', 'bad']));
it('đọc kết quả khi "think" bị đọc thành "tink"', () => {
  const a = parseAssessment(think);
  expect(a.overall).toBe(58);
  expect(a.phonemes.map((p) => [p.phoneme, p.color, p.heardAs]))
    .toEqual([['θ', 'bad', 't'], ['ɪ', 'good', null], ['ŋ', 'ok', 'n'], ['k', 'good', null]]);
  expect(a.phonemes.map((p) => p.isFinal)).toEqual([false, false, false, true]);
  expect(() => parseAssessment(nomatch)).toThrow(NoSpeechError);
});
it('mẹo tiếng Việt', () => {
  expect(tipFor('θ', 't', false)).toContain('/θ/');
  expect(tipFor('s', null, true)).toContain('cuối');
  expect(tipFor('s', null, false)).toBeNull();
  expect(tipFor('p', 'b', false)).toBeNull();
});
```

```tsx
// src/screens/Pronounce.test.tsx
import { it, expect, vi } from 'vitest';
import { screen, fireEvent, cleanup } from '@testing-library/preact';
import { Pronounce } from './Pronounce';
import { demoServices, renderWith, NOW } from '../test/fakes';
import { createStore } from '../store';
import { memoryKV } from '../kv';
import { createDemoApi, DEMO_RAW } from '../demo';
import { parseAssessment, NoSpeechError } from '../phonemes';
import { MicError } from '../recorder';
import { newProgress } from '../types';
import think from '../test/fixtures/assess-think.json';

const recorder = () => {   // result chỉ xong khi bấm Dừng
  let done!: (r: any) => void;
  const handle = { stop: vi.fn(() => done({ wav: new ArrayBuffer(0), blobUrl: 'blob:x' })), result: new Promise((r) => { done = r; }) };
  return vi.fn(async () => handle);
};
async function setup(over: { record?: any; assess?: () => Promise<any> } = {}) {
  const raw = structuredClone(DEMO_RAW);
  Object.assign(raw.words[0], { headword: 'think', surface: 'think', ipa: '/θɪŋk/' });
  return demoServices({
    store: createStore({ kv: memoryKV(), api: () => createDemoApi(raw), now: () => NOW }),
    speech: { record: over.record ?? recorder(), assess: vi.fn(over.assess ?? (async () => parseAssessment(think))) },
  });
}
const speak = async () => {
  fireEvent.click(screen.getByText('🎤 Chạm để nói'));
  fireEvent.click(await screen.findByText('Dừng'));
};

it('"think" đọc thành "tink": θ đỏ, báo bạn đọc gần /t/, pron_best giữ điểm cao nhất', async () => {
  const s = await setup();
  await s.store.record({ ...newProgress('w1'), pron_best: 70, updated_at: NOW });
  const record = vi.spyOn(s.store, 'record');
  renderWith(<Pronounce lessonId="l_demo" />, s);
  await speak();
  expect(s.speech.record).toHaveBeenCalledWith(5000);
  expect(await screen.findByText('Điểm: 58')).toBeInTheDocument();
  expect(screen.getByText('θ')).toHaveClass('bad');
  expect(screen.getByText('bạn đọc gần /t/')).toBeInTheDocument();
  expect(record).toHaveBeenLastCalledWith(expect.objectContaining({ word_id: 'w1', pron_last: 58, pron_best: 70 }));
});
it('micro bị chặn hoặc không nghe thấy tiếng: báo dễ hiểu, nút thu âm dùng lại được', async () => {
  renderWith(<Pronounce lessonId="l_demo" />, await setup({ record: vi.fn(async () => { throw new MicError('blocked'); }) }));
  fireEvent.click(screen.getByText('🎤 Chạm để nói'));
  expect(await screen.findByText(/cho phép dùng micro/)).toBeInTheDocument();
  expect(screen.getByText('🎤 Chạm để nói')).not.toBeDisabled();
  cleanup();
  renderWith(<Pronounce lessonId="l_demo" />, await setup({ assess: async () => { throw new NoSpeechError(); } }));
  await speak();
  expect(await screen.findByText(/Không nghe thấy/)).toBeInTheDocument();
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Chạy `npm test`. Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết `wav.ts` và `phonemes.ts`**

`encodeWav`: PCM 16-bit mono, header 44 byte. Mẫu được kẹp vào khoảng [−1, 1]; mẫu âm nhân 32768, mẫu dương nhân 32767.

`resampleLinear`: độ dài kết quả là `floor(n · to / from)`, nội suy tuyến tính.

`parseAssessment`:
- `RecognitionStatus` khác `Success` hoặc không có `NBest` → `NoSpeechError`.
- `overall = NBest[0].PronunciationAssessment.AccuracyScore`.
- `phonemes` lấy từ mọi `Words[].Phonemes[]`. Âm cuối cùng có `isFinal = true`.
- `heardAs`: chỉ tính cho âm màu `ok` hoặc `bad`. Lấy âm đầu tiên trong `NBestPhonemes` khác chính âm đó; không có thì `null`.

`tipFor` dùng một bảng mẹo cố định, viết bằng tiếng Việt và có nhắc ký hiệu âm. Các khóa:
- `/s/`, `/t/`, `/k/`, `/d/` khi là âm cuối (`isFinal`). Mẹo nói rõ "âm cuối".
- `/θ/` và `/ð/`.
- `/ʃ/` và `/ʒ/`.
- `/z/`.
- `/æ/` khi `heardAs` là `e`.
- Nguyên âm dài và ngắn: `iː`/`ɪ`, `uː`/`ʊ`.
- `/r/` và `/l/` khi bị đọc lẫn nhau.

Các trường hợp còn lại trả về `null`.

- [ ] **Step 4: Viết `recorder.ts`, `assessPronunciation` và `Pronounce.tsx`** (`recorder` và `assessPronunciation` dùng API trình duyệt, chỉ kiểm tra tay ở Task 19)

`startRecording(maxMs)`:
- Không có `navigator.mediaDevices` → `MicError('unsupported')`.
- `getUserMedia({audio: true})`:
  - Lỗi `NotAllowedError` hoặc `SecurityError` → `MicError('blocked')`.
  - Lỗi `NotFoundError` → `MicError('missing')`.
- Ghi bằng `MediaRecorder` (dùng mimeType mặc định của trình duyệt). Tự dừng sau `maxMs`.
- Khi dừng:
  - Tắt các track.
  - Lấy blob → `decodeAudioData` → kênh 0 → `resampleLinear` về 16000 Hz → `encodeWav`.
  - `blobUrl = URL.createObjectURL(blob gốc)`, dùng cho nút nghe lại.

`assessPronunciation`:
- Cấu hình:
  - `SpeechConfig.fromAuthorizationToken(token, region)`, `speechRecognitionLanguage = 'en-US'`.
  - `AudioConfig.fromWavFileInput(new File([wav], 'rec.wav', {type: 'audio/wav'}))`.
  - `new PronunciationAssessmentConfig(referenceText, PronunciationAssessmentGradingSystem.HundredMark, PronunciationAssessmentGranularity.Phoneme, false)`, rồi đặt `phonemeAlphabet = 'IPA'`, `nbestPhonemeCount = 5`.
  - Tạo `new SpeechRecognizer(...)` và gọi `config.applyTo(recognizer)`.
- `recognizeOnceAsync`:
  - `ResultReason.NoMatch` → `NoSpeechError`.
  - `Canceled` → `Error(CancellationDetails.fromResult(r).errorDetails)`.
  - Ngược lại → `JSON.parse(r.properties.getProperty(PropertyId.SpeechServiceResponse_JsonResult))`.
- Luôn `close()`.

`SpeechService` thật trong `main.tsx`:
- `record = startRecording`.
- `assess = async (wav, text) => parseAssessment(await assessPronunciation(wav, text, await tokens.get()))`.
- Không có `tokens` → `ApiError('NOT_CONFIGURED', …)`.

`Pronounce`:
- Lần lượt các từ `active` của bài. Mỗi từ hiện `headword`, `ipa` và nút `🔊 Mẫu` (`AudioButton`).
- Nút `🎤 Chạm để nói`:
  - Bấm → `speech.record(5000)`. Trong lúc thu, nút đổi thành `Dừng`; bấm `Dừng` → `handle.stop()`.
  - Chờ `handle.result` → hiện `Đang chấm…` → `speech.assess(wav, headword)`.
- Kết quả:
  - `Điểm: {overall}`.
  - Một hàng `<span class="good|ok|bad">` cho từng âm, theo đúng thứ tự Azure trả về.
  - Âm màu `ok`/`bad` có `heardAs` → thêm `<span>bạn đọc gần /x/</span>` và dòng `tipFor` nếu có.
  - Các nút `▶ Giọng bạn` (phát `blobUrl`), `Lại`, `Từ tiếp`.
- Lưu: `store.record({...p, pron_last: overall, pron_best: max(p.pron_best, overall), updated_at: now()})`.
- Lỗi (sau mọi lỗi, nút thu âm quay lại trạng thái bấm được):

  | Lỗi | Thông báo |
  |---|---|
  | `MicError` `blocked` | `Hãy cho phép dùng micro trong cài đặt trình duyệt rồi thử lại.` |
  | `MicError` `missing` | `Không tìm thấy micro.` |
  | `MicError` `unsupported` | `Trình duyệt này không hỗ trợ thu âm.` |
  | `NoSpeechError` | `Không nghe thấy giọng bạn — thử nói to và rõ hơn.` |
  | `ApiError` `NOT_CONFIGURED` | `Chưa cấu hình Azure — xem README.` |
  | `ApiError` `NETWORK` | `Phát âm cần có mạng.` |
  | Lỗi khác | `Không chấm được: {message}` |

- [ ] **Step 5: Chạy lại test**

Chạy `npm test`. Kết quả mong đợi: PASS.

- [ ] **Step 6: Commit**

Message: `feat(app): phoneme-level pronunciation scoring via Azure`

### Task 18: Cài như app (PWA) và deploy GitHub Pages

**Files:**
- Create:
  - `app/scripts/make-icons.mjs`
  - `app/public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png`, `apple-touch-icon.png` (180 px)
  - `.github/workflows/deploy-app.yml`
  - `.claude/launch.json`: chỉ để xem thử trên máy; thêm `.claude/` vào `.gitignore`.
- Modify: `app/vite.config.ts`, `app/index.html`, `app/src/main.tsx`, `app/tsconfig.json`, `.gitignore`

**Interfaces:**
- Consumes: bản build của app từ các Task 9–17.
- Produces: `app/dist/` có `manifest.webmanifest` và `sw.js`; workflow tự deploy khi push lên `main`.

- [ ] **Step 1: Cài plugin và tạo icon**

Chạy `npm install -D vite-plugin-pwa`.

`make-icons.mjs`:
- Ghi PNG không cần thư viện ngoài, dùng `node:zlib` (`deflateSync`, `crc32`).
- Hình: nền `#1f6feb`, ở giữa có một "thẻ" trắng.
- Bản maskable giữ nội dung trong vùng an toàn 80% ở giữa.

Chạy `node scripts/make-icons.mjs`. Kết quả mong đợi: có 4 file PNG.

- [ ] **Step 2: Cấu hình PWA**

`VitePWA`:
- `registerType: 'autoUpdate'`.
- `manifest`:
  - `name: 'Học từ vựng'`, `short_name: 'Học từ'`, `lang: 'vi'`.
  - `start_url` và `scope` đều là `'./'`, `display: 'standalone'`.
  - `theme_color: '#1f6feb'`, `background_color: '#ffffff'`, kèm 3 icon.
- `workbox`:
  - `globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}']`.
  - `maximumFileSizeToCacheInBytes: 5 * 1024 * 1024`, vì Speech SDK nặng.
  - `navigateFallback: 'index.html'`.
  - `runtimeCaching`: `CacheFirst` cho host `api.dictionaryapi.dev` và `ssl.gstatic.com`.
    - `cacheName: 'dict-audio'`, `rangeRequests: true`, `cacheableResponse.statuses: [0, 200]`, `expiration: {maxEntries: 2000}`.
    - Đây là cách làm "cố gắng hết sức": mất mạng mà file không có trong cache thì chuỗi audio của Task 13 dùng giọng trình duyệt.

`main.tsx`: `registerSW({immediate: true})`, import từ `virtual:pwa-register`. Thêm `vite-plugin-pwa/client` vào `types` trong tsconfig.

`index.html`:
- `lang="vi"`.
- `viewport` có `viewport-fit=cover`.
- `theme-color`.
- `apple-touch-icon`.
- `apple-mobile-web-app-capable`.

- [ ] **Step 3: Viết workflow `deploy-app.yml`**

- Chạy khi push lên `main` có thay đổi trong `app/**`, hoặc khi bấm `workflow_dispatch`.
- Quyền: `pages: write`, `id-token: write`.
- Job `build`:
  - `actions/checkout@v4`.
  - `actions/setup-node@v4` với Node 22 và cache npm (`cache-dependency-path: app/package-lock.json`).
  - Trong thư mục `app`: `npm ci`, `npm test`, `npm run build`.
  - `actions/configure-pages@v5`, rồi `actions/upload-pages-artifact@v3` với `path: app/dist`.
- Job `deploy`: `actions/deploy-pages@v4`, `environment: github-pages`.

- [ ] **Step 4: Build và kiểm tra kết quả**

```bash
cd app && npm test && npm run build && test -f dist/sw.js && grep -q 'Học từ vựng' dist/manifest.webmanifest && echo OK
```

Kết quả mong đợi: dòng cuối in ra `OK`.

- [ ] **Step 5: Xem thử bản build trong trình duyệt tích hợp**

Tạo `.claude/launch.json` với một cấu hình:
- `name: "app-preview"`, `runtimeExecutable: "npm"`, `port: 4173`.
- `runtimeArgs: ["--prefix","app","run","preview","--","--port","4173","--strictPort"]`.

Mở bằng `preview_start`, rồi kiểm tra:
1. Vào Cài đặt, nhập `demo`, bấm `Lưu`.
2. Trang chủ hiện bài `The Road Not Taken (Robert Frost)` với `0/6`.
3. Mở Flashcard: lật được thẻ.
4. Mở Nối từ: chơi được.
5. `navigator.serviceWorker.getRegistration()` trả về một registration.
6. Console không có lỗi.

- [ ] **Step 6: Commit**

Message: `feat(app): installable PWA and GitHub Pages deploy`

### Task 19: README, quét khóa bí mật, kiểm tra toàn bộ

**Files:**
- Create: `README.md`

**Interfaces:**
- Consumes: mọi lệnh và file đã có. README nêu đúng tên lệnh, tên khóa trong `.env` và tên Script Property.
- Produces: README tiếng Việt; danh sách kiểm tra đầu-cuối để bạn chạy với dịch vụ thật.

- [ ] **Step 1: Viết `README.md` bằng tiếng Việt**

Giới thiệu ngắn 3 phần của hệ thống.

**Cài đặt một lần** (6 bước theo spec §12; mỗi bước ghi đường dẫn menu chính xác):
1. Lấy khóa Gemini ở Google AI Studio.
2. Tạo tài nguyên Azure Speech:
   - Chọn gói **F0**, region Southeast Asia. Chép key và region.
   - Ghi chú: sau 30 ngày dùng thử phải chuyển tài khoản sang pay-as-you-go thì mới dùng tiếp được; chỉ tạo tài nguyên F0.
3. Cài Apps Script:
   - Mở Google Sheet → Extensions → Apps Script.
   - Dán nội dung `apps-script/Code.js` vào file `Code.gs`.
   - Chạy `setup()`, cấp quyền, rồi chép `APP_SECRET` trong Execution log.
   - Vào Project Settings → Script Properties, thêm `AZURE_KEY` và `AZURE_REGION`.
   - Deploy → New deployment → Web app, chọn Execute as **Me**, Who has access **Anyone**, rồi chép URL `/exec`.
   - Sau này sửa code thì vào Manage deployments → Edit → New version; URL giữ nguyên.
4. Cài phần Python:
   - Cần Python ≥ 3.11. Tạo venv và chạy `pip install -r desktop/requirements.txt`.
   - Chép `.env.example` thành `.env` rồi điền.
   - Chạy `python -m lesson_maker models` để chọn tên model, sau đó `python -m lesson_maker check`.
5. Đưa app lên GitHub Pages:
   - Settings → Pages → Source: GitHub Actions, rồi push code.
   - Mở link trên điện thoại, nhập URL và secret, bấm "Thử kết nối".
   - Thêm ra màn hình chính: iPhone dùng Safari → Chia sẻ → Thêm vào MH chính; Android dùng Chrome → menu → Cài đặt ứng dụng.
6. Sau lần chấm phát âm đầu tiên: vào Azure Portal → tài nguyên Speech → Monitoring → Metrics, kiểm tra lượt dùng có được tính vào 5 giờ miễn phí.

**Dùng hằng ngày:** các lệnh `serve`, `create` (kể cả nhiều file một lúc), `--dry-run`, `push`.

**Lỗi thường gặp:**
- Gemini 429 hoặc 404 → chạy lệnh `models`.
- Apps Script trả HTML → URL phải kết thúc bằng `/exec`, quyền truy cập phải là Anyone, và cần deploy New version.
- iPhone không thu âm được → cho phép micro cho Safari.
- "Không còn từ mới".

**Nguồn dữ liệu:** Wiktionary (CC BY-SA 3.0) qua dictionaryapi.dev.

Về "có hình" trong spec §12: không chụp được màn hình tài khoản Google/Azure của bạn, nên README ghi đường dẫn menu chính xác thay cho ảnh.

- [ ] **Step 2: Quét khóa bí mật** (tiêu chí hoàn thành số 5)

```bash
git grep -nIE 'AIza[0-9A-Za-z_-]{30,}|[0-9a-f]{32}|APP_SECRET=[^[:space:]]+' -- . ':!app/package-lock.json'; echo "exit=$?"
git check-ignore -v desktop/.env
```

Kết quả mong đợi:
- Lệnh `git grep` không in dòng nào và in `exit=1`.
- Lệnh `git check-ignore` in ra quy tắc `.gitignore` có chứa `desktop/.env`.

- [ ] **Step 3: Chạy toàn bộ test và build**

```bash
node --test apps-script/tests/code.test.js
cd desktop && .venv/Scripts/python -m pytest -q && cd ../app && npm test && npm run build
```

Kết quả mong đợi: mọi test PASS, build thành công.

- [ ] **Step 4: Commit**

Message: `docs: Vietnamese README with one-time setup`

- [ ] **Step 5: Danh sách kiểm tra đầu-cuối**

Bạn chạy với khóa thật; mình hướng dẫn từng bước và đọc kết quả.

- [ ] `python -m lesson_maker check` in `Apps Script: OK`, `Sheet: …`, `Azure: OK (…)`.
- [ ] `create --dry-run` một đoạn ngắn → file JSON trong `desktop/output/` có đủ các cột (tốn 1 lượt Gemini).
- [ ] **Tiêu chí 1:** `serve`, dán một bài hát khoảng 300 từ.
  - Trong 2 phút có bài 10–15 từ.
  - Mở app trên điện thoại thấy bài. Mỗi từ có IPA, audio phát được, định nghĩa, ví dụ, câu gốc, nghĩa tiếng Việt.
- [ ] **Tiêu chí 2:** học flashcard trên điện thoại, rồi mở app trên máy tính → tiến độ đã đồng bộ.
- [ ] **Tiêu chí 3:** bật chế độ máy bay → Nối từ và Nghe-viết vẫn chạy.
- [ ] **Tiêu chí 4:** cố ý đọc "think" thành "tink" → /θ/ tô đỏ, app báo "bạn đọc gần /t/".
- [ ] **Review Focus 2:** văn bản có dòng `- Chorus -` và `1/2` → hiện nguyên văn trên Sheet và trong app.
- [ ] Azure Metrics (spec §12 bước 6): lượt chấm phát âm được tính vào gói miễn phí.
