"""Settings + YAML config loading (mirrors Neev's config-driven model)."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional

import yaml
from dotenv import load_dotenv

load_dotenv()

PLATFORM_ROOT = Path(__file__).resolve().parents[2]


def _truthy(v: Optional[str], default: bool = False) -> bool:
    if v is None:
        return default
    return v.strip().lower() in {"1", "true", "yes", "on"}


@dataclass
class Settings:
    """Runtime settings, loaded from the same env vars Neev's SDK uses."""

    litellm_api_base: str = ""
    litellm_api_key: str = ""
    embedding_api_key: str = ""
    usecase_id: str = "rbi-audit-risk-radar"
    proxy_cookie: str = "_gp_pc=1"  # corporate gateway pre-check cookie
    use_litellm_proxy: bool = True
    ssl_verify: bool = False
    model: str = "gemini-2.5-flash"
    knowledge_backend: str = "local"
    embedding_model: str = "text-embedding-3-large"
    app_env: str = "dev"
    config_path: str = "./config/app_config.yaml"

    @property
    def live(self) -> bool:
        """True when a real LiteLLM proxy is configured (else mock mode)."""
        return bool(self.use_litellm_proxy and self.litellm_api_base and self.litellm_api_key)

    @property
    def embeddings_live(self) -> bool:
        key = self.embedding_api_key or self.litellm_api_key
        return bool(self.use_litellm_proxy and self.litellm_api_base and key)


def load_settings() -> Settings:
    return Settings(
        litellm_api_base=os.getenv("LITELLM_PROXY_API_BASE", "").rstrip("/"),
        litellm_api_key=os.getenv("LITELLM_PROXY_API_KEY", ""),
        embedding_api_key=os.getenv("EMBEDDING_API_KEY", ""),
        usecase_id=os.getenv("NEEV_USECASE_ID", "rbi-audit-risk-radar"),
        proxy_cookie=os.getenv("NEEV_PROXY_COOKIE", "_gp_pc=1"),
        use_litellm_proxy=_truthy(os.getenv("USE_LITELLM_PROXY"), True),
        ssl_verify=_truthy(os.getenv("SSL_VERIFY"), False),
        model=os.getenv("LLM_MODEL", "gemini-2.5-flash"),
        knowledge_backend=os.getenv("KNOWLEDGE_BACKEND", "local"),
        embedding_model=os.getenv("EMBEDDING_MODEL", "text-embedding-3-large"),
        app_env=os.getenv("APP_ENV", "dev"),
        config_path=os.getenv("CONFIG_PATH", "./config/app_config.yaml"),
    )


def _read_yaml(path: Path) -> dict[str, Any]:
    with open(path, "r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


@dataclass
class AgentConfig:
    name: str
    description: str = ""
    model: str = ""
    prompt_file: str = ""
    prompt: str = ""
    tools: list[str] = field(default_factory=list)
    intent: str = ""
    trigger_phrases: list[str] = field(default_factory=list)


@dataclass
class AppConfig:
    name: str
    description: str = ""
    model: str = ""
    flow: dict[str, Any] = field(default_factory=dict)
    raw: dict[str, Any] = field(default_factory=dict)


@dataclass
class PlatformConfig:
    settings: Settings
    app: AppConfig
    agents: dict[str, AgentConfig]
    tools: dict[str, Any]


def _resolve(base: Path, rel: str) -> Path:
    p = Path(rel)
    return p if p.is_absolute() else (base / rel)


def load_app_config(settings: Optional[Settings] = None) -> PlatformConfig:
    """Load app_config.yaml + referenced apps/agents/tools + .md prompts."""
    settings = settings or load_settings()
    cfg_path = _resolve(PLATFORM_ROOT, settings.config_path)
    app_root = cfg_path.parent  # the config/ dir
    base = app_root.parent  # platform/

    app_cfg_doc = _read_yaml(cfg_path)
    default_model = app_cfg_doc.get("default_model", settings.model)

    # application
    app_ref = app_cfg_doc.get("application", "apps/risk_radar_app.yaml")
    app_doc = _read_yaml(_resolve(app_root, app_ref))
    application = app_doc.get("application", app_doc)
    app = AppConfig(
        name=application.get("name", "risk_radar_app"),
        description=application.get("description", ""),
        model=application.get("model", default_model),
        flow=application.get("flow", {}),
        raw=application,
    )

    # tools registry config
    tools_doc = _read_yaml(_resolve(app_root, app_cfg_doc.get("tools", "tools_config.yaml")))

    # agents
    agents: dict[str, AgentConfig] = {}
    for ref in app_cfg_doc.get("agents", []):
        doc = _read_yaml(_resolve(app_root, ref))
        a = doc.get("agent", doc)
        prompt_file = a.get("prompt_file", "")
        prompt = ""
        if prompt_file:
            pf = _resolve(base, prompt_file)
            if pf.exists():
                prompt = pf.read_text(encoding="utf-8")
        agents[a["name"]] = AgentConfig(
            name=a["name"],
            description=a.get("description", ""),
            model=a.get("model", default_model),
            prompt_file=prompt_file,
            prompt=prompt or a.get("prompt", ""),
            tools=a.get("tools", []),
            intent=a.get("intent", ""),
            trigger_phrases=a.get("trigger_phrases", []),
        )

    return PlatformConfig(settings=settings, app=app, agents=agents, tools=tools_doc)
