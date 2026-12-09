"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDownToLine, ArrowLeft, FilePlus2, Folder, FolderOpen, Save, Terminal as TerminalIcon, Upload, X } from "lucide-react";
import { createProject, createProjectBackup, isSafeWorkspacePath, loadProject, parseProjectBackup, saveProject, validateWorkspaceProject, type WorkspaceProject } from "@/lib/workspace/storage";
import AuthControl from "@/components/auth-control";
import SandboxPreview from "@/components/sandbox-preview";
import ProviderReadiness from "@/components/provider-readiness";
import { applyFileChange, buildChangePreview, createFileChange, getFileChangeState, rejectFileChange, type ProposedFileChange } from "@/lib/workspace/change-sets";
import { createBuildReadyWorkspaceZip } from "@/lib/workspace/zip";
import GitHubRepositories from "@/components/github-repositories";

export default function WorkspacePage() {
  const [project, setProject] = useState<WorkspaceProject | null>(null);
  const [selected, setSelected] = useState("");
  const [draft, setDraft] = useState("");
  const [newPath, setNewPath] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [terminalInput, setTerminalInput] = useState("");
  const [terminalLines, setTerminalLines] = useState<string[]>(["ARCHITECT local workspace", "Type help to see available read-only commands."]);
  const [saved, setSaved] = useState(true);
  const [backupMessage, setBackupMessage] = useState("");
  const [buildBrief, setBuildBrief] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generationMessage, setGenerationMessage] = useState("");
  const [pipelineTrace, setPipelineTrace] = useState<Array<{ stage: string; task: string; provider: string; model: string; elapsedMs: number }>>([]);
  const [pipelineUsage, setPipelineUsage] = useState<{ inputTokens: number; outputTokens: number } | null>(null);
  const [modelStrategy, setModelStrategy] = useState<"multi-model" | "single-model" | null>(null);
  const [proposals, setProposals] = useState<ProposedFileChange[]>([]);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    let current = loadProject();
    if (!current) current = createProject("My first project");
    setProject(current);
    setSelected(current.files[0]?.path ?? "");
  }, []);

  useEffect(() => {
    function handleGitHubImport(event: Event) {
      try {
        const incoming = (event as CustomEvent<WorkspaceProject>).detail;
        const imported = validateWorkspaceProject(incoming);
        saveProject(imported);
        setProject(imported);
        setSelected(imported.files[0]?.path ?? "");
        setDraft(imported.files[0]?.content ?? "");
        setSaved(true);
        setBackupMessage(`Loaded ${imported.files.length} files from GitHub. Your local workspace has been replaced.`);
      } catch (error) {
        setBackupMessage(error instanceof Error ? error.message : "Could not load the GitHub project.");
      }
    }
    window.addEventListener("architect:load-github-project", handleGitHubImport);
    return () => window.removeEventListener("architect:load-github-project", handleGitHubImport);
  }, []);

  const activeFile = useMemo(() => project?.files.find((file) => file.path === selected) ?? null, [project, selected]);

  useEffect(() => {
    setDraft(activeFile?.content ?? "");
    setSaved(true);
  }, [activeFile?.path]);

  function persist(next: WorkspaceProject) {
    saveProject(next);
    setProject(next);
  }

  function saveCurrent() {
    if (!project || !activeFile) return;
    const next = { ...project, files: project.files.map((file) => file.path === selected ? { ...file, content: draft, updatedAt: new Date().toISOString() } : file) };
    persist(next);
    setSaved(true);
  }

  function addFile() {
    if (!project || !newPath.trim()) return;
    const path = newPath.trim();
    if (!isSafeWorkspacePath(path)) {
      setTerminalLines((lines) => [...lines, "Error: use a safe relative path. Avoid absolute paths, .., backslashes, .git, node_modules, and secret files."]);
      return;
    }
    if (project.files.some((file) => file.path.toLowerCase() === path.toLowerCase())) {
      setTerminalLines((lines) => [...lines, "Error: a file with that path already exists."]);
      return;
    }
    const next = { ...project, files: [...project.files, { path, content: "", updatedAt: new Date().toISOString() }] };
    persist(next);
    setSelected(path);
    setNewPath("");
    setShowNew(false);
  }

  function runLocalCommand() {
    const command = terminalInput.trim();
    if (!command) return;
    const parts = command.split(" ");
    let output = "";
    if (parts[0] === "help") output = "Commands: help, ls, cat <path>, clear";
    else if (parts[0] === "ls") output = project?.files.map((file) => file.path).join("\n") || "(empty)";
    else if (parts[0] === "cat") {
      const file = project?.files.find((item) => item.path === parts.slice(1).join(" "));
      output = file ? file.content : "File not found. Use ls to list files.";
    } else output = "Command not supported. This is a safe, in-browser file console, not an operating-system shell.";
    if (command === "clear") {
      setTerminalLines([]);
    } else {
      setTerminalLines((lines) => [...lines, `$ ${command}`, ...output.split("\n")]);
    }
    setTerminalInput("");
  }

  function exportProject() {
    if (!project) return;
    const current = activeFile && !saved ? { ...project, files: project.files.map((file) => file.path === selected ? { ...file, content: draft, updatedAt: new Date().toISOString() } : file) } : project;
    try {
      const backup = createProjectBackup(current);
      saveProject(current);
      setProject(current);
      setSaved(true);
      const blob = new Blob([backup], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${current.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "architect-project"}.architect.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setBackupMessage("Project backup exported.");
    } catch (error) { setBackupMessage(error instanceof Error ? error.message : "Could not export this project."); }
  }

  function exportProjectZip() {
    if (!project) return;
    try {
      const current = activeFile && !saved
        ? { ...project, files: project.files.map((file) => file.path === selected ? { ...file, content: draft, updatedAt: new Date().toISOString() } : file) }
        : project;
      const bytes = createBuildReadyWorkspaceZip(current.files);
      const blobBuffer = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(blobBuffer).set(bytes);
      const blob = new Blob([blobBuffer], { type: "application/zip" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${current.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "architect-project"}.zip`;
      anchor.click();
      URL.revokeObjectURL(url);
      setBackupMessage(`Build-ready ZIP exported with ${current.files.length} project file(s), a GitHub Actions workflow, and setup guide. Upload its contents to your repository, then manually run ARCHITECT Build in the Actions tab.`);
    } catch (error) {
      setBackupMessage(error instanceof Error ? error.message : "Could not create project ZIP.");
    }
  }

  async function importProject(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 6 * 1024 * 1024) throw new Error("Backup file is larger than 6 MB.");
      const imported = parseProjectBackup(await file.text());
      if (!window.confirm(`Replace the current workspace with "${imported.name}"? Export a backup first if you want to keep the current project.`)) return;
      persist(imported);
      setSelected(imported.files[0]?.path ?? "");
      setSaved(true);
      setBackupMessage(`Imported ${imported.files.length} files from ${file.name}.`);
    } catch (error) { setBackupMessage(error instanceof Error ? error.message : "Could not import this backup."); }
    finally { event.target.value = ""; }
  }

  async function generateCode(briefOverride?: string) {
    const requestedBrief = briefOverride ?? buildBrief;
    if (!project || requestedBrief.trim().length < 12 || generating) return;
    setGenerating(true);
    setGenerationMessage("Requesting structured code from the configured AI provider…");
    setPipelineTrace([]);
    setPipelineUsage(null);
    setModelStrategy(null);
    try {
      const sourceProject = activeFile && !saved
        ? { ...project, files: project.files.map((file) => file.path === selected ? { ...file, content: draft, updatedAt: new Date().toISOString() } : file) }
        : project;
      if (sourceProject !== project) persist(sourceProject);
      const files = sourceProject.files.map((file) => ({ path: file.path, content: file.content }));
      const response = await fetch("/api/ai/build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief: requestedBrief, files })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Code generation failed.");
      setPipelineTrace(Array.isArray(payload.modelTrace) ? payload.modelTrace : []);
      setPipelineUsage(payload.usage ?? null);
      setModelStrategy(payload.modelStrategy ?? null);
      const staged = payload.changes.map((item: { path: string; content: string; reason?: string }) =>
        createFileChange(sourceProject, item.path, item.content, crypto.randomUUID(), item.reason)
      );
      setProposals((current) => [...current, ...staged]);
      setGenerationMessage("Pipeline complete: " + (payload.stages || []).join(" → ") + ". Review passed; " + staged.length + " proposal(s) are ready for your approval.");
    } catch (error) {
      setGenerationMessage(error instanceof Error ? error.message : "Code generation failed.");
    } finally {
      setGenerating(false);
    }
  }

  function approveGenerated(change: ProposedFileChange) {
    if (!project) return;
    try {
      const next = applyFileChange(project, change);
      persist(next);
      setProposals((items) => items.filter((item) => item.id !== change.id));
      setSelected(change.path);
      setDraft(change.proposedContent);
      setSaved(true);
      setGenerationMessage("Approved " + change.path + ". Saved in this browser only.");
    } catch (error) {
      setGenerationMessage(error instanceof Error ? error.message : "Could not apply proposal.");
    }
  }

  function rejectGenerated(change: ProposedFileChange) {
    try {
      rejectFileChange(change);
      setProposals((items) => items.filter((item) => item.id !== change.id));
      setGenerationMessage("Rejected " + change.path + ". No project file was changed.");
    } catch (error) {
      setGenerationMessage(error instanceof Error ? error.message : "Could not reject proposal.");
    }
  }

  function downloadCurrent() {
    if (!activeFile) return;
    const blob = new Blob([draft], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = activeFile.path.split("/").pop() || "file.txt";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  if (!project) return <main className="min-h-screen bg-[#0b0c12] p-8 text-[#e9e8f2]">Opening workspace…</main>;

  return <main className="min-h-screen bg-[#0b0c12] text-[#e9e8f2]">
    <header className="flex h-16 items-center justify-between border-b border-[#252835] px-4 md:px-7">
      <div className="flex items-center gap-3"><a href="/" className="rounded-lg p-2 text-[#a99aff] hover:bg-[#1b1c29]" aria-label="Back to dashboard"><ArrowLeft size={18}/></a><div><div className="text-xs font-semibold tracking-[.16em]">ARCHITECT <span className="text-[#626779]">/ WORKSPACE</span></div><div className="mt-0.5 text-[11px] text-[#8d91a1]">{project.name}</div></div></div>
      <div className="flex items-center gap-2 text-[10px] text-[#8d91a1]"><span className="hidden sm:flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#65d6c6]"/> Saved locally</span><button onClick={exportProjectZip} className="rounded-md border border-[#514878] px-2.5 py-2 text-[10px] text-[#c7c3df]">Export Build ZIP</button><button onClick={exportProject} className="rounded-md border border-[#343047] px-2.5 py-2 text-[10px] text-[#c7c3df]">Backup</button><label className="flex cursor-pointer items-center gap-1.5 rounded-md border border-[#343047] px-2.5 py-2 text-[10px] text-[#c7c3df]"><Upload size={12}/> Restore<input type="file" accept=".json,application/json" onChange={importProject} className="hidden"/></label><AuthControl/></div>
    </header>
    <div className="grid min-h-[calc(100vh-64px)] grid-cols-1 md:grid-cols-[230px_minmax(0,1fr)]">
      <aside className="border-b border-[#252835] bg-[#0e1018] p-4 md:border-b-0 md:border-r">
        <div className="mb-3 flex items-center justify-between"><div className="text-[10px] font-semibold tracking-[.16em] text-[#85899b]">PROJECT FILES</div><button onClick={() => setShowNew(true)} className="rounded-md p-1.5 text-[#a99aff] hover:bg-[#211e35]" aria-label="Add file"><FilePlus2 size={16}/></button></div>
        <div className="mb-3 flex items-center gap-2 text-xs text-[#d7d5e2]"><FolderOpen size={15} className="text-[#a99aff]"/>{project.name}</div>
        <div className="space-y-1">{project.files.map((file) => <button key={file.path} onClick={() => { if (!saved && !window.confirm("Discard unsaved edits?")) return; setSelected(file.path); }} className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs ${selected === file.path ? "bg-[#211e35] text-white" : "text-[#969aab] hover:bg-[#191b25]"}`}><span className="text-[#8b7cff]">{"</>"}</span><span className="truncate">{file.path}</span></button>)}</div>
        <div className="mt-6 rounded-lg border border-[#292b39] bg-[#12141d] p-3 text-[10px] leading-relaxed text-[#85899b]"><Folder size={14} className="mb-2 text-[#a99aff]"/>Workspace edits are saved in this browser. Load a repository from GitHub to continue on another device, then publish approved changes to a new review branch.</div>
      </aside>
      <section className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252835] px-4 py-3"><div className="flex items-center gap-2 text-xs text-[#b9bbca]">{activeFile?.path ?? "No file selected"}{!saved && <span className="text-[#e6b86c]">• Unsaved</span>}</div><div className="flex flex-wrap gap-2"><button onClick={() => setShowPreview(false)} disabled={!showPreview} className="rounded-md border border-[#343047] px-3 py-2 text-[10px] text-[#c7c3df] disabled:opacity-40">Editor</button><button onClick={() => setShowPreview(true)} disabled={!activeFile?.path.toLowerCase().endsWith(".html")} className="rounded-md border border-[#343047] px-3 py-2 text-[10px] text-[#c7c3df] disabled:opacity-40">Preview</button><button onClick={downloadCurrent} disabled={!activeFile} className="flex items-center gap-1.5 rounded-md border border-[#343047] px-3 py-2 text-[10px] text-[#c7c3df] disabled:opacity-40"><ArrowDownToLine size={13}/> Download</button><button onClick={saveCurrent} disabled={!activeFile || saved} className="flex items-center gap-1.5 rounded-md bg-[#8b7cff] px-3 py-2 text-[10px] font-semibold text-[#100e1a] disabled:opacity-40"><Save size={13}/> Save</button></div></div>
        {backupMessage && <div role="status" className="border-b border-[#252835] px-4 py-2 text-[10px] text-[#a99aff]">{backupMessage}</div>}
        <div className="border-b border-[#252835] bg-[#11131d] p-4">
          <div className="mb-2 flex items-center justify-between gap-2"><div><div className="text-xs font-semibold tracking-[.12em] text-[#d8d4f0]">BUILD WITH ARCHITECT</div><p className="mt-1 text-[10px] text-[#85899b]">Planning, coding, review and one repair pass run in sequence. Generated files remain proposals until you approve them.</p></div><span className="rounded-full border border-[#39334f] px-2 py-1 text-[9px] text-[#b7aaff]">Approval required</span></div>
          <textarea value={buildBrief} onChange={(event) => setBuildBrief(event.target.value)} placeholder="Example: Build a responsive task manager with project lists, task creation, filters and local persistence…" className="min-h-[82px] w-full rounded-lg border border-[#292b39] bg-[#0b0c12] p-3 text-xs leading-5 text-[#d9d8e5] outline-none focus:border-[#7565db]" />
          <div className="mt-2 flex flex-wrap items-center gap-3"><button onClick={() => void generateCode()} disabled={generating || buildBrief.trim().length < 12} className="rounded-md bg-[#8b7cff] px-3 py-2 text-[10px] font-semibold text-[#100e1a] disabled:opacity-40">{generating ? "Running build pipeline…" : "Build with ARCHITECT"}</button><span role="status" className="text-[10px] text-[#a99aff]">{generationMessage}</span></div>
          {pipelineTrace.length > 0 && <div className="mt-3 rounded-lg border border-[#343047] bg-[#0c0d14] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[10px] font-semibold tracking-[.12em] text-[#d8d4f0]">MODEL EXECUTION TRACE</div>
              <span className="rounded-full border border-[#514878] px-2 py-1 text-[9px] text-[#b7aaff]">{modelStrategy === "multi-model" ? "Multiple models used" : "Single model used"}</span>
            </div>
            <div className="mt-2 space-y-2">{pipelineTrace.map((step, index) => <div key={step.stage + index} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[#252835] pb-2 last:border-0 last:pb-0">
              <div><div className="text-[10px] font-medium text-[#e5e2f4]">{step.stage} <span className="text-[#777b8e]">· {step.task}</span></div><div className="text-[9px] text-[#9295a8]">{step.provider} / {step.model}</div></div>
              <div className="text-[9px] tabular-nums text-[#9295a8]">{(step.elapsedMs / 1000).toFixed(1)}s</div>
            </div>)}</div>
            {pipelineUsage && <p className="mt-2 text-[9px] text-[#9295a8]">Reported tokens: {pipelineUsage.inputTokens.toLocaleString()} input · {pipelineUsage.outputTokens.toLocaleString()} output.</p>}
            {modelStrategy !== "multi-model" && <p className="mt-2 text-[9px] leading-4 text-[#d5b979]">All stages used the same model. Configure task-specific model overrides in server environment settings to use different models.</p>}
          </div>}
          {proposals.length > 0 && <div className="mt-4 space-y-3">{proposals.map((change) => <div key={change.id} className="overflow-hidden rounded-lg border border-[#343047]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#343047] px-3 py-2"><div className="min-w-0"><div className="truncate text-[10px] font-semibold text-[#d8d4f0]">{change.path}</div><div className="text-[9px] text-[#85899b]">{change.reason || "AI-proposed file change"} · {getFileChangeState(project, change)}</div></div><div className="flex gap-2"><button onClick={() => approveGenerated(change)} disabled={getFileChangeState(project, change) !== "pending"} className="rounded-md bg-[#65d6c6] px-3 py-1.5 text-[10px] font-semibold text-[#071412] disabled:opacity-40">Approve</button><button onClick={() => rejectGenerated(change)} className="rounded-md border border-[#51404a] px-3 py-1.5 text-[10px] text-[#e4a6b4]">Reject</button></div></div>
            <div className="max-h-44 overflow-auto p-2 font-mono text-[10px] leading-5">{buildChangePreview(change.baseContent, change.proposedContent).map((line, index) => <div key={index} className={line.kind === "add" ? "whitespace-pre-wrap bg-[#17332e] px-2 text-[#8de0c9]" : line.kind === "remove" ? "whitespace-pre-wrap bg-[#3a202b] px-2 text-[#f0a6b6]" : "whitespace-pre-wrap px-2 text-[#8d91a1]"}>{line.kind === "add" ? "+ " : line.kind === "remove" ? "− " : "  "}{line.text || " "}</div>)}</div>
          </div>)}</div>}
        </div>
        <div className="space-y-3 px-4 pb-3"><ProviderReadiness /><GitHubRepositories files={project.files.map(file => file.path === selected && !saved ? { ...file, content: draft } : file).map(({ path, content }) => ({ path, content }))} onRepairRequest={(brief) => { setBuildBrief(brief); void generateCode(brief); }} /></div>
        <div className="min-h-[340px] flex-1 p-3 md:p-5">{showPreview && activeFile?.path.toLowerCase().endsWith(".html") ? <SandboxPreview html={draft} /> : <textarea aria-label="File editor" spellCheck={false} value={draft} onChange={(event) => { setDraft(event.target.value); setSaved(false); }} className="h-full min-h-[320px] w-full resize-y rounded-lg border border-[#252835] bg-[#0e1018] p-4 font-mono text-xs leading-6 text-[#d9d8e5] outline-none focus:border-[#7565db]" />}</div>
        <div className="border-t border-[#252835] bg-[#0e1018]">
          <div className="flex items-center gap-2 border-b border-[#252835] px-4 py-2 text-[10px] font-semibold tracking-[.12em] text-[#969aab]"><TerminalIcon size={14}/> LOCAL FILE CONSOLE <span className="font-normal tracking-normal text-[#626779]">· not an OS shell</span></div>
          <div className="max-h-36 overflow-auto px-4 py-3 font-mono text-[10px] leading-5 text-[#aeb1c0]">{terminalLines.map((line, index) => <div key={index} className="whitespace-pre-wrap">{line}</div>)}</div>
          <form onSubmit={(event) => { event.preventDefault(); runLocalCommand(); }} className="flex gap-2 border-t border-[#252835] p-3"><span className="pt-2 font-mono text-xs text-[#8b7cff]">$</span><input value={terminalInput} onChange={(event) => setTerminalInput(event.target.value)} placeholder="help, ls, or cat README.md" className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[#626779]"/><button className="rounded-md border border-[#343047] px-3 py-1.5 text-[10px] text-[#c7c3df]">Run</button></form>
        </div>
      </section>
    </div>
    {showNew && <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"><div className="w-full max-w-sm rounded-xl border border-[#343047] bg-[#12141d] p-5"><div className="mb-3 flex items-center justify-between text-sm font-semibold">Create file<button onClick={() => setShowNew(false)} aria-label="Close"><X size={16}/></button></div><input value={newPath} onChange={(event) => setNewPath(event.target.value)} placeholder="src/components/App.tsx" className="w-full rounded-lg border border-[#343047] bg-[#090a0f] p-3 text-xs outline-none focus:border-[#8b7cff]"/><div className="mt-4 flex justify-end gap-2"><button onClick={() => setShowNew(false)} className="px-3 py-2 text-xs text-[#969aab]">Cancel</button><button onClick={addFile} className="rounded-md bg-[#8b7cff] px-3 py-2 text-xs font-semibold text-[#100e1a]">Add file</button></div></div></div>}
    <div className="sr-only" aria-live="polite">{saved ? "All changes saved" : "Unsaved changes"}</div>
  </main>;
}
