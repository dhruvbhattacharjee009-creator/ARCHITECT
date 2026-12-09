"use client";

import { useEffect, useState } from "react";

type Status = { configured: boolean; provider: string | null; model: string | null; protocol: string | null; accessAllowlistConfigured?: boolean; reason?: string };
type TestResult = { ok?: boolean; provider?: string; model?: string; message?: string; error?: string };

export default function ProviderReadiness() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestResult | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/ai/status", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not read AI provider status.");
        return response.json() as Promise<Status>;
      })
      .then((data) => { if (active) setStatus(data); })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Status unavailable."); });
    return () => { active = false; };
  }, []);

  async function testConnection() {
    if (testing) return;
    setTesting(true);
    setTestResult(null);
    try {
      const response = await fetch("/api/ai/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const data = await response.json() as TestResult;
      if (!response.ok) throw new Error(data.error || "AI connection test failed.");
      setTestResult(data);
    } catch (reason) {
      setTestResult({ ok: false, error: reason instanceof Error ? reason.message : "AI connection test failed." });
    } finally {
      setTesting(false);
    }
  }

  const ready = Boolean(status?.configured && status.accessAllowlistConfigured);

  return <section className="rounded-xl border border-[#292b3b] bg-[#12141e] p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8f91a9]">AI inference readiness</p>
        <h3 className="mt-1 text-sm font-semibold text-[#eeedf8]">Multi-model connection</h3>
      </div>
      <span className={`rounded-full border px-2.5 py-1 text-[10px] ${ready ? "border-emerald-700/60 bg-emerald-950/40 text-emerald-300" : "border-amber-700/60 bg-amber-950/30 text-amber-200"}`}>
        {error ? "Status unavailable" : status === null ? "Checking…" : ready ? "Ready to test" : status.configured ? "Access restricted" : "Not configured"}
      </span>
    </div>
    {error ? <p className="mt-3 text-xs text-rose-300">{error}</p> : status?.configured ? (
      <div className="mt-3 grid gap-2 text-xs text-[#b9b8cb] sm:grid-cols-2">
        <p>Provider: <strong className="text-[#f1efff]">{status.provider}</strong></p>
        <p>Default model: <strong className="text-[#f1efff]">{status.model}</strong></p>
        <p>Protocol: <strong className="text-[#f1efff]">{status.protocol}</strong></p>
        <p>Credentials: <strong className="text-emerald-300">Stored server-side</strong></p>
        <p>Access allowlist: <strong className={status.accessAllowlistConfigured ? "text-emerald-300" : "text-amber-200"}>{status.accessAllowlistConfigured ? "Configured" : "Missing — generation blocked"}</strong></p>
      </div>
    ) : status && (
      <div className="mt-3 space-y-2 text-xs leading-5 text-[#aaaabd]">
        <p>ARCHITECT supports Cloudflare Workers AI and task-specific model selection. It does not simulate model output or silently switch to paid models. Generation remains unavailable until a provider is configured server-side.</p>
        <p className="text-[#d7d4e8]">Cloudflare Workers AI environment variables:</p>
        <ul className="list-disc space-y-1 pl-5 font-mono text-[10px] text-[#b9b8cb]">
          <li>ARCHITECT_AI_GENERATION_ENABLED=true</li>
          <li>ARCHITECT_AI_PROVIDER_TYPE=cloudflare-workers-ai</li>
          <li>CLOUDFLARE_ACCOUNT_ID</li>
          <li>CLOUDFLARE_API_TOKEN</li>
          <li>ARCHITECT_AI_MODEL=@cf/zai-org/glm-4.7-flash</li>
          <li>ARCHITECT_AI_ALLOWED_GITHUB_IDS</li>
        </ul>
        <p>Optional task-specific overrides include <code className="font-mono text-[#b9b8cb]">ARCHITECT_AI_MODEL_CODING</code>, <code className="font-mono text-[#b9b8cb]">ARCHITECT_AI_MODEL_REVIEW</code> and <code className="font-mono text-[#b9b8cb]">ARCHITECT_AI_MODEL_PLANNING</code>. Unset overrides use the default model.</p>
        <p>Cloudflare's free allocation is measured in Neurons (10,000 per day at the time of documentation), not messages. Some models require paid billing. Use only currently eligible free-plan models and monitor usage.</p>
        <a href="https://developers.cloudflare.com/workers-ai/platform/pricing/" target="_blank" rel="noreferrer" className="inline-flex text-[#aaa0ff] underline underline-offset-4">Check current free allocation and model pricing</a>
        <p>Without the numeric GitHub user ID allowlist, generation returns 403 even when a provider is configured. See the <a href="https://github.com/dhruvbhattacharjee009-creator/ARCHITECT/blob/main/docs/AI-STRATEGY.md" target="_blank" rel="noreferrer" className="text-[#aaa0ff] underline underline-offset-4">AI provider policy</a>.</p>
      </div>
    )}
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button type="button" onClick={testConnection} disabled={!ready || testing} className="rounded-md border border-[#514878] px-3 py-2 text-[10px] font-semibold text-[#d7d1ff] disabled:cursor-not-allowed disabled:opacity-40">{testing ? "Testing model…" : "Test live AI connection"}</button>
      <span className="text-[10px] text-[#85899b]">Makes one short, user-triggered model request.</span>
    </div>
    {testResult && <div role="status" className={`mt-3 rounded-lg border p-3 text-xs ${testResult.ok ? "border-emerald-800/60 bg-emerald-950/20 text-emerald-200" : "border-rose-900/60 bg-rose-950/20 text-rose-200"}`}>
      {testResult.ok ? `Connection successful · ${testResult.provider} · ${testResult.model}` : testResult.error || "The model did not return the expected confirmation."}
      {testResult.message && <p className="mt-1 text-[10px] opacity-80">{testResult.message}</p>}
    </div>}
  </section>;
}
