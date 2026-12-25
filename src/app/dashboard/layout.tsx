"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { House, PieChart, Shield, User, Wallet } from "lucide-react";
import { GoalTarget as Target } from "@/components/ui/goal-target";
import { Spinner } from "@/components/ui/spinner";
import { PeriodProvider } from "@/context/period-context";

const TABS = [
  { href: "/dashboard/home", label: "Accueil", Icon: House },
  { href: "/dashboard/budget", label: "Budget", Icon: Wallet },
  { href: "/dashboard/projects", label: "Objectifs", Icon: Target },
  { href: "/dashboard/statistics", label: "Analyse", Icon: PieChart },
  { href: "/dashboard/profile", label: "Profil", Icon: User },
];

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  // Pas de session = retour à la connexion (adapte "/login" si ta route est différente)
  useEffect(() => {
    fetch("/api/auth/get-session")
      .then((r) => r.json())
      .then((s) => {
        if (!s?.user) { router.replace("/login"); return; }
        setIsAdmin(s.user.role === "admin");
        setReady(true);
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  if (!ready) return <Spinner />;

  // « Historique des budgets » et son détail font partie de l'onglet Profil
  const activeHref = pathname.startsWith("/dashboard/advice/")
    ? "/dashboard/statistics"
    : pathname.startsWith("/dashboard/budget-history")
    ? "/dashboard/profile"
    : TABS.find((t) => pathname === t.href || pathname.startsWith(`${t.href}/`))?.href;
  const visibleTabs = isAdmin
    ? [...TABS, { href: "/admin", label: "Admin", Icon: Shield }]
    : TABS;

  return (
    <div className="min-h-screen bg-[#F5F7F6] pb-24 dark:bg-[#0F0F0F]">
      <PeriodProvider>{children}</PeriodProvider>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[rgba(11,34,57,0.14)] bg-[#F5F7F6]/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_rgba(11,34,57,0.08)] backdrop-blur dark:border-white/10 dark:bg-[#0F0F0F]/95 dark:shadow-[0_-6px_24px_rgba(0,0,0,0.28)]">
        <ul className="mx-auto flex max-w-3xl">
          {visibleTabs.map(({ href, label, Icon }) => {
            const active = href === activeHref;
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`relative mx-1 my-1 flex flex-col items-center gap-1 rounded-2xl py-1.5 text-[11.5px] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006747] ${active ? "font-extrabold text-[#006747] dark:text-white" : "font-bold text-[rgba(15,31,27,0.72)] hover:bg-black/[0.04] dark:text-white dark:hover:bg-white/[0.06]"}`}
                >
                  <span className={`flex h-9 w-9 items-center justify-center rounded-full transition-all duration-200 ${active ? "scale-105 bg-[#006747] text-white shadow-[0_4px_10px_rgba(0,103,71,0.25)] dark:border-2 dark:border-[#3DDC97] dark:bg-[#006747] dark:text-white dark:shadow-[0_0_14px_rgba(61,220,151,0.55)]" : "text-current"}`}>
                    <Icon size={21} strokeWidth={active ? 2.6 : 2.25} className="dark:text-white" />
                  </span>
                  <span className="dark:!text-white">{label}</span>
                  {active && <span aria-hidden="true" className="absolute bottom-0.5 h-1 w-1 rounded-full bg-[#006747] dark:bg-white" />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
