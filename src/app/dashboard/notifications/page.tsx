"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Bell, CheckCheck, Trash2 } from "lucide-react";
import { NotificationCard } from "@/components/notifications/notification-card";
import { ConfirmDeleteAllDialog } from "@/components/notifications/confirm-delete-all-dialog";
import { NotificationsEmpty } from "@/components/notifications/notifications-empty";
import { groupByDay, type AppNotification } from "@/components/notifications/notification-meta";

type Tab = "all" | "unread";

const card = "rounded-[24px] border border-emerald-950/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#17232E]";

function SkeletonList() {
  return (
    <div className="space-y-3" aria-label="Chargement des notifications">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className={`flex animate-pulse items-start gap-3 p-4 motion-reduce:animate-none ${card}`}>
          <div className="size-11 rounded-2xl bg-slate-200 dark:bg-white/10" />
          <div className="flex-1 space-y-2 pt-1">
            <div className="h-3.5 w-2/5 rounded bg-slate-200 dark:bg-white/10" />
            <div className="h-3 w-4/5 rounded bg-slate-200 dark:bg-white/10" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function NotificationsPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("all");
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busyAll, setBusyAll] = useState(false);

  const refreshCount = useCallback(() => {
    fetch("/api/notifications/unread-count")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setUnreadTotal(typeof d?.count === "number" ? d.count : 0))
      .catch(() => {});
  }, []);

  const load = useCallback(async (filter: Tab) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/notifications?filter=${filter}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setItems(Array.isArray(data.notifications) ? data.notifications : []);
    } catch {
      setError("Impossible de charger tes notifications. Vérifie ta connexion et réessaie.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(tab);
    refreshCount();
  }, [tab, load, refreshCount]);

  const groups = useMemo(() => groupByDay(items), [items]);

  // Ouvre la page liée et marque comme lu (mise à jour optimiste)
  async function openNotification(n: AppNotification) {
    if (!n.is_read) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      setUnreadTotal((c) => Math.max(0, c - 1));
      fetch(`/api/notifications/${n.id}/read`, { method: "PATCH" }).then((r) => {
        if (!r.ok) {
          setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: false } : x)));
          setUnreadTotal((c) => c + 1);
        }
      }).catch(() => {});
    }
    if (n.link) router.push(n.link);
  }

  // Suppression unitaire (optimiste + rollback)
  async function deleteNotification(n: AppNotification) {
    const snapshot = items;
    setItems((prev) => prev.filter((x) => x.id !== n.id));
    if (!n.is_read) setUnreadTotal((c) => Math.max(0, c - 1));
    try {
      const res = await fetch(`/api/notifications/${n.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
    } catch {
      setItems(snapshot);
      refreshCount();
    }
  }

  async function markAllRead() {
    const snapshot = items;
    setItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
    setUnreadTotal(0);
    try {
      const res = await fetch("/api/notifications/read-all", { method: "PATCH" });
      if (!res.ok) throw new Error();
    } catch {
      setItems(snapshot);
      refreshCount();
    }
  }

  async function deleteAll() {
    setBusyAll(true);
    try {
      const res = await fetch("/api/notifications", { method: "DELETE" });
      if (!res.ok) throw new Error();
      setItems([]);
      setUnreadTotal(0);
      setConfirmOpen(false);
    } catch {
      setError("La suppression a échoué. Réessaie.");
    } finally {
      setBusyAll(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f8f5] px-4 pb-28 pt-5 dark:bg-[#101914] sm:px-6 sm:pt-8">
      <div className="mx-auto max-w-3xl">
        <header className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#087553] via-[#086849] to-[#064a38] p-5 text-white shadow-[0_14px_32px_rgba(6,88,62,.18)] sm:p-7">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 size-60 rounded-full border border-white/10 shadow-[0_0_0_28px_rgba(255,255,255,.035),0_0_0_60px_rgba(255,255,255,.025)]" />
          <div className="relative">
            <div className="mb-5 flex items-center justify-between">
              <button type="button" onClick={() => router.back()} aria-label="Retour" className="grid size-10 place-items-center rounded-full border border-white/20 bg-white/10 transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                <ArrowLeft size={19} />
              </button>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-emerald-50">
                <Bell size={14} /> {unreadTotal} non lue{unreadTotal > 1 ? "s" : ""}
              </span>
            </div>
            <p className="text-[10px] font-extrabold tracking-[.18em] text-emerald-100/75">TON ESPACE</p>
            <h1 className="mt-1 text-[30px] font-extrabold tracking-[-.05em] sm:text-[36px]">Notifications</h1>
            <p className="mt-1.5 max-w-lg text-[13px] font-medium leading-5 text-emerald-50/85 sm:text-sm">Retrouve les nouveautés de ton budget et de tes objectifs.</p>
          </div>
        </header>

        <div className="my-5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-full border border-[#dce9df] bg-white p-1 shadow-sm dark:border-white/10 dark:bg-[#19271e]" role="tablist" aria-label="Filtrer les notifications">
            {([["all", "Toutes"], ["unread", "Non lues"]] as [Tab, string][]).map(([value, label]) => (
              <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)}
                className={`rounded-full px-4 py-2 text-[13px] font-bold transition focus-visible:outline-2 focus-visible:outline-[#087553] ${tab === value
                  ? "bg-[#087553] text-white shadow-sm dark:bg-[#5DCAA5] dark:text-[#102b20]"
                  : "text-[#65776b] hover:bg-[#eef6f0] dark:text-slate-300 dark:hover:bg-white/5"}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {unreadTotal > 0 && <button type="button" onClick={markAllRead} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[12px] font-bold text-[#087553] transition hover:bg-[#e3f2e7] dark:text-[#78d5a3] dark:hover:bg-white/5">
              <CheckCheck size={16} /> Tout marquer comme lu
            </button>}
            {items.length > 0 && <button type="button" onClick={() => setConfirmOpen(true)} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[12px] font-bold text-[#a64040] transition hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/30">
              <Trash2 size={15} /> Tout supprimer
            </button>}
          </div>
        </div>

        {/* ───────── CONTENU ───────── */}
        {error && (
          <div role="alert" className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <SkeletonList />
        ) : items.length === 0 ? (
          <NotificationsEmpty unreadOnly={tab === "unread"} />
        ) : (
          <div className="space-y-6">
            {groups.map((group) => (
              <section key={group.label}>
                <div className="mb-3 flex items-center gap-3">
                  <h2 className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#718579] dark:text-[#9bb2a3]">{group.label}</h2>
                  <span aria-hidden="true" className="h-px flex-1 bg-[#dce8df] dark:bg-white/10" />
                </div>
                <div className="space-y-2.5">
                  {group.items.map((n) => (
                    <NotificationCard key={n.id} notification={n} onOpen={openNotification} onDelete={deleteNotification} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <ConfirmDeleteAllDialog open={confirmOpen} busy={busyAll} onClose={() => setConfirmOpen(false)} onConfirm={deleteAll} />
    </main>
  );
}
