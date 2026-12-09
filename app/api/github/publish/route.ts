import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSessionCookie, sessionCookieName } from "@/lib/auth/session";
import { createInstallationToken, installationCookieName, isGitHubAppConfigured, readInstallationCookie } from "@/lib/github-app/installation";
import { isSafeWorkspacePath } from "@/lib/workspace/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const API = "https://api.github.com";
const MAX_FILES = 300;
const MAX_FILE_BYTES = 1024 * 1024;
const MAX_TOTAL_BYTES = 5 * 1024 * 1024;

type Repo = { id: number; full_name: string; default_branch: string | null };
type RemoteTree = { tree?: Array<{ path?: string; type?: string }>; truncated?: boolean };
type ApiError = { message?: string };
type PullRequest = { html_url: string; number: number };

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

async function github<T>(token: string, path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(API + path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store"
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({})) as ApiError;
    const error = new Error(data.message || "GitHub API request failed.") as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return response.json() as Promise<T>;
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const requestUrl = new URL(request.url);
  if (origin && new URL(origin).origin !== requestUrl.origin) return jsonError("Cross-origin request rejected.", 403);

  const user = readSessionCookie(cookies().get(sessionCookieName)?.value);
  if (!user) return jsonError("Sign in with GitHub before publishing.", 401);
  if (!isGitHubAppConfigured()) return jsonError("GitHub App is not configured.", 503);
  const installationId = readInstallationCookie(cookies().get(installationCookieName)?.value, user);
  if (!installationId) return jsonError("Connect your GitHub App installation first.", 401);

  let input: { repositoryId?: number; files?: Array<{ path?: string; content?: string }> };
  try { input = await request.json(); } catch { return jsonError("Request body must be valid JSON.", 400); }
  if (!Number.isSafeInteger(input.repositoryId) || (input.repositoryId ?? 0) <= 0) return jsonError("Choose a valid connected repository.", 400);
  if (!Array.isArray(input.files) || input.files.length < 1 || input.files.length > MAX_FILES) return jsonError(`Provide between 1 and ${MAX_FILES} files.`, 400);

  const seen = new Set<string>();
  let totalBytes = 0;
  const files: Array<{ path: string; content: string }> = [];
  for (const file of input.files) {
    if (!file || typeof file.path !== "string" || typeof file.content !== "string" || !isSafeWorkspacePath(file.path)) return jsonError("A file has an unsafe path or invalid content.", 400);
    const key = file.path.toLowerCase();
    if (seen.has(key)) return jsonError("Duplicate file paths are not allowed.", 400);
    seen.add(key);
    const bytes = Buffer.byteLength(file.content, "utf8");
    if (bytes > MAX_FILE_BYTES) return jsonError(`File exceeds the 1 MB limit: ${file.path}`, 413);
    totalBytes += bytes;
    if (totalBytes > MAX_TOTAL_BYTES) return jsonError("Project exceeds the 5 MB publish limit.", 413);
    files.push({ path: file.path, content: file.content });
  }

  try {
    const token = await createInstallationToken(installationId);
    const available = await github<{ repositories?: Repo[] }>(token, "/installation/repositories?per_page=100");
    const repo = available.repositories?.find(item => item.id === input.repositoryId);
    if (!repo) return jsonError("That repository is not granted to this GitHub App installation.", 403);
    if (!repo.default_branch) return jsonError("The selected repository has no default branch yet.", 409);

    const branchRef = await github<{ object: { sha: string } }>(token, `/repos/${repo.full_name}/git/ref/heads/${encodeURIComponent(repo.default_branch)}`);
    const parent = await github<{ sha: string; tree: { sha: string } }>(token, `/repos/${repo.full_name}/git/commits/${branchRef.object.sha}`);
    const remoteTree = await github<RemoteTree>(token, `/repos/${repo.full_name}/git/trees/${parent.tree.sha}?recursive=1`);
    if (remoteTree.truncated) return jsonError("Repository tree is too large to verify safely. No files were published.", 409);
    const remotePaths = new Set((remoteTree.tree ?? []).filter(item => item.type === "blob" && item.path).map(item => item.path!.toLowerCase()));
    const collisions = files.filter(file => remotePaths.has(file.path.toLowerCase())).map(file => file.path);
    if (collisions.length) return NextResponse.json({ error: "Publishing stopped to protect existing repository files. Rename these workspace files or choose an empty destination repository.", collisions }, { status: 409, headers: { "Cache-Control": "no-store" } });

    const blobs = await Promise.all(files.map(file => github<{ sha: string }>(token, `/repos/${repo.full_name}/git/blobs`, "POST", { content: file.content, encoding: "utf-8" })));
    const tree = await github<{ sha: string }>(token, `/repos/${repo.full_name}/git/trees`, "POST", {
      base_tree: parent.tree.sha,
      tree: files.map((file, index) => ({ path: file.path, mode: "100644", type: "blob", sha: blobs[index].sha }))
    });
    const commit = await github<{ sha: string; html_url: string }>(token, `/repos/${repo.full_name}/git/commits`, "POST", {
      message: "Add approved project files from ARCHITECT",
      tree: tree.sha,
      parents: [parent.sha]
    });
    const branch = `architect/import-${Date.now()}-${randomUUID().slice(0, 8)}`;
    await github(token, `/repos/${repo.full_name}/git/refs`, "POST", { ref: `refs/heads/${branch}`, sha: commit.sha });

    // A branch is a successful, safe publish even if PR creation is not permitted.
    let pullRequest: PullRequest | null = null;
    let pullRequestError: string | null = null;
    try {
      pullRequest = await github<PullRequest>(token, `/repos/${repo.full_name}/pulls`, "POST", {
        title: "Review project files from ARCHITECT",
        head: branch,
        base: repo.default_branch,
        body: [
          "## ARCHITECT project import",
          "",
          `This pull request contains ${files.length} approved workspace file(s).`,
          "",
          "- Created on a separate branch by ARCHITECT.",
          "- Existing repository paths were checked for collisions before publishing.",
          "- The default branch has not been modified.",
          "- Please review the changes and run the repository's checks before merging."
        ].join("\n")
      });
    } catch (error) {
      const status = (error as Error & { status?: number }).status;
      pullRequestError = status === 403
        ? "Branch created successfully, but GitHub denied pull-request creation. Grant the App Pull requests: Read and write permission and reinstall it to enable automatic PRs."
        : "Branch created successfully, but automatic pull-request creation failed. You can open the branch on GitHub and create a PR manually.";
    }

    return NextResponse.json({
      published: true,
      repository: repo.full_name,
      branch,
      commit: commit.sha,
      commitUrl: commit.html_url,
      filesPublished: files.length,
      pullRequestUrl: pullRequest?.html_url ?? null,
      pullRequestNumber: pullRequest?.number ?? null,
      pullRequestError,
      note: "Files were committed to a new branch. The repository default branch was not changed."
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const status = (error as Error & { status?: number }).status;
    if (status === 404) return jsonError("GitHub could not find the repository branch or Git object. No default-branch changes were made.", 404);
    if (status === 403) return jsonError("GitHub denied this operation. Confirm the App has Contents: Read and write permission and has been installed on the selected repository.", 403);
    if (status === 409) return jsonError("The repository changed during publishing. Refresh the connection and try again.", 409);
    return jsonError("Publishing failed. Check the GitHub App permissions and try again.", 502);
  }
}
