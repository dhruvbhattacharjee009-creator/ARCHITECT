"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import AuthControl from "@/components/auth-control";
import { createProject } from "@/lib/workspace/storage";
import { saveLatestPlan } from "@/lib/workspace/plan-storage";
import type { ProjectPlan } from "@/lib/ai/planner";
import { Activity, ArrowDown, ArrowRight, Bot, Braces, Check, ChevronDown, CircleHelp, Command, Cpu, FileCode2, FolderGit2, GitBranch, Github, LayoutDashboard, Menu, MessageSquare, PanelLeftClose, Play, Plus, Search, Settings2, ShieldCheck, Sparkles, Terminal, WandSparkles, X } from "lucide-react";

const agents = [
  { name: "Product architect", task: "Turning your idea into a build plan", state: "Ready", color: "#a99aff", icon: "✳" },
  { name: "System designer", task: "Mapping services and boundaries", state: "Standby", color: "#63d8d1", icon: "⌘" },
  { name: "Code engineer", task: "Waiting for an approved task", state: "Standby", color: "#e7b86c", icon: "</>" },
  { name: "Quality engineer", task: "Test strategy not started", state: "Standby", color: "#78a8ff", icon: "✓" }
];
const tasks = [
  { n: "01", title: "Understand the product brief", detail: "Extract goals, users, constraints and success criteria", status: "Ready" },
  { n: "02", title: "Design the system", detail: "Choose architecture, data flow and service boundaries", status: "Queued" },
  { n: "03", title: "Implement the foundation", detail: "Create the application shell and core components", status: "Queued" },
  { n: "04", title: "Verify the result", detail: "Run checks, inspect changes and report issues", status: "Queued" }
];
export default function Home() {
  const router = useRouter();
  const [active, setActive] = useState("Workspace");
  const [brief, setBrief] = useState("");
  const [project, setProject] = useState("New project");
  const [started, setStarted] = useState(false);
  const [plan, setPlan] = useState<ProjectPlan | null>(null);
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [tab, setTab] = useState("Overview");
  const [showNew, setShowNew] = useState(false);
  async function generatePlan() {
    setPlanning(true);
    setPlanError("");
    setPlan(null);
    try {
      const response = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Planning failed.");
      setPlan(data.plan);
      saveLatestPlan(data.plan);
      setStarted(true);
    } catch (error) {
      setPlanError(error instanceof Error ? error.message : "Planning failed.");
    } finally {
      setPlanning(false);
    }
  }
  const nav = [{label:"Workspace",icon:LayoutDashboard},{label:"Projects",icon:FolderGit2},{label:"Agent control",icon:Bot},{label:"Learning studio",icon:Sparkles}];
  return <main className="min-h-screen flex text-[#f4f4f8]">
    <aside className={`fixed z-30 inset-y-0 left-0 w-[248px] border-r border-[#222532] bg-[#0c0d13] flex flex-col transition-transform lg:translate-x-0 ${mobileNav?"translate-x-0":"-translate-x-full"} lg:static lg:shrink-0`}>
      <div className="h-[68px] px-5 flex items-center justify-between border-b border-[#222532]">
        <div className="flex items-center gap-3"><div className="h-8 w-8 rounded-xl bg-gradient-to-br from-[#a99aff] to-[#5b4cb5] grid place-items-center shadow-[0_0_24px_#7966e544]"><Command size={17}/></div><div><div className="font-semibold tracking-[.18em] text-[13px]">ARCHITECT</div><div className="text-[9px] tracking-[.2em] text-[#777b8d]">ENGINEERING SYSTEM</div></div></div>
        <button onClick={()=>setMobileNav(false)} className="lg:hidden text-[#8d91a1]"><X size={18}/></button>
      </div>
      <div className="px-3 pt-5">
        <button onClick={()=>setShowNew(true)} className="w-full flex items-center justify-between rounded-lg border border-[#343047] bg-[#171522] px-3 py-2.5 text-sm hover:border-[#8172e6]"><span className="flex items-center gap-2"><Plus size={15} className="text-[#a99aff]"/> New project</span><span className="text-[10px] text-[#777b8d]">⌘ K</span></button>
      </div>
      <div className="px-4 pt-7 pb-2 text-[10px] tracking-[.17em] text-[#686d7e] font-semibold">BUILD</div>
      <nav className="px-2 space-y-1">{nav.map(item=>{const Icon=item.icon;return <button key={item.label} onClick={()=>{setActive(item.label);setMobileNav(false)}} className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] transition ${active===item.label?"bg-[#211e35] text-white":"text-[#999daf] hover:bg-[#171923] hover:text-white"}`}><Icon size={16} className={active===item.label?"text-[#a99aff]":""}/>{item.label}{item.label==="Agent control"&&<span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#61d5c9]"/>}</button>})}</nav>
      <div className="px-4 pt-8 pb-2 text-[10px] tracking-[.17em] text-[#686d7e] font-semibold">RECENT PROJECTS</div>
      <div className="px-2"><button onClick={()=>setActive("Projects")} className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] text-[#999daf] hover:bg-[#171923]"><span className="h-2 w-2 rounded-full bg-[#8b7cff]"/>{project}</button></div>
      <div className="mt-auto p-3 space-y-2">
        <div className="rounded-xl border border-[#292b39] bg-[#11131b] p-3"><div className="flex items-center gap-2 text-xs font-medium"><ShieldCheck size={14} className="text-[#65d6c6]"/> Free-first runtime</div><p className="mt-1.5 text-[11px] leading-relaxed text-[#85899b]">Provider quotas apply. No paid model is required by the core design.</p></div>
        <button onClick={()=>setActive("Settings")} className="w-full flex items-center gap-3 px-3 py-2 text-xs text-[#999daf] hover:text-white"><Settings2 size={15}/> Settings</button>
        <div className="border-t border-[#222532] pt-3 flex items-center gap-2.5 px-2"><div className="h-8 w-8 rounded-full bg-[#29243f] grid place-items-center text-xs font-semibold text-[#c4baff]">D</div><div className="min-w-0"><div className="text-xs font-medium">Developer workspace</div><div className="text-[10px] text-[#777b8d]">Personal environment</div></div><ChevronDown size={14} className="ml-auto text-[#777b8d]"/></div>
      </div>
    </aside>
    {mobileNav&&<button aria-label="Close navigation" onClick={()=>setMobileNav(false)} className="fixed inset-0 z-20 bg-black/60 lg:hidden"/>}
    <section className="min-w-0 flex-1">
      <header className="h-[68px] border-b border-[#222532] flex items-center justify-between px-4 md:px-8 bg-[#0b0c12]/80 backdrop-blur-xl">
        <div className="flex items-center gap-3"><button onClick={()=>setMobileNav(true)} className="lg:hidden text-[#a4a7b5]"><Menu size={19}/></button><div className="text-xs text-[#777b8d]">ARCHITECT <span className="mx-2 text-[#424553]">/</span><span className="text-[#d9d9e2]">{active}</span></div></div>
        <div className="flex items-center gap-2"><AuthControl/><div className="hidden sm:flex items-center gap-2 rounded-md border border-[#292b39] px-2.5 py-1.5 text-[10px] text-[#85899b]"><span className="h-1.5 w-1.5 rounded-full bg-[#63d8c7]"/> Systems operational</div><button className="rounded-lg p-2 text-[#85899b] hover:bg-[#1a1c26]"><CircleHelp size={16}/></button><button className="rounded-lg p-2 text-[#85899b] hover:bg-[#1a1c26]"><Activity size={16}/></button></div>
      </header>
      <div className="mx-auto max-w-[1500px] p-5 md:p-8 xl:px-12">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><div className="flex items-center gap-2 text-[10px] tracking-[.18em] text-[#9c8fff] font-semibold"><span className="h-1.5 w-1.5 rounded-full bg-[#9c8fff]"/> YOUR ENGINEERING COMMAND CENTER</div><h1 className="mt-3 text-[26px] md:text-[32px] font-semibold tracking-[-.04em]">Build something remarkable.</h1><p className="mt-2 text-sm text-[#85899b]">From first idea to verified software — with an AI engineering team.</p></div><button onClick={()=>setShowNew(true)} className="flex items-center gap-2 rounded-lg bg-[#8b7cff] px-4 py-2.5 text-xs font-semibold text-[#100e1a] hover:bg-[#a99aff]"><Plus size={15}/> Create project</button></div>
        <div className="mt-8 grid grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(290px,.85fr)] gap-5">
          <div className="rounded-2xl border border-[#343047] bg-gradient-to-br from-[#171522] via-[#12131c] to-[#10121a] p-5 md:p-7 relative overflow-hidden">
            <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-[#7565db]/10 blur-3xl pointer-events-none"/>
            <div className="relative"><div className="flex items-center justify-between"><div className="text-[10px] tracking-[.17em] text-[#aaa0f4] font-semibold">START A BUILD</div><span className="text-[10px] text-[#73778a] border border-[#343047] rounded-full px-2.5 py-1">AI WORKFLOW · BETA</span></div>
            <h2 className="mt-5 text-xl md:text-2xl font-semibold tracking-tight">What are we building today?</h2><p className="mt-2 text-xs leading-relaxed text-[#85899b] max-w-xl">Describe the product, problem, or feature. ARCHITECT will turn it into a structured engineering plan before any code is changed.</p>
            <textarea value={brief} onChange={e=>setBrief(e.target.value)} placeholder="e.g. Build a collaborative study planner with focus sessions, progress analytics, and a clean mobile-first interface..." className="mt-5 min-h-[124px] w-full resize-y rounded-xl border border-[#343047] bg-[#0b0c13]/80 p-4 text-sm leading-relaxed text-white placeholder:text-[#5f6374] outline-none focus:border-[#8b7cff]"/>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2 text-[10px] text-[#777b8d]"><Sparkles size={13} className="text-[#a99aff]"/> Planning first · approval before publishing</div><button onClick={generatePlan} disabled={!brief.trim() || planning} className="flex items-center gap-2 rounded-lg bg-[#8b7cff] px-4 py-2.5 text-xs font-semibold text-[#100e1a] disabled:opacity-40 hover:bg-[#a99aff]">{planning ? "Planning..." : "Generate plan"} <ArrowRight size={14}/></button></div>
            {planError&&<div role="alert" className="mt-4 rounded-lg border border-[#70434a] bg-[#28171c] p-3 text-xs text-[#ffb8c0]">{planError}</div>}{started&&plan&&<div className="mt-5 space-y-3 rounded-xl border border-[#514a7d] bg-[#171522] p-4"><div className="flex items-center justify-between gap-2"><div className="text-sm font-semibold">{plan.title}</div><span className="rounded-full border border-[#514a7d] px-2 py-1 text-[9px] text-[#c4baff]">RULE-BASED PLAN</span></div><p className="text-xs leading-relaxed text-[#aaaabd]">{plan.summary}</p><div className="grid gap-2 sm:grid-cols-2">{plan.phases.map((phase,i)=><div key={phase.title} className="rounded-lg border border-[#302d42] bg-[#10111a] p-3"><div className="text-[10px] text-[#a99aff]">PHASE 0{i+1}</div><div className="mt-1 text-xs font-medium">{phase.title}</div><p className="mt-1 text-[10px] text-[#85899b]">{phase.objective}</p><ul className="mt-2 list-disc space-y-1 pl-4 text-[10px] text-[#aeb0bf]">{phase.tasks.map(task=><li key={task}>{task}</li>)}</ul><div className="mt-2 text-[10px] text-[#65d6c6]">Deliverable: {phase.deliverable}</div></div>)}</div><div className="text-[10px] text-[#777b8d]">Saved in this browser · AI provider not connected yet</div></div>}
            </div>
          </div>
          <div className="rounded-2xl border border-[#252835] bg-[#10121a] p-5"><div className="flex items-center justify-between"><div className="text-sm font-semibold">Your AI team</div><span className="rounded-full bg-[#20202d] px-2.5 py-1 text-[9px] text-[#aaa0f4]">4 ROLES</span></div><p className="mt-1 text-[11px] text-[#777b8d]">Specialists coordinated by one orchestrator.</p><div className="mt-5 space-y-4">{agents.map((a,i)=><div key={a.name} className="flex items-center gap-3"><div className="h-9 w-9 shrink-0 rounded-xl grid place-items-center text-xs" style={{background:a.color+"18",color:a.color}}>{a.icon}</div><div className="min-w-0 flex-1"><div className="text-xs font-medium">{a.name}</div><div className="mt-1 truncate text-[10px] text-[#777b8d]">{a.task}</div></div><span className={`text-[9px] ${i===0?"text-[#b6aaff]":"text-[#73778a]"}`}>{a.state}</span></div>)}</div><div className="mt-5 border-t border-[#252835] pt-4 flex items-center justify-between text-[10px] text-[#777b8d]"><span>Agents are role definitions</span><button onClick={()=>setActive("Agent control")} className="text-[#aaa0f4] hover:text-white">Control room <ArrowRight size={11} className="inline ml-1"/></button></div></div>
        </div>
        <div className="mt-7 flex items-center justify-between border-b border-[#252835]"><div className="flex gap-5">{["Overview","Workflow","Activity"].map(t=><button key={t} onClick={()=>setTab(t)} className={`pb-3 text-xs ${tab===t?"border-b-2 border-[#9b8dff] text-white":"text-[#777b8d] hover:text-white"}`}>{t}</button>)}</div><span className="pb-3 text-[10px] text-[#686d7e]">WORKSPACE V0.1</span></div>
        {tab==="Overview"&&<div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">{[{label:"Active projects",value:"01",sub:"Your workspace is ready",icon:FolderGit2},{label:"Agent runs",value:"—",sub:"No runs started yet",icon:Bot},{label:"Build health",value:"—",sub:"Waiting for first project",icon:Activity}].map(x=>{const Icon=x.icon;return <div key={x.label} className="rounded-xl border border-[#252835] bg-[#10121a] p-4"><div className="flex items-center justify-between text-[11px] text-[#85899b]">{x.label}<Icon size={15}/></div><div className="mt-3 text-2xl font-semibold tracking-tight">{x.value}</div><div className="mt-1 text-[10px] text-[#686d7e]">{x.sub}</div></div>})}</div>}
        {tab==="Workflow"&&<div className="mt-5 rounded-xl border border-[#252835] bg-[#10121a] p-5"><div className="text-sm font-semibold">Engineering pipeline</div><div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">{tasks.map(t=><div key={t.n} className="flex gap-3 rounded-lg border border-[#252835] bg-[#0d0f16] p-3"><span className="text-[11px] text-[#8e82e8]">{t.n}</span><div><div className="text-xs font-medium">{t.title}</div><div className="mt-1 text-[10px] text-[#777b8d]">{t.detail}</div><div className="mt-2 text-[9px] text-[#a99aff]">{t.status}</div></div></div>)}</div></div>}
        {tab==="Activity"&&<div className="mt-5 rounded-xl border border-[#252835] bg-[#10121a] p-5 text-xs text-[#85899b]">No agent activity yet. Your first planning run will appear here once a model provider is configured.</div>}
        <div className="mt-7 grid grid-cols-1 lg:grid-cols-[1.2fr_.8fr] gap-4">
          <div className="rounded-xl border border-[#252835] bg-[#10121a] p-5"><div className="flex items-center gap-2 text-sm font-semibold"><Cpu size={15} className="text-[#9c8fff]"/> Model routing</div><p className="mt-1 text-[11px] text-[#777b8d]">A task-aware router will choose an eligible free model and fail over safely.</p><div className="mt-4 flex flex-wrap gap-2">{["Gemma","Qwen","DeepSeek","Free provider adapters"].map(x=><span key={x} className="rounded-md border border-[#343047] bg-[#171522] px-2.5 py-1.5 text-[10px] text-[#c2baff]">{x}</span>)}</div><div className="mt-4 flex items-center gap-2 text-[10px] text-[#777b8d]"><span className="h-1.5 w-1.5 rounded-full bg-[#d9ad65]"/> Not connected · provider eligibility verification pending</div></div>
          <div className="rounded-xl border border-[#252835] bg-[#10121a] p-5"><div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={15} className="text-[#65d6c6]"/> Approval & safety</div><p className="mt-2 text-[11px] leading-relaxed text-[#85899b]">Generated code is reviewed and tested before it can be published. Repository secrets are never sent to model prompts.</p><div className="mt-4 flex items-center justify-between text-[10px]"><span className="text-[#777b8d]">Publishing permission</span><span className="text-[#65d6c6]">Manual approval</span></div></div>
        </div>
        <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#222532] pt-5 text-[10px] text-[#626779]"><span>ARCHITECT · Built for people who build.</span><span>Free-first infrastructure · Human-controlled publishing</span></footer>
      </div>
    </section>
    {showNew&&<div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={()=>setShowNew(false)}><div onClick={e=>e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-[#343047] bg-[#11121a] p-5 shadow-2xl"><div className="flex items-center justify-between"><div className="text-sm font-semibold">Create a project</div><button onClick={()=>setShowNew(false)} className="text-[#85899b]"><X size={17}/></button></div><p className="mt-2 text-xs text-[#85899b]">Give your workspace a name. You can describe the build on the next screen.</p><input value={project==="New project"?"":project} onChange={e=>setProject(e.target.value||"New project")} placeholder="e.g. Atlas workspace" className="mt-4 w-full rounded-lg border border-[#343047] bg-[#090a0f] p-3 text-sm outline-none focus:border-[#8b7cff]"/><button onClick={()=>{createProject(project);setShowNew(false);router.push("/workspace")}} className="mt-4 w-full rounded-lg bg-[#8b7cff] py-2.5 text-xs font-semibold text-[#100e1a]">Create workspace</button></div></div>}
  </main>;
}
