import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSessionCookie, sessionCookieName } from "@/lib/auth/session";
import { createInstallationCookie, installationCookieName, installationCookieMaxAge, isGitHubAppConfigured, verifyInstallationOwner } from "@/lib/github-app/installation";

export const runtime="nodejs";
export const dynamic="force-dynamic";

function same(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}

export async function GET(request:Request) {
  const url=new URL(request.url);
  const user=readSessionCookie(cookies().get(sessionCookieName)?.value);
  const state=url.searchParams.get("state");
  const stored=cookies().get("architect_github_install_state")?.value;
  const id=Number(url.searchParams.get("installation_id"));
  const action=url.searchParams.get("setup_action");
  const clearState=(response:NextResponse)=>{response.cookies.set("architect_github_install_state","",{httpOnly:true,secure:url.protocol==="https:",sameSite:"lax",path:"/api/github",maxAge:0});return response;};
  const fail=(message:string,status=400)=>clearState(NextResponse.redirect(new URL(`/workspace?github_error=${encodeURIComponent(message)}`,url)));
  if(!user) return fail("Sign in before connecting a repository.",401);
  if(!isGitHubAppConfigured()) return fail("GitHub App is not configured.",503);
  if(!state||!stored||!same(state,stored)||!Number.isSafeInteger(id)||id<=0||action!=="install") return fail("GitHub App installation could not be verified.");
  try {
    if (!(await verifyInstallationOwner(id,user.id))) return fail("Only an installation on your own personal GitHub account can be linked in this first release.",403);
  } catch { return fail("Could not verify the GitHub App installation.",502); }
  const signed=createInstallationCookie(id,user.id);
  if(!signed) return fail("Could not securely save the installation.",503);
  const response=NextResponse.redirect(new URL("/workspace?github_connected=1",url));
  response.cookies.set(installationCookieName,signed,{httpOnly:true,secure:url.protocol==="https:",sameSite:"lax",path:"/",maxAge:installationCookieMaxAge});
  response.cookies.set("architect_github_install_state","",{httpOnly:true,secure:url.protocol==="https:",sameSite:"lax",path:"/api/github",maxAge:0});
  return response;
}
