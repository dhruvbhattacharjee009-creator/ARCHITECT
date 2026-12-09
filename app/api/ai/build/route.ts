import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSessionCookie, sessionCookieName } from "@/lib/auth/session";
import { routeModelRequest } from "@/lib/ai/router";
import type { ModelRequest, ModelResponse, TaskKind } from "@/lib/ai/types";
import { isAiUserAllowed } from "@/lib/ai/access-control";
import { isSafeWorkspacePath } from "@/lib/workspace/storage";
import { parseBuildChanges, parseBuildReview, serializeBuildChanges, type BuildFile } from "@/lib/ai/build-pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PipelineStep = { stage: string; task: TaskKind; provider: string; model: string; elapsedMs: number; usage?: ModelResponse["usage"] };

export async function POST(request: Request) {
  const user = readSessionCookie(cookies().get(sessionCookieName)?.value);
  if (!user) return NextResponse.json({ error: "Sign in with GitHub before starting an AI build." }, { status: 401 });
  if (!isAiUserAllowed(user.id)) return NextResponse.json({ error: "AI generation is restricted until the deployment owner adds your GitHub account to the server-side allowlist." }, { status: 403 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "A project brief and current files are required." }, { status: 400 });
  const input = body as Record<string, unknown>;
  if (typeof input.brief !== "string" || input.brief.trim().length < 12 || input.brief.length > 8000) {
    return NextResponse.json({ error: "Project instructions must be 12–8,000 characters." }, { status: 400 });
  }
  if (!Array.isArray(input.files) || input.files.length < 1 || input.files.length > 30) {
    return NextResponse.json({ error: "Provide 1–30 current project files for context." }, { status: 400 });
  }

  let contextBytes = 0;
  const files: BuildFile[] = [];
  const paths = new Set<string>();
  for (const item of input.files) {
    if (!item || typeof item !== "object") return NextResponse.json({ error: "Invalid project file context." }, { status: 400 });
    const file = item as Record<string, unknown>;
    if (typeof file.path !== "string" || !isSafeWorkspacePath(file.path) || typeof file.content !== "string") {
      return NextResponse.json({ error: "Project contains an invalid or unsafe file." }, { status: 400 });
    }
    const normalized = file.path.toLowerCase();
    if (paths.has(normalized)) return NextResponse.json({ error: "Project context contains duplicate file paths." }, { status: 400 });
    paths.add(normalized);
    contextBytes += new TextEncoder().encode(file.content).byteLength;
    if (contextBytes > 180000) return NextResponse.json({ error: "Selected project context exceeds 180 KB. Include fewer files." }, { status: 413 });
    files.push({ path: file.path, content: file.content.slice(0, 20000) });
  }

  const context = JSON.stringify(files);
  const stages: string[] = [];
  const modelTrace: PipelineStep[] = [];
  async function runStage(stage: string, modelRequest: ModelRequest) {
    const started = Date.now();
    const result = await routeModelRequest(modelRequest);
    modelTrace.push({ stage, task: modelRequest.task, provider: result.provider, model: result.model, elapsedMs: Math.max(0, Date.now() - started), usage: result.usage });
    return result;
  }
  function usageTotals() {
    return modelTrace.reduce((total, step) => ({
      inputTokens: total.inputTokens + (step.usage?.inputTokens ?? 0),
      outputTokens: total.outputTokens + (step.usage?.outputTokens ?? 0)
    }), { inputTokens: 0, outputTokens: 0 });
  }
  try {
    stages.push("planning");
    const plan = await runStage("planning", {
      task: "architecture",
      system: "You are ARCHITECT's planning stage. Produce a concise, concrete implementation plan. Do not write code, claim tests ran, or invent project capabilities.",
      prompt: "PROJECT REQUEST:\n" + input.brief + "\n\nCURRENT FILES:\n" + context + "\n\nReturn a concise plan with requirements, files to change, risks, and acceptance checks.",
      maxOutputTokens: 700
    });

    stages.push("coding");
    const coding = await runStage("coding", {
      task: "coding",
      system: [
        "You are ARCHITECT's coding stage.",
        "Return ONLY JSON: {\"changes\":[{\"path\":\"relative/path\",\"content\":\"complete file contents\",\"reason\":\"short explanation\"}]}.",
        "Return 1–8 complete file contents, not patches or markdown fences.",
        "Follow the plan and existing project conventions. Avoid new dependencies unless essential.",
        "Never generate secrets, malware, destructive scripts, or security bypasses. Use safe relative paths.",
        "Do not claim you ran tests or executed code."
      ].join("\n"),
      prompt: "USER REQUEST:\n" + input.brief + "\n\nIMPLEMENTATION PLAN:\n" + plan.text + "\n\nCURRENT FILES:\n" + context + "\n\nReturn the proposed complete file changes as JSON.",
      maxOutputTokens: 1600
    });
    let changes = parseBuildChanges(coding.text);

    stages.push("review");
    let reviewResponse = await runStage("review", {
      task: "review",
      system: "You are ARCHITECT's strict code reviewer. Review proposed complete files for correctness, security, consistency and whether they satisfy the request. Return ONLY JSON: {\"approved\":true|false,\"issues\":[\"specific issue\"]}. Fail closed: approve only when no material issue remains. You cannot claim tests were run.",
      prompt: "REQUEST:\n" + input.brief + "\n\nPLAN:\n" + plan.text + "\n\nCURRENT FILES:\n" + context + "\n\nPROPOSED CHANGES:\n" + serializeBuildChanges(changes) + "\n\nReview the changes.",
      maxOutputTokens: 700
    });
    let review = parseBuildReview(reviewResponse.text);

    if (!review.approved) {
      stages.push("repair");
      const repaired = await runStage("repair", {
        task: "debugging",
        system: "You are ARCHITECT's repair stage. Fix every reviewer issue and return ONLY the complete JSON changes object with 1–8 files. Preserve safe paths. Do not claim tests were run.",
        prompt: "REQUEST:\n" + input.brief + "\n\nCURRENT FILES:\n" + context + "\n\nPREVIOUS PROPOSAL:\n" + serializeBuildChanges(changes) + "\n\nREVIEW ISSUES:\n" + review.issues.join("\n") + "\n\nReturn corrected complete files.",
        maxOutputTokens: 1600
      });
      changes = parseBuildChanges(repaired.text);
      stages.push("final-review");
      reviewResponse = await runStage("final-review", {
        task: "review",
        system: "You are ARCHITECT's final strict code reviewer. Return ONLY JSON: {\"approved\":true|false,\"issues\":[\"specific issue\"]}. Approve only if no material issue remains.",
        prompt: "REQUEST:\n" + input.brief + "\n\nCURRENT FILES:\n" + context + "\n\nREPAIRED PROPOSAL:\n" + serializeBuildChanges(changes) + "\n\nCheck whether the previous issues are fixed and whether any material issue remains.",
        maxOutputTokens: 700
      });
      review = parseBuildReview(reviewResponse.text);
    }

    if (!review.approved) {
      return NextResponse.json({
        error: "The reviewer found unresolved issues. No changes were released for approval.",
        issues: review.issues,
        stages,
        modelTrace,
        usage: usageTotals()
      }, { status: 422, headers: { "Cache-Control": "no-store" } });
    }

    return NextResponse.json({
      changes,
      plan: plan.text,
      review: { approved: true, issues: review.issues },
      stages,
      modelTrace,
      modelStrategy: new Set(modelTrace.map((step) => step.model)).size > 1 ? "multi-model" : "single-model",
      usage: usageTotals()
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "AI build pipeline failed.";
    const status = message.startsWith("No AI provider is configured") ? 503
      : message.includes("rate limit") ? 429
      : message.includes("exceeds") ? 413
      : 502;
    return NextResponse.json({ error: message, stages, modelTrace, usage: usageTotals() }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
