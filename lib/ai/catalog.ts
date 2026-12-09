import type { ModelCandidate, TaskKind } from "./types";

// Candidate catalogue only. A candidate is not enabled until its provider,
// free allowance, terms, model ID and reliability have been verified.
const allTasks: TaskKind[] = [
  "planning", "architecture", "ui", "coding",
  "debugging", "review", "testing", "documentation"
];

export const modelCandidates: ModelCandidate[] = [
  {
    id: "google/gemma-family",
    provider: "Google / approved inference host",
    displayName: "Gemma",
    tasks: ["planning", "ui", "review", "documentation"],
    freeTier: true,
    status: "disabled",
    notes: "Candidate family; exact hosted endpoint and free quota must be verified."
  },
  {
    id: "qwen-coder-family",
    provider: "Approved inference host",
    displayName: "Qwen Coder",
    tasks: ["coding", "debugging", "testing", "architecture"],
    freeTier: true,
    status: "disabled",
    notes: "Candidate family; exact model ID, licence and free availability must be verified."
  },
  {
    id: "deepseek-family",
    provider: "Approved inference host",
    displayName: "DeepSeek",
    tasks: ["architecture", "coding", "debugging", "review"],
    freeTier: true,
    status: "disabled",
    notes: "Candidate family; do not assume a free endpoint is continuously available."
  },
  {
    id: "google-gemini-free-tier",
    provider: "Google AI Studio",
    displayName: "Gemini API free tier",
    tasks: allTasks,
    freeTier: true,
    status: "disabled",
    notes: "Only eligible models and current free-tier limits; user data policy must be disclosed."
  }
];

export function candidatesFor(task: TaskKind): ModelCandidate[] {
  return modelCandidates.filter(
    (candidate) => candidate.tasks.includes(task) &&
      candidate.freeTier &&
      candidate.status === "available"
  );
}
