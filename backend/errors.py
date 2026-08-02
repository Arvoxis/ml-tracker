"""Uniform error handling.

Raise `APIError` anywhere in the code; the handler registered in main.py turns
it into the standard `{detail, code}` JSON envelope from API-CONTRACTS §5, with
the right HTTP status. This keeps every error response in the app consistent.
"""


class APIError(Exception):
    """A deliberate, client-facing error.

    Example:
        raise APIError(404, "NOT_FOUND", "Project not found")
    """

    def __init__(self, status_code: int, code: str, detail: str):
        self.status_code = status_code
        self.code = code
        self.detail = detail
        super().__init__(detail)
