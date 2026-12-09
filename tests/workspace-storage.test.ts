import test from "node:test";
import assert from "node:assert/strict";
import {
  createProjectBackup,
  isSafeWorkspacePath,
  parseProjectBackup,
  validateWorkspaceProject,
  type WorkspaceProject
} from "../lib/workspace/storage";

const sample: WorkspaceProject = {
  id: "project-test-1",
  name: "Sample app",
  createdAt: "2026-12-09T00:00:00.000Z",
  files: [
    { path: "README.md", content: "# Sample\n", updatedAt: "2026-12-09T00:00:00.000Z" },
    { path: "src/main.ts", content: "console.log('ok');\n", updatedAt: "2026-12-09T00:00:00.000Z" }
  ]
};

test("backup export and restore preserve project files", () => {
  const restored = parseProjectBackup(createProjectBackup(sample));
  assert.equal(restored.name, sample.name);
  assert.deepEqual(restored.files.map((file) => [file.path, file.content]), sample.files.map((file) => [file.path, file.content]));
});

test("workspace paths reject traversal, absolute paths and unsafe directories", () => {
  for (const path of ["../secret.txt", "src/../../secret", "/etc/passwd", "src\\main.ts", "node_modules/pkg/index.js", ".git/config"]) {
    assert.equal(isSafeWorkspacePath(path), false, path);
  }
  assert.equal(isSafeWorkspacePath("src/components/App.tsx"), true);
});

test("project validation rejects duplicate paths regardless of case", () => {
  assert.throws(() => validateWorkspaceProject({
    ...sample,
    files: [
      { path: "src/App.tsx", content: "", updatedAt: "" },
      { path: "SRC/app.tsx", content: "", updatedAt: "" }
    ]
  }), /Duplicate file path/);
});

test("project validation rejects secret-like files", () => {
  assert.throws(() => validateWorkspaceProject({
    ...sample,
    files: [{ path: ".env", content: "TOKEN=secret", updatedAt: "" }]
  }), /Unsafe or invalid file path/);
});

test("project validation enforces per-file size limits", () => {
  assert.throws(() => validateWorkspaceProject({
    ...sample,
    files: [{ path: "large.txt", content: "x".repeat(1024 * 1024 + 1), updatedAt: "" }]
  }), /1 MB limit/);
});

test("backup parser rejects unknown formats", () => {
  assert.throws(() => parseProjectBackup(JSON.stringify({ format: "other", version: 1, project: sample })), /Unsupported/);
});
