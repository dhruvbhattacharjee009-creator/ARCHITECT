import type { ModelRequest, ModelResponse } from "./types";
import { generateWithConfiguredProvider } from "./openai-compatible";
import { getProviderConfig } from "./provider-config";

export class NoFreeModelAvailableError extends Error {
  constructor() {
    super("No AI provider is configured. The deterministic project planner remains available.");
    this.name = "NoFreeModelAvailableError";
  }
}

/** Routes each task to its configured model, falling back only to the configured default. */
export async function routeModelRequest(request: ModelRequest): Promise<ModelResponse> {
  const config = getProviderConfig(request.task);
  if (!config) throw new NoFreeModelAvailableError();
  return generateWithConfiguredProvider(request, config);
}
