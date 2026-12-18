import json, requests, responses
from pathlib import Path
from lesson_maker.dictionary import API, pick_dict_info, lookup
from lesson_maker.models import DictInfo

FIX = Path(__file__).parent / "fixtures"
def load(name): return json.loads((FIX / name).read_text(encoding="utf-8"))

def test_reckless_has_no_audio_or_example():
    assert pick_dict_info(load("dict_reckless.json"), "adjective") == DictInfo(
        ipa="/ˈɹɛkləs/", audio_url=None, example=None,
        definitions=("Careless or heedless; headstrong or rash.", "Indifferent to danger or the consequences."))

def test_prefers_us_audio_and_its_ipa():
    info = pick_dict_info(load("dict_run.json"), "verb")
    assert info.audio_url.endswith("run-us.mp3") and info.ipa == "/rʌn/"
    assert info.definitions == ("To move swiftly on foot.", "To flee.", "To manage or control.")
    assert info.example == "He ran from the police."

def test_other_audio_gets_https_and_first_ipa():
    entries = load("dict_run.json"); del entries[0]["phonetics"][1]
    info = pick_dict_info(entries, "verb")
    assert info.audio_url == "https://ssl.gstatic.com/dictionary/static/sounds/oxford/run--_gb_1.mp3"
    assert info.ipa == "/ɹʌn/"

def test_phrasal_verb_uses_verb_meanings_and_empty_input():
    assert pick_dict_info(load("dict_run.json"), "phrasal verb").definitions[0] == "To move swiftly on foot."
    assert pick_dict_info([], "noun") == DictInfo(None, None, (), None)

@responses.activate
def test_lookup_not_found_and_url_quoting():
    responses.get(API + "give%20up", status=404, json={"title": "No Definitions Found"})
    assert lookup("give up", "phrasal verb") is None

@responses.activate
def test_lookup_retries_once_then_gives_up():
    sleeps = []
    responses.get(API + "run", status=500)
    responses.get(API + "run", json=load("dict_run.json"))
    assert lookup("run", "verb", sleep=sleeps.append).ipa == "/rʌn/" and sleeps == [1.0]
    responses.get(API + "fail", body=requests.ConnectionError("x"))
    assert lookup("fail", "verb", sleep=lambda s: None) is None
