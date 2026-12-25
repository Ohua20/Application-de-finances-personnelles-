"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Pencil, Save, User, X } from "lucide-react";
import { api } from "@/lib/api";
import { firstError } from "@/lib/projects";
import { btn, tone, ui } from "@/lib/home-styles";
import { PageHeader, PageShell } from "@/components/ui/page-shell";
import { Spinner } from "@/components/ui/spinner";
import { Dialog } from "@/components/ui/dialog";

type Profile = { firstName: string; lastName: string; username: string; email: string; memberSince: string };
const empty: Profile = { firstName: "", lastName: "", username: "", email: "", memberSince: "" };
const field = `h-[50px] w-full rounded-[14px] border px-3.5 text-[15px] font-bold outline-none focus:border-[#18558B] ${ui.inputSolid} ${ui.border} ${ui.text}`;
const toProfile = (data: { firstName?: string; lastName?: string; username?: string; email?: string; createdAt?: string | Date }): Profile => {
  const created = data.createdAt ? new Date(data.createdAt) : null;
  return { firstName: data.firstName ?? "", lastName: data.lastName ?? "", username: data.username ?? "", email: data.email ?? "", memberSince: created && !Number.isNaN(created.getTime()) ? created.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : "" };
};

export default function PersonalInformationPage() {
  const router = useRouter();
  const [profile, setProfile] = useState(empty);
  const [draft, setDraft] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [showDeactivateDialog, setShowDeactivateDialog] = useState(false);
  const [error, setError] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    let alive = true;
    api<{ profile: Parameters<typeof toProfile>[0] }>("/profile").then((result) => {
      if (!alive) return;
      if (!result.ok) { setError("Impossible de charger votre profil."); return; }
      const current = toProfile(result.data.profile);
      setProfile(current); setDraft(current);
    }).catch(() => setError("Impossible de charger votre profil.")).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const cancel = () => { setDraft(profile); setEditing(false); setError(""); };
  const save = async () => {
    setSaving(true); setError("");
    try {
      const result = await api("/profile", { method: "PUT", body: JSON.stringify({ name: draft.lastName, firstname: draft.firstName, username: draft.username }) });
      if (!result.ok) { setError(firstError(result.data) ?? "Impossible d’enregistrer vos informations."); return; }
      const refreshed = await api<{ profile: Parameters<typeof toProfile>[0] }>("/profile");
      if (!refreshed.ok) { setError("Les informations ont été enregistrées, mais leur actualisation a échoué. Rechargez la page."); return; }
      const updated = toProfile(refreshed.data.profile);
      setProfile(updated); setDraft(updated); setEditing(false); setShowSuccess(true);
      router.refresh();
    } catch { setError("Impossible de joindre le serveur."); }
    finally { setSaving(false); }
  };
  const deactivate = async () => {
    setDeactivating(true); setError("");
    try {
      const result = await api("/profile/deactivate", { method: "POST", body: "{}" });
      if (!result.ok) { setError(firstError(result.data) ?? "Impossible de désactiver le compte."); setDeactivating(false); return; }
      router.replace("/login?account=deactivated");
    } catch { setError("Impossible de joindre le serveur."); setDeactivating(false); setShowDeactivateDialog(false); }
  };

  if (loading) return <Spinner />;
  const rows: [string, keyof Profile][] = [["Prénom", "firstName"], ["Nom", "lastName"], ["Nom d’utilisateur", "username"], ["Adresse e-mail", "email"], ["Membre depuis", "memberSince"]];
  return <PageShell header={<PageHeader title="Informations personnelles" subtitle="Consulte et mets à jour les informations de ton compte." backHref="/dashboard/profile" />}>
    <Dialog open={showDeactivateDialog} onClose={() => { if (!deactivating) setShowDeactivateDialog(false); }}>
      <div className="flex flex-col items-center py-2 text-center">
        <span className={`mb-3.5 flex h-[84px] w-[84px] items-center justify-center rounded-full ${tone.danger.soft} ${tone.danger.fg}`}><AlertTriangle size={40} /></span>
        <h2 className={`mb-2 text-[21px] font-extrabold ${ui.text}`}>Supprimer mon compte ?</h2>
        <p className={`mb-[22px] text-[14.5px] font-semibold leading-[21px] ${ui.body}`}>Votre compte sera désactivé et vous n’aurez plus accès à ce compte.</p>
        {error && <p role="alert" className={`mb-4 w-full rounded-xl p-3 text-left text-sm font-bold ${tone.danger.soft} ${tone.danger.text}`}>{error}</p>}
        <div className="flex w-full gap-3">
          <button type="button" className={`${btn.base} ${btn.secondary}`} onClick={() => setShowDeactivateDialog(false)} disabled={deactivating}>Annuler</button>
          <button type="button" className={`${btn.base} ${btn.danger}`} onClick={deactivate} disabled={deactivating}>{deactivating ? "Suppression…" : "Oui, supprimer"}</button>
        </div>
      </div>
    </Dialog>
    <Dialog open={showSuccess} onClose={() => setShowSuccess(false)}>
      <div className="flex flex-col items-center py-2 text-center">
        <span className={`mb-3.5 flex h-[84px] w-[84px] items-center justify-center rounded-full ${tone.ok.soft} ${tone.ok.fg}`}><Check size={44} /></span>
        <h2 className={`mb-2 text-[21px] font-extrabold ${ui.text}`}>Modification réussie</h2>
        <p className={`mb-[22px] text-[14.5px] font-semibold leading-[21px] ${ui.body}`}>Vos informations personnelles ont été mises à jour.</p>
        <button type="button" className={`${btn.base} ${btn.primary}`} onClick={() => setShowSuccess(false)}>OK</button>
      </div>
    </Dialog>
    <section className={`rounded-[22px] border p-4 ${ui.gridSolid} ${ui.border}`}>
      <div className="mb-4 flex items-center gap-3"><span className={`flex h-11 w-11 items-center justify-center rounded-full ${ui.accentSoft} ${ui.accentText}`}><User size={22} /></span><div><h2 className={`text-[17px] font-extrabold ${ui.text}`}>Mon profil</h2><p className={`text-[12.5px] font-semibold ${ui.body}`}>Les informations associées à ton compte</p></div></div>
      <div className="space-y-3.5">
        {rows.map(([label, key]) => <label key={key} className={`block text-[12px] font-bold ${ui.body}`}>{label}{editing && key !== "email" && key !== "memberSince" ? <input className={`${field} mt-1.5`} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} maxLength={key === "username" ? 50 : 100} /> : <div className={`mt-1.5 flex min-h-[50px] items-center rounded-[14px] border px-3.5 text-[15px] font-bold ${ui.inputSolid} ${ui.border} ${ui.text}`}>{profile[key] || "—"}</div>}</label>)}
      </div>
      {error && <p role="alert" className={`mt-4 rounded-xl p-3 text-sm font-bold ${tone.danger.soft} ${tone.danger.text}`}>{error}</p>}
      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <button type="button" disabled={editing || saving} onClick={() => { setDraft(profile); setEditing(true); }} className={`${btn.base} ${btn.primary}`}><Pencil size={18}/> Modifier</button>
        <button type="button" disabled={!editing || saving} onClick={save} className={`${btn.base} ${btn.ok}`}><Save size={18}/>{saving ? "Enregistrement…" : "Enregistrer"}</button>
        <button type="button" disabled={!editing || saving} onClick={cancel} className={`${btn.base} border border-slate-400 bg-slate-100 text-slate-700 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200`}><X size={18}/> Annuler</button>
      </div>
    </section>
    <section className={`mt-4 rounded-[22px] border p-4 ${tone.danger.soft} ${tone.danger.border}`}>
      <div className="flex items-start gap-3"><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${tone.danger.solid} ${tone.danger.onSolid}`}><AlertTriangle size={20}/></span><div className="flex-1"><h2 className={`text-[15px] font-extrabold ${tone.danger.text}`}>Supprimer mon compte</h2><p className={`mt-1 text-[12.5px] font-semibold ${ui.body}`}>Tu n’auras plus accès à ce compte.</p></div></div>
      <button type="button" disabled={deactivating} onClick={() => { setError(""); setShowDeactivateDialog(true); }} className={`${btn.base} ${btn.danger} mx-auto mt-4 block max-w-sm`}>Supprimer mon compte</button>
    </section>
  </PageShell>;
}
