import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { inflateRawSync } from "node:zlib";
import { readSessionCookie, sessionCookieName } from "@/lib/auth/session";
import { createInstallationToken, installationCookieName, isGitHubAppConfigured, readInstallationCookie } from "@/lib/github-app/installation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const API = "https://api.github.com";
const MAX_ARCHIVE = 4 * 1024 * 1024;
const MAX_LOG_TEXT = 16000;

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}
async function github<T>(token: string, path: string): Promise<T> {
  const response = await fetch(API + path, {
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    cache: "no-store"
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { message?: string };
    const error = new Error(body.message || "GitHub API request failed.") as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return response.json() as Promise<T>;
}
function redact(text: string) {
  return text
    .replace(/\u001b\[[0-9;]*m/g, "")
    .replace(/gh[pousr]_[A-Za-z0-9_]{20,}/g, "[REDACTED_GITHUB_TOKEN]")
    .replace(/(AKIA|ASIA)[A-Z0-9]{16}/g, "[REDACTED_CLOUD_KEY]")
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "[REDACTED_PRIVATE_KEY]")
    .replace(/((?:api[_-]?key|access[_-]?token|secret|password|private[_-]?key)\s*[=:]\s*)[^\s,;]+/gi, "$1[REDACTED]")
    .replace(/(https?:\/\/)[^\s/@:]+:[^\s/@]+@/gi, "$1[REDACTED]@");
}
function extractTextFiles(zip: Buffer): string {
  if (zip.length < 22 || zip.length > MAX_ARCHIVE) return "";
  let eocd = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65557); i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return "";
  const entries = zip.readUInt16LE(eocd + 10);
  let cursor = zip.readUInt32LE(eocd + 16);
  const chunks: string[] = [];
  let total = 0;
  for (let index = 0; index < Math.min(entries, 80); index++) {
    if (cursor + 46 > zip.length || zip.readUInt32LE(cursor) !== 0x02014b50) break;
    const method = zip.readUInt16LE(cursor + 10);
    const compressedSize = zip.readUInt32LE(cursor + 20);
    const uncompressedSize = zip.readUInt32LE(cursor + 24);
    const nameLength = zip.readUInt16LE(cursor + 28);
    const extraLength = zip.readUInt16LE(cursor + 30);
    const commentLength = zip.readUInt16LE(cursor + 32);
    const localOffset = zip.readUInt32LE(cursor + 42);
    const name = zip.toString("utf8", cursor + 46, cursor + 46 + nameLength);
    cursor += 46 + nameLength + extraLength + commentLength;
    if (!/\.(txt|log)$/i.test(name) || uncompressedSize > 80000 || total >= MAX_LOG_TEXT) continue;
    if (localOffset + 30 > zip.length || zip.readUInt32LE(localOffset) !== 0x04034b50) continue;
    const localName = zip.readUInt16LE(localOffset + 26);
    const localExtra = zip.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localName + localExtra;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > zip.length || compressedSize > MAX_ARCHIVE) continue;
    try {
      const compressed = zip.subarray(dataStart, dataEnd);
      const decoded = method === 0 ? compressed : method === 8 ? inflateRawSync(compressed, { maxOutputLength: 80000 }) : null;
      if (!decoded) continue;
      const value = decoded.toString("utf8").slice(0, MAX_LOG_TEXT - total);
      chunks.push("--- " + name + " ---\n" + value);
      total += value.length;
    } catch { /* Ignore malformed or unsupported entries. */ }
  }
  return redact(chunks.join("\n\n")).slice(0, MAX_LOG_TEXT);
}

