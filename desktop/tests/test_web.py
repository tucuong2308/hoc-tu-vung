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
