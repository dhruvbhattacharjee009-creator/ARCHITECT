import type { ModelRequest, ModelResponse } from "./types";
import { generateWithConfiguredProvider } from "./openai-compatible";
import { getProviderConfig } from "./provider-config";

export class NoFreeModelAvailableError extends Error {
  constructor() {
    super("No AI provider is configured. The deterministic project planner remains available.");
    this.name = "NoFreeModelAvailableError";
  }
}

/**
 * Calls only the provider explicitly configured by the server owner.
 * No hidden fallback, browser-side key, or simulated model response is used.
 */
export async function routeModelRequest(request: ModelRequest): Promise<ModelResponse> {
  if (!getProviderConfig()) throw new NoFreeModelAvailableError();
  return generateWithConfiguredProvider(request);
}
