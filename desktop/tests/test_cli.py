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

def test_push_missing_file_is_error_not_traceback(tmp_path, capsys):
    assert cli.main(["push", str(tmp_path / "nope.json")], load=lambda **k: settings(), backend_cls=FakeBackend) == 1
    assert "nope.json" in capsys.readouterr().out

def test_push_bad_json_is_error(tmp_path, capsys):
    p = tmp_path / "bad.json"; p.write_text("{oops", encoding="utf-8")
    assert cli.main(["push", str(p)], load=lambda **k: settings(), backend_cls=FakeBackend) == 1
    assert "bad.json" in capsys.readouterr().out

def test_models_extraction_error(capsys):
    from lesson_maker.gemini import ExtractionError
    def boom(key): raise ExtractionError("mạng lỗi")
    assert cli.main(["models"], load=lambda **k: settings(), models_fn=boom) == 1
    assert "mạng lỗi" in capsys.readouterr().out
