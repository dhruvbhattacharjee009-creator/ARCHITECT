import { isAiAccessAllowlistConfigured } from "./access-control";
import type { TaskKind } from "./types";

export type ProviderConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
  provider: string;
};

const DEFAULT_CLOUDFLARE_MODEL = "@cf/zai-org/glm-4.7-flash";

function getTaskModel(task?: TaskKind): string | undefined {
  if (!task) return undefined;
  const suffix = task.replace(/[^a-z]/gi, "_").toUpperCase();
  return process.env[`ARCHITECT_AI_MODEL_${suffix}`]?.trim() || undefined;
}

export function getProviderConfig(task?: TaskKind): ProviderConfig | null {
  if (process.env.ARCHITECT_AI_GENERATION_ENABLED !== "true") return null;

  const providerType = process.env.ARCHITECT_AI_PROVIDER_TYPE?.trim().toLowerCase();

  if (providerType === "cloudflare-workers-ai") {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
    const apiKey = process.env.CLOUDFLARE_API_TOKEN?.trim();
    const model = getTaskModel(task) || process.env.ARCHITECT_AI_MODEL?.trim() || DEFAULT_CLOUDFLARE_MODEL;
    if (!accountId || !/^[a-f0-9]{32}$/i.test(accountId) || !apiKey || !model) return null;

    return {
      baseUrl: `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1`,
      apiKey,
      model,
      provider: process.env.ARCHITECT_AI_PROVIDER?.trim() || "Cloudflare Workers AI"
    };
  }

  const baseUrl = process.env.ARCHITECT_AI_BASE_URL?.trim();
  const apiKey = process.env.ARCHITECT_AI_API_KEY?.trim();
  const model = getTaskModel(task) || process.env.ARCHITECT_AI_MODEL?.trim();
  const provider = process.env.ARCHITECT_AI_PROVIDER?.trim() || "OpenAI-compatible provider";
  if (!baseUrl || !apiKey || !model) return null;

  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) return null;

  return { baseUrl: baseUrl.replace(/\/+$/, ""), apiKey, model, provider };
}

export function getPublicProviderStatus() {
  const config = getProviderConfig();
  return config
    ? { configured: true, provider: config.provider, model: config.model, protocol: "OpenAI-compatible" as const, accessAllowlistConfigured: isAiAccessAllowlistConfigured() }
    : { configured: false, provider: null, model: null, protocol: null, accessAllowlistConfigured: isAiAccessAllowlistConfigured(), reason: "No complete server-side provider configuration is present." };
}
