"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";

// Cloche avec badge du nombre de notifications non lues.
// Rafraîchie toutes les 60 s et au retour sur l'onglet.
export function NotificationBell({ className = "" }: { className?: string }) {
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    fetch("/api/notifications/unread-count")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setCount(typeof d?.count === "number" ? d.count : 0))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  return (
    <Link
      href="/dashboard/notifications"
      aria-label={count > 0 ? `Notifications — ${count} non lue${count > 1 ? "s" : ""}` : "Notifications"}
      className={`relative grid size-10 shrink-0 place-items-center rounded-full border border-slate-200/80 bg-white text-[#006747] shadow-sm transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-[#006747] dark:border-white/10 dark:bg-[#17232E] dark:text-[#3DDC97] dark:hover:bg-white/10 ${className}`}
    >
      <Bell size={18} />
      {count > 0 && (
        <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-[#D93A55] px-1 text-[10px] font-extrabold leading-5 text-white shadow-sm dark:bg-[#FF6B84]">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
