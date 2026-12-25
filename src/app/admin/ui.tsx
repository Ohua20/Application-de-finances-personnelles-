"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, Ban, Check, ChevronLeft, CircleUserRound, Crown, LayoutDashboard, LogOut, Search, Shield, Trash2, Users, Wallet, RefreshCw } from "lucide-react";
import { GoalTarget as Target } from "@/components/ui/goal-target";
import type { LucideIcon } from "lucide-react";

type AdminUser = { id: string; name: string; email: string; username: string; role: string; isActive: boolean; banned: boolean; createdAt: string; activeSessions: number };
type Data = { stats: { users: number; active: number; banned: number; budgets: number; projects: number }; users: AdminUser[] };
const date = (value: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(new Date(value));

export default function AdminDashboard({ adminName }: { adminName: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const refresh = useCallback(async (q = query) => {
    const response = await fetch(`/api/admin?q=${encodeURIComponent(q)}`, { cache: "no-store" });
    if (!response.ok) { setNotice("Impossible de charger les données administrateur."); return; }
    setData(await response.json());
  }, [query]);
  useEffect(() => { void refresh(""); }, [refresh]);
  useEffect(() => { const timer = setTimeout(() => void refresh(query), 250); return () => clearTimeout(timer); }, [query, refresh]);

  async function act(id: string, action: string, label: string) {
    if (action === "delete" && !window.confirm("Supprimer définitivement cet utilisateur et ses données AniBudget ? Cette action est irréversible.")) return;
    const reason = action === "ban" ? window.prompt("Motif du bannissement (facultatif) :") ?? "" : "";
    setBusy(id); setNotice("");
    try {
      const response = action === "delete"
        ? await fetch(`/api/admin?id=${encodeURIComponent(id)}`, { method: "DELETE" })
        : await fetch("/api/admin", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action, reason }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Action impossible.");
      setNotice(label); await refresh();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Une erreur est survenue."); }
    finally { setBusy(null); }
  }

  const stats = data?.stats;
  return <main className="min-h-screen bg-[#f3f7f5] text-[#173b2d] dark:bg-[#0b1712] dark:text-[#e7f3eb]">
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-emerald-950/10 bg-white p-5 dark:border-white/10 dark:bg-[#102219] lg:flex">
      <Link href="/dashboard/home" className="mb-9 flex items-center gap-3 text-lg font-black"><span className="grid size-10 place-items-center rounded-xl bg-[#006747] text-white">A</span>AniBudget</Link>
      <p className="mb-3 px-3 text-xs font-bold uppercase tracking-[.16em] text-emerald-800/55 dark:text-emerald-100/50">Administration</p>
      <div className="flex items-center gap-3 rounded-xl bg-emerald-50 px-3 py-3 font-semibold dark:bg-emerald-900/30"><LayoutDashboard size={18}/>Vue d’ensemble</div>
      <div className="mt-auto grid gap-2 border-t border-emerald-950/10 pt-4 dark:border-white/10"><span className="px-2 text-sm font-semibold">{adminName}</span><Link href="/dashboard/home" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-emerald-950/65 hover:bg-emerald-50 dark:text-white/65 dark:hover:bg-white/5"><ChevronLeft size={17}/>Retour à AniBudget</Link></div>
    </aside>
    <section className="mx-auto max-w-7xl px-4 py-6 sm:px-8 lg:ml-64 lg:px-10 lg:py-10">
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4"><div><div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300"><Shield size={16}/>Espace sécurisé</div><h1 className="text-3xl font-black tracking-tight sm:text-4xl">Vue d’ensemble</h1><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Bonjour {adminName}, voici l’activité de la plateforme.</p></div><button onClick={() => void refresh()} className="flex items-center gap-2 rounded-xl border border-emerald-950/10 bg-white px-4 py-2.5 text-sm font-bold hover:bg-emerald-50 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"><RefreshCw size={16}/>Actualiser</button></header>
      {notice && <div role="status" className="mb-5 rounded-xl border border-emerald-700/15 bg-white px-4 py-3 text-sm font-semibold dark:bg-white/5">{notice}</div>}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{([
        [Users, "Utilisateurs", stats?.users ?? "—", "Comptes enregistrés"], [Activity, "Actifs", stats?.active ?? "—", "Comptes activés"], [Ban, "Suspendus", stats?.banned ?? "—", "Comptes bannis"], [Wallet, "Budgets", stats?.budgets ?? "—", "Budgets créés"], [Target, "Projets", stats?.projects ?? "—", "Objectifs suivis"],
      ] as [LucideIcon, string, number | string, string][]).map(([Icon, label, value, hint]) => <article key={label} className="rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#12251b]"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-slate-500 dark:text-slate-300">{label}</span><span className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"><Icon size={18}/></span></div><div className="mt-4 text-3xl font-black">{value}</div><div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</div></article>)}
      </div>
      <section className="overflow-hidden rounded-2xl border border-emerald-950/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#12251b]"><div className="flex flex-wrap items-center justify-between gap-4 border-b border-emerald-950/10 px-5 py-5 dark:border-white/10 sm:px-6"><div><h2 className="text-lg font-extrabold">Gestion des utilisateurs</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Recherche, accès, rôles et suppression des comptes.</p></div><label className="flex min-w-56 items-center gap-2 rounded-xl border border-emerald-950/15 px-3 py-2 dark:border-white/15"><Search size={17} className="text-slate-400"/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom, e-mail ou pseudo" className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"/></label></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-emerald-50/70 text-xs uppercase tracking-wide text-emerald-950/60 dark:bg-white/5 dark:text-white/55"><tr><th className="px-6 py-3">Compte</th><th className="px-4 py-3">Inscription</th><th className="px-4 py-3">État</th><th className="px-4 py-3">Sessions</th><th className="px-6 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-emerald-950/10 dark:divide-white/10">{data?.users.map((u) => <tr key={u.id} className="hover:bg-emerald-50/40 dark:hover:bg-white/[.025]"><td className="px-6 py-4"><div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-100"><CircleUserRound size={21}/></span><div><div className="flex items-center gap-2 font-bold">{u.name}{u.role === "admin" && <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800"><Crown size={11}/>Admin</span>}</div><div className="text-xs text-slate-500 dark:text-slate-400">{u.email} · @{u.username}</div></div></div></td><td className="px-4 py-4 text-slate-600 dark:text-slate-300">{date(u.createdAt)}</td><td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${u.banned ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200" : u.isActive ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200"}`}>{u.banned ? "Banni" : u.isActive ? "Actif" : "Désactivé"}</span></td><td className="px-4 py-4">{u.activeSessions}</td><td className="px-6 py-4"><div className="flex justify-end gap-1.5">{u.isActive ? <button disabled={busy===u.id} onClick={() => void act(u.id,"deactivate","Compte désactivé.")} title="Désactiver" className="rounded-lg p-2 text-amber-700 hover:bg-amber-50 disabled:opacity-40 dark:text-amber-300 dark:hover:bg-amber-950/40"><Ban size={17}/></button> : <button disabled={busy===u.id} onClick={() => void act(u.id,"activate","Compte activé.")} title="Activer" className="rounded-lg p-2 text-emerald-700 hover:bg-emerald-50 disabled:opacity-40 dark:text-emerald-300 dark:hover:bg-emerald-950/40"><Check size={17}/></button>}{u.banned ? <button disabled={busy===u.id} onClick={() => void act(u.id,"unban","Bannissement levé.")} title="Lever le bannissement" className="rounded-lg p-2 text-blue-700 hover:bg-blue-50 disabled:opacity-40 dark:text-blue-300 dark:hover:bg-blue-950/40"><Check size={17}/></button> : <button disabled={busy===u.id} onClick={() => void act(u.id,"ban","Utilisateur banni.")} title="Bannir" className="rounded-lg p-2 text-orange-700 hover:bg-orange-50 disabled:opacity-40 dark:text-orange-300 dark:hover:bg-orange-950/40"><Ban size={17}/></button>}{u.role === "admin" ? <button disabled={busy===u.id} onClick={() => void act(u.id,"demote","Rôle administrateur retiré.")} title="Retirer le rôle admin" className="rounded-lg p-2 text-violet-700 hover:bg-violet-50 disabled:opacity-40 dark:text-violet-300 dark:hover:bg-violet-950/40"><Crown size={17}/></button> : <button disabled={busy===u.id} onClick={() => void act(u.id,"promote","Administrateur ajouté.")} title="Promouvoir administrateur" className="rounded-lg p-2 text-violet-700 hover:bg-violet-50 disabled:opacity-40 dark:text-violet-300 dark:hover:bg-violet-950/40"><Crown size={17}/></button>}<button disabled={busy===u.id} onClick={() => void act(u.id,"delete","")} title="Supprimer définitivement" className="rounded-lg p-2 text-red-700 hover:bg-red-50 disabled:opacity-40 dark:text-red-300 dark:hover:bg-red-950/40"><Trash2 size={17}/></button></div></td></tr>)}</tbody></table>{data?.users.length === 0 && <p className="px-6 py-12 text-center text-sm text-slate-500">Aucun utilisateur trouvé.</p>}{!data && <p className="px-6 py-12 text-center text-sm text-slate-500">Chargement des données…</p>}</div>
        <footer className="border-t border-emerald-950/10 px-6 py-3 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">{data?.users.length ?? 0} résultat(s), maximum 100 affichés. <span className="ml-1">Les suppressions sont définitives.</span></footer></section>
      <div className="mt-5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"><LogOut size={14}/>Les sessions sont révoquées lors d’une désactivation ou d’un bannissement.</div>
    </section>
  </main>;
}
