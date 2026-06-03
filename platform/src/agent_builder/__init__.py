"""Neev-compatible Agent Builder (lightweight harness).

This package re-implements the public contract of the Neev
`genai-platform-agent-sdk` Agent Builder so the RBI & Audit Risk Radar can be
authored exactly the way Neev expects — YAML apps/agents/tools + Markdown
prompts + Python tools (optionally over MCP) + LiteLLM proxy — and dropped onto
the real platform later.
"""

from .config import Settings, load_settings, load_app_config
from .llm import LLMClient
from .tools import ToolRegistry, tool, registry
from .knowledge import KnowledgeService
from .agent import Agent, AgentResult
from .flows import RouterFlow, ParallelFlow, LoopFlow, ConditionalFlow
from .runner import Application, build_application
from .observability import Trace

__all__ = [
    "Settings",
    "load_settings",
    "load_app_config",
    "LLMClient",
    "ToolRegistry",
    "tool",
    "registry",
    "KnowledgeService",
    "Agent",
    "AgentResult",
    "RouterFlow",
    "ParallelFlow",
    "LoopFlow",
    "ConditionalFlow",
    "Application",
    "build_application",
    "Trace",
]
