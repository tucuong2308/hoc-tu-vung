"""Dòng lệnh: create / push / check / models / serve."""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from lesson_maker import backend, config, gemini, pipeline

STEP_LABELS = {"gemini": "Đang gọi Gemini…", "dictionary": "Đang tra từ điển…",
               "save": "Đang lưu…", "push": "Đang đẩy lên Sheet…"}


def _build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="lesson_maker",
                                description="Tạo bài học từ vựng tiếng Anh từ bài hát hoặc đoạn văn.")
    sub = p.add_subparsers(dest="command", required=True)

    c = sub.add_parser("create", help="Tạo bài học từ file văn bản")
    c.add_argument("files", nargs="+", metavar="FILE")
    c.add_argument("--title")
    c.add_argument("--level", choices=config.LEVELS)
    c.add_argument("--max-words", type=int, dest="max_words")
    c.add_argument("--dry-run", action="store_true", dest="dry_run",
                   help="Chỉ tạo file JSON, không đẩy lên Sheet")

    pu = sub.add_parser("push", help="Đẩy file JSON đã tạo lên Sheet")
    pu.add_argument("file", metavar="FILE")

    sub.add_parser("check", help="Kiểm tra kết nối Apps Script và Azure")
    sub.add_parser("models", help="Liệt kê model Gemini dùng được")

    s = sub.add_parser("serve", help="Mở trang web nội bộ")
    s.add_argument("--port", type=int, default=8765)
    s.add_argument("--no-browser", action="store_true", dest="no_browser")
    return p


def _create(args, load, make, backend_cls) -> int:
    if args.title and len(args.files) > 1:
        print("--title chỉ dùng khi tạo một bài (một file).", file=sys.stderr)
        return 1
    settings = load(need_gemini=True, need_backend=not args.dry_run)
    be = None
    if settings.apps_script_url:
        be = backend_cls(settings.apps_script_url, settings.app_secret)
        existing = pipeline.existing_keys(be.get_all())
    else:
        existing = set()
        print("Chưa cấu hình Apps Script: bỏ qua bước lọc từ đã có.")
    use_backend = None if args.dry_run else be

    def on_step(step: str) -> None:
        print("  " + STEP_LABELS.get(step, step))

    failed = False
    for i, name in enumerate(args.files):
        print(f"▶ {name}")
        try:
            text = Path(name).read_text(encoding="utf-8-sig")
            res = make(text, settings=settings, backend=use_backend, existing=existing,
                       title=args.title, level=args.level, max_words=args.max_words,
                       dry_run=args.dry_run, on_step=on_step)
        except gemini.QuotaExhausted as e:
            print(f"✗ {e}")
            rest = args.files[i + 1:]
            print("Chưa xử lý: " + (", ".join([name, *rest])))
            return 2
        except (pipeline.PipelineError, gemini.ExtractionError, OSError, ValueError) as e:
            print(f"✗ {name}: {e}")
            failed = True
            continue
        print(f"✓ {res.lesson.get('title', '')}: {len(res.words)} từ")
        for w in res.words:
            print(f"  • {w.get('headword', '')} — {w.get('meaning_vi', '')}")
        print(f"  JSON: {res.json_path}")
    return 1 if failed else 0


def _push(args, load, backend_cls) -> int:
    settings = load(need_gemini=False)
    be = backend_cls(settings.apps_script_url, settings.app_secret)
    try:
        added = pipeline.push_json(Path(args.file), be)
    except (OSError, ValueError, KeyError) as e:
        print(f"✗ Không đọc được file {args.file}: {e}")
        return 1
    print("Đã đẩy lên Sheet" if added else "Bài này đã có trên Sheet (bỏ qua)")
    return 0


def _check(load, backend_cls) -> int:
    settings = load(need_gemini=False)
    be = backend_cls(settings.apps_script_url, settings.app_secret)
    ok = True
    try:
        be.ping()
        print("Apps Script: OK")
    except backend.BackendError as e:
        print(f"Apps Script: lỗi — {e}")
        ok = False
    try:
        data = be.get_all()
        print(f"Sheet: {len(data.get('lessons', []))} bài, {len(data.get('words', []))} từ")
    except backend.BackendError as e:
        print(f"Sheet: lỗi — {e}")
        ok = False
    try:
        tok = be.azure_token()
        print(f"Azure: OK ({tok.get('region', '')})")
    except backend.BackendError as e:
        print(f"Azure: lỗi — {e}")
        ok = False
    return 0 if ok else 1


def _models(load, models_fn) -> int:
    settings = load(need_backend=False)
    try:
        names = models_fn(settings.gemini_api_key)
    except gemini.ExtractionError as e:
        print(f"✗ {e}")
        return 1
    for n in names:
        print(n)
    return 0


def _serve(args, load, serve_fn) -> int:
    settings = load()
    if serve_fn is None:
        from lesson_maker import web
        serve_fn = web.serve
    serve_fn(settings, args.port, not args.no_browser)
    return 0


def main(argv: list[str] | None = None, *, load=config.load_settings, make=pipeline.make_lesson,
         backend_cls=backend.Backend, models_fn=gemini.list_models, serve_fn=None) -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass
    args = _build_parser().parse_args(argv)
    try:
        if args.command == "create":
            return _create(args, load, make, backend_cls)
        if args.command == "push":
            return _push(args, load, backend_cls)
        if args.command == "check":
            return _check(load, backend_cls)
        if args.command == "models":
            return _models(load, models_fn)
        return _serve(args, load, serve_fn)
    except (config.ConfigError, backend.BackendError) as e:
        print(f"✗ {e}")
        return 1
