import { isAiAccessAllowlistConfigured } from "./access-control";
export type ProviderConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
  provider: string;
};

export function getProviderConfig(): ProviderConfig | null {
  const baseUrl = process.env.ARCHITECT_AI_BASE_URL?.trim();
  const apiKey = process.env.ARCHITECT_AI_API_KEY?.trim();
  const model = process.env.ARCHITECT_AI_MODEL?.trim();
  const provider = process.env.ARCHITECT_AI_PROVIDER?.trim() || "OpenAI-compatible provider";

  // Keep generation off until authenticated workspace access is implemented.
  if (process.env.ARCHITECT_AI_GENERATION_ENABLED !== "true") return null;
  if (!baseUrl || !apiKey || !model) return null;

  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    return null;
  }

  // The endpoint is server configuration only, never accepted from a user request.
  // HTTPS is mandatory because prompts and credentials travel to this host.
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) return null;

  return {
    baseUrl: baseUrl.replace(/\/+$/, ""),
    apiKey,
    model,
    provider
  };
}

export function getPublicProviderStatus() {
  const config = getProviderConfig();
  return config
    ? { configured: true, provider: config.provider, model: config.model, protocol: "OpenAI-compatible" as const, accessAllowlistConfigured: isAiAccessAllowlistConfigured() }
    : { configured: false, provider: null, model: null, protocol: null, accessAllowlistConfigured: isAiAccessAllowlistConfigured(), reason: "No complete server-side provider configuration is present." };
}
