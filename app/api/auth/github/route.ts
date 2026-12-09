import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { isAuthConfigured } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isAuthConfigured()) {
    return NextResponse.json({
      error: "GitHub sign-in is not configured. The site operator must add the OAuth credentials and session secret."
    }, { status: 503 });
  }

  const state = randomBytes(32).toString("hex");
  const target = new URL("https://github.com/login/oauth/authorize");
  target.searchParams.set("client_id", process.env.GITHUB_CLIENT_ID!);
  target.searchParams.set("redirect_uri", process.env.ARCHITECT_GITHUB_REDIRECT_URI!);
  target.searchParams.set("scope", "read:user");
  target.searchParams.set("state", state);

  const response = NextResponse.redirect(target);
  response.cookies.set("architect_oauth_state", state, {
    httpOnly: true,
    secure: new URL(request.url).protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: 600
  });
  return response;
}
