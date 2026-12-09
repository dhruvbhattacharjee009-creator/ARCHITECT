import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSessionCookie, sessionCookieName } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = readSessionCookie(cookies().get(sessionCookieName)?.value);
  return NextResponse.json({ authenticated: Boolean(user), user }, {
    headers: { "Cache-Control": "no-store" }
  });
}
