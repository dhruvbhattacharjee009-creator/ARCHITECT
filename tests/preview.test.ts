import test from "node:test";
import assert from "node:assert/strict";
import { buildIsolatedHtmlDocument, isPreviewSizeAllowed } from "../lib/workspace/preview";

test("preview injects restrictive policy inside an attributed head element", () => {
  const document = buildIsolatedHtmlDocument("<html><head lang=\"en\"></head><body>Hello</body></html>");
  assert.match(document, /<head lang="en"><meta http-equiv="Content-Security-Policy"/);
  assert.match(document, /connect-src 'none'/);
});

test("preview adds a head when a full document has no head", () => {
  const document = buildIsolatedHtmlDocument("<html><body>Safe</body></html>");
  assert.match(document, /<html><head><meta http-equiv="Content-Security-Policy"/);
});

test("preview wraps an HTML fragment and enforces byte limit", () => {
  const document = buildIsolatedHtmlDocument("<h1>Demo</h1>");
  assert.match(document, /<body><h1>Demo<\/h1><\/body>/);
  assert.equal(isPreviewSizeAllowed("x".repeat(300_000)), true);
  assert.equal(isPreviewSizeAllowed("x".repeat(300_001)), false);
});
