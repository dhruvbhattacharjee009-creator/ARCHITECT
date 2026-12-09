"use client";

import { useEffect, useState } from "react";

type Status = { configured: boolean; provider: string | null; model: string | null; protocol: string | null; accessAllowlistConfigured?: boolean; reason?: string };

export default function ProviderReadiness() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");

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

  return <section className="rounded-xl border border-[#292b3b] bg-[#12141e] p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8f91a9]">AI inference readiness</p>
        <h3 className="mt-1 text-sm font-semibold text-[#eeedf8]">Server-side model connection</h3>
      </div>
      <span className={`rounded-full border px-2.5 py-1 text-[10px] ${status?.configured && status.accessAllowlistConfigured ? "border-emerald-700/60 bg-emerald-950/40 text-emerald-300" : "border-amber-700/60 bg-amber-950/30 text-amber-200"}`}>
        {error ? "Status unavailable" : status === null ? "Checking…" : status.configured ? "Configured" : "Not configured"}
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
        <p>ARCHITECT will not simulate AI output or silently switch to a paid model. The AI build pipeline stays unavailable until an eligible provider is configured.</p>
        <p className="text-[#d7d4e8]">Required server environment variables:</p>
        <ul className="list-disc space-y-1 pl-5 font-mono text-[10px] text-[#b9b8cb]">
          <li>ARCHITECT_AI_GENERATION_ENABLED=true</li>
          <li>ARCHITECT_AI_BASE_URL</li>
          <li>ARCHITECT_AI_API_KEY</li>
          <li>ARCHITECT_AI_MODEL</li>
          <li>ARCHITECT_AI_PROVIDER (optional display name)</li>
        </ul>
        <p>Set these as deployment secrets/environment variables. Never paste API keys into the workspace, browser code, GitHub commits, or this chat. Verify the provider’s free quota and account eligibility before enabling it.</p>
        <p className="text-[#d7d4e8]">For restricted access, also set <code className="font-mono text-[#b9b8cb]">ARCHITECT_AI_ALLOWED_GITHUB_IDS</code> to comma-separated numeric GitHub user IDs. Without this allowlist, every AI generation endpoint returns 403 even when a provider is configured.</p>
        <a href="https://github.com/dhruvbhattacharjee009-creator/ARCHITECT/blob/main/docs/AI-STRATEGY.md" target="_blank" rel="noreferrer" className="inline-flex text-[#aaa0ff] underline underline-offset-4">Read the AI provider policy</a>
      </div>
    )}
  </section>;
}
