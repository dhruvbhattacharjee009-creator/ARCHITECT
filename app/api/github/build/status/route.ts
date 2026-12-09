import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSessionCookie, sessionCookieName } from "@/lib/auth/session";
import { createInstallationToken, installationCookieName, isGitHubAppConfigured, readInstallationCookie } from "@/lib/github-app/installation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const API = "https://api.github.com";

function errorJson(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}
async function github<T>(token: string, path: string): Promise<T> {
  const response = await fetch(API + path, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    cache: "no-store"
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({})) as { message?: string };
    const error = new Error(data.message || "GitHub API request failed.") as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return response.json() as Promise<T>;
}

export async function GET(request: Request) {
  const user = readSessionCookie(cookies().get(sessionCookieName)?.value);
  if (!user) return errorJson("Sign in with GitHub to view build status.", 401);
  if (!isGitHubAppConfigured()) return errorJson("GitHub App is not configured.", 503);
  const installationId = readInstallationCookie(cookies().get(installationCookieName)?.value, user);
  if (!installationId) return errorJson("Connect your GitHub App installation first.", 401);

  const params = new URL(request.url).searchParams;
  const repositoryId = Number(params.get("repositoryId"));
  const since = Number(params.get("since"));
  if (!Number.isSafeInteger(repositoryId) || repositoryId <= 0 || !Number.isSafeInteger(since)) return errorJson("A valid repository and build request time are required.", 400);
  if (since < Date.now() - 60 * 60 * 1000 || since > Date.now() + 10_000) return errorJson("Build status request has expired. Start a new build.", 400);

  try {
    const token = await createInstallationToken(installationId);
    const available = await github<{ repositories?: Array<{ id: number; full_name: string; default_branch: string | null }> }>(token, "/installation/repositories?per_page=100");
    const repo = available.repositories?.find(item => item.id === repositoryId);
    if (!repo) return errorJson("That repository is not granted to this GitHub App installation.", 403);
    if (!repo.default_branch) return errorJson("The selected repository has no default branch.", 409);

    const query = new URLSearchParams({ branch: repo.default_branch, event: "workflow_dispatch", per_page: "10" });
    const data = await github<{ workflow_runs?: Array<{ id: number; name: string; run_number: number; status: string; conclusion: string | null; html_url: string; created_at: string; updated_at: string; head_branch: string }> }>(
      token,
      `/repos/${repo.full_name}/actions/workflows/architect-build.yml/runs?${query.toString()}`
    );
    const run = (data.workflow_runs ?? [])
      .filter(item => item.head_branch === repo.default_branch && Date.parse(item.created_at) >= since - 30_000)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
    if (!run) return NextResponse.json({ found: false, status: "queued" }, { headers: { "Cache-Control": "no-store" } });
    return NextResponse.json({
      found: true,
      run: {
        id: run.id,
        name: run.name,
        runNumber: run.run_number,
        status: run.status,
        conclusion: run.conclusion,
        url: run.html_url,
        createdAt: run.created_at,
        updatedAt: run.updated_at
      }
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const status = (error as Error & { status?: number }).status;
    if (status === 403) return errorJson("GitHub denied build status access. The GitHub App needs Actions: read and write permission.", 403);
    if (status === 404) return errorJson("The build workflow was not found. Confirm architect-build.yml is committed to the default branch.", 404);
    return errorJson("Could not retrieve GitHub Actions build status.", 502);
  }
}
