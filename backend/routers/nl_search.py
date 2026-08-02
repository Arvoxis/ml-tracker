"""Natural-language search (API-CONTRACTS §1.11).

English -> Ollama -> SQL -> SAFETY CHECK -> execute via READ-ONLY role -> rows.
Always returns the generated SQL, even when the safety layer rejects it.
"""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user
from schemas.nl import NLSearchRequest
from services import nl_search_service

router = APIRouter()


@router.post("")
def nl_search(body: NLSearchRequest, user: CurrentUser = Depends(get_current_user)):
    return nl_search_service.nl_search(body.question)


@router.get("/history")
def history(user: CurrentUser = Depends(get_current_user)):
    return nl_search_service.history()
