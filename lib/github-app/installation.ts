import { createHmac, createSign, timingSafeEqual } from "node:crypto";
import type { SessionUser } from "@/lib/auth/session";

const COOKIE_NAME = "architect_github_installation";
const COOKIE_TTL = 60 * 60 * 24 * 7;

function secret() { return process.env.ARCHITECT_SESSION_SECRET && process.env.ARCHITECT_SESSION_SECRET.length >= 32 ? process.env.ARCHITECT_SESSION_SECRET : null; }
function signature(payload: string, key: string) { return createHmac("sha256", key).update(payload).digest("base64url"); }

export function isGitHubAppConfigured() {
  return Boolean(process.env.GITHUB_APP_ID && process.env.GITHUB_APP_SLUG && process.env.GITHUB_APP_PRIVATE_KEY && secret());
}

export function createInstallationCookie(installationId: number, userId: number): string | null {
  const key = secret();
  if (!key || !Number.isSafeInteger(installationId) || installationId <= 0) return null;
  const payload = Buffer.from(JSON.stringify({ installationId, userId, expiresAt: Math.floor(Date.now()/1000)+COOKIE_TTL })).toString("base64url");
  return payload + "." + signature(payload, key);
}

export function readInstallationCookie(value: string | undefined, user: SessionUser): number | null {
  const key = secret();
  if (!key || !value) return null;
  const [payload, supplied, extra] = value.split(".");
  if (!payload || !supplied || extra) return null;
  const expected = signature(payload, key);
  const a=Buffer.from(supplied), b=Buffer.from(expected);
  if(a.length!==b.length || !timingSafeEqual(a,b)) return null;
  try {
    const data=JSON.parse(Buffer.from(payload,"base64url").toString("utf8")) as {installationId:number;userId:number;expiresAt:number};
    if(data.userId!==user.id || !Number.isSafeInteger(data.installationId) || data.installationId<=0 || data.expiresAt<=Math.floor(Date.now()/1000)) return null;
    return data.installationId;
  } catch { return null; }
}

export const installationCookieName = COOKIE_NAME;
export const installationCookieMaxAge = COOKIE_TTL;

export function createGitHubAppJwt(now = Math.floor(Date.now()/1000)): string {
  if (!isGitHubAppConfigured()) throw new Error("GitHub App is not configured.");
  const header=Buffer.from(JSON.stringify({alg:"RS256",typ:"JWT"})).toString("base64url");
  const payload=Buffer.from(JSON.stringify({iat:now-60,exp:now+8*60,iss:process.env.GITHUB_APP_ID})).toString("base64url");
  const unsigned=header+"."+payload;
  const key=process.env.GITHUB_APP_PRIVATE_KEY!.replace(/\\n/g,"\n");
  const signer=createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  return unsigned+"."+signer.sign(key).toString("base64url");
}

export async function createInstallationToken(installationId:number):Promise<string> {
  const jwt=createGitHubAppJwt();
  const response=await fetch(`https://api.github.com/app/installations/${installationId}/access_tokens`,{
    method:"POST",
    headers:{Authorization:`Bearer ${jwt}`,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},
    cache:"no-store"
  });
  if(!response.ok) throw new Error("GitHub could not issue an installation token.");
  const body=await response.json() as {token?:string};
  if(!body.token) throw new Error("GitHub returned no installation token.");
  return body.token;
}

/** Verify the installation belongs to the signed-in personal GitHub account. */
export async function verifyInstallationOwner(installationId:number,userId:number):Promise<boolean> {
  const jwt=createGitHubAppJwt();
  const response=await fetch(`https://api.github.com/app/installations/${installationId}`,{
    headers:{Authorization:`Bearer ${jwt}`,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},
    cache:"no-store"
  });
  if(!response.ok) return false;
  const data=await response.json() as {account?:{id?:number}};
  return data.account?.id===userId;
}
