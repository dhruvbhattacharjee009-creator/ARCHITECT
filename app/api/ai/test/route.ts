import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSessionCookie, sessionCookieName } from "@/lib/auth/session";
import { routeModelRequest } from "@/lib/ai/router";
import { isAiUserAllowed } from "@/lib/ai/access-control";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A user-triggered, low-token connectivity check. It is never run automatically. */
export async function POST() {
  const user = readSessionCookie(cookies().get(sessionCookieName)?.value);
  if (!user) return NextResponse.json({ error: "Sign in with GitHub before testing the AI connection." }, { status: 401 });
  if (!isAiUserAllowed(user.id)) return NextResponse.json({ error: "Your GitHub account is not on the AI access allowlist." }, { status: 403 });

  try {
    const result = await routeModelRequest({
      task: "documentation",
      system: "You are the ARCHITECT connection checker. Reply with exactly: ARCHITECT AI connection successful.",
      prompt: "Confirm that you can receive and return a short text response.",
      maxOutputTokens: 48
    });
    return NextResponse.json({
      ok: result.text.toLowerCase().includes("architect ai connection successful"),
      provider: result.provider,
      model: result.model,
      usage: result.usage,
      message: result.text.slice(0, 240)
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "AI connection test failed.";
    const status = message.startsWith("No AI provider is configured") ? 503 : message.includes("rate limit") ? 429 : 502;
    return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
