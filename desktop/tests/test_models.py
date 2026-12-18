import re
from pathlib import Path
from lesson_maker.models import LESSON_HEADERS, WORD_HEADERS, PROGRESS_HEADERS

CODE = (Path(__file__).resolve().parents[2] / "apps-script" / "Code.js").read_text(encoding="utf-8")

def headers(tab):
    return tuple(re.findall(r"'([^']+)'", re.search(tab + r":\s*\[([^\]]*)\]", CODE).group(1)))

def test_headers_match_apps_script():
    assert (headers("Lessons"), headers("Words"), headers("Progress")) == (LESSON_HEADERS, WORD_HEADERS, PROGRESS_HEADERS)
