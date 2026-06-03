"use client";

import { useState } from "react";
import type { AskResponse } from "@/lib/types";
import { Card } from "@/components/ui";
import { Icon } from "@/components/icons";

const SAMPLES = [
  "What does RBI require for failed transaction reversals and are we compliant?",
  "Is our penal interest policy aligned with RBI fair lending norms?",
  "What are the cyber incident reporting timelines and our gaps?",
  "Does our digital lending journey meet the KFS and cooling-off requirements?",
];

interface Turn {
  q: string;
  a: AskResponse | null;
}

export default function AskPage() {
  const [q, setQ] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);

  async function ask(question: string) {
    if (!question.trim() || busy) return;
    setBusy(true);
    setTurns((t) => [{ q: question, a: null }, ...t]);
    setQ("");
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data: AskResponse = await res.json();
      setTurns((t) => t.map((turn, i) => (i === 0 ? { ...turn, a: data } : turn)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Ask the Risk Radar</h1>
        <p className="mt-1 text-sm text-muted">
          RAG over the internal corpus (circulars, policies, SOPs, complaints, incidents, audits). Every answer is grounded in cited sources.
        </p>
      </div>

      <Card>
        <div className="flex items-center gap-2">
          <Icon name="chat" size={18} className="text-navy-300" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && ask(q)}
            placeholder="Ask about a circular, policy gap, SLA or control…"
            className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-muted"
          />
          <button
            onClick={() => ask(q)}
            disabled={busy}
            className="rounded-lg bg-brand px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Thinking…" : "Ask"}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {SAMPLES.map((s) => (
            <button
              key={s}
              onClick={() => ask(s)}
              className="rounded-full border border-line bg-panel-2 px-3 py-1 text-[11px] text-soft hover:text-white"
            >
              {s}
            </button>
          ))}
        </div>
      </Card>

      <div className="space-y-4">
        {turns.map((t, i) => (
          <div key={i} className="space-y-2">
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-navy/25 px-4 py-2.5 text-sm text-white ring-1 ring-navy/40">
                {t.q}
              </div>
            </div>
            <Card>
              {!t.a ? (
                <div className="flex items-center gap-2 text-sm text-muted">
                  <Icon name="radar" size={16} className="radar-sweep" /> Retrieving &amp; reasoning over the corpus…
                </div>
              ) : (
                <>
                  <p className="text-sm leading-relaxed text-soft">{t.a.answer}</p>
                  {t.a.citations.length > 0 && (
                    <div className="mt-3 border-t border-line pt-3">
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Sources
                      </div>
                      <div className="space-y-2">
                        {t.a.citations.map((c, n) => (
                          <div key={c.id} className="flex gap-2.5 rounded-lg bg-panel-2/50 p-2.5">
                            <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-navy/25 text-[10px] font-bold text-navy-300">
                              {n + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-xs">
                                <span className="chip border-line bg-panel text-soft">{c.type}</span>
                                <span className="font-semibold text-white">{c.refNo ?? c.id}</span>
                                <span className="text-muted">· match {(c.score * 100).toFixed(0)}%</span>
                              </div>
                              <div className="mt-0.5 text-xs font-medium text-soft">{c.title}</div>
                              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{c.snippet}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="mt-3 flex items-center gap-1.5 text-[11px] text-muted">
                    <Icon name="spark" size={12} /> {t.a.modelInfo}
                  </div>
                </>
              )}
            </Card>
          </div>
        ))}
      </div>
    </div>
  );
}
