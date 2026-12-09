import { createHmac, timingSafeEqual } from "node:crypto";

export type SessionUser = {
  id: number;
  login: string;
  name: string | null;
  avatarUrl: string | null;
};

type SessionPayload = { user: SessionUser; expiresAt: number };

const COOKIE_NAME = "architect_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;

function secret(): string | null {
  const value = process.env.ARCHITECT_SESSION_SECRET;
  return value && value.length >= 32 ? value : null;
}

function signature(value: string, key: string): string {
  return createHmac("sha256", key).update(value).digest("base64url");
}

export function createSessionCookie(user: SessionUser): string | null {
  const key = secret();
  if (!key) return null;
  const payload: SessionPayload = {
    user,
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_SECONDS
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${signature(encoded, key)}`;
}

export function readSessionCookie(value?: string): SessionUser | null {
  const key = secret();
  if (!key || !value) return null;
  const [encoded, supplied, extra] = value.split(".");
  if (!encoded || !supplied || extra) return null;

  const expected = signature(encoded, key);
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!payload.expiresAt || payload.expiresAt <= Math.floor(Date.now() / 1000)) return null;
    if (!payload.user || !Number.isInteger(payload.user.id) || !payload.user.login) return null;
    return payload.user;
  } catch {
    return null;
  }
}

export const sessionCookieName = COOKIE_NAME;
export const sessionMaxAge = SESSION_SECONDS;

export function isAuthConfigured(): boolean {
  return Boolean(
    process.env.GITHUB_CLIENT_ID &&
    process.env.GITHUB_CLIENT_SECRET &&
    process.env.ARCHITECT_GITHUB_REDIRECT_URI &&
    secret()
  );
}
