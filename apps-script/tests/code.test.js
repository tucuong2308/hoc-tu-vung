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

const fakeSpreadsheet = (tab, maxRows, lastRow) => {
  const log = { insert: [], formats: [], values: [] };
  const sheet = {
    getMaxRows: () => maxRows, getLastRow: () => lastRow, getMaxColumns: () => 20,
    insertRowsAfter: (after, n) => { log.insert.push([after, n]); maxRows += n; },
    getRange: (r, c, nr, nc) => ({
      setNumberFormat: (f) => { log.formats.push({ r, c, nr, nc, f }); },
      setValues: (v) => { log.values.push({ r, c, nr, nc, v, maxRows }); },
      clearContent: () => {},
    }),
  };
  return { log, ss: { getSheetByName: (n) => (n === tab ? sheet : null) } };
};
test('createSheetStore.append: tăng số dòng khi vượt getMaxRows và đặt định dạng văn bản cho cột chữ', () => {
  const { log, ss } = fakeSpreadsheet('Lessons', 2, 2);
  C.createSheetStore(ss).append('Lessons', [{ lesson_id: 'l1', word_count: 3, created_at: '2026-12-18' }]);
  assert.deepEqual(log.insert, [[2, 1]]);
  const cols = log.formats.filter((f) => f.f === '@').map((f) => f.c).sort((a, b) => a - b);
  assert.deepEqual(cols, [1, 2, 3, 4, 6]); // cột 5 (word_count) là cột số
  assert.ok(log.formats.every((f) => f.r === 3 && f.nr === 1));
  assert.equal(log.values.length, 1);
  assert.equal(log.values[0].r, 3);
  assert.ok(log.values[0].maxRows >= 3); // đã tăng dòng trước khi ghi
});
