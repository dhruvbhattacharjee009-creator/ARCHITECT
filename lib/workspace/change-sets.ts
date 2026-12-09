import { isSafeWorkspacePath, type WorkspaceProject } from "@/lib/workspace/storage";

export type FileChangeStatus = "pending" | "approved" | "rejected" | "stale";
export type ProposedFileChange = { id: string; path: string; baseContent: string | null; proposedContent: string; baseUpdatedAt: string | null; createdAt: string; status: FileChangeStatus; reason?: string };
const MAX_PROPOSAL_BYTES = 1024 * 1024;

export function createFileChange(project: WorkspaceProject, path: string, proposedContent: string, id = crypto.randomUUID(), reason?: string): ProposedFileChange {
  if (!isSafeWorkspacePath(path)) throw new Error("Unsafe or invalid file path.");
  const file = project.files.find((item) => item.path === path);
  if (!file && project.files.length >= 300) throw new Error("Project file limit reached.");
  if (typeof proposedContent !== "string") throw new Error("Proposed content must be text.");
  if (new TextEncoder().encode(proposedContent).byteLength > MAX_PROPOSAL_BYTES) throw new Error("Proposed file exceeds the 1 MB limit.");
  if (file && proposedContent === file.content) throw new Error("There are no changes to review.");
  if (!file && !proposedContent.trim()) throw new Error("A new file cannot be empty.");
  return { id, path, baseContent: file?.content ?? null, proposedContent, baseUpdatedAt: file?.updatedAt ?? null, createdAt: new Date().toISOString(), status: "pending", reason };
}

export function getFileChangeState(project: WorkspaceProject, change: ProposedFileChange): FileChangeStatus {
  if (change.status !== "pending") return change.status;
  const current = project.files.find((item) => item.path === change.path);
  if (change.baseContent === null) return current ? "stale" : "pending";
  if (!current || current.content !== change.baseContent || current.updatedAt !== change.baseUpdatedAt) return "stale";
  return "pending";
}

export function applyFileChange(project: WorkspaceProject, change: ProposedFileChange): WorkspaceProject {
  const state = getFileChangeState(project, change);
  if (state === "stale") throw new Error("This proposal is stale because the project file changed. Create a fresh proposal.");
  if (state !== "pending") throw new Error("Only pending proposals can be approved.");
  const now = new Date().toISOString();
  const exists = project.files.some((file) => file.path === change.path);
  if (!exists && project.files.length >= 300) throw new Error("Project file limit reached.");
  return { ...project, files: exists ? project.files.map((file) => file.path === change.path ? { ...file, content: change.proposedContent, updatedAt: now } : file) : [...project.files, { path: change.path, content: change.proposedContent, updatedAt: now }] };
}

export function rejectFileChange(change: ProposedFileChange): ProposedFileChange {
  if (change.status !== "pending") throw new Error("Only pending proposals can be rejected.");
  return { ...change, status: "rejected" };
}

export function buildChangePreview(before: string | null, after: string): Array<{ kind: "remove" | "add" | "context"; text: string }> {
  const oldLines = (before ?? "").split("\n"); const newLines = after.split("\n");
  const rows: Array<{ kind: "remove" | "add" | "context"; text: string }> = [];
  if (before === null) { for (const text of newLines) rows.push({ kind: "add", text }); return rows; }
  let prefix = 0;
  while (prefix < oldLines.length && prefix < newLines.length && oldLines[prefix] === newLines[prefix]) { rows.push({ kind: "context", text: oldLines[prefix] }); prefix++; }
  let suffix = 0;
  while (suffix < oldLines.length - prefix && suffix < newLines.length - prefix && oldLines[oldLines.length - 1 - suffix] === newLines[newLines.length - 1 - suffix]) suffix++;
  for (let i = prefix; i < oldLines.length - suffix; i++) rows.push({ kind: "remove", text: oldLines[i] });
  for (let i = prefix; i < newLines.length - suffix; i++) rows.push({ kind: "add", text: newLines[i] });
  for (let i = oldLines.length - suffix; i < oldLines.length; i++) rows.push({ kind: "context", text: oldLines[i] });
  return rows;
}