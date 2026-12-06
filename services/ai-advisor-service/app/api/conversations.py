"""Conversation history of the assistant: list, reopen, rename and delete.

Every query is filtered by the caller's user id from the verified token, so a
user can never see or change another user's conversations (others get 404).
"""

from datetime import datetime

from fastapi import APIRouter, HTTPException, Query, Request, Response, status
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import CurrentPrincipal
from app.models import Conversation, ConversationMessage

router = APIRouter(prefix="/advisor/conversations", tags=["Conversations"])

TITLE_LENGTH = 80
_NOT_FOUND = {404: {"description": "No such conversation for this user."}}


class ConversationSummary(BaseModel):
    id: int
    title: str
    farm_id: int | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MessageOut(BaseModel):
    id: int
    role: str
    content: str
    answer: dict | None = Field(description="Full structured answer for assistant messages.")
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ConversationDetail(ConversationSummary):
    messages: list[MessageOut]


class ConversationRename(BaseModel):
    title: str = Field(min_length=1, max_length=120)

    @field_validator("title")
    @classmethod
    def _strip(cls, value: str) -> str:
        value = " ".join(value.split())
        if not value:
            raise ValueError("Title cannot be empty.")
        return value


def make_title(question: str) -> str:
    """Short title from the first question, cut on a word boundary."""
    text = " ".join(question.split())
    if len(text) <= TITLE_LENGTH:
        return text
    return text[:TITLE_LENGTH].rsplit(" ", 1)[0].rstrip(" ,.;:") + "…"


async def get_owned(db: AsyncSession, conversation_id: int, user_id: int, *, with_messages: bool = False) -> Conversation:
    query = select(Conversation).where(Conversation.id == conversation_id, Conversation.user_id == user_id)
    if with_messages:
        query = query.options(selectinload(Conversation.messages))
    conversation = (await db.execute(query)).scalar_one_or_none()
    if conversation is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Conversation not found.")
    return conversation


@router.get("", response_model=list[ConversationSummary])
async def list_conversations(
    request: Request, principal: CurrentPrincipal,
    limit: int = Query(default=50, ge=1, le=200),
) -> list[Conversation]:
    """The caller's conversations, most recently active first."""
    async with request.app.state.sessionmaker() as db:
        rows = await db.execute(
            select(Conversation).where(Conversation.user_id == principal.user_id)
            .order_by(Conversation.updated_at.desc(), Conversation.id.desc()).limit(limit)
        )
        return list(rows.scalars())


@router.get("/{conversation_id}", response_model=ConversationDetail, responses=_NOT_FOUND)
async def read_conversation(conversation_id: int, request: Request, principal: CurrentPrincipal) -> Conversation:
    async with request.app.state.sessionmaker() as db:
        return await get_owned(db, conversation_id, principal.user_id, with_messages=True)


@router.patch("/{conversation_id}", response_model=ConversationSummary, responses=_NOT_FOUND)
async def rename_conversation(
    conversation_id: int, data: ConversationRename, request: Request, principal: CurrentPrincipal,
) -> Conversation:
    async with request.app.state.sessionmaker() as db:
        conversation = await get_owned(db, conversation_id, principal.user_id)
        conversation.title = data.title
        await db.commit()
        await db.refresh(conversation)
        return conversation


@router.delete("/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT, responses=_NOT_FOUND)
async def delete_conversation(conversation_id: int, request: Request, principal: CurrentPrincipal) -> Response:
    async with request.app.state.sessionmaker() as db:
        conversation = await get_owned(db, conversation_id, principal.user_id)
        await db.delete(conversation)
        await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
async def delete_all_conversations(request: Request, principal: CurrentPrincipal) -> Response:
    """Erase the caller's whole conversation history."""
    async with request.app.state.sessionmaker() as db:
        await db.execute(delete(Conversation).where(Conversation.user_id == principal.user_id))
        await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


async def history_turns(db: AsyncSession, conversation: Conversation, limit: int = 6) -> list[dict]:
    """Last messages of a stored conversation, as chat turns for the model."""
    rows = await db.execute(
        select(ConversationMessage).where(ConversationMessage.conversation_id == conversation.id)
        .order_by(ConversationMessage.id.desc()).limit(limit)
    )
    return [{"role": m.role, "content": m.content[:4000]} for m in reversed(list(rows.scalars()))]
