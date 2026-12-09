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
async function github<T>(token: string, path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store"
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({})) as { message?: string };
    const error = new Error(data.message || "GitHub API request failed.") as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).origin !== new URL(request.url).origin) return errorJson("Cross-origin request rejected.", 403);
  const user = readSessionCookie(cookies().get(sessionCookieName)?.value);
  if (!user) return errorJson("Sign in with GitHub before starting a build.", 401);
  if (!isGitHubAppConfigured()) return errorJson("GitHub App is not configured by the deployment operator.", 503);
  const installationId = readInstallationCookie(cookies().get(installationCookieName)?.value, user);
  if (!installationId) return errorJson("Connect your GitHub App installation first.", 401);

  let input: { repositoryId?: number; runTests?: boolean };
  try { input = await request.json(); } catch { return errorJson("Request body must be valid JSON.", 400); }
  if (!Number.isSafeInteger(input.repositoryId) || (input.repositoryId ?? 0) <= 0) return errorJson("Choose a valid connected repository.", 400);

  try {
    const token = await createInstallationToken(installationId);
    const available = await github<{ repositories?: Array<{ id: number; full_name: string; default_branch: string | null }> }>(token, "/installation/repositories?per_page=100");
    const repo = available.repositories?.find(item => item.id === input.repositoryId);
    if (!repo) return errorJson("That repository is not granted to this GitHub App installation.", 403);
    if (!repo.default_branch) return errorJson("The selected repository has no default branch.", 409);

    const workflowPath = `/repos/${repo.full_name}/contents/.github/workflows/architect-build.yml?ref=${encodeURIComponent(repo.default_branch)}`;
    try {
      await github(token, workflowPath);
    } catch (error) {
      const status = (error as Error & { status?: number }).status;
      if (status === 404) return errorJson("ARCHITECT Build workflow is missing. Export the Build ZIP, add .github/workflows/architect-build.yml to this repository, and commit it to the default branch first.", 409);
      throw error;
    }

    const acceptedAt = Date.now();
    await github(token, `/repos/${repo.full_name}/actions/workflows/architect-build.yml/dispatches`, "POST", {
      ref: repo.default_branch,
      inputs: { run_tests: input.runTests === false ? "false" : "true" }
    });
    return NextResponse.json({
      accepted: true,
      repository: repo.full_name,
      branch: repo.default_branch,
      workflow: "architect-build.yml",
      acceptedAt,
      note: "GitHub Actions accepted the build request. The runner may take a short time to start."
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const status = (error as Error & { status?: number }).status;
    if (status === 403) return errorJson("GitHub denied workflow dispatch. The GitHub App needs Actions: read and write permission; reinstall it after changing permissions.", 403);
    if (status === 404) return errorJson("GitHub could not find the repository or workflow. Confirm the workflow is committed to the default branch.", 404);
    if (status === 422) return errorJson("GitHub rejected the workflow request. Check that the workflow has workflow_dispatch enabled and the selected branch exists.", 422);
    return errorJson("Could not start the GitHub Actions build. Check the GitHub App permissions and try again.", 502);
  }
}
