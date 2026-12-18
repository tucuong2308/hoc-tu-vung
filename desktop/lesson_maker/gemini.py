"""Một lượt gọi Gemini để trích các từ khó từ văn bản."""
from __future__ import annotations

import json
from collections.abc import Sequence

import requests

from .models import POS_VALUES, ExtractedItem, Extraction

API_BASE = "https://generativelanguage.googleapis.com/v1beta"
CEFR_LEVELS = ("A1", "A2", "B1", "B2", "C1", "C2")
_ITEM_FIELDS = ("headword", "surface", "pos", "context_line", "definition_en", "meaning_vi",
                "example_en", "synonyms", "ipa", "cefr")

RESPONSE_SCHEMA: dict = {
    "type": "object",
    "properties": {
        "title": {"type": "string"},
        "items": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "headword": {"type": "string"},
                    "surface": {"type": "string"},
                    "pos": {"type": "string", "enum": list(POS_VALUES)},
                    "context_line": {"type": "string"},
                    "definition_en": {"type": "string"},
                    "meaning_vi": {"type": "string"},
                    "example_en": {"type": "string"},
                    "synonyms": {"type": "array", "items": {"type": "string"}},
                    "ipa": {"type": "string"},
                    "cefr": {"type": "string", "enum": list(CEFR_LEVELS)},
                },
                "required": list(_ITEM_FIELDS),
            },
        },
    },
    "required": ["title", "items"],
}


class ExtractionError(Exception):
    pass


class InvalidJSON(ExtractionError):
    pass


class QuotaExhausted(Exception):
    pass


def build_prompt(text: str, level: str, max_items: int) -> str:
    return f"""You are helping an English learner at CEFR level {level} study vocabulary from the text below.

Pick exactly {max_items} items that are difficult for a {level} learner. Include single words, phrasal verbs and idioms.
Skip proper nouns, interjections and contractions or slang spellings (for example "gonna").

For each item:
- headword: the base (dictionary) form.
- surface: the exact form as it appears in the text.
- pos: the part of speech, one of the allowed values.
- context_line: the line or sentence of the text where it appears.
- definition_en: a definition in easy words that matches the meaning in this text.
- meaning_vi: the Vietnamese meaning that also matches the meaning in this text.
- example_en: a NEW example sentence; do not copy one from the text.
- synonyms: 1 to 3 words with the same meaning, preferring easier words.
- ipa: IPA transcription in American English.
- cefr: the CEFR level of the item (A1 to C2).
Also give a short title for the text in "title".

The text is between the two markers below.
=====TEXT START=====
{text}
=====TEXT END====="""


def _clean_item(raw: dict) -> ExtractedItem | None:
    headword = str(raw["headword"]).strip()
    if not headword:
        return None
    synonyms: list[str] = []
    for s in raw["synonyms"]:
        s = str(s).strip()
        if s and s.lower() != headword.lower() and s not in synonyms:
            synonyms.append(s)
    cefr = str(raw["cefr"]).strip().upper()
    return ExtractedItem(
        headword=headword,
        surface=str(raw["surface"]).strip(),
        pos=str(raw["pos"]).strip().lower(),
        context_line=str(raw["context_line"]).strip(),
        definition_en=str(raw["definition_en"]).strip(),
        meaning_vi=str(raw["meaning_vi"]).strip(),
        example_en=str(raw["example_en"]).strip(),
        synonyms=tuple(synonyms[:3]),
        ipa=str(raw["ipa"]).strip(),
        cefr=cefr if cefr in CEFR_LEVELS else "",
    )


def parse_extraction(payload: dict) -> Extraction:
    reason = (payload.get("promptFeedback") or {}).get("blockReason")
    if reason:
        raise ExtractionError(f"Gemini từ chối xử lý văn bản (lý do: {reason})")
    try:
        text = payload["candidates"][0]["content"]["parts"][0]["text"]
        data = json.loads(text)
        title = str(data["title"]).strip()
        items = tuple(i for i in map(_clean_item, data["items"]) if i is not None)
    except (KeyError, IndexError, TypeError, ValueError, AttributeError) as e:
        raise InvalidJSON(f"Gemini trả dữ liệu không đọc được: {e!r}") from e
    return Extraction(title=title, items=items)


def _error_message(resp: requests.Response) -> str:
    try:
        return str(resp.json()["error"]["message"])
    except (ValueError, KeyError, TypeError):
        return resp.reason or ""


def extract(text: str, *, level: str, max_items: int, models: Sequence[str], api_key: str,
            session: requests.Session | None = None) -> Extraction:
    http = session or requests.Session()
    body = {
        "contents": [{"role": "user", "parts": [{"text": build_prompt(text, level, max_items)}]}],
        "generationConfig": {"responseMimeType": "application/json",
                             "responseJsonSchema": RESPONSE_SCHEMA, "temperature": 0.3},
    }
    for model in models:
        for attempt in range(2):
            try:
                resp = http.post(f"{API_BASE}/models/{model}:generateContent", json=body,
                                 headers={"x-goog-api-key": api_key}, timeout=120)
            except requests.RequestException as e:
                raise ExtractionError(f"Không kết nối được Gemini: {e}") from e
            if resp.status_code == 429:
                break
            if resp.status_code == 404:
                raise ExtractionError(f'Model "{model}" không tồn tại hoặc không dùng được. '
                                      "Xem danh sách: python -m lesson_maker models")
            if resp.status_code != 200:
                raise ExtractionError(f"Gemini lỗi HTTP {resp.status_code}: {_error_message(resp)}")
            try:
                return parse_extraction(resp.json())
            except InvalidJSON:
                if attempt == 1:
                    raise ExtractionError("Gemini trả dữ liệu sai định dạng hai lần liền") from None
            except ValueError as e:  # body is not JSON at all
                if attempt == 1:
                    raise ExtractionError("Gemini trả dữ liệu sai định dạng hai lần liền") from e
    raise QuotaExhausted(f"Hết lượt Gemini miễn phí hôm nay (đã thử: {', '.join(models)}). "
                         "Thử lại sau hoặc thêm model khác vào GEMINI_MODELS.")


def list_models(api_key: str, *, session: requests.Session | None = None) -> list[str]:
    http = session or requests.Session()
    names: list[str] = []
    token = None
    while True:
        params = {"pageSize": 1000}
        if token:
            params["pageToken"] = token
        try:
            resp = http.get(f"{API_BASE}/models", params=params,
                            headers={"x-goog-api-key": api_key}, timeout=60)
        except requests.RequestException as e:
            raise ExtractionError(f"Không kết nối được Gemini: {e}") from e
        if resp.status_code != 200:
            raise ExtractionError(f"Gemini lỗi HTTP {resp.status_code}: {_error_message(resp)}")
        data = resp.json()
        for m in data.get("models", []):
            if "generateContent" in m.get("supportedGenerationMethods", []):
                names.append(m["name"].removeprefix("models/"))
        token = data.get("nextPageToken")
        if not token:
            return names
