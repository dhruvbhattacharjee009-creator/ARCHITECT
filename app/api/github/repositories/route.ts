import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSessionCookie, sessionCookieName } from "@/lib/auth/session";
import { createInstallationToken, installationCookieName, isGitHubAppConfigured, readInstallationCookie } from "@/lib/github-app/installation";

export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function GET() {
  const user=readSessionCookie(cookies().get(sessionCookieName)?.value);
  if(!user) return NextResponse.json({configured:isGitHubAppConfigured(),connected:false,repositories:[],error:"Sign in with GitHub to continue."},{status:401,headers:{"Cache-Control":"no-store"}});
  if(!isGitHubAppConfigured()) return NextResponse.json({configured:false,connected:false,repositories:[],error:"GitHub App integration is not configured."},{headers:{"Cache-Control":"no-store"}});
  const installationId=readInstallationCookie(cookies().get(installationCookieName)?.value,user);
  if(!installationId) return NextResponse.json({configured:true,connected:false,repositories:[]},{headers:{"Cache-Control":"no-store"}});
  try {
    const token=await createInstallationToken(installationId);
    const response=await fetch("https://api.github.com/installation/repositories?per_page=100",{
      headers:{Authorization:`Bearer ${token}`,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},
      cache:"no-store"
    });
    if(!response.ok) return NextResponse.json({configured:true,connected:false,repositories:[],error:"Could not list repositories. Check the GitHub App installation and permissions."},{status:502,headers:{"Cache-Control":"no-store"}});
    const data=await response.json() as {repositories?:Array<{id:number;full_name:string;private:boolean;html_url:string;default_branch:string|null}>;total_count?:number};
    const repositories=(data.repositories??[]).map(r=>({id:r.id,fullName:r.full_name,isPrivate:r.private,url:r.html_url,defaultBranch:r.default_branch}));
    return NextResponse.json({configured:true,connected:true,totalCount:data.total_count??repositories.length,repositories},{headers:{"Cache-Control":"no-store"}});
  } catch {
    return NextResponse.json({configured:true,connected:false,repositories:[],error:"GitHub App connection failed. Check server configuration."},{status:502,headers:{"Cache-Control":"no-store"}});
  }
}
