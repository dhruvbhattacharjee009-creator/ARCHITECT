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
        <h3 className="mt-1 text-sm font-semibold text-[#eeedf8]">Live model connection</h3>
      </div>
      <span className={`rounded-full border px-2.5 py-1 text-[10px] ${ready ? "border-emerald-700/60 bg-emerald-950/40 text-emerald-300" : "border-amber-700/60 bg-amber-950/30 text-amber-200"}`}>
        {error ? "Status unavailable" : status === null ? "Checking…" : ready ? "Ready to test" : status.configured ? "Access restricted" : "Not configured"}
      </span>
    </div>
    {error ? <p className="mt-3 text-xs text-rose-300">{error}</p> : status?.configured ? (
      <div className="mt-3 grid gap-2 text-xs text-[#b9b8cb] sm:grid-cols-2">
        <p>Provider: <strong className="text-[#f1efff]">{status.provider}</strong></p>
        <p>Model: <strong className="text-[#f1efff]">{status.model}</strong></p>
        <p>Protocol: <strong className="text-[#f1efff]">{status.protocol}</strong></p>
        <p>Credentials: <strong className="text-emerald-300">Stored server-side</strong></p>
        <p>Access allowlist: <strong className={status.accessAllowlistConfigured ? "text-emerald-300" : "text-amber-200"}>{status.accessAllowlistConfigured ? "Configured" : "Missing — generation blocked"}</strong></p>
      </div>
    ) : status && (
      <div className="mt-3 space-y-2 text-xs leading-5 text-[#aaaabd]">
        <p>ARCHITECT does not simulate model output or silently switch to a paid model. AI generation stays unavailable until an eligible provider is configured.</p>
        <p className="text-[#d7d4e8]">Required server environment variables:</p>
        <ul className="list-disc space-y-1 pl-5 font-mono text-[10px] text-[#b9b8cb]">
          <li>ARCHITECT_AI_GENERATION_ENABLED=true</li>
          <li>ARCHITECT_AI_BASE_URL</li>
          <li>ARCHITECT_AI_API_KEY</li>
          <li>ARCHITECT_AI_MODEL</li>
          <li>ARCHITECT_AI_PROVIDER (optional display name)</li>
        </ul>
        <p>Set these as deployment environment variables. Never paste API keys into the workspace, browser code, GitHub commits, or this chat. Verify the provider’s current free quota and account eligibility before enabling it.</p>
        <p className="text-[#d7d4e8]">For restricted access, also set <code className="font-mono text-[#b9b8cb]">ARCHITECT_AI_ALLOWED_GITHUB_IDS</code> to comma-separated numeric GitHub user IDs. Without this allowlist, AI generation returns 403 even when a provider is configured.</p>
        <a href="https://github.com/dhruvbhattacharjee009-creator/ARCHITECT/blob/main/docs/AI-STRATEGY.md" target="_blank" rel="noreferrer" className="inline-flex text-[#aaa0ff] underline underline-offset-4">Read the AI provider policy</a>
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
