import json, pytest, responses
from lesson_maker import gemini
from lesson_maker.gemini import (extract, parse_extraction, build_prompt, list_models,
                                 QuotaExhausted, ExtractionError, InvalidJSON)

URL = gemini.API_BASE + "/models/{}:generateContent"
ITEM = {"headword": "reckless", "surface": "reckless", "pos": "adjective", "context_line": "my reckless heart",
        "definition_en": "not caring about danger", "meaning_vi": "liều lĩnh",
        "example_en": "He was fined for reckless driving.", "ipa": "/ˈrɛkləs/", "cefr": "b2",
        "synonyms": ["Careless", "reckless", "rash", "wild", "bold"]}
def payload(obj):
    text = obj if isinstance(obj, str) else json.dumps(obj)
    return {"candidates": [{"content": {"parts": [{"text": text}]}}]}
GOOD = payload({"title": "Someone Like You", "items": [ITEM]})
CALL = dict(level="B1", max_items=23, models=("m1", "m2"), api_key="SECRETKEY")

def test_build_prompt_mentions_inputs_and_rules():
    assert all(s in build_prompt("I ran away", "B1", 23) for s in ("I ran away", "B1", "23", "gonna"))

def test_parse_cleans_synonyms_and_cefr():
    ex = parse_extraction(GOOD)
    assert ex.title == "Someone Like You"
    assert ex.items[0].synonyms == ("Careless", "rash", "wild") and ex.items[0].cefr == "B2"

def test_parse_errors():
    with pytest.raises(InvalidJSON):
        parse_extraction(payload("not json"))
    with pytest.raises(ExtractionError) as e:
        parse_extraction({"promptFeedback": {"blockReason": "SAFETY"}})
    assert not isinstance(e.value, InvalidJSON) and "SAFETY" in str(e.value)

@responses.activate
def test_extract_sends_key_in_header_and_schema():
    responses.post(URL.format("m1"), json=GOOD)
    assert extract("text", **CALL).items[0].headword == "reckless"
    req = responses.calls[0].request
    cfg = json.loads(req.body)["generationConfig"]
    assert req.headers["x-goog-api-key"] == "SECRETKEY" and "SECRETKEY" not in req.url
    assert cfg["responseMimeType"] == "application/json" and cfg["responseJsonSchema"] == gemini.RESPONSE_SCHEMA

@responses.activate
def test_429_falls_back_then_quota_message():
    responses.post(URL.format("m1"), status=429, json={})
    responses.post(URL.format("m2"), json=GOOD)
    assert extract("t", **CALL).title == "Someone Like You" and len(responses.calls) == 2
    responses.replace(responses.POST, URL.format("m2"), status=429, json={})
    with pytest.raises(QuotaExhausted, match="Hết lượt Gemini"):
        extract("t", **CALL)

@responses.activate
def test_bad_json_retried_once_on_same_model():
    responses.post(URL.format("m1"), json=payload("oops"))
    responses.post(URL.format("m1"), json=GOOD)
    assert extract("t", **CALL).items and len(responses.calls) == 2

@responses.activate
def test_bad_json_twice_fails():
    responses.post(URL.format("m1"), json=payload("oops"))
    with pytest.raises(ExtractionError):
        extract("t", **CALL)

@responses.activate
def test_unknown_model_named_in_error():
    responses.post(URL.format("m1"), status=404, json={"error": {"message": "not found"}})
    with pytest.raises(ExtractionError, match="m1.*models"):
        extract("t", **CALL)

@responses.activate
def test_list_models_keeps_generate_content_only():
    responses.get(gemini.API_BASE + "/models", json={"models": [
        {"name": "models/a", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/b", "supportedGenerationMethods": ["embedContent"]}]})
    assert list_models("k") == ["a"]
