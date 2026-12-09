"use client";

import { useEffect, useState } from "react";
import { Github, LogOut } from "lucide-react";

type AuthState = {
  authenticated: boolean;
  user: { login: string; name: string | null; avatarUrl: string | null } | null;
};

export default function AuthControl() {
  const [state, setState] = useState<AuthState | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    try {
      const response = await fetch("/api/auth/session", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to check sign-in");
      setState(await response.json() as AuthState);
    } catch {
      setState({ authenticated: false, user: null });
    }
  }

  useEffect(() => { void refresh(); }, []);

  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!state) return <span className="text-[10px] text-[#777b8d]">Checking account…</span>;
  if (state.authenticated && state.user) {
    return <div className="flex items-center gap-2">
      <span className="max-w-[110px] truncate text-[10px] text-[#b8b4ca]">@{state.user.login}</span>
      <button onClick={logout} disabled={busy} className="flex items-center gap-1.5 rounded-md border border-[#343047] px-2.5 py-2 text-[10px] text-[#c7c3df] disabled:opacity-50" aria-label="Sign out">
        <LogOut size={13}/>{busy ? "Signing out…" : "Sign out"}
      </button>
    </div>;
  }
  return <a href="/api/auth/github" className="flex items-center gap-2 rounded-md border border-[#343047] px-3 py-2 text-[10px] font-medium text-[#d5d1e8] hover:border-[#8b7cff]">
    <Github size={14}/> Sign in with GitHub
  </a>;
}
