import { isSafeWorkspacePath, type WorkspaceProject } from "@/lib/workspace/storage";

export type FileChangeStatus = "pending" | "approved" | "rejected" | "stale";
export type ProposedFileChange = {
  id: string;
  path: string;
  baseContent: string;
  proposedContent: string;
  baseUpdatedAt: string;
  createdAt: string;
  status: FileChangeStatus;
};

const MAX_PROPOSAL_BYTES = 1024 * 1024;

export function createFileChange(
  project: WorkspaceProject,
  path: string,
  proposedContent: string,
  id = crypto.randomUUID()
): ProposedFileChange {
  if (!isSafeWorkspacePath(path)) throw new Error("Unsafe or invalid file path.");
  const file = project.files.find((item) => item.path === path);
  if (!file) throw new Error("The target file no longer exists.");
  if (typeof proposedContent !== "string") throw new Error("Proposed content must be text.");
  if (new TextEncoder().encode(proposedContent).byteLength > MAX_PROPOSAL_BYTES) {
    throw new Error("Proposed file exceeds the 1 MB limit.");
  }
  if (proposedContent === file.content) throw new Error("There are no changes to review.");
  return {
    id,
    path,
    baseContent: file.content,
    proposedContent,
    baseUpdatedAt: file.updatedAt,
    createdAt: new Date().toISOString(),
    status: "pending"
  };
}

export function getFileChangeState(project: WorkspaceProject, change: ProposedFileChange): FileChangeStatus {
  if (change.status !== "pending") return change.status;
  const current = project.files.find((item) => item.path === change.path);
  if (!current || current.content !== change.baseContent || current.updatedAt !== change.baseUpdatedAt) return "stale";
  return "pending";
}

export function applyFileChange(project: WorkspaceProject, change: ProposedFileChange): WorkspaceProject {
  const state = getFileChangeState(project, change);
  if (state === "stale") throw new Error("This proposal is stale because the file changed. Create a fresh proposal.");
  if (state !== "pending") throw new Error("Only pending proposals can be approved.");
  const now = new Date().toISOString();
  return {
    ...project,
    files: project.files.map((file) => file.path === change.path
      ? { ...file, content: change.proposedContent, updatedAt: now }
      : file)
  };
}

export function rejectFileChange(change: ProposedFileChange): ProposedFileChange {
  if (change.status !== "pending") throw new Error("Only pending proposals can be rejected.");
  return { ...change, status: "rejected" };
}

/** A compact line-level preview. It intentionally avoids applying fuzzy edits. */
export function buildChangePreview(before: string, after: string): Array<{ kind: "remove" | "add" | "context"; text: string }> {
  const oldLines = before.split("\n");
  const newLines = after.split("\n");
  const rows: Array<{ kind: "remove" | "add" | "context"; text: string }> = [];
  let prefix = 0;
  while (prefix < oldLines.length && prefix < newLines.length && oldLines[prefix] === newLines[prefix]) {
    rows.push({ kind: "context", text: oldLines[prefix] });
    prefix++;
  }
  let suffix = 0;
  while (suffix < oldLines.length - prefix && suffix < newLines.length - prefix &&
    oldLines[oldLines.length - 1 - suffix] === newLines[newLines.length - 1 - suffix]) suffix++;
  for (let i = prefix; i < oldLines.length - suffix; i++) rows.push({ kind: "remove", text: oldLines[i] });
  for (let i = prefix; i < newLines.length - suffix; i++) rows.push({ kind: "add", text: newLines[i] });
  for (let i = oldLines.length - suffix; i < oldLines.length; i++) rows.push({ kind: "context", text: oldLines[i] });
  return rows;
}
