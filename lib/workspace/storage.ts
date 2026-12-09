export type WorkspaceFile = { path: string; content: string; updatedAt: string };
export type WorkspaceProject = { id: string; name: string; createdAt: string; files: WorkspaceFile[] };

const KEY = "architect.workspace.v1";

export function loadProject(): WorkspaceProject | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as WorkspaceProject) : null;
  } catch {
    return null;
  }
}

export function saveProject(project: WorkspaceProject): void {
  localStorage.setItem(KEY, JSON.stringify(project));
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
