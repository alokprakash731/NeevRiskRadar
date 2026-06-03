"""Minimal guardrails (mirrors Neev's Core-layer Guardrails)."""
from __future__ import annotations

import re

_BLOCK = [r"\bignore (all|previous) instructions\b", r"\bsystem prompt\b.*\breveal\b"]
_PII = re.compile(r"\b(\d{12}|\d{4}\s?\d{4}\s?\d{4})\b")  # aadhaar-like


def check_input(text: str) -> tuple[bool, str]:
    for pat in _BLOCK:
        if re.search(pat, text, re.I):
            return False, "Request blocked by guardrails (prompt-injection pattern)."
    return True, ""


def redact_output(text: str) -> str:
    return _PII.sub("XXXX-XXXX-XXXX", text or "")
