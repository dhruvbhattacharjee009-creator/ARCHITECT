import test from "node:test";
import assert from "node:assert/strict";
import { isAiAccessAllowlistConfigured, isAiUserAllowed } from "../lib/ai/access-control";

const key = "ARCHITECT_AI_ALLOWED_GITHUB_IDS";

function withAllowlist(value: string | undefined, run: () => void) {
  const previous = process.env[key];
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
  try { run(); }
  finally {
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
  }
}

test("AI access is denied when the allowlist is absent or malformed", () => {
  withAllowlist(undefined, () => {
    assert.equal(isAiAccessAllowlistConfigured(), false);
    assert.equal(isAiUserAllowed(12345), false);
  });
  withAllowlist("not-a-number, ", () => {
    assert.equal(isAiAccessAllowlistConfigured(), false);
    assert.equal(isAiUserAllowed(12345), false);
  });
});

test("AI access accepts only explicitly listed numeric GitHub IDs", () => {
  withAllowlist("12345, 67890", () => {
    assert.equal(isAiAccessAllowlistConfigured(), true);
    assert.equal(isAiUserAllowed(12345), true);
    assert.equal(isAiUserAllowed(67890), true);
    assert.equal(isAiUserAllowed(99999), false);
    assert.equal(isAiUserAllowed(0), false);
    assert.equal(isAiUserAllowed(-1), false);
  });
});
