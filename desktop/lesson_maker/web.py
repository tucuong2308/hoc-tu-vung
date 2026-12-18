"""Trang web nội bộ để dán văn bản và tạo bài học (chỉ bind 127.0.0.1)."""
from __future__ import annotations

import threading
import uuid
import webbrowser
from typing import Callable

from flask import Flask, jsonify, render_template, request

from lesson_maker import pipeline
from lesson_maker.backend import Backend, BackendError
from lesson_maker.config import LEVELS, ConfigError, Settings
from lesson_maker.gemini import ExtractionError, QuotaExhausted
from lesson_maker.pipeline import PipelineError, existing_keys

KNOWN_ERRORS = (PipelineError, ExtractionError, QuotaExhausted, BackendError, ConfigError)


def _parse_max_words(raw, default: int) -> int | None:
    if raw is None or (isinstance(raw, str) and not raw.strip()):
        return default
    if isinstance(raw, bool):
        return None
    try:
        value = int(raw)
    except (TypeError, ValueError):
        return None
    return value if 1 <= value <= 50 else None


def create_app(settings: Settings, *, backend_factory: Callable[[], Backend],
               make_lesson_fn=pipeline.make_lesson, run_async: bool = True) -> Flask:
    app = Flask(__name__)
    jobs: dict[str, dict] = {}
    lock = threading.Lock()

    def run_job(job_id: str, text: str, title, level: str, max_words: int) -> None:
        def on_step(step: str) -> None:
            with lock:
                jobs[job_id]["step"] = step

        try:
            existing = existing_keys(backend_factory().get_all())
            res = make_lesson_fn(text, settings=settings, backend=backend_factory(),
                                 existing=existing, title=title, level=level,
                                 max_words=max_words, on_step=on_step)
            result = {"title": res.lesson.get("title", ""), "word_count": len(res.words),
                      "words": [{"headword": w["headword"], "meaning_vi": w["meaning_vi"]}
                                for w in res.words],
                      "json_path": str(res.json_path), "pushed": res.pushed}
            update = {"status": "done", "result": result}
        except Exception as e:  # noqa: BLE001 - mọi lỗi đều phải báo lại cho người dùng
            msg = str(e) if isinstance(e, KNOWN_ERRORS) else f"Lỗi không mong đợi: {e}"
            update = {"status": "error", "error": msg}
        with lock:
            jobs[job_id].update(update)

    @app.get("/")
    def index():
        return render_template("index.html", levels=LEVELS, default_level=settings.level,
                               default_max_words=settings.max_words)

    @app.post("/api/lessons")
    def create_lesson():
        body = request.get_json(silent=True)
        if not isinstance(body, dict):
            return jsonify(error="Yêu cầu không hợp lệ."), 400
        text = body.get("text")
        if not isinstance(text, str) or not text.strip():
            return jsonify(error="Bạn chưa dán văn bản."), 400
        title = body.get("title")
        title = title.strip() if isinstance(title, str) else ""
        level = body.get("level")
        if level is None or (isinstance(level, str) and not level.strip()):
            level = settings.level
        if level not in LEVELS:
            return jsonify(error=f"Trình độ phải là một trong: {', '.join(LEVELS)}."), 400
        max_words = _parse_max_words(body.get("max_words"), settings.max_words)
        if max_words is None:
            return jsonify(error="Số từ tối đa phải là số nguyên từ 1 đến 50."), 400
        with lock:
            if any(j["status"] == "running" for j in jobs.values()):
                return jsonify(error="Đang tạo một bài khác, đợi xong đã."), 409
            job_id = uuid.uuid4().hex
            jobs[job_id] = {"status": "running", "step": "", "result": None, "error": None}
        args = (job_id, text, title or None, level, max_words)
        if run_async:
            threading.Thread(target=run_job, args=args, daemon=True).start()
        else:
            run_job(*args)
        return jsonify(job_id=job_id), 202

    @app.get("/api/jobs/<job_id>")
    def get_job(job_id: str):
        with lock:
            job = jobs.get(job_id)
            snapshot = dict(job) if job else None
        if snapshot is None:
            return jsonify(error="Không tìm thấy tác vụ."), 404
        return jsonify(snapshot)

    return app


def serve(settings: Settings, port: int = 8765, open_browser: bool = True) -> None:
    app = create_app(settings, backend_factory=lambda: Backend(settings.apps_script_url,
                                                               settings.app_secret))
    print(f"Mở http://localhost:{port} — Ctrl+C để dừng")
    if open_browser:
        threading.Timer(1.0, webbrowser.open, args=(f"http://localhost:{port}",)).start()
    app.run(host="127.0.0.1", port=port)
