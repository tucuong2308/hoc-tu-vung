"""Tra từ điển miễn phí (dictionaryapi.dev, dữ liệu Wiktionary) cho thẻ mặt trước."""
from __future__ import annotations

import time
import urllib.parse

import requests

from .models import DictInfo

API = "https://api.dictionaryapi.dev/api/v2/entries/en/"
POS_MATCH = {
    "phrasal verb": {"verb"},
    "idiom": {"idiom", "phrase", "proverb"},
    "phrase": {"idiom", "phrase", "proverb"},
}
MAX_DEFINITIONS = 3


def _https(url: str) -> str:
    return "https:" + url if url.startswith("//") else url


def pick_dict_info(entries: list[dict], pos: str) -> DictInfo:
    phonetics = [p for e in entries for p in e.get("phonetics") or []]
    meanings = [m for e in entries for m in e.get("meanings") or []]

    with_audio = [p for p in phonetics if p.get("audio")]
    us = next((p for p in with_audio if p["audio"].endswith("-us.mp3")), None)
    chosen = us or (with_audio[0] if with_audio else None)
    audio_url = _https(chosen["audio"]) if chosen else None

    ipa = None
    if us and us.get("text"):
        ipa = us["text"]
    elif entries and entries[0].get("phonetic"):
        ipa = entries[0]["phonetic"]
    else:
        ipa = next((p["text"] for p in phonetics if p.get("text")), None)

    wanted = POS_MATCH.get(pos, {pos})
    matched = [d for m in meanings if m.get("partOfSpeech") in wanted
               for d in m.get("definitions") or []]
    definitions = tuple(d["definition"] for d in matched[:MAX_DEFINITIONS])
    example = next((d["example"] for d in matched if d.get("example")), None)
    return DictInfo(ipa, audio_url, definitions, example)


def _fetch(session, url: str):
    """Trả (found, entries): entries None nghĩa là lỗi tạm thời, found False nghĩa là 404."""
    try:
        resp = session.get(url, timeout=15)
        if resp.status_code == 404:
            return False, None
        if resp.status_code != 200:
            return True, None
        data = resp.json()
    except (requests.RequestException, ValueError):
        return True, None
    return True, data if isinstance(data, list) else None


def lookup(word: str, pos: str, *, session=None, sleep=time.sleep) -> DictInfo | None:
    session = session or requests
    url = API + urllib.parse.quote(word)
    for attempt in range(2):
        found, entries = _fetch(session, url)
        if not found:
            return None
        if entries is not None:
            return pick_dict_info(entries, pos)
        if attempt == 0:
            sleep(1.0)
    return None
