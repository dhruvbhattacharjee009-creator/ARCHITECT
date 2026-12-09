import type { ModelRequest, ModelResponse } from "./types";
import { getProviderConfig } from "./provider-config";

type ChatCompletionPayload = {
  choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
  model?: string;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
};

export async function generateWithConfiguredProvider(request: ModelRequest): Promise<ModelResponse> {
  const config = getProviderConfig();
  if (!config) throw new Error("AI provider is not configured.");

  const endpoint = `${config.baseUrl}/chat/completions`;
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${config.apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: "system", content: request.system },
          { role: "user", content: request.prompt }
        ],
        max_tokens: Math.min(Math.max(request.maxOutputTokens ?? 900, 64), 1600),
        temperature: 0.2
      }),
      signal: AbortSignal.timeout(45_000),
      cache: "no-store"
    });
  } catch {
    throw new Error("The configured AI provider could not be reached. Check its endpoint and availability.");
  }

  if (response.status === 429) throw new Error("The AI provider rate limit or free quota has been reached.");
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("The AI provider rejected the server-side credentials or access.");
    }
    throw new Error(`The AI provider returned HTTP ${response.status}.`);
  }

  let payload: ChatCompletionPayload;
  try {
    payload = await response.json() as ChatCompletionPayload;
  } catch {
    throw new Error("The AI provider returned an unreadable response.");
  }

  const raw = payload.choices?.[0]?.message?.content;
  const text = typeof raw === "string"
    ? raw.trim()
    : Array.isArray(raw)
      ? raw.map((part) => part.text ?? "").join("").trim()
      : "";

  if (!text) throw new Error("The AI provider returned no generated text.");

  return {
    text,
    model: payload.model || config.model,
    provider: config.provider,
    usage: {
      inputTokens: payload.usage?.prompt_tokens,
      outputTokens: payload.usage?.completion_tokens
    }
  };
}
