"""Tiêu đề các tab và kiểu dữ liệu dùng chung."""
from __future__ import annotations

from dataclasses import dataclass

LESSON_HEADERS = ("lesson_id", "title", "source_text", "level", "word_count", "created_at")
WORD_HEADERS = (
    "word_id", "lesson_id", "headword", "surface", "pos", "ipa", "audio_url", "definition_en",
    "example_en", "context_line", "meaning_vi", "synonyms", "dict_definitions", "cefr", "status",
    "created_at",
)
PROGRESS_HEADERS = (
    "word_id", "box", "due", "reviews", "lapses", "last_review", "pron_best", "pron_last",
    "spell_right", "spell_total", "updated_at",
)

POS_VALUES = (
    "noun", "verb", "adjective", "adverb", "pronoun", "preposition", "conjunction",
    "determiner", "phrasal verb", "idiom", "phrase",
)
CEFR_RANK = {"A1": 1, "A2": 2, "B1": 3, "B2": 4, "C1": 5, "C2": 6}


@dataclass(frozen=True)
class ExtractedItem:
    headword: str
    surface: str
    pos: str
    context_line: str
    definition_en: str
    meaning_vi: str
    example_en: str
    synonyms: tuple[str, ...]
    ipa: str
    cefr: str


@dataclass(frozen=True)
class Extraction:
    title: str
    items: tuple[ExtractedItem, ...]


@dataclass(frozen=True)
class DictInfo:
    ipa: str | None
    audio_url: str | None
    definitions: tuple[str, ...]
    example: str | None
