import { isSafeWorkspacePath } from "../workspace/storage";

export type BuildFile = { path: string; content: string };
export type BuildChange = { path: string; content: string; reason?: string };
export type BuildReview = { approved: boolean; issues: string[] };

function parseJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const value: unknown = JSON.parse(cleaned);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("The model returned an invalid JSON object.");
  return value as Record<string, unknown>;
}

export function parseBuildChanges(raw: string): BuildChange[] {
  const parsed = parseJsonObject(raw);
  if (!Array.isArray(parsed.changes) || parsed.changes.length < 1 || parsed.changes.length > 8) {
    throw new Error("The coding stage must return between 1 and 8 file changes.");
  }
  const seen = new Set<string>();
  return parsed.changes.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("A generated file change is invalid.");
    const change = item as Record<string, unknown>;
    if (typeof change.path !== "string" || !isSafeWorkspacePath(change.path)) throw new Error("The model proposed an unsafe file path.");
    if (typeof change.content !== "string" || new TextEncoder().encode(change.content).byteLength > 1024 * 1024) {
      throw new Error("Generated file content must be text under 1 MB.");
    }
    const key = change.path.toLowerCase();
    if (seen.has(key)) throw new Error("The model returned a duplicate file path.");
    seen.add(key);
    return { path: change.path, content: change.content, reason: typeof change.reason === "string" ? change.reason.slice(0, 300) : undefined };
  });
}

export function parseBuildReview(raw: string): BuildReview {
  const parsed = parseJsonObject(raw);
  if (typeof parsed.approved !== "boolean" || !Array.isArray(parsed.issues) ||
      parsed.issues.some((item) => typeof item !== "string")) {
    throw new Error("The review stage returned an invalid review. Changes were not released.");
  }
  return { approved: parsed.approved, issues: parsed.issues.slice(0, 12).map((item) => item.slice(0, 500)) };
}

export function serializeBuildChanges(changes: BuildChange[]): string {
  return JSON.stringify({ changes });
}
