"use client";

import { useEffect,useState } from "react";
import { Github,RefreshCw,Lock,Globe,ExternalLink } from "lucide-react";

type Repo={id:number;fullName:string;isPrivate:boolean;url:string;defaultBranch:string|null};
type State={configured:boolean;connected:boolean;totalCount?:number;repositories:Repo[];error?:string};

export default function GitHubRepositories(){
 const [state,setState]=useState<State|null>(null);
 const [loading,setLoading]=useState(false);
 async function refresh(){
  setLoading(true);
  try{const r=await fetch("/api/github/repositories",{cache:"no-store"});const data=await r.json() as State;setState(data);}
  catch{setState({configured:false,connected:false,repositories:[],error:"Could not check GitHub App connection."});}
  finally{setLoading(false);}
 }
 useEffect(()=>{void refresh();},[]);
 return <section className="rounded-lg border border-[#292b39] bg-[#11131d] p-3">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <div><div className="flex items-center gap-2 text-xs font-semibold text-[#d8d4f0]"><Github size={14}/> GITHUB REPOSITORIES</div><p className="mt-1 text-[10px] text-[#85899b]">Connect a GitHub App installation to discover repositories you explicitly grant it access to.</p></div>
   <button onClick={()=>void refresh()} disabled={loading} className="rounded-md border border-[#343047] p-2 text-[#c7c3df] disabled:opacity-50" aria-label="Refresh repositories"><RefreshCw size={13}/></button>
  </div>
  {!state?<p className="mt-3 text-[10px] text-[#85899b]">Checking GitHub integration…</p>:!state.configured?<p className="mt-3 text-[10px] text-[#e6b86c]">GitHub App is not configured by the site operator yet. See docs/GITHUB-APP.md.</p>:!state.connected?<div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="text-[10px] text-[#85899b]">{state.error??"No GitHub App installation connected."}</span><a href="/api/github/install" className="rounded-md bg-[#8b7cff] px-3 py-2 text-[10px] font-semibold text-[#100e1a]">Connect GitHub App</a></div>:<div className="mt-3 space-y-2">
   <div className="text-[10px] text-[#65d6c6]">Connected · {state.totalCount??state.repositories.length} accessible repositories</div>
   {state.repositories.length===0?<p className="text-[10px] text-[#85899b]">No repositories were granted to this installation.</p>:state.repositories.map(repo=><div key={repo.id} className="flex items-center justify-between gap-2 rounded-md border border-[#292b39] px-3 py-2"><div className="min-w-0"><div className="truncate text-[11px] text-[#d8d4f0]">{repo.fullName}</div><div className="flex items-center gap-2 text-[9px] text-[#85899b]">{repo.isPrivate?<Lock size={10}/>:<Globe size={10}/>} {repo.isPrivate?"Private":"Public"} · {repo.defaultBranch??"default branch unknown"}</div></div><a href={repo.url} target="_blank" rel="noreferrer" className="text-[#a99aff]" aria-label={`Open ${repo.fullName} on GitHub`}><ExternalLink size={13}/></a></div>)}
  </div>}
  <p className="mt-3 text-[9px] leading-4 text-[#686d7f]">Initial integration is read-only. ARCHITECT does not push code, create branches, or trigger workflows yet. No GitHub installation token is sent to the browser or stored in the workspace.</p>
 </section>;
}
