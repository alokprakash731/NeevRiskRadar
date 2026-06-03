"""LLM client for the Neev LiteLLM proxy (OpenAI-compatible).

If a proxy is configured (USE_LITELLM_PROXY + base + key) it performs real
chat-completions with tool-calling. Otherwise it runs a grounded MOCK that
still drives the agentic tool-calling loop, so the whole demo works offline.
"""
from __future__ import annotations

import json
import re
import uuid
from dataclasses import dataclass, field
from typing import Any, Optional

import httpx

from .config import Settings


@dataclass
class ToolCall:
    id: str
    name: str
    arguments: dict[str, Any]


@dataclass
class ChatResult:
    content: Optional[str] = None
    tool_calls: list[ToolCall] = field(default_factory=list)
    model: str = ""
    provider: str = "mock"


def _parse_cookies(raw: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for part in (raw or "").split(";"):
        part = part.strip()
        if "=" in part:
            k, v = part.split("=", 1)
            out[k.strip()] = v.strip()
    return out


class LLMClient:
    def __init__(self, settings: Settings) -> None:
        self.s = settings
        self._cookies = _parse_cookies(settings.proxy_cookie)

    def info(self) -> str:
        if self.s.live:
            return f"Neev LiteLLM · {self.s.model}"
        return f"Neev LiteLLM (mock) · {self.s.model}"

    def ping(self) -> dict[str, Any]:
        """Probe the proxy with a tiny chat to confirm real connectivity."""
        if not self.s.live:
            return {"ok": False, "reason": "no proxy configured"}
        try:
            res = self._chat_live([{"role": "user", "content": "reply with: OK"}], None, 0.0, 8)
            if res.content is not None or res.tool_calls:
                return {"ok": True, "model": res.model}
            return {"ok": False, "reason": "empty response"}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "reason": str(e)[:160]}

    # ---- public API -----------------------------------------------------
    def chat(
        self,
        messages: list[dict[str, Any]],
        tools: Optional[list[dict[str, Any]]] = None,
        temperature: float = 0.2,
        max_tokens: int = 900,
    ) -> ChatResult:
        if self.s.live:
            try:
                return self._chat_live(messages, tools, temperature, max_tokens)
            except Exception:  # noqa: BLE001 - never break the demo
                return self._chat_mock(messages, tools)
        return self._chat_mock(messages, tools)

    def embeddings(self, texts: list[str]) -> Optional[list[list[float]]]:
        if not self.s.embeddings_live:
            return None
        key = self.s.embedding_api_key or self.s.litellm_api_key
        try:
            with httpx.Client(verify=self.s.ssl_verify, timeout=60, cookies=self._cookies, follow_redirects=True) as c:
                r = c.post(
                    f"{self.s.litellm_api_base}/v1/embeddings",
                    headers=self._headers(key),
                    json={"model": self.s.embedding_model, "input": texts},
                )
                r.raise_for_status()
                data = sorted(r.json()["data"], key=lambda d: d.get("index", 0))
                return [d["embedding"] for d in data]
        except Exception:  # noqa: BLE001
            return None

    # ---- live -----------------------------------------------------------
    def _headers(self, key: Optional[str] = None) -> dict[str, str]:
        # Neev Unified API headers: Bearer auth + session/usecase tracking
        return {
            "Authorization": f"Bearer {key or self.s.litellm_api_key}",
            "Content-Type": "application/json",
            "x-session-id": uuid.uuid4().hex,
            "x-usecase-id": self.s.usecase_id,
        }

    def _chat_live(
        self,
        messages: list[dict[str, Any]],
        tools: Optional[list[dict[str, Any]]],
        temperature: float,
        max_tokens: int,
    ) -> ChatResult:
        payload: dict[str, Any] = {
            "model": self.s.model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if tools:
            payload["tools"] = tools
            payload["tool_choice"] = "auto"
        with httpx.Client(verify=self.s.ssl_verify, timeout=90, cookies=self._cookies, follow_redirects=True) as c:
            r = c.post(f"{self.s.litellm_api_base}/v1/chat/completions", headers=self._headers(), json=payload)
            r.raise_for_status()
            msg = r.json()["choices"][0]["message"]
        calls = []
        for tc in msg.get("tool_calls") or []:
            fn = tc.get("function", {})
            try:
                args = json.loads(fn.get("arguments") or "{}")
            except json.JSONDecodeError:
                args = {}
            calls.append(ToolCall(id=tc.get("id", str(uuid.uuid4())), name=fn.get("name", ""), arguments=args))
        return ChatResult(content=msg.get("content"), tool_calls=calls, model=self.s.model, provider="litellm")

    # ---- mock -----------------------------------------------------------
    def _chat_mock(self, messages: list[dict[str, Any]], tools: Optional[list[dict[str, Any]]]) -> ChatResult:
        last = messages[-1] if messages else {"role": "user", "content": ""}
        system = next((m["content"] for m in messages if m.get("role") == "system"), "")

        # Decide: call a tool, or synthesize a final answer.
        if tools and last.get("role") == "user":
            user_text = str(last.get("content", ""))
            chosen = self._pick_tool(user_text, system, tools)
            if chosen:
                args = self._extract_args(user_text, chosen)
                return ChatResult(
                    tool_calls=[ToolCall(id=str(uuid.uuid4()), name=chosen["function"]["name"], arguments=args)],
                    model=self.s.model,
                    provider="mock",
                )

        # Synthesize from any tool outputs already in the conversation.
        tool_msgs = [m for m in messages if m.get("role") == "tool"]
        answer = self._synthesize(system, messages, tool_msgs)
        return ChatResult(content=answer, model=self.s.model, provider="mock")

    @staticmethod
    def _tokens(text: str) -> set[str]:
        return set(re.findall(r"[a-z0-9]+", text.lower()))

    def _pick_tool(self, user_text: str, system: str, tools: list[dict[str, Any]]) -> Optional[dict[str, Any]]:
        ut = self._tokens(user_text) | self._tokens(system)
        best, best_score = None, -1.0
        for idx, t in enumerate(tools):
            fn = t["function"]
            score = float(len(ut & self._tokens(fn["name"] + " " + fn.get("description", ""))))
            # small positional prior: agents declare their primary tool first
            score += (len(tools) - idx) * 0.15
            if score > best_score:
                best, best_score = t, score
        return best or (tools[0] if tools else None)

    def _extract_args(self, text: str, tool: dict[str, Any]) -> dict[str, Any]:
        props = tool["function"].get("parameters", {}).get("properties", {})
        args: dict[str, Any] = {}
        if "query" in props:
            args["query"] = text
        if "question" in props:
            args["question"] = text
        m = re.search(r"\b([A-Z]{2,}\w*\d{4,})\b", text)
        if m and "loan_account_number" in props:
            args["loan_account_number"] = m.group(1)
        fy = re.search(r"\b(20\d{2}[-/]\d{2,4})\b", text)
        if fy and "financial_year" in props:
            args["financial_year"] = fy.group(1)
        return args

    def _synthesize(self, system: str, messages: list[dict[str, Any]], tool_msgs: list[dict[str, Any]]) -> str:
        if not tool_msgs:
            user = next((m["content"] for m in reversed(messages) if m.get("role") == "user"), "")
            return (
                "Grounded on the internal RAG corpus and RBI guidelines: "
                + str(user)[:240]
            )
        keys = ("answer", "summary", "executive_summary", "executiveSummary", "text", "response")
        for tm in reversed(tool_msgs):
            content = tm.get("content", "")
            try:
                obj = json.loads(content) if isinstance(content, str) else content
            except json.JSONDecodeError:
                obj = content
            if isinstance(obj, dict):
                # digest-style payload: stitch summary + top risks
                if obj.get("executiveSummary"):
                    out = str(obj["executiveSummary"])
                    tops = obj.get("topRisks") or []
                    if tops:
                        out += "\n\nTop risks:\n" + "\n".join(
                            f"• [{t.get('severity', '').upper()}] {t.get('title', '')}" for t in tops[:5]
                        )
                    return out
                for key in keys:
                    if obj.get(key):
                        return str(obj[key])
            if isinstance(obj, list) and obj and isinstance(obj[0], dict):
                item = obj[0]
                if item.get("recommendedAction") or item.get("whatIsRisky"):
                    lines = [
                        f"• [{str(f.get('severity', '')).upper()}] {f.get('title', '')}\n  → {f.get('recommendedAction', '')}"
                        for f in obj[:6]
                    ]
                    return "Detected the following, grounded in the corpus and RBI guidelines:\n" + "\n".join(lines)
                if item.get("title"):
                    lines = [f"• {f.get('title', '')}" + (f"  ({f['type']})" if f.get("type") else "") for f in obj[:8]]
                    return "Relevant records from the corpus:\n" + "\n".join(lines)

        latest = tool_msgs[-1].get("content", "")
        return (
            "Based on the tool results from the Neev pipeline, here is a grounded summary:\n"
            + (latest if isinstance(latest, str) else json.dumps(latest))[:700]
        )
