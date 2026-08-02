"""Uniform error handling.

Raise `APIError` anywhere in the code; the handler registered in main.py turns
it into the standard `{detail, code}` JSON envelope from API-CONTRACTS §5, with
the right HTTP status. `extra` merges additional fields into the response body
(e.g. the offending `sql` for an UNSAFE_SQL error, per §1.11).
"""


class APIError(Exception):
    def __init__(
        self, status_code: int, code: str, detail: str, extra: dict | None = None
    ):
        self.status_code = status_code
        self.code = code
        self.detail = detail
        self.extra = extra or {}
        super().__init__(detail)
