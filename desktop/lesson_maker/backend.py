"""Client for the Apps Script web app that fronts the Google Sheet."""
import json
from typing import Any

import requests

BAD_RESPONSE_MESSAGE = (
    "Apps Script trả về trang HTML thay vì JSON — kiểm tra URL (phải kết thúc bằng /exec) "
    "và quyền truy cập 'Anyone'"
)


class BackendError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


class Backend:
    def __init__(self, url: str, secret: str, *, session=None, timeout: float = 60):
        self.url = url
        self.secret = secret
        self.session = session or requests.Session()
        self.timeout = timeout

    def call(self, action: str, **data) -> Any:
        body = json.dumps({"action": action, "secret": self.secret, **data},
                          ensure_ascii=False).encode("utf-8")
        try:
            # Apps Script answers POST with a 302 to an echo URL; requests re-fetches it with GET.
            r = self.session.post(self.url, data=body, timeout=self.timeout,
                                  headers={"Content-Type": "text/plain;charset=utf-8"})
        except requests.RequestException as e:
            raise BackendError("NETWORK", f"Không kết nối được Apps Script: {e}") from e
        try:
            payload = json.loads(r.content.decode("utf-8"))
        except ValueError as e:  # includes UnicodeDecodeError and JSONDecodeError
            raise BackendError("BAD_RESPONSE", BAD_RESPONSE_MESSAGE) from e
        if not isinstance(payload, dict) or "ok" not in payload:
            raise BackendError("BAD_RESPONSE", BAD_RESPONSE_MESSAGE)
        if not payload["ok"]:
            raise BackendError(payload.get("code", "ERROR"), payload.get("error", "Lỗi không xác định"))
        return payload.get("data")

    def ping(self) -> bool:
        return bool(self.call("ping").get("pong"))

    def get_all(self) -> dict:
        return self.call("getAll")

    def add_lesson(self, lesson: dict, words: list[dict]) -> bool:
        return self.call("addLesson", lesson=lesson, words=words)["added"]

    def azure_token(self) -> dict:
        return self.call("azureToken")
