import { candidatesFor } from "./catalog";
import type { ModelRequest, ModelResponse, TaskKind } from "./types";

export class NoFreeModelAvailableError extends Error {
  constructor(task: TaskKind) {
    super(`No verified free model is currently available for task: ${task}`);
    this.name = "NoFreeModelAvailableError";
  }
}

/**
 * Safe placeholder for the provider adapter layer.
 * Provider integrations will be added only after live quota, terms,
 * authentication, and data-handling behavior are verified.
 */
export async function routeModelRequest(
  request: ModelRequest
): Promise<ModelResponse> {
  const candidates = candidatesFor(request.task);
  if (candidates.length === 0) {
    throw new NoFreeModelAvailableError(request.task);
  }

  // Deliberately fail closed until a real, verified adapter is registered.
  throw new Error(
    `Free model candidates exist for ${request.task}, but no provider adapter is enabled yet.`
  );
}
