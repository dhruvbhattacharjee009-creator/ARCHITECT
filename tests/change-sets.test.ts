import test from "node:test";
import assert from "node:assert/strict";
import { applyFileChange, buildChangePreview, createFileChange, getFileChangeState, rejectFileChange } from "../lib/workspace/change-sets";
import type { WorkspaceProject } from "../lib/workspace/storage";

const project: WorkspaceProject = {
  id: "p1", name: "Demo", createdAt: "2026-12-09T00:00:00.000Z",
  files: [{ path: "src/main.ts", content: "const answer = 1;\nconsole.log(answer);\n", updatedAt: "2026-12-09T00:00:00.000Z" }]
};

test("proposal approval applies only the reviewed file content", () => {
  const proposal = createFileChange(project, "src/main.ts", "const answer = 42;\nconsole.log(answer);\n", "change-1");
  const updated = applyFileChange(project, proposal);
  assert.equal(updated.files[0].content, proposal.proposedContent);
  assert.equal(updated.name, project.name);
});

test("stale proposals cannot overwrite newer edits", () => {
  const proposal = createFileChange(project, "src/main.ts", "new content", "change-2");
  const edited = { ...project, files: [{ ...project.files[0], content: "user edit", updatedAt: "2026-12-09T00:01:00.000Z" }] };
  assert.equal(getFileChangeState(edited, proposal), "stale");
  assert.throws(() => applyFileChange(edited, proposal), /stale/);
});

test("proposal rejects unsafe paths", () => {
  assert.throws(() => createFileChange(project, "../secret", "x"), /Unsafe/);
});

test("approval can safely create a new file", () => {
  const proposal = createFileChange(project, "src/new.ts", "export const value = 7;", "change-new");
  const updated = applyFileChange(project, proposal);
  assert.equal(updated.files.length, 2);
  assert.equal(updated.files[1].path, "src/new.ts");
  assert.equal(updated.files[1].content, "export const value = 7;");
});

test("new-file proposal becomes stale if the path is created before approval", () => {
  const proposal = createFileChange(project, "src/new.ts", "new content", "change-collision");
  const changed = { ...project, files: [...project.files, { path: "src/new.ts", content: "user-created", updatedAt: "2026-12-09T00:02:00.000Z" }] };
  assert.equal(getFileChangeState(changed, proposal), "stale");
  assert.throws(() => applyFileChange(changed, proposal), /stale/);
});

test("rejected proposals cannot be applied", () => {
  const proposal = createFileChange(project, "src/main.ts", "new content", "change-3");
  const rejected = rejectFileChange(proposal);
  assert.equal(rejected.status, "rejected");
  assert.throws(() => applyFileChange(project, rejected), /Only pending/);
});

test("preview identifies changed and unchanged lines", () => {
  assert.deepEqual(buildChangePreview("a\nb\nc", "a\nB\nc"), [
    { kind: "context", text: "a" },
    { kind: "remove", text: "b" },
    { kind: "add", text: "B" },
    { kind: "context", text: "c" }
  ]);
});
