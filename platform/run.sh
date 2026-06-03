#!/usr/bin/env bash
# One-command run for the Neev Risk Radar platform.
# Works on Python 3.9.7+ (bank-laptop compatible).
set -e
cd "$(dirname "$0")"

# Pick an interpreter: prefer an explicit PY override, else python3, else python.
PY="${PY:-$(command -v python3 || command -v python)}"
echo "→ using interpreter: $PY ($("$PY" --version 2>&1))"

if [ ! -d ".venv" ]; then
  echo "→ creating venv…"
  "$PY" -m venv .venv
fi

source .venv/bin/activate
echo "→ installing deps…"
python -m pip install -q --upgrade pip
python -m pip install -q -r requirements.txt

if [ ! -f ".env" ]; then
  cp .env.example .env
  echo "→ created .env (mock mode). Add Neev LiteLLM keys to go live."
fi

echo "→ starting Neev Risk Radar on http://localhost:8000"
python main.py serve
