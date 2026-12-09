import type { ModelCandidate, TaskKind } from "./types";

const allTasks: TaskKind[] = ["planning", "architecture", "ui", "coding", "debugging", "review", "testing", "documentation"];

/** Starter candidates documented as available on Cloudflare's Workers Free plan.
 * Eligibility and capacity can change; the provider remains authoritative at runtime.
 */
export const cloudflareModelCandidates: ModelCandidate[] = [
  {
    id: "@cf/zai-org/glm-4.7-flash",
    provider: "Cloudflare Workers AI",
    displayName: "GLM-4.7-Flash",
    tasks: allTasks,
    freeTier: true,
    status: "available",
    maxContextTokens: 131072,
    notes: "Free-plan candidate for coding and general tasks."
  },
  {
    id: "@cf/google/gemma-4-26b-a4b-it",
    provider: "Cloudflare Workers AI",
    displayName: "Gemma 4 26B A4B",
    tasks: allTasks,
    freeTier: true,
    status: "available",
    notes: "Free-plan candidate for planning, review and general tasks."
  }
];

export function getCloudflareModelCandidates(): ModelCandidate[] {
  return cloudflareModelCandidates.map((candidate) => ({ ...candidate, tasks: [...candidate.tasks] }));
}
