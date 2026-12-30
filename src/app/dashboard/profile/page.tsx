"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight, CircleHelp, Clock, FileText, LogOut, Moon, Pencil, PiggyBank,
  PlusCircle, ShieldCheck, Sun, BarChart3, User, Wallet, type LucideIcon,
} from "lucide-react";
import type { Budget } from "@/types/budget";
import { api } from "@/lib/api";
import { MONTH_NAMES, formatAmount } from "@/lib/home-utils";
import { tone, ui } from "@/lib/home-styles";
import { useTheme } from "@/context/theme-context";
import { usePeriod } from "@/context/period-context";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { Spinner } from "@/components/ui/spinner";
import {
  EditProfileDialog, FIELD_FIRST_NAME, FIELD_LAST_NAME, FIELD_USERNAME,
  HelpDialog, LogoutDialog, PasswordDialog, TermsDialog,
} from "@/components/profile/profile-dialogs";

type UserInfo = { name: string; lastName: string; firstName: string; username: string; email: string; avatar: string | null; memberSince: string };
type Summary = { salary: number; expenses: number; savings: number };

const EMPTY_USER: UserInfo = { name: "", lastName: "", firstName: "", username: "", email: "", avatar: null, memberSince: "" };

const parseUser = (u: any): UserInfo => {
  let memberSince = "";
  const created = u?.created_at ?? u?.createdAt;
  if (created) {
    const d = new Date(created);
    if (!isNaN(d.getTime())) memberSince = `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
  }
  const firstName = u?.firstName ?? u?.[FIELD_FIRST_NAME] ?? "";
  const lastName = u?.lastName ?? u?.[FIELD_LAST_NAME] ?? "";
  return {
    name: u?.username || [firstName, lastName].filter(Boolean).join(" ") || u?.name || "",
    lastName,
    firstName,
    username: u?.[FIELD_USERNAME] ?? "",
    email: u?.email ?? "",
    avatar: u?.avatar ?? u?.image ?? null,
    memberSince,
  };
};

// Teintes des icônes du menu
const TINTS = {
  info: `${ui.accentSoft} ${ui.accentText}`,
  ok: `${tone.ok.soft} ${tone.ok.fg}`,
  purple: "bg-[#EADFFB] text-[#7C3AED] dark:bg-[rgba(155,92,246,0.20)] dark:text-[#C4A3FA]",
  gray: "bg-[#DDE3EA] text-[#475569] dark:bg-[#26323E] dark:text-[#A9BCCD]",
};

export default function ProfilePage() {
  const router = useRouter();
  const { mode, setMode } = useTheme();
  const isDark = mode === "dark";
  const { period } = usePeriod();

  const [user, setUser] = useState<UserInfo>(EMPTY_USER);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);

  const [showLogout, setShowLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showTerms, setShowTerms] = useState(false);

  const load = useCallback(async () => {
    try {
      const profile = await api<{ profile: Record<string, any> }>("/profile");
      if (profile.ok && profile.data.profile) setUser(parseUser(profile.data.profile));

      // Budget du mois sélectionné (mois global)
      const list = await api<{ budgets: Budget[] }>("/budgets");
      const [selYear, selMonth] = period.split("-").map(Number);
      const match = (list.data.budgets ?? []).find((b) => b.month === selMonth && b.year === selYear);
      if (!match) return setSummary(null);
      const d = await api<any>(`/budgets/${match.id}`);
      setSummary({
        salary: parseFloat(d.data.budget.monthly_salary) || 0,
        expenses: d.data.total_expenses ?? 0,
        savings: d.data.savings ?? 0,
      });
    } catch (e) {
      console.log("Erreur chargement profil:", e);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => { load(); }, [load]);

  // Le serveur enregistre la date avant de renvoyer la réponse de déconnexion.
  const logout = async () => {
    setLoggingOut(true);
    setLogoutError("");
    try {
      const result = await api("/auth/sign-out", { method: "POST", body: "{}" });
      if (!result.ok) throw new Error();
      router.replace("/login");
    } catch {
      setLogoutError("Impossible de vous déconnecter. Réessayez.");
    } finally {
      setLoggingOut(false);
    }
  };

  if (loading) return <Spinner />;

  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
  const [selY, selM] = period.split("-").map(Number);
  const monthLabel = `${MONTH_NAMES[(selM || 1) - 1]} ${selY}`;

  const savingsTone = !summary || summary.savings > 0 ? tone.ok : summary.savings === 0 ? tone.warn : tone.danger;
  const columns = summary
    ? [
        { label: "Salaire mensuel", value: summary.salary, t: tone.info, Icon: Wallet },
        { label: "Dépenses prévues", value: summary.expenses, t: tone.warn, Icon: Wallet },
        { label: summary.savings < 0 ? "Déficit" : "Épargne potentielle", value: Math.abs(summary.savings), t: savingsTone, Icon: PiggyBank },
      ]
    : [];

  const menu: { key: string; Icon: LucideIcon; title: string; sub: string; tint: string; onClick: () => void }[] = [
    { key: "info", Icon: User, title: "Informations personnelles", sub: "Nom, prénom, pseudo", tint: TINTS.info, onClick: () => router.push("/dashboard/profile/informations") },
    { key: "security", Icon: ShieldCheck, title: "Sécurité", sub: "Changer votre mot de passe", tint: TINTS.ok, onClick: () => setShowPassword(true) },
    { key: "help", Icon: CircleHelp, title: "Aide et support", sub: "FAQ, nous contacter", tint: TINTS.purple, onClick: () => setShowHelp(true) },
    { key: "terms", Icon: FileText, title: "Conditions d'utilisation", sub: "Mentions légales et confidentialité", tint: TINTS.gray, onClick: () => setShowTerms(true) },
  ];
  const card = "rounded-[24px] border border-slate-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-[#17232E]";
  const h2 = "text-base font-extrabold text-[#0B2239] dark:text-white";
  const sub = "text-xs font-semibold text-slate-500 dark:text-slate-400";
  const rowCls = "flex w-full items-center gap-3 px-4 py-3.5 text-left";
  const iconCls = "grid size-11 shrink-0 place-items-center rounded-xl";

  return (
    <main className="min-h-screen bg-[#F5F7F6] px-5 pb-8 pt-7 dark:bg-[#0F0F0F]">
      <LogoutDialog open={showLogout} loading={loggingOut} error={logoutError} onCancel={() => { setShowLogout(false); setLogoutError(""); }} onConfirm={logout} />
      <EditProfileDialog
        open={showInfo}
        initial={{ lastName: user.lastName, firstName: user.firstName, username: user.username, email: user.email }}
        onClose={() => setShowInfo(false)} onSaved={load}
      />
      <PasswordDialog open={showPassword} onClose={() => setShowPassword(false)} />
      <HelpDialog open={showHelp} onClose={() => setShowHelp(false)} />
      <TermsDialog open={showTerms} onClose={() => setShowTerms(false)} />

      <div className="mx-auto max-w-3xl">
        {/* ───────── EN-TÊTE ───────── */}
        <header className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h1 className="text-[26px] font-extrabold tracking-tight text-[#0B2239] dark:text-white">Mon profil</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Gérez vos informations et vos préférences.</p>
          </div>
          <NotificationBell />
        </header>

        {/* ───────── CARTE PROFIL ───────── */}
        <section className={`mb-4 flex items-center gap-4 p-4 ${card}`}>
          <div className="relative size-16 shrink-0">
            <div className="flex size-16 items-center justify-center overflow-hidden rounded-full border-2 border-[#006747]/20 bg-emerald-50 text-[#006747] dark:border-white/10 dark:bg-emerald-950/40 dark:text-[#3DDC97]">
              {user.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatar} alt="" className="size-full object-cover" />
              ) : initials ? (
                <span className="text-xl font-extrabold">{initials}</span>
              ) : (
                <User size={28} />
              )}
            </div>
            <Link
              href="/dashboard/profile/informations" aria-label="Modifier mes informations"
              className="absolute -bottom-0.5 -right-0.5 grid size-7 place-items-center rounded-full border-2 border-white bg-[#006747] text-white shadow-sm dark:border-[#17232E]"
            >
              <Pencil size={13} />
            </Link>
          </div>
          <button type="button" onClick={() => router.push("/dashboard/profile/informations")} className="min-w-0 flex-1 text-left">
            <span className="block truncate text-lg font-extrabold text-[#0B2239] dark:text-white">{user.name || "Mon profil"}</span>
            {user.email && <span className="mt-0.5 block truncate text-sm font-semibold text-slate-500 dark:text-slate-400">{user.email}</span>}
            {user.memberSince && (
              <span className="mt-2 inline-block rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#006747] dark:bg-emerald-950/40 dark:text-[#3DDC97]">
                Membre depuis {user.memberSince}
              </span>
            )}
          </button>
          <ChevronRight size={20} className="shrink-0 text-slate-400" />
        </section>
        {/* ───────── MON BUDGET ACTUEL ───────── */}
        <section className={`mb-4 p-4 ${card}`}>
          <Link href="/dashboard/budget" className="flex items-center">
            <span className={`mr-3 grid size-11 place-items-center rounded-xl bg-emerald-50 text-[#006747] dark:bg-emerald-950/40 dark:text-[#3DDC97]`}><BarChart3 size={20} /></span>
            <span className="flex-1">
              <span className={`block text-[15px] font-extrabold text-[#0B2239] dark:text-white`}>Mon budget actuel</span>
              <span className={`block text-xs font-semibold text-slate-500 dark:text-slate-400`}>{monthLabel}</span>
            </span>
            <ChevronRight size={18} className="text-slate-400" />
          </Link>

          {summary ? (
            <div className="mt-4 grid grid-cols-3 gap-2">
              {columns.map(({ label, value, t, Icon }) => (
                <div key={label} className="rounded-2xl bg-slate-50 p-3 dark:bg-white/5">
                  <span className={`mb-2 grid size-8 place-items-center rounded-full ${t.soft} ${t.fg}`}><Icon size={16} /></span>
                  <p className={`text-[11px] font-semibold text-slate-500 dark:text-slate-400`}>{label}</p>
                  <p className="mt-0.5 truncate text-sm font-extrabold text-[#0B2239] dark:text-white">{formatAmount(value)}</p>
                  <p className="text-[10px] font-bold text-slate-400">FCFA</p>
                </div>
              ))}
            </div>
          ) : (
            <>
              <p className={`mt-3 text-[13px] font-semibold leading-5 text-slate-500 dark:text-slate-400`}>
                Tu n'as pas encore de budget pour {monthLabel}. Crée-le pour suivre tes dépenses et ton épargne.
              </p>
              <Link href="/dashboard/budget" className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#006747] px-5 py-2.5 text-sm font-extrabold !text-white">
                <PlusCircle size={18} /> Créer mon budget
              </Link>
            </>
          )}
        </section>

        {/* ───────── MENU ───────── */}
        <section className={`mb-4 overflow-hidden ${card}`}>
          <Link href="/dashboard/budget-history" className={`${rowCls} border-b border-slate-100 dark:border-white/10`}>
            <span className={`${iconCls} ${TINTS.ok}`}><Clock size={20} /></span>
            <span className="min-w-0 flex-1">
              <span className={`block text-[15px] font-extrabold text-[#0B2239] dark:text-white`}>Historique des budgets</span>
              <span className={`block text-xs font-semibold text-slate-500 dark:text-slate-400`}>Tous tes budgets, mois par mois</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-slate-400" />
          </Link>
          {menu.map(({ key, Icon, title, sub, tint, onClick }) => (
            <button key={key} type="button" onClick={onClick} className={`${rowCls} border-t border-slate-100 dark:border-white/10`}>
              <span className={`${iconCls} ${tint}`}><Icon size={20} /></span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[15px] font-extrabold text-[#0B2239] dark:text-white`}>{title}</span>
                <span className={`block text-xs font-semibold text-slate-500 dark:text-slate-400`}>{sub}</span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-slate-400" />
            </button>
          ))}
        </section>

        {/* ───────── MODE SOMBRE ───────── */}
        <section className={`mb-4 flex items-center gap-3 p-4 ${card}`}>
          <span className={`${iconCls} ${isDark ? "bg-[#26323E] text-[#8DBFEA]" : "bg-[#FDF3E1] text-[#9A6410] dark:bg-[#332713] dark:text-[#F4CE8A]"}`}>{isDark ? <Moon size={20} /> : <Sun size={20} />}</span>
          <span className="mr-2 min-w-0 flex-1">
            <span className={`block text-[15px] font-extrabold text-[#0B2239] dark:text-white`}>Mode sombre</span>
            <span className={`block text-xs font-semibold text-slate-500 dark:text-slate-400`}>Activer le mode sombre pour un meilleur confort</span>
          </span>
          <button
            type="button" role="switch" aria-checked={isDark} aria-label="Mode sombre"
            onClick={() => setMode(isDark ? "light" : "dark")}
            className={`relative h-8 w-[52px] shrink-0 rounded-full transition-colors ${isDark ? "bg-[#006747]" : "bg-slate-200 dark:bg-white/15"}`}
          >
            <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${isDark ? "left-[24px]" : "left-1"}`} />
          </button>
        </section>

        {/* ───────── SE DÉCONNECTER (dernier élément) ───────── */}
        <button
          type="button" onClick={() => setShowLogout(true)}
          className="flex w-full items-center gap-3 rounded-[24px] border border-red-200 bg-red-50 p-4 text-left dark:border-red-500/20 dark:bg-red-950/30"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-300"><LogOut size={20} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-extrabold text-red-700 dark:text-red-300">Se déconnecter</span>
            <span className={`block text-xs font-semibold text-slate-500 dark:text-slate-400`}>Quitter votre compte</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-red-400" />
        </button>
      </div>
    </main>
  );
}
