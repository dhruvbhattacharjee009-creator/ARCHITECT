/**
 * AI generation is deny-by-default. Deployment owners must explicitly allow
 * GitHub numeric user IDs before any authenticated account can consume inference.
 * This is an access allowlist, not a substitute for a distributed quota service.
 */
export function isAiUserAllowed(userId: number): boolean {
  if (!Number.isSafeInteger(userId) || userId <= 0) return false;
  const raw = process.env.ARCHITECT_AI_ALLOWED_GITHUB_IDS?.trim();
  if (!raw) return false;
  const allowed = new Set(raw.split(",").map((value) => value.trim()).filter(Boolean));
  return allowed.has(String(userId));
}

export function isAiAccessAllowlistConfigured(): boolean {
  return Boolean(process.env.ARCHITECT_AI_ALLOWED_GITHUB_IDS?.split(",").some((value) => /^\d+$/.test(value.trim())));
}
