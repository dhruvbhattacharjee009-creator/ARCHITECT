import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSessionCookie, sessionCookieName } from "@/lib/auth/session";
import { routeModelRequest } from "@/lib/ai/router";
import { isAiUserAllowed } from "@/lib/ai/access-control";
import { isSafeWorkspacePath } from "@/lib/workspace/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type GeneratedChange = { path: string; content: string; reason?: string };

function parseChanges(raw: string): GeneratedChange[] {
  const cleaned = raw.trim().replace(/^\`\`\`(?:json)?\s*/i, "").replace(/\s*\`\`\`$/, "");
  const parsed: unknown = JSON.parse(cleaned);
  if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as { changes?: unknown }).changes)) throw new Error("The model response did not contain a valid changes array.");
  const changes = (parsed as { changes: unknown[] }).changes;
  if (changes.length < 1 || changes.length > 10) throw new Error("The model must return between 1 and 10 file changes.");
  const seen = new Set<string>();
  return changes.map((item) => {
    if (!item || typeof item !== "object") throw new Error("A generated file change is invalid.");
    const change = item as Record<string, unknown>;
    if (typeof change.path !== "string" || !isSafeWorkspacePath(change.path)) throw new Error("The model proposed an unsafe file path.");
    if (typeof change.content !== "string" || new TextEncoder().encode(change.content).byteLength > 1024 * 1024) throw new Error("Generated file content must be text under 1 MB.");
    const key = change.path.toLowerCase(); if (seen.has(key)) throw new Error("The model returned a duplicate file path."); seen.add(key);
    return { path: change.path, content: change.content, reason: typeof change.reason === "string" ? change.reason.slice(0, 300) : undefined };
  });
}

export async function POST(request: Request) {
  const user = readSessionCookie(cookies().get(sessionCookieName)?.value);
  if (!user) return NextResponse.json({ error: "Sign in with GitHub before requesting code generation." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "A project brief and current files are required." }, { status: 400 });
  const input = body as Record<string, unknown>;
  if (typeof input.brief !== "string" || input.brief.trim().length < 12 || input.brief.length > 8000) return NextResponse.json({ error: "Project instructions must be 12–8,000 characters." }, { status: 400 });
  if (!Array.isArray(input.files) || input.files.length < 1 || input.files.length > 30) return NextResponse.json({ error: "Provide 1–30 current project files for context." }, { status: 400 });
  let contextBytes = 0; const files: Array<{path:string;content:string}> = [];
  for (const item of input.files) {
    if (!item || typeof item !== "object") return NextResponse.json({ error: "Invalid project file context." }, { status: 400 });
    const file = item as Record<string, unknown>;
    if (typeof file.path !== "string" || !isSafeWorkspacePath(file.path) || typeof file.content !== "string") return NextResponse.json({ error: "Project contains an invalid or unsafe file." }, { status: 400 });
    contextBytes += new TextEncoder().encode(file.content).byteLength;
    if (contextBytes > 180000) return NextResponse.json({ error: "Selected project context exceeds 180 KB. Include fewer files." }, { status: 413 });
    files.push({ path: file.path, content: file.content.slice(0, 20000) });
  }
  const system = ["You are ARCHITECT, a cautious software engineering code generator.", "Return ONLY JSON: {\"changes\":[{\"path\":\"relative/path\",\"content\":\"complete file contents\",\"reason\":\"short explanation\"}]}.", "Return 1–10 complete file contents, never patches or markdown fences.", "Preserve conventions and avoid unnecessary dependencies. Never generate secrets, malware, destructive scripts, or security bypasses.", "Do not claim you ran tests or executed code. Use safe relative paths."].join("\n");
  const prompt = "USER REQUEST:\n" + input.brief + "\n\nCURRENT PROJECT FILES:\n" + JSON.stringify(files) + "\n\nReturn the proposed changes as the required JSON object.";
  try {
    const result = await routeModelRequest({ task: "coding", system, prompt, maxOutputTokens: 1600 });
    const changes = parseChanges(result.text);
    return NextResponse.json({ changes, model: result.model, provider: result.provider, usage: result.usage }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Code generation failed.";
    const status = message.startsWith("No AI provider is configured") ? 503 : message.includes("rate limit") ? 429 : 502;
    return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
  }
}