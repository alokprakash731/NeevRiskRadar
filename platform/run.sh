#!/usr/bin/env bash
# One-command run for the Neev Risk Radar platform.
set -e
cd "$(dirname "$0")"

if [ ! -d ".venv" ]; then
  echo "→ creating venv (python3.12)…"
  python3.12 -m venv .venv || python3 -m venv .venv
fi

source .venv/bin/activate
echo "→ installing deps…"
pip install -q --upgrade pip
pip install -q -r requirements.txt

if [ ! -f ".env" ]; then
  cp .env.example .env
  echo "→ created .env (mock mode). Add Neev LiteLLM keys to go live."
fi

echo "→ starting Neev Risk Radar on http://localhost:8000"
python main.py serve
