"""LLM client: reply parsing and provider fallback."""

import httpx
import openai
import pytest

from pydantic import SecretStr

from app.core import config
from app.llm.client import (
    FallbackChatModel,
    LLMUnavailable,
    Provider,
    build_chat_model,
    parse_json,
    strip_reasoning,
)


def test_strip_reasoning_blocks():
    assert strip_reasoning("<think>internal</think>\nAnswer") == "Answer"
    assert strip_reasoning("cut off reasoning</think>Answer") == "Answer"
    assert strip_reasoning("Plain") == "Plain"


@pytest.mark.parametrize(
    "reply",
    ['{"answer": "x"}', '<think>hmm</think>{"answer": "x"}', '```json\n{"answer": "x"}\n```',
     'Here you go: {"answer": "x"} thanks'],
)
def test_parse_json_tolerates_wrappers(reply):
    assert parse_json(reply) == {"answer": "x"}


@pytest.mark.parametrize("reply", ["no json here", "[1, 2]"])
def test_parse_json_rejects_non_objects(reply):
    with pytest.raises(ValueError):
        parse_json(reply)


class _Completions:
    def __init__(self, outcome):
        self.outcome = outcome
        self.calls = 0

    async def create(self, **kwargs):
        self.calls += 1
        if isinstance(self.outcome, Exception):
            raise self.outcome
        message = type("M", (), {"content": self.outcome})
        choice = type("C", (), {"message": message, "finish_reason": "stop" if self.outcome else "length"})
        return type("R", (), {"choices": [choice]})


def provider(name: str, outcome) -> Provider:
    completions = _Completions(outcome)
    client = type("Client", (), {"chat": type("Chat", (), {"completions": completions})})
    return Provider(name=name, model=f"{name}-model", client=client)


def rate_limited() -> openai.RateLimitError:
    response = httpx.Response(429, request=httpx.Request("POST", "https://api.test/chat"))
    return openai.RateLimitError("rate limited", response=response, body=None)


async def test_falls_back_to_next_provider_on_rate_limit_and_cools_down():
    groq, cerebras = provider("groq", rate_limited()), provider("cerebras", "<think>x</think>Bonjour")
    model = FallbackChatModel([groq, cerebras])

    reply = await model.chat([{"role": "user", "content": "hi"}])
    assert (reply.provider, reply.content) == ("cerebras", "Bonjour")

    await model.chat([{"role": "user", "content": "again"}])
    assert groq.client.chat.completions.calls == 1  # skipped while cooling down


async def test_all_providers_failing_raises_unavailable():
    model = FallbackChatModel([provider("groq", rate_limited())])
    with pytest.raises(LLMUnavailable, match="HTTP 429"):
        await model.chat([{"role": "user", "content": "hi"}])


async def test_no_provider_configured():
    model = FallbackChatModel([])
    assert not model.configured
    with pytest.raises(LLMUnavailable):
        await model.chat([{"role": "user", "content": "hi"}])


def test_provider_order_openrouter_models_then_groq(monkeypatch):
    monkeypatch.setattr(config.settings, "OPENROUTER_API_KEY", SecretStr("or-key"))
    monkeypatch.setattr(config.settings, "OPENROUTER_MODELS", " model-a:free , model-b:free ")
    monkeypatch.setattr(config.settings, "GROQ_API_KEY", SecretStr("groq-key"))
    monkeypatch.setattr(config.settings, "CEREBRAS_API_KEY", None)

    model = build_chat_model()

    assert [(p.name, p.model) for p in model.providers] == [
        ("openrouter", "model-a:free"), ("openrouter", "model-b:free"), ("groq", "qwen/qwen3-32b"),
    ]
    first = model.providers[0].client
    assert str(first.base_url).startswith("https://openrouter.ai/api/v1")
    assert first.default_headers["X-Title"] == "AI Farm Advisor"


def test_no_keys_means_no_providers(monkeypatch):
    for key in ("OPENROUTER_API_KEY", "GROQ_API_KEY", "CEREBRAS_API_KEY"):
        monkeypatch.setattr(config.settings, key, None)
    assert not build_chat_model().configured


def test_blank_openrouter_key_is_unset():
    assert config.Settings(_env_file=None, OPENROUTER_API_KEY="  ").OPENROUTER_API_KEY is None


async def test_empty_reply_falls_through_to_next_model():
    reasoning_only, good = provider("openrouter", "<think>long reasoning</think>"), provider("groq", "Bonjour")
    reply = await FallbackChatModel([reasoning_only, good]).chat([{"role": "user", "content": "hi"}])
    assert (reply.provider, reply.content) == ("groq", "Bonjour")


async def test_all_empty_replies_raise_unavailable():
    with pytest.raises(LLMUnavailable, match="empty reply"):
        await FallbackChatModel([provider("openrouter", "")]).chat([{"role": "user", "content": "hi"}])


async def test_truncated_json_falls_through_to_next_model():
    cut_off = provider("openrouter", '{"answer": "Le mildiou se propage vite et il faut')
    good = provider("groq", '{"answer": "Retirez les feuilles atteintes.", "confidence": "medium"}')
    reply = await FallbackChatModel([cut_off, good]).chat([{"role": "user", "content": "hi"}],
                                                          json_mode=True)
    assert reply.provider == "groq"


async def test_unreadable_json_everywhere_raises_unavailable():
    with pytest.raises(LLMUnavailable, match="unreadable JSON"):
        await FallbackChatModel([provider("openrouter", "Sure! Here is my answer.")]).chat(
            [{"role": "user", "content": "hi"}], json_mode=True)


async def test_plain_text_is_accepted_without_json_mode():
    reply = await FallbackChatModel([provider("openrouter", "Bonjour")]).chat(
        [{"role": "user", "content": "hi"}])
    assert reply.content == "Bonjour"
