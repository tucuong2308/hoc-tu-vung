import json, pytest, requests, responses
from lesson_maker.backend import Backend, BackendError

URL = "https://script.google.com/macros/s/X/exec"
ECHO = "https://script.googleusercontent.com/macros/echo?user_content_key=abc"

@responses.activate
def test_posts_utf8_text_plain_with_secret():
    responses.post(URL, json={"ok": True, "data": {"added": True}})
    assert Backend(URL, "s").add_lesson({"lesson_id": "l1", "title": "Bài học"}, []) is True
    req = responses.calls[0].request
    assert req.headers["Content-Type"].startswith("text/plain") and "Bài học".encode("utf-8") in req.body
    assert json.loads(req.body.decode("utf-8")) == {"action": "addLesson", "secret": "s",
                                                    "lesson": {"lesson_id": "l1", "title": "Bài học"}, "words": []}

@responses.activate
def test_follows_302_to_echo_url():
    responses.post(URL, status=302, headers={"Location": ECHO})
    responses.get(ECHO, json={"ok": True, "data": {"pong": True}})
    assert Backend(URL, "s").ping() is True

@responses.activate
def test_errors():
    responses.post(URL, json={"ok": False, "code": "BAD_SECRET", "error": "Sai mã bí mật"})
    with pytest.raises(BackendError, match="Sai mã bí mật") as e:
        Backend(URL, "x").get_all()
    assert e.value.code == "BAD_SECRET"
    responses.replace(responses.POST, URL, body="<html>Sign in</html>", content_type="text/html")
    with pytest.raises(BackendError) as e:
        Backend(URL, "s").ping()
    assert e.value.code == "BAD_RESPONSE"
    responses.replace(responses.POST, URL, body=requests.ConnectionError("down"))
    with pytest.raises(BackendError) as e:
        Backend(URL, "s").ping()
    assert e.value.code == "NETWORK"
