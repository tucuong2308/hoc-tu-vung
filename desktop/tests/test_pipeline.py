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

def test_existing_keys_includes_known_and_normalizes():
    snap = {"words": [{"headword": "Don’t", "pos": "phrase", "status": "known"}, {"headword": "run", "pos": "verb"}]}
    assert P.existing_keys(snap) == {("don't", "phrase"), ("run", "verb")}

def test_dry_run_adds_keys_to_existing(tmp_path):
    existing = set()
    run(tmp_path, backend=None, dry_run=True, existing=existing)
    assert ("a", "noun") in existing
