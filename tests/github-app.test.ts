import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import {
  createGitHubAppJwt,
  createInstallationCookie,
  isGitHubAppConfigured,
  readInstallationCookie
} from "../lib/github-app/installation";
import type { SessionUser } from "../lib/auth/session";

const user: SessionUser = { id: 12345, login: "sample-user", name: null, avatarUrl: null };

test("installation cookie is signed and bound to the GitHub user", () => {
  const previous = process.env.ARCHITECT_SESSION_SECRET;
  process.env.ARCHITECT_SESSION_SECRET = "test-secret-with-at-least-32-characters";
  try {
    const cookie = createInstallationCookie(987654, user.id);
    assert.ok(cookie);
    assert.equal(readInstallationCookie(cookie, user), 987654);
    assert.equal(readInstallationCookie(cookie, { ...user, id: 999 }), null);
    assert.equal(readInstallationCookie(cookie + "tampered", user), null);
    assert.equal(readInstallationCookie(undefined, user), null);
  } finally {
    if (previous === undefined) delete process.env.ARCHITECT_SESSION_SECRET;
    else process.env.ARCHITECT_SESSION_SECRET = previous;
  }
});

test("GitHub App configuration requires all server credentials", () => {
  const names = ["ARCHITECT_SESSION_SECRET", "GITHUB_APP_ID", "GITHUB_APP_SLUG", "GITHUB_APP_PRIVATE_KEY"] as const;
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  try {
    for (const name of names) delete process.env[name];
    assert.equal(isGitHubAppConfigured(), false);
    process.env.ARCHITECT_SESSION_SECRET = "test-secret-with-at-least-32-characters";
    process.env.GITHUB_APP_ID = "123";
    process.env.GITHUB_APP_SLUG = "architect-demo";
    process.env.GITHUB_APP_PRIVATE_KEY = "not-a-real-key";
    assert.equal(isGitHubAppConfigured(), true);
  } finally {
    for (const name of names) {
      const value = previous[name];
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});

test("GitHub App JWT is signed and contains a short-lived app identity claim", () => {
  const names = ["ARCHITECT_SESSION_SECRET", "GITHUB_APP_ID", "GITHUB_APP_SLUG", "GITHUB_APP_PRIVATE_KEY"] as const;
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  try {
    process.env.ARCHITECT_SESSION_SECRET = "test-secret-with-at-least-32-characters";
    process.env.GITHUB_APP_ID = "123";
    process.env.GITHUB_APP_SLUG = "architect-demo";
    process.env.GITHUB_APP_PRIVATE_KEY = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    const token = createGitHubAppJwt(1_800_000_000);
    const parts = token.split(".");
    assert.equal(parts.length, 3);
    const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    assert.equal(header.alg, "RS256");
    assert.equal(payload.iss, "123");
    assert.equal(payload.iat, 1_799_999_940);
    assert.equal(payload.exp, 1_800_000_480);
  } finally {
    for (const name of names) {
      const value = previous[name];
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});
