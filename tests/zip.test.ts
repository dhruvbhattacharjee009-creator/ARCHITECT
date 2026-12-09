import test from "node:test";
import assert from "node:assert/strict";
import { createBuildReadyWorkspaceZip, createWorkspaceZip } from "../lib/workspace/zip";
import type { WorkspaceFile } from "../lib/workspace/storage";

const sample: WorkspaceFile[] = [
  { path: "README.md", content: "# Demo\n", updatedAt: "2026-12-09T00:00:00.000Z" },
  { path: "src/main.ts", content: "console.log('hello');", updatedAt: "2026-12-09T00:00:00.000Z" }
];

test("creates a ZIP with local headers, central directory and end record", () => {
  const zip = createWorkspaceZip(sample, new Date("2026-12-09T12:00:00Z"));
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint32(zip.length - 22, true), 0x06054b50);
  const end = zip.length - 22;
  assert.equal(view.getUint16(end + 10, true), 2);
  assert.ok(Array.from(zip).some((byte, index) => byte === 0x50 && zip[index + 1] === 0x4b && zip[index + 2] === 0x01 && zip[index + 3] === 0x02));
});

test("writes UTF-8 filenames and content", () => {
  const zip = createWorkspaceZip([{ path: "docs/नोट.md", content: "नमस्ते", updatedAt: "" }]);
  const text = new TextDecoder().decode(zip);
  assert.ok(text.includes("docs/नोट.md"));
  assert.ok(text.includes("नमस्ते"));
});

test("rejects unsafe and duplicate paths", () => {
  assert.throws(() => createWorkspaceZip([{ ...sample[0], path: "../oops" }]), /unsafe/);
  assert.throws(() => createWorkspaceZip([sample[0], { ...sample[0], content: "duplicate" }]), /duplicate/);
});

test("rejects files larger than the per-file limit", () => {
  assert.throws(() => createWorkspaceZip([{ ...sample[0], content: "x".repeat(1024 * 1024 + 1) }]), /1 MB/);
});

test("rejects empty and excessive file lists", () => {
  assert.throws(() => createWorkspaceZip([]), /1–302/);
  const tooMany = Array.from({ length: 303 }, (_, index) => ({ path: `file-${index}.txt`, content: "", updatedAt: "" }));
  assert.throws(() => createWorkspaceZip(tooMany), /1–302/);
});

test("build-ready ZIP includes the manual workflow and setup guide", () => {
  const zip = createBuildReadyWorkspaceZip(sample, new Date("2026-12-09T12:00:00Z"));
  const archiveText = new TextDecoder().decode(zip);
  assert.ok(archiveText.includes(".github/workflows/architect-build.yml"));
  assert.ok(archiveText.includes("ARCHITECT_BUILD_GUIDE.md"));
  assert.ok(archiveText.includes("workflow_dispatch"));
  assert.ok(archiveText.includes("persist-credentials: false"));
});

test("build-ready ZIP rejects collisions with reserved workflow paths", () => {
  assert.throws(() => createBuildReadyWorkspaceZip([
    ...sample,
    { path: ".github/workflows/architect-build.yml", content: "user file", updatedAt: "" }
  ]), /duplicate/);
});
