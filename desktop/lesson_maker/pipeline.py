"""Lesson pipeline: text -> difficult words -> dictionary -> JSON backup -> Google Sheet."""
from __future__ import annotations

import json
import math
import re
import secrets
import time
import unicodedata
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

from . import dictionary, gemini
from .backend import BackendError
from .config import Settings
from .models import CEFR_RANK, LESSON_HEADERS, WORD_HEADERS, DictInfo, ExtractedItem

OVERSAMPLE = 1.5
SOURCE_TEXT_LIMIT = 45_000

NO_NEW_WORDS = ("Không còn từ mới nào trong văn bản này "
                "(các từ khó đều đã có trong Sheet hoặc đã đánh dấu đã biết).")


class PipelineError(Exception):
    pass


@dataclass
class LessonResult:
    lesson: dict
    words: list[dict]
    json_path: Path
    pushed: bool


def item_key(headword: str, pos: str) -> tuple[str, str]:
    return headword.strip().lower().replace("’", "'"), pos.strip().lower()


def existing_keys(snapshot: dict) -> set[tuple[str, str]]:
    return {item_key(str(w.get("headword", "")), str(w.get("pos", "")))
            for w in snapshot.get("words", [])}


def select_items(items, existing: set, max_words: int) -> list[ExtractedItem]:
    seen = set(existing)
    fresh: list[ExtractedItem] = []
    for it in items:
        key = item_key(it.headword, it.pos)
        if key in seen:
            continue
        seen.add(key)
        fresh.append(it)
    if len(fresh) > max_words:
        ranked = sorted(range(len(fresh)), key=lambda i: -CEFR_RANK.get(fresh[i].cefr, 0))
        keep = sorted(ranked[:max_words])
        fresh = [fresh[i] for i in keep]
    return fresh


def _default_id(prefix: str) -> str:
    return f"{prefix}_{secrets.token_hex(4)}"


def build_rows(*, title, text, level, items, infos, now: datetime,
               new_id: Callable[[str], str] = _default_id) -> tuple[dict, list[dict]]:
    created = now.isoformat(timespec="seconds")
    lesson_id = new_id("l")
    lesson = {
        "lesson_id": lesson_id, "title": title, "source_text": text[:SOURCE_TEXT_LIMIT],
        "level": level, "word_count": len(items), "created_at": created,
    }
    words = []
    for it, info in zip(items, infos):
        values = {
            "word_id": new_id("w"), "lesson_id": lesson_id,
            "headword": it.headword, "surface": it.surface, "pos": it.pos,
            "ipa": (info.ipa if info else "") or it.ipa,
            "audio_url": (info.audio_url if info else "") or "",
            "definition_en": it.definition_en, "example_en": it.example_en,
            "context_line": it.context_line, "meaning_vi": it.meaning_vi,
            "synonyms": json.dumps(list(it.synonyms), ensure_ascii=False),
            "dict_definitions": json.dumps(
                {"definitions": list(info.definitions) if info else [],
                 "example": info.example if info else None}, ensure_ascii=False),
            "cefr": it.cefr, "status": "active", "created_at": created,
        }
        words.append({h: values[h] for h in WORD_HEADERS})
    return {h: lesson[h] for h in LESSON_HEADERS}, words


def _slug(title: str) -> str:
    folded = unicodedata.normalize("NFKD", title.lower())
    folded = "".join(c for c in folded if not unicodedata.combining(c)).replace("đ", "d")
    slug = re.sub(r"[^a-z0-9]+", "-", folded).strip("-")[:40].strip("-")
    return slug or "bai-hoc"


def save_json(lesson: dict, words: list[dict], output_dir: Path, now: datetime) -> Path:
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    path = output_dir / f"{now:%Y%m%d-%H%M%S}-{_slug(str(lesson.get('title', '')))}.json"
    path.write_text(json.dumps({"lesson": lesson, "words": words}, ensure_ascii=False, indent=2),
                    encoding="utf-8")
    return path


def make_lesson(text: str, *, settings: Settings, backend, existing: set, title=None, level=None,
                max_words=None, dry_run=False, extract_fn=gemini.extract,
                lookup_fn=dictionary.lookup, sleep=time.sleep,
                now_fn=lambda: datetime.now().astimezone(),
                on_step: Callable[[str], None] = lambda s: None,
                new_id: Callable[[str], str] = _default_id) -> LessonResult:
    if not text or not text.strip():
        raise PipelineError("Văn bản trống.")
    level = level or settings.level
    max_words = max_words or settings.max_words
    on_step("gemini")
    extraction = extract_fn(text, level=level, max_items=math.ceil(max_words * OVERSAMPLE),
                            models=settings.gemini_models, api_key=settings.gemini_api_key)
    items = select_items(extraction.items, existing, max_words)
    if not items:
        raise PipelineError(NO_NEW_WORDS)
    on_step("dictionary")
    infos: list[DictInfo | None] = []
    for n, it in enumerate(items):
        if n:
            sleep(0.2)
        infos.append(lookup_fn(it.headword, it.pos))
    now = now_fn()
    title = title or extraction.title or f"Bài học {now:%Y-%m-%d}"
    on_step("saving")
    lesson, words = build_rows(title=title, text=text, level=level, items=items, infos=infos,
                               now=now, new_id=new_id)
    path = save_json(lesson, words, settings.output_dir, now)
    pushed = False
    if not dry_run:
        try:
            backend.add_lesson(lesson, words)
        except BackendError as e:
            raise PipelineError(
                f"Không lưu được lên Google Sheet ({e}). Bản JSON đã lưu ở {path} — "
                f"đẩy lại bằng: python -m lesson_maker push \"{path}\"") from e
        pushed = True
    existing.update(item_key(it.headword, it.pos) for it in items)
    on_step("done")
    return LessonResult(lesson, words, path, pushed)


def push_json(path: Path, backend) -> bool:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    return backend.add_lesson(data["lesson"], data["words"])
