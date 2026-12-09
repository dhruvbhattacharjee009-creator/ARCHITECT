import test from "node:test";
import assert from "node:assert/strict";
import { parseBuildChanges, parseBuildReview, serializeBuildChanges } from "../lib/ai/build-pipeline";

test("build parser accepts safe complete file changes", () => {
  const changes = parseBuildChanges(JSON.stringify({ changes: [{ path: "src/app.ts", content: "export const ready = true;", reason: "Add app entry" }] }));
  assert.equal(changes[0].path, "src/app.ts");
  assert.equal(changes[0].content, "export const ready = true;");
});

test("build parser rejects traversal and duplicate paths", () => {
  assert.throws(() => parseBuildChanges(JSON.stringify({ changes: [{ path: "../secret", content: "x" }] })), /unsafe/i);
  assert.throws(() => parseBuildChanges(JSON.stringify({ changes: [{ path: "A.ts", content: "x" }, { path: "a.ts", content: "y" }] })), /duplicate/i);
});

test("build parser rejects oversized and malformed output", () => {
  assert.throws(() => parseBuildChanges(JSON.stringify({ changes: [{ path: "a.ts", content: "x".repeat(1024 * 1024 + 1) }] })), /1 MB/i);
  assert.throws(() => parseBuildChanges("not json"));
  assert.throws(() => parseBuildChanges(JSON.stringify({ changes: [] })));
});

test("review parser fails closed on malformed or unapproved output", () => {
  assert.deepEqual(parseBuildReview(JSON.stringify({ approved: true, issues: [] })), { approved: true, issues: [] });
  assert.deepEqual(parseBuildReview(JSON.stringify({ approved: false, issues: ["Missing validation"] })), { approved: false, issues: ["Missing validation"] });
  assert.throws(() => parseBuildReview(JSON.stringify({ approved: "yes", issues: [] })));
});

test("build changes serialize as a JSON object", () => {
  assert.deepEqual(JSON.parse(serializeBuildChanges([{ path: "a.ts", content: "x" }])), { changes: [{ path: "a.ts", content: "x" }] });
});