export async function GET(request: Request) {
  const user = readSessionCookie(cookies().get(sessionCookieName)?.value);
  if (!user) return fail("Sign in with GitHub to inspect build diagnostics.", 401);
  if (!isGitHubAppConfigured()) return fail("GitHub App is not configured.", 503);
  const installationId = readInstallationCookie(cookies().get(installationCookieName)?.value, user);
  if (!installationId) return fail("Connect your GitHub App installation first.", 401);

  const params = new URL(request.url).searchParams;
  const repositoryId = Number(params.get("repositoryId"));
  const runId = Number(params.get("runId"));
  if (!Number.isSafeInteger(repositoryId) || repositoryId <= 0 || !Number.isSafeInteger(runId) || runId <= 0) return fail("A valid repository and workflow run are required.", 400);

  try {
    const token = await createInstallationToken(installationId);
    const available = await github<{ repositories?: Array<{ id: number; full_name: string }> }>(token, "/installation/repositories?per_page=100");
    const repo = available.repositories?.find(item => item.id === repositoryId);
    if (!repo) return fail("That repository is not granted to this GitHub App installation.", 403);

    const run = await github<{ id: number; path: string; event: string; status: string; conclusion: string | null; html_url: string; head_branch: string; created_at: string }>(
      token, "/repos/" + repo.full_name + "/actions/runs/" + runId
    );
    if (run.id !== runId || run.path !== ".github/workflows/architect-build.yml" || run.event !== "workflow_dispatch") return fail("The selected run is not an ARCHITECT manual build for this repository.", 403);

    const [jobData, artifactData] = await Promise.all([
      github<{ jobs?: Array<{ id: number; name: string; status: string; conclusion: string | null; steps?: Array<{ name: string; status: string; conclusion: string | null }> }> }>(token, "/repos/" + repo.full_name + "/actions/runs/" + runId + "/jobs?per_page=50"),
      github<{ artifacts?: Array<{ id: number; name: string; size_in_bytes: number; expired: boolean; expires_at: string }> }>(token, "/repos/" + repo.full_name + "/actions/runs/" + runId + "/artifacts?per_page=50")
    ]);
    const jobs = jobData.jobs || [];
    let logs = "";
    if (run.conclusion === "failure") {
      const failed = jobs.filter(job => job.conclusion === "failure").slice(0, 3);
      const sections: string[] = [];
      for (const job of failed) {
        try {
          const response = await fetch(API + "/repos/" + repo.full_name + "/actions/jobs/" + job.id + "/logs", {
            headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
            cache: "no-store"
          });
          if (!response.ok) continue;
          const bytes = Buffer.from(await response.arrayBuffer());
          const extracted = extractTextFiles(bytes);
          if (extracted) {
            const failedSteps = (job.steps || []).filter(step => step.conclusion === "failure").map(step => step.name).join(", ") || "Not reported";
            sections.push("JOB: " + job.name + "\nFAILED STEPS: " + failedSteps + "\n" + extracted);
          }
        } catch { /* Best-effort log retrieval. */ }
      }
      logs = sections.join("\n\n").slice(0, MAX_LOG_TEXT);
    }

    return NextResponse.json({
      repository: repo.full_name,
      run: { id: run.id, status: run.status, conclusion: run.conclusion, url: run.html_url, branch: run.head_branch, createdAt: run.created_at },
      jobs: jobs.map(job => ({ id: job.id, name: job.name, status: job.status, conclusion: job.conclusion, steps: (job.steps || []).map(step => ({ name: step.name, status: step.status, conclusion: step.conclusion })) })),
      artifacts: (artifactData.artifacts || []).map(item => ({ id: item.id, name: item.name, sizeBytes: item.size_in_bytes, expired: item.expired, expiresAt: item.expires_at })),
      logs,
      logsAvailable: Boolean(logs),
      note: logs ? "Log text is size-limited and common credential patterns are redacted. Review it before sending it to an AI provider." : "No downloadable text logs were available through the GitHub API. Open the workflow run to inspect full logs."
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const status = (error as Error & { status?: number }).status;
    if (status === 403) return fail("GitHub denied build diagnostics access. The GitHub App needs Actions: read and write permission.", 403);
    if (status === 404) return fail("GitHub could not find this workflow run.", 404);
    return fail("Could not retrieve build diagnostics from GitHub.", 502);
  }
}
