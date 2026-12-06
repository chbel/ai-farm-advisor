"""Conversation history against a real PostgreSQL (database `advisor_db_test`).

Skipped when PostgreSQL is not reachable (e.g. during `docker build`). Run as
described in tests/test_retriever_db.py.
"""

import json

import httpx
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.agents import graph as advisor_graph
from app.agents.graph import build_graph
from app.api.conversations import make_title
from app.main import app
from tests.conftest import FakeEmbedder, FakeLLM, Upstreams, make_token, passage
from tests.test_retriever_db import database_url  # noqa: F401  (shared fixture)

ALICE = {"Authorization": f"Bearer {make_token(sub='101')}"}
BOB = {"Authorization": f"Bearer {make_token(sub='202')}"}


def replies(n: int) -> list[str]:
    out = []
    for i in range(n):
        out.append(json.dumps({"agents": ["knowledge"], "crop": "olive", "search_query": "olive"}))
        out.append(json.dumps({"answer": f"Answer {i} [S1].", "confidence": "medium", "limitations": []}))
    return out


@pytest.fixture
async def client(database_url, monkeypatch):  # noqa: F811
    async def fake_search(db, embedder, query, **kwargs):
        return [passage(1)]

    monkeypatch.setattr(advisor_graph.retriever, "search", fake_search)
    engine = create_async_engine(database_url)
    app.state.sessionmaker = async_sessionmaker(engine, expire_on_commit=False)
    app.state.http_client = httpx.AsyncClient(transport=httpx.MockTransport(Upstreams()))
    app.state.embedder = FakeEmbedder()
    app.state.llm = FakeLLM(replies(4))
    app.state.graph = build_graph()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        await c.delete("/advisor/conversations", headers=ALICE)
        await c.delete("/advisor/conversations", headers=BOB)
        yield c
    await app.state.http_client.aclose()
    await engine.dispose()


async def ask(client, headers, question, **extra):
    response = await client.post("/advisor/ask", json={"question": question, "save_history": True, **extra},
                                 headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


async def test_first_question_creates_a_titled_conversation(client):
    body = await ask(client, ALICE, "Quand tailler mes oliviers ?", farm_id=5)

    listing = (await client.get("/advisor/conversations", headers=ALICE)).json()
    assert [c["id"] for c in listing] == [body["conversation_id"]]
    assert listing[0]["title"] == "Quand tailler mes oliviers ?" and listing[0]["farm_id"] == 5


async def test_follow_up_is_appended_and_reopens_with_full_answers(client):
    first = await ask(client, ALICE, "Quand tailler mes oliviers ?")
    second = await ask(client, ALICE, "Et pour les jeunes arbres ?", conversation_id=first["conversation_id"])

    assert second["conversation_id"] == first["conversation_id"]
    detail = (await client.get(f"/advisor/conversations/{first['conversation_id']}", headers=ALICE)).json()
    assert [m["role"] for m in detail["messages"]] == ["user", "assistant", "user", "assistant"]
    assert detail["messages"][1]["answer"]["citations"][0]["id"] == "S1"
    assert detail["messages"][2]["content"] == "Et pour les jeunes arbres ?"


async def test_stored_turns_are_sent_to_the_model_as_context(client):
    first = await ask(client, ALICE, "Quand tailler mes oliviers ?")
    await ask(client, ALICE, "Et pour les jeunes arbres ?", conversation_id=first["conversation_id"])

    composer_prompt = json.dumps(app.state.llm.calls[-1], ensure_ascii=False)
    assert "Quand tailler mes oliviers" in composer_prompt and "Answer 0" in composer_prompt


async def test_nothing_is_stored_without_save_history(client):
    response = await client.post("/advisor/ask", json={"question": "Bonjour"}, headers=ALICE)

    assert response.json()["conversation_id"] is None
    assert (await client.get("/advisor/conversations", headers=ALICE)).json() == []


async def test_users_never_see_each_others_conversations(client):
    body = await ask(client, ALICE, "Question privée")
    cid = body["conversation_id"]

    assert (await client.get("/advisor/conversations", headers=BOB)).json() == []
    assert (await client.get(f"/advisor/conversations/{cid}", headers=BOB)).status_code == 404
    assert (await client.patch(f"/advisor/conversations/{cid}", json={"title": "x"}, headers=BOB)).status_code == 404
    assert (await client.delete(f"/advisor/conversations/{cid}", headers=BOB)).status_code == 404
    hijack = await client.post("/advisor/ask", json={"question": "Bonjour", "conversation_id": cid,
                                                     "save_history": True}, headers=BOB)
    assert hijack.status_code == 404
    assert len((await client.get(f"/advisor/conversations/{cid}", headers=ALICE)).json()["messages"]) == 2


async def test_rename_delete_and_clear(client):
    a = (await ask(client, ALICE, "Première question"))["conversation_id"]
    b = (await ask(client, ALICE, "Deuxième question"))["conversation_id"]

    renamed = await client.patch(f"/advisor/conversations/{a}", json={"title": "  Taille   2026 "}, headers=ALICE)
    assert renamed.json()["title"] == "Taille 2026"
    assert (await client.patch(f"/advisor/conversations/{a}", json={"title": "   "}, headers=ALICE)).status_code == 422
    assert (await client.delete(f"/advisor/conversations/{b}", headers=ALICE)).status_code == 204
    assert [c["id"] for c in (await client.get("/advisor/conversations", headers=ALICE)).json()] == [a]
    assert (await client.delete("/advisor/conversations", headers=ALICE)).status_code == 204
    assert (await client.get("/advisor/conversations", headers=ALICE)).json() == []


def test_long_titles_are_cut_on_a_word():
    title = make_title("Comment " + "irriguer " * 20 + "mes oliviers ?")
    assert len(title) <= 81 and title.endswith("…") and not title[:-1].endswith(" ")
