import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSessionCookie, sessionCookieName } from "@/lib/auth/session";
import { isGitHubAppConfigured } from "@/lib/github-app/installation";

export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function GET(request:Request) {
  const user=readSessionCookie(cookies().get(sessionCookieName)?.value);
  if(!user) return NextResponse.json({error:"Sign in with GitHub first."},{status:401});
  if(!isGitHubAppConfigured()) return NextResponse.json({error:"GitHub App integration is not configured by the site operator."},{status:503});
  const state=randomBytes(32).toString("hex");
  const target=new URL(`https://github.com/apps/${process.env.GITHUB_APP_SLUG}/installations/new`);
  target.searchParams.set("state",state);
  const response=NextResponse.redirect(target);
  response.cookies.set("architect_github_install_state",state,{httpOnly:true,secure:new URL(request.url).protocol==="https:",sameSite:"lax",path:"/api/github",maxAge:600});
  return response;
}
