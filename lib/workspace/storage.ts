export type WorkspaceFile = { path: string; content: string; updatedAt: string };
export type WorkspaceProject = { id: string; name: string; createdAt: string; files: WorkspaceFile[] };

const KEY = "architect.workspace.v1";
const MAX_FILES = 300;
const MAX_FILE_BYTES = 1024 * 1024;
const MAX_PROJECT_BYTES = 5 * 1024 * 1024;
const BLOCKED_NAMES = new Set([".env", ".env.local", ".env.production", ".env.development", "id_rsa", "id_ed25519", "credentials.json", "service-account.json"]);

export function isSafeWorkspacePath(path: string): boolean {
  if (!path || path.length > 240 || path.startsWith("/") || path.includes("\\") || /[\u0000-\u001f\u007f]/.test(path)) return false;
  const segments = path.split("/");
  if (segments.some((part) => !part || part === "." || part === "..")) return false;
  if (segments.some((part) => [".git", "node_modules", ".next"].includes(part.toLowerCase()))) return false;
  const fileName = segments[segments.length - 1].toLowerCase();
  if (BLOCKED_NAMES.has(fileName) || /\.(pem|key|p12|pfx)$/i.test(fileName)) return false;
  return true;
}

export function validateWorkspaceProject(value: unknown): WorkspaceProject {
  if (!value || typeof value !== "object") throw new Error("Backup does not contain a project.");
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.name !== "string" || !candidate.name.trim() || candidate.name.length > 80) throw new Error("Project name must contain 1–80 characters.");
  if (!Array.isArray(candidate.files) || candidate.files.length < 1 || candidate.files.length > MAX_FILES) throw new Error(`A project must contain 1–${MAX_FILES} files.`);
  const seen = new Set<string>();
  let totalBytes = 0;
  const files = candidate.files.map((item): WorkspaceFile => {
    if (!item || typeof item !== "object") throw new Error("Backup contains an invalid file entry.");
    const file = item as Record<string, unknown>;
    if (typeof file.path !== "string" || !isSafeWorkspacePath(file.path)) throw new Error(`Unsafe or invalid file path: ${String(file.path)}`);
    const normalized = file.path.toLowerCase();
    if (seen.has(normalized)) throw new Error(`Duplicate file path: ${file.path}`);
    seen.add(normalized);
    if (typeof file.content !== "string") throw new Error(`File content is invalid: ${file.path}`);
    const bytes = new TextEncoder().encode(file.content).byteLength;
    if (bytes > MAX_FILE_BYTES) throw new Error(`File exceeds the 1 MB limit: ${file.path}`);
    totalBytes += bytes;
    if (totalBytes > MAX_PROJECT_BYTES) throw new Error("Project exceeds the 5 MB total content limit.");
    return { path: file.path, content: file.content, updatedAt: typeof file.updatedAt === "string" ? file.updatedAt : new Date().toISOString() };
  });
  return {
    id: typeof candidate.id === "string" && candidate.id.length <= 100 ? candidate.id : crypto.randomUUID(),
    name: candidate.name.trim(),
    createdAt: typeof candidate.createdAt === "string" ? candidate.createdAt : new Date().toISOString(),
    files
  };
}

export function createProjectBackup(project: WorkspaceProject): string {
  const safeProject = validateWorkspaceProject(project);
  return JSON.stringify({ format: "architect-project-backup", version: 1, exportedAt: new Date().toISOString(), project: safeProject }, null, 2);
}

export function parseProjectBackup(raw: string): WorkspaceProject {
  if (new TextEncoder().encode(raw).byteLength > 6 * 1024 * 1024) throw new Error("Backup file is larger than 6 MB.");
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new Error("This is not a valid JSON backup."); }
  if (!parsed || typeof parsed !== "object") throw new Error("Invalid backup format.");
  const envelope = parsed as Record<string, unknown>;
  if (envelope.format !== "architect-project-backup" || envelope.version !== 1) throw new Error("Unsupported ARCHITECT backup format or version.");
  return validateWorkspaceProject(envelope.project);
}

export function loadProject(): WorkspaceProject | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return validateWorkspaceProject(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveProject(project: WorkspaceProject): void {
  localStorage.setItem(KEY, JSON.stringify(validateWorkspaceProject(project)));
}

export function createProject(name: string): WorkspaceProject {
  const now = new Date().toISOString();
  const project: WorkspaceProject = {
    id: crypto.randomUUID(),
    name: name.trim() || "Untitled project",
    createdAt: now,
    files: [
      { path: "README.md", content: "# My project\n\nCreated in ARCHITECT.\n", updatedAt: now },
      { path: "src/main.ts", content: 'const message = "Hello from ARCHITECT";\nconsole.log(message);\n', updatedAt: now },
      { path: "docs/PLAN.md", content: "# Build plan\n\nDescribe the goal and implementation steps here.\n", updatedAt: now }
    ]
  };
  saveProject(project);
  return project;
}
