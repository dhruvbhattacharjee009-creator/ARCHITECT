import test from "node:test";
import assert from "node:assert/strict";
import { getProviderConfig, getPublicProviderStatus } from "../lib/ai/provider-config";

const keys = ["ARCHITECT_AI_GENERATION_ENABLED", "ARCHITECT_AI_BASE_URL", "ARCHITECT_AI_API_KEY", "ARCHITECT_AI_MODEL", "ARCHITECT_AI_PROVIDER"] as const;

function withEnv(values: Record<string, string | undefined>, run: () => void) {
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  for (const key of keys) {
    if (values[key] === undefined) delete process.env[key];
    else process.env[key] = values[key];
  }
  try { run(); }
  finally {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
}

test("provider remains disabled unless the explicit server switch is true", () => {
  withEnv({
    ARCHITECT_AI_GENERATION_ENABLED: "false",
    ARCHITECT_AI_BASE_URL: "https://example.test/v1",
    ARCHITECT_AI_API_KEY: "secret",
    ARCHITECT_AI_MODEL: "model"
  }, () => {
    assert.equal(getProviderConfig(), null);
    assert.equal(getPublicProviderStatus().configured, false);
  });
});

test("provider requires complete credentials and an HTTPS endpoint", () => {
  withEnv({
    ARCHITECT_AI_GENERATION_ENABLED: "true",
    ARCHITECT_AI_BASE_URL: "http://example.test/v1",
    ARCHITECT_AI_API_KEY: "secret",
    ARCHITECT_AI_MODEL: "model"
  }, () => assert.equal(getProviderConfig(), null));
  withEnv({
    ARCHITECT_AI_GENERATION_ENABLED: "true",
    ARCHITECT_AI_BASE_URL: "https://example.test/v1",
    ARCHITECT_AI_API_KEY: "",
    ARCHITECT_AI_MODEL: "model"
  }, () => assert.equal(getProviderConfig(), null));
});

test("provider status exposes public metadata but never the API key", () => {
  withEnv({
    ARCHITECT_AI_GENERATION_ENABLED: "true",
    ARCHITECT_AI_BASE_URL: "https://example.test/v1",
    ARCHITECT_AI_API_KEY: "never-expose-this",
    ARCHITECT_AI_MODEL: "test-model",
    ARCHITECT_AI_PROVIDER: "Test provider"
  }, () => {
    assert.deepEqual(getPublicProviderStatus(), {
      configured: true,
      provider: "Test provider",
      model: "test-model",
      protocol: "OpenAI-compatible",
      accessAllowlistConfigured: false
    });
    assert.equal(JSON.stringify(getPublicProviderStatus()).includes("never-expose-this"), false);
  });
});
