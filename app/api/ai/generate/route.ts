import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSessionCookie, sessionCookieName } from "@/lib/auth/session";
import { routeModelRequest } from "@/lib/ai/router";
import { isAiUserAllowed } from "@/lib/ai/access-control";
import type { TaskKind } from "@/lib/ai/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const taskKinds: TaskKind[] = [
  "planning", "architecture", "ui", "coding",
  "debugging", "review", "testing", "documentation"
];

export async function POST(request: Request) {
  const user = readSessionCookie(cookies().get(sessionCookieName)?.value);
  if (!user) {
    return NextResponse.json({ error: "Sign in with GitHub before requesting AI generation." }, { status: 401 });
  }
  if (!isAiUserAllowed(user.id)) return NextResponse.json({ error: "AI generation is restricted until the deployment owner adds your GitHub account to the server-side allowlist." }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "A task, system instruction and prompt are required." }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  if (typeof input.task !== "string" || !taskKinds.includes(input.task as TaskKind)) {
    return NextResponse.json({ error: "Unsupported task type." }, { status: 400 });
  }
  if (typeof input.system !== "string" || input.system.length > 8000 ||
      typeof input.prompt !== "string" || input.prompt.trim().length < 1 ||
      input.prompt.length > 20000) {
    return NextResponse.json({ error: "System text must be at most 8,000 characters and prompt must be 1–20,000 characters." }, { status: 400 });
  }

  const requestedTokens = typeof input.maxOutputTokens === "number" && Number.isFinite(input.maxOutputTokens)
    ? Math.floor(input.maxOutputTokens)
    : 900;

  try {
    const result = await routeModelRequest({
      task: input.task as TaskKind,
      system: input.system,
      prompt: input.prompt,
      maxOutputTokens: requestedTokens
    });
    return NextResponse.json({ result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "AI generation failed.";
    const status = message.startsWith("No AI provider is configured") ? 503
      : message.includes("rate limit") ? 429
      : 502;
    return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
