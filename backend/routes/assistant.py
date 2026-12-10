import asyncio
import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.db_models import User
from backend.schemas import (
    AssistantChatRequest,
    AssistantConversationCreate,
    AssistantConversationUpdate,
)
from backend.services.assistant_service import (
    _serialize_conversation,
    assistant_service,
)
from backend.services.assistant_tools import assistant_tools
from backend.services.auth_service import get_current_user
from backend.services.dataset_service import dataset_service
from backend.services.llm_service import llm_service

router = APIRouter(prefix="/assistant", tags=["Retainly AI Assistant"])


@router.get("/status")
def assistant_status(
    dataset_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    info = llm_service.active_provider_info()
    dataset_summary = None
    if dataset_id is not None:
        ds = dataset_service.get_user_dataset(db, dataset_id, current_user.id)
        snap = assistant_tools.get_context_snapshot(ds)
        dataset_summary = {
            "dataset_id": ds.id,
            "dataset_name": ds.name,
            "row_count": snap["row_count"],
            "column_count": snap["column_count"],
            "has_churn_target": snap["has_churn_target"],
            "is_telco_compatible": snap["is_telco_compatible"],
        }
    return {
        "configured": info["configured"],
        "provider": info["provider"],
        "model": info["model"],
        "dataset": dataset_summary,
    }


@router.post("/conversations", status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: AssistantConversationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conv = assistant_service.create_conversation(
        db=db,
        user=current_user,
        dataset_id=payload.dataset_id,
        title=payload.title,
    )
    return _serialize_conversation(conv, include_messages=True)


@router.get("/conversations")
def list_conversations(
    dataset_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return assistant_service.list_conversations(
        db=db,
        user_id=current_user.id,
        dataset_id=dataset_id,
    )


@router.get("/conversations/{conversation_id}")
def get_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conv = assistant_service.get_user_conversation(db, conversation_id, current_user.id)
    return _serialize_conversation(conv, include_messages=True)


@router.patch("/conversations/{conversation_id}")
def rename_conversation(
    conversation_id: int,
    payload: AssistantConversationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return assistant_service.rename_conversation(
        db=db,
        conversation_id=conversation_id,
        user_id=current_user.id,
        new_title=payload.title,
    )


@router.delete("/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    assistant_service.delete_conversation(
        db=db,
        conversation_id=conversation_id,
        user_id=current_user.id,
    )
    return {"message": "Conversation deleted successfully."}


@router.post("/chat")
def chat_with_assistant(
    payload: AssistantChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return assistant_service.process_chat_message(
        db=db,
        user=current_user,
        dataset_id=payload.dataset_id,
        message=payload.message,
        conversation_id=payload.conversation_id,
    )


@router.post("/chat/stream")
async def stream_chat_with_assistant(
    payload: AssistantChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Execute synchronous DB + Pandas + tool-calling synchronously before streaming text frames
    result = assistant_service.process_chat_message(
        db=db,
        user=current_user,
        dataset_id=payload.dataset_id,
        message=payload.message,
        conversation_id=payload.conversation_id,
    )
    content = result["assistant_message"]["content"]

    async def event_stream():
        # Stream chunks smoothly so UI displays live typing progression, then emit structured final payload
        words = content.split(" ")
        chunk_size = 6
        for i in range(0, len(words), chunk_size):
            piece = " ".join(words[i : i + chunk_size])
            if i + chunk_size < len(words):
                piece += " "
            yield f"data: {json.dumps({'type': 'chunk', 'text': piece})}\n\n"
            await asyncio.sleep(0.015)

        safe_result = dict(result)
        # Convert datetimes cleanly via default=str
        yield f"data: {json.dumps({'type': 'done', 'payload': safe_result}, default=str)}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")
