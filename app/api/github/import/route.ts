import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSessionCookie, sessionCookieName } from "@/lib/auth/session";
import { createInstallationToken, installationCookieName, isGitHubAppConfigured, readInstallationCookie } from "@/lib/github-app/installation";
import { isSafeWorkspacePath, validateWorkspaceProject } from "@/lib/workspace/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const API = "https://api.github.com";
const MAX_FILES = 300;
const MAX_FILE_BYTES = 1024 * 1024;
const MAX_TOTAL_BYTES = 5 * 1024 * 1024;

type Repo = { id: number; full_name: string; default_branch: string | null };
type TreeEntry = { path: string; type: string; sha: string; size?: number };
type Tree = { tree?: TreeEntry[]; truncated?: boolean };
type Blob = { content?: string; encoding?: string; size?: number };

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

async function github<T>(token: string, path: string): Promise<T> {
  const response = await fetch(API + path, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    cache: "no-store"
  });
  if (!response.ok) throw new Error(`GitHub request failed (${response.status}).`);
  return response.json() as Promise<T>;
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).origin !== new URL(request.url).origin) return error("Cross-origin request rejected.", 403);
  const user = readSessionCookie(cookies().get(sessionCookieName)?.value);
  if (!user) return error("Sign in with GitHub before loading a repository.", 401);
  if (!isGitHubAppConfigured()) return error("GitHub App is not configured.", 503);
  const installationId = readInstallationCookie(cookies().get(installationCookieName)?.value, user);
  if (!installationId) return error("Connect your GitHub App installation first.", 401);

  let input: { repositoryId?: number };
  try { input = await request.json(); } catch { return error("Request body must be valid JSON.", 400); }
  if (!Number.isSafeInteger(input.repositoryId) || (input.repositoryId ?? 0) <= 0) return error("Choose a valid repository.", 400);

  try {
    const token = await createInstallationToken(installationId);
    const available = await github<{ repositories?: Repo[] }>(token, "/installation/repositories?per_page=100");
    const repo = available.repositories?.find(item => item.id === input.repositoryId);
    if (!repo) return error("That repository is not granted to this GitHub App installation.", 403);
    if (!repo.default_branch) return error("The repository has no default branch.", 409);

    const branch = encodeURIComponent(repo.default_branch);
    const ref = await github<{ object: { sha: string } }>(token, `/repos/${repo.full_name}/git/ref/heads/${branch}`);
    const tree = await github<Tree>(token, `/repos/${repo.full_name}/git/trees/${ref.object.sha}?recursive=1`);
    if (tree.truncated) return error("Repository is too large to load safely (GitHub returned a truncated file tree).", 413);
    const entries = (tree.tree ?? []).filter(item => item.type === "blob");
    if (entries.length < 1) return error("The selected branch contains no files.", 409);
    if (entries.length > MAX_FILES) return error(`Repository has more than the ${MAX_FILES}-file workspace limit.`, 413);

    const safeEntries = entries.filter(item => isSafeWorkspacePath(item.path));
    if (safeEntries.length !== entries.length) return error("Repository contains protected or unsafe paths. Import was stopped without loading a partial project.", 400);
    let totalBytes = 0;
    for (const item of safeEntries) {
      if ((item.size ?? 0) > MAX_FILE_BYTES) return error(`File exceeds the 1 MB workspace limit: ${item.path}`, 413);
      totalBytes += item.size ?? 0;
      if (totalBytes > MAX_TOTAL_BYTES) return error("Repository exceeds the 5 MB workspace content limit.", 413);
    }

    const files: Array<{ path: string; content: string; updatedAt: string }> = [];
    for (let i = 0; i < safeEntries.length; i += 8) {
      const batch = safeEntries.slice(i, i + 8);
      const blobs = await Promise.all(batch.map(item => github<Blob>(token, `/repos/${repo.full_name}/git/blobs/${item.sha}`)));
      for (let j = 0; j < batch.length; j++) {
        const blob = blobs[j];
        if (blob.encoding !== "base64" || typeof blob.content !== "string") return error(`GitHub could not provide text content for ${batch[j].path}.`, 415);
        const bytes = Buffer.from(blob.content.replace(/\s/g, ""), "base64");
        const content = bytes.toString("utf8");
        if (!Buffer.from(content, "utf8").equals(bytes)) return error(`Binary or non-UTF-8 file cannot be loaded into the text workspace: ${batch[j].path}`, 415);
        files.push({ path: batch[j].path, content, updatedAt: new Date().toISOString() });
      }
    }

    const project = validateWorkspaceProject({
      id: crypto.randomUUID(),
      name: repo.full_name.split("/").pop() || "GitHub project",
      createdAt: new Date().toISOString(),
      files
    });
    return NextResponse.json({
      project,
      repository: repo.full_name,
      branch: repo.default_branch,
      fileCount: project.files.length,
      note: "Loaded from GitHub. This replaces the current browser workspace only after the user confirms in the browser."
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    return error(cause instanceof Error ? cause.message : "Could not load this repository.", 502);
  }
}
