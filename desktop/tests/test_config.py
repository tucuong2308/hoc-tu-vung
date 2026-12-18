import pytest
from lesson_maker.config import load_settings, ConfigError, DEFAULT_MODELS

FULL = "GEMINI_API_KEY=k\nAPPS_SCRIPT_URL=https://x/exec\nAPP_SECRET=s\n"

def env_file(tmp_path, text):
    p = tmp_path / ".env"; p.write_text(text, encoding="utf-8"); return p

def test_reads_file_and_parses_lists(tmp_path):
    s = load_settings(env_file(tmp_path, FULL + "GEMINI_MODELS= a , b,,\nLEVEL=b2\nMAX_WORDS=20\n"), environ={})
    assert (s.gemini_models, s.level, s.max_words, s.app_secret) == (("a", "b"), "B2", 20, "s")

def test_defaults_and_environ_override(tmp_path):
    s = load_settings(env_file(tmp_path, FULL), environ={})
    assert (s.gemini_models, s.level, s.max_words) == (DEFAULT_MODELS, "B1", 15)
    assert load_settings(env_file(tmp_path, FULL), environ={"LEVEL": "C1"}).level == "C1"

def test_missing_keys_listed_together(tmp_path):
    with pytest.raises(ConfigError) as e:
        load_settings(env_file(tmp_path, ""), environ={})
    assert all(k in str(e.value) for k in ("GEMINI_API_KEY", "APPS_SCRIPT_URL", "APP_SECRET"))

def test_optional_parts(tmp_path):
    assert load_settings(env_file(tmp_path, "GEMINI_API_KEY=k\n"), environ={}, need_backend=False).apps_script_url == ""
    assert load_settings(env_file(tmp_path, "APPS_SCRIPT_URL=u\nAPP_SECRET=s\n"), environ={}, need_gemini=False).gemini_api_key == ""

@pytest.mark.parametrize("extra,word", [("LEVEL=Z\n", "LEVEL"), ("MAX_WORDS=0\n", "MAX_WORDS"), ("MAX_WORDS=abc\n", "MAX_WORDS")])
def test_bad_values(tmp_path, extra, word):
    with pytest.raises(ConfigError, match=word):
        load_settings(env_file(tmp_path, FULL + extra), environ={})
