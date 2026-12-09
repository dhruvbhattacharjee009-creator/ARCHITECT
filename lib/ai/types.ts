export type TaskKind =
  | "planning"
  | "architecture"
  | "ui"
  | "coding"
  | "debugging"
  | "review"
  | "testing"
  | "documentation";

export type ProviderStatus = "available" | "rate_limited" | "unavailable" | "disabled";

export interface ModelCandidate {
  id: string;
  provider: string;
  displayName: string;
  tasks: TaskKind[];
  freeTier: boolean;
  status: ProviderStatus;
  maxContextTokens?: number;
  notes?: string;
}

export interface ModelRequest {
  task: TaskKind;
  system: string;
  prompt: string;
  maxOutputTokens?: number;
}

export interface ModelResponse {
  text: string;
  model: string;
  provider: string;
  usage?: { inputTokens?: number; outputTokens?: number };
}
