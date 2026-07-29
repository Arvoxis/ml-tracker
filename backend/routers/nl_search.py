"""Natural-language search (API-CONTRACTS §1.11).

The real implementation (Week 4): question -> Ollama -> SQL -> SAFETY CHECK ->
execute via a READ-ONLY db role -> rows. Always return the generated SQL, even
when the safety layer rejects it.
"""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user

router = APIRouter()


@router.post("")
def nl_search(user: CurrentUser = Depends(get_current_user)):
    return {"todo": "English -> Ollama -> SQL -> validate (read-only) -> execute"}


@router.get("/history")
def history(user: CurrentUser = Depends(get_current_user)):
    return {"todo": "past NL queries from nl_query_cache"}
