import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSessionCookie, isAuthConfigured, sessionCookieName, sessionMaxAge, type SessionUser } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sameValue(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");
  const storedState = cookies().get("architect_oauth_state")?.value;

  const fail = (message: string, status = 400) => {
    const response = NextResponse.json({ error: message }, { status });
    response.cookies.delete("architect_oauth_state");
    return response;
  };

  if (!isAuthConfigured()) return fail("GitHub sign-in is not configured.", 503);
  if (!code || !returnedState || !storedState || !sameValue(returnedState, storedState)) {
    return fail("Sign-in could not be verified. Please try again.");
  }

  try {
    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: process.env.ARCHITECT_GITHUB_REDIRECT_URI
      }),
      cache: "no-store"
    });
    if (!tokenResponse.ok) return fail("GitHub token exchange failed.", 502);
    const tokenData = await tokenResponse.json() as { access_token?: string; error?: string };
    if (!tokenData.access_token) return fail("GitHub did not authorize this sign-in.");

    const userResponse = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
      },
      cache: "no-store"
    });
    if (!userResponse.ok) return fail("Could not retrieve the GitHub account profile.", 502);
    const profile = await userResponse.json() as {
      id?: number; login?: string; name?: string | null; avatar_url?: string | null;
    };
    if (!Number.isInteger(profile.id) || !profile.login) return fail("GitHub returned an invalid account profile.", 502);

    const user: SessionUser = {
      id: profile.id!,
      login: profile.login,
      name: profile.name ?? null,
      avatarUrl: profile.avatar_url ?? null
    };
    const session = createSessionCookie(user);
    if (!session) return fail("Session signing is not configured.", 503);

    const response = NextResponse.redirect(new URL("/", request.url));
    response.cookies.set(sessionCookieName, session, {
      httpOnly: true,
      secure: url.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: sessionMaxAge
    });
    response.cookies.delete("architect_oauth_state");
    return response;
  } catch {
    return fail("Sign-in could not be completed. Please try again.", 502);
  }
}
