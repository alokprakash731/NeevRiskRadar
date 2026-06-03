"""Knowledge Service — RAG over the internal corpus.

Backend is pluggable (mirrors Neev's Knowledge Service + Vector DB):
  - "local": dependency-free TF-IDF + cosine (works offline)
  - "neev" : embeddings from the LiteLLM proxy embedding model + cosine
            (a stand-in for Neev's managed Vector DB; same interface)
"""
from __future__ import annotations

import math
import re
from dataclasses import dataclass
from typing import Any, Optional

_STOP = set(
    "a an the of to in on for and or is are be as at by with from this that shall "
    "must not no any all within per into its it banks bank customer".split()
)


def _tokenize(text: str) -> list[str]:
    return [t for t in re.findall(r"[a-z0-9]+", text.lower()) if len(t) > 2 and t not in _STOP]


@dataclass
class Hit:
    doc: dict[str, Any]
    score: float


class KnowledgeService:
    def __init__(self, backend: str = "local", llm: Any = None) -> None:
        self.backend = backend
        self.llm = llm
        self._docs: list[dict[str, Any]] = []
        self._tf: list[dict[str, float]] = []
        self._idf: dict[str, float] = {}
        self._vectors: Optional[list[list[float]]] = None  # neev backend

    # ---- indexing -------------------------------------------------------
    def index(self, docs: list[dict[str, Any]], text_key: str = "_text") -> None:
        self._docs = docs
        texts = [d.get(text_key) or self._compose(d) for d in docs]

        if self.backend == "neev" and self.llm is not None:
            vecs = self.llm.embeddings(texts)
            if vecs:
                self._vectors = vecs
                return  # embeddings ready

        # local TF-IDF
        self._tf = []
        df: dict[str, int] = {}
        for txt in texts:
            counts: dict[str, float] = {}
            for tok in _tokenize(txt):
                counts[tok] = counts.get(tok, 0.0) + 1.0
            mx = max(counts.values(), default=1.0)
            counts = {k: v / mx for k, v in counts.items()}
            self._tf.append(counts)
            for k in counts:
                df[k] = df.get(k, 0) + 1
        n = max(1, len(texts))
        self._idf = {k: math.log(1 + n / v) for k, v in df.items()}

    @staticmethod
    def _compose(d: dict[str, Any]) -> str:
        return f"{d.get('title','')}. {d.get('text','')} {' '.join(d.get('tags', []) or [])}"

    # ---- search ---------------------------------------------------------
    def search(self, query: str, top_k: int = 5) -> list[Hit]:
        if not self._docs:
            return []
        if self._vectors is not None and self.llm is not None:
            qv = self.llm.embeddings([query])
            if qv:
                sims = [(_cosine_dense(qv[0], v), i) for i, v in enumerate(self._vectors)]
                sims.sort(reverse=True)
                return [Hit(doc=self._docs[i], score=round(s, 4)) for s, i in sims[:top_k]]

        qtf: dict[str, float] = {}
        for tok in _tokenize(query):
            qtf[tok] = qtf.get(tok, 0.0) + 1.0
        qv = {k: v * self._idf.get(k, math.log(2)) for k, v in qtf.items()}
        scored: list[tuple[float, int]] = []
        for i, tf in enumerate(self._tf):
            dv = {k: v * self._idf.get(k, math.log(2)) for k, v in tf.items()}
            scored.append((_cosine_sparse(qv, dv), i))
        scored.sort(reverse=True)
        return [Hit(doc=self._docs[i], score=round(s, 4)) for s, i in scored[:top_k] if s > 0]


def _cosine_sparse(a: dict[str, float], b: dict[str, float]) -> float:
    if not a or not b:
        return 0.0
    dot = sum(v * b.get(k, 0.0) for k, v in a.items())
    na = math.sqrt(sum(v * v for v in a.values()))
    nb = math.sqrt(sum(v * v for v in b.values()))
    return dot / (na * nb) if na and nb else 0.0


def _cosine_dense(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0
