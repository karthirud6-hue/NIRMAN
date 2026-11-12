from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional
from backend.core.database import get_db
from backend.core.rbac import get_current_user
from backend.models.user import User
from backend.services.ai_service import answer_construction_query

router = APIRouter(prefix="/ai", tags=["AI Construction Assistant"])

class AIQueryRequest(BaseModel):
    project_id: Optional[int] = None
    prompt: str

@router.post("/query")
async def process_ai_query(
    query_in: AIQueryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await answer_construction_query(db, query_in.project_id, query_in.prompt)
    return result
