/**
 * Pluggable LLM client.
 *
 * Default provider is "mock" so the demo runs with zero external dependencies
 * or API keys. To run on the bank's Neev platform (or any OpenAI-compatible
 * endpoint), set the following environment variables:
 *
 *   LLM_PROVIDER=neev            # or "openai"
 *   LLM_BASE_URL=https://neev.internal/v1
 *   LLM_API_KEY=********
 *   LLM_MODEL=neev-llm-pro       # model name exposed by Neev
 *
 * The rest of the application is provider-agnostic — only this file changes.
 */

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMResult {
  text: string;
  model: string;
  provider: string;
}

const provider = process.env.LLM_PROVIDER ?? "mock";

export function llmInfo(): string {
  if (provider === "mock") return "Neev LLM (demo mock) · grounded on internal RAG corpus";
  const model = process.env.LLM_MODEL ?? "unknown-model";
  return `Neev · ${provider} · ${model}`;
}

export async function chat(
  messages: ChatMessage[],
  opts: { temperature?: number; maxTokens?: number; mock?: () => string } = {}
): Promise<LLMResult> {
  if (provider === "mock") {
    const text = opts.mock ? opts.mock() : mockFallback(messages);
    return { text, model: "neev-mock", provider: "mock" };
  }

  const baseUrl = process.env.LLM_BASE_URL ?? "https://api.openai.com/v1";
  const apiKey = process.env.LLM_API_KEY ?? "";
  const model = process.env.LLM_MODEL ?? "gpt-4o-mini";

  try {
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: opts.temperature ?? 0.2,
        max_tokens: opts.maxTokens ?? 700,
      }),
    });
    if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
    const data = await res.json();
    const text: string = data?.choices?.[0]?.message?.content ?? "";
    return { text, model, provider };
  } catch {
    // Never break the demo — gracefully fall back to the grounded mock.
    const text = opts.mock ? opts.mock() : mockFallback(messages);
    return { text, model: "neev-mock(fallback)", provider: "mock" };
  }
}

function mockFallback(messages: ChatMessage[]): string {
  const last = [...messages].reverse().find((m) => m.role === "user");
  return (
    "Based on the retrieved internal documents and RBI guidelines, here is a grounded summary. " +
    (last?.content?.slice(0, 280) ?? "")
  );
}
