"use client";

import { useEffect, useState } from "react";
import { Github, RefreshCw, Lock, Globe, ExternalLink, UploadCloud, DownloadCloud } from "lucide-react";

type Repo = { id: number; fullName: string; isPrivate: boolean; url: string; defaultBranch: string | null };
type State = { configured: boolean; connected: boolean; totalCount?: number; repositories: Repo[]; error?: string };
type WorkspaceFile = { path: string; content: string };

export default function GitHubRepositories({ files = [] }: { files?: WorkspaceFile[] }) {
  const [state, setState] = useState<State | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedRepo, setSelectedRepo] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [publishMessage, setPublishMessage] = useState("");
  const [publishUrl, setPublishUrl] = useState("");

  async function refresh() {
    setLoading(true);
    try {
      const response = await fetch("/api/github/repositories", { cache: "no-store" });
      const data = await response.json() as State;
      setState(data);
      if (data.repositories?.length && !selectedRepo) setSelectedRepo(String(data.repositories[0].id));
    } catch {
      setState({ configured: false, connected: false, repositories: [], error: "Could not check GitHub App connection." });
    } finally { setLoading(false); }
  }

  async function importFromGitHub() {
    if (!selectedRepo || importing) return;
    const repo = state?.repositories.find(item => String(item.id) === selectedRepo);
    if (!repo) return;
    if (!window.confirm(`Load the default branch of ${repo.fullName} into ARCHITECT? This replaces the current browser workspace. Save or back it up first if needed.`)) return;
    setImporting(true);
    setPublishMessage("Loading repository files from GitHub…");
    try {
      const response = await fetch("/api/github/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repositoryId: Number(selectedRepo) })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load repository.");
      window.dispatchEvent(new CustomEvent("architect:load-github-project", { detail: data.project }));
      setPublishMessage(`Loaded ${data.fileCount} files from ${data.repository} (${data.branch}). Workspace replaced locally.`);
    } catch (error) {
      setPublishMessage(error instanceof Error ? error.message : "Could not load repository.");
    } finally { setImporting(false); }
  }

  async function publish() {
    if (!selectedRepo || !files.length || publishing) return;
    const repo = state?.repositories.find(item => String(item.id) === selectedRepo);
    if (!repo) return;
    const confirmed = window.confirm(`Publish ${files.length} workspace file(s) to a NEW branch in ${repo.fullName} and open a pull request? Existing repository files will never be overwritten. The default branch will remain unchanged.`);
    if (!confirmed) return;
    setPublishing(true);
    setPublishMessage("Creating a protected branch and opening a review pull request…");
    setPublishUrl("");
    try {
      const response = await fetch("/api/github/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repositoryId: Number(selectedRepo), files })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Publishing failed.");
      const message = data.pullRequestUrl
        ? `Published ${data.filesPublished} files and opened pull request #${data.pullRequestNumber}. The default branch was not changed.`
        : `Published ${data.filesPublished} files to ${data.branch}. ${data.pullRequestError || "Create a pull request manually from the branch."}`;
      setPublishMessage(message);
      setPublishUrl(data.pullRequestUrl || data.commitUrl || "");
      if (data.pullRequestUrl || data.commitUrl) window.open(data.pullRequestUrl || data.commitUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      setPublishMessage(error instanceof Error ? error.message : "Publishing failed.");
    } finally { setPublishing(false); }
  }

  useEffect(() => { void refresh(); }, []);

  return <section className="rounded-lg border border-[#292b39] bg-[#11131d] p-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><div className="flex items-center gap-2 text-xs font-semibold text-[#d8d4f0]"><Github size={14}/> GITHUB REPOSITORIES</div><p className="mt-1 text-[10px] text-[#85899b]">Connect a GitHub App installation to work with repositories you explicitly grant it access to.</p></div>
      <button onClick={() => void refresh()} disabled={loading} className="rounded-md border border-[#343047] p-2 text-[#c7c3df] disabled:opacity-50" aria-label="Refresh repositories"><RefreshCw size={13}/></button>
    </div>
    {!state ? <p className="mt-3 text-[10px] text-[#85899b]">Checking GitHub integration…</p> : !state.configured ? <p className="mt-3 text-[10px] text-[#e6b86c]">GitHub App is not configured by the site operator yet. See docs/GITHUB-APP.md.</p> : !state.connected ? <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="text-[10px] text-[#85899b]">{state.error ?? "No GitHub App installation connected."}</span><a href="/api/github/install" className="rounded-md bg-[#8b7cff] px-3 py-2 text-[10px] font-semibold text-[#100e1a]">Connect GitHub App</a></div> : <div className="mt-3 space-y-2">
      <div className="text-[10px] text-[#65d6c6]">Connected · {state.totalCount ?? state.repositories.length} accessible repositories</div>
      {state.repositories.length === 0 ? <p className="text-[10px] text-[#85899b]">No repositories were granted to this installation.</p> : <>
        {state.repositories.map(repo => <div key={repo.id} className="flex items-center justify-between gap-2 rounded-md border border-[#292b39] px-3 py-2"><div className="min-w-0"><div className="truncate text-[11px] text-[#d8d4f0]">{repo.fullName}</div><div className="flex items-center gap-2 text-[9px] text-[#85899b]">{repo.isPrivate ? <Lock size={10}/> : <Globe size={10}/>} {repo.isPrivate ? "Private" : "Public"} · {repo.defaultBranch ?? "default branch unknown"}</div></div><a href={repo.url} target="_blank" rel="noreferrer" className="text-[#a99aff]" aria-label={`Open ${repo.fullName} on GitHub`}><ExternalLink size={13}/></a></div>)}
        <div className="mt-3 border-t border-[#292b39] pt-3">
          <label className="mb-1 block text-[10px] text-[#85899b]" htmlFor="architect-target-repo">Publish workspace to</label>
          <select id="architect-target-repo" value={selectedRepo} onChange={event => setSelectedRepo(event.target.value)} className="w-full rounded-md border border-[#343047] bg-[#0e1018] px-3 py-2 text-[11px] text-[#d8d4f0]">
            {state.repositories.map(repo => <option key={repo.id} value={repo.id}>{repo.fullName}</option>)}
          </select>
          <button onClick={() => void importFromGitHub()} disabled={importing || !selectedRepo} className="mt-2 flex w-full items-center justify-center gap-2 rounded-md border border-[#514878] px-3 py-2 text-[10px] font-semibold text-[#c7c3df] disabled:cursor-not-allowed disabled:opacity-50"><DownloadCloud size={13}/>{importing ? "Loading repository…" : "Load repository into workspace"}</button>
          <button onClick={() => void publish()} disabled={!files.length || publishing || !selectedRepo} className="mt-2 flex w-full items-center justify-center gap-2 rounded-md bg-[#8b7cff] px-3 py-2 text-[10px] font-semibold text-[#100e1a] disabled:cursor-not-allowed disabled:opacity-50"><UploadCloud size={13}/>{publishing ? "Publishing…" : `Publish ${files.length} workspace file(s) and open PR`}</button>
          <p className="mt-2 text-[9px] leading-4 text-[#85899b]">Loading requires Contents: Read. Publishing requires Contents: Read and write; automatic PRs also require Pull requests: Read and write. Import replaces the local workspace after confirmation.</p>
          {publishMessage && <p role="status" className="mt-2 break-words text-[10px] text-[#a99aff]">{publishMessage}</p>}
          {publishUrl && <a href={publishUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[10px] text-[#65d6c6]">Open GitHub review <ExternalLink size={11}/></a>}
        </div>
      </>}
    </div>}
    <p className="mt-3 text-[9px] leading-4 text-[#686d7f]">Installation tokens stay on the server. Repository content is only sent after you explicitly confirm publishing.</p>
  </section>;
}
