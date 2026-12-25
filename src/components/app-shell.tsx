"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { GoalTarget as Target } from "@/components/ui/goal-target";
import { authClient } from "@/lib/auth-client";

const links = [
  { href: "/", label: "Accueil", icon: "⌂" },
  { href: "/budgets", label: "Mon budget", icon: "▤" },
  { href: "/projects", label: "Mes projets", icon: Target },
  { href: "/history", label: "Historique", icon: "◷" },
  { href: "/profile", label: "Mon profil", icon: "♙" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const firstName = session?.user.firstName ?? "";
  const lastName = session?.user.lastName ?? "";
  const initials = `${firstName.slice(0, 1)}${lastName.slice(0, 1)}`.toUpperCase() || "AB";
  const displayName = firstName ? `${firstName} ${lastName.slice(0, 1)}.` : "Mon compte";

  if (pathname === "/" || pathname.startsWith("/dashboard") || pathname === "/login" || pathname === "/register" || pathname === "/reset-password") return <>{children}</>;

  return (
    <div className="app-frame">
      <aside className="sidebar">
        <Link href="/" className="brand-lockup">
          <span className="brand-mark">a</span>
          <span>Ani<span className="brand-light">Budget</span></span>
        </Link>
        <div className="workspace-label">ESPACE PERSONNEL</div>
        <nav className="side-nav" aria-label="Navigation principale">
          {links.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link key={link.href} href={link.href} className={`nav-link${active ? " active" : ""}`}>
                <span className="nav-icon" aria-hidden="true">{typeof link.icon === "string" ? link.icon : <link.icon size={19} />}</span>
                <span>{link.label}</span>
                {active && <span className="nav-active-dot" />}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <span className="help-spark">✦</span>
            <strong>Un petit pas chaque mois.</strong>
            <span>Vos projets commencent avec un budget bien pensé.</span>
          </div>
          <div className="sidebar-user">
            <div className="avatar avatar-small">{initials}</div>
            <div className="sidebar-user-copy"><strong>{displayName}</strong><span>Compte personnel</span></div>
            <button className="user-menu" onClick={async () => { await authClient.signOut(); router.push("/login"); router.refresh(); }} aria-label="Se déconnecter" title="Se déconnecter">↪</button>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="breadcrumb"><span>Mon espace</span><span className="crumb-slash">/</span><strong>{links.find((item) => item.href === pathname)?.label ?? (pathname.startsWith("/projects/") ? "Détail du projet" : "Détail du budget")}</strong></div>
          <div className="topbar-actions">
            <span className="demo-pill"><i /> Données synchronisées</span>
            <button className="icon-button" aria-label="Notifications"><span>♧</span><i className="notification-dot" /></button>
            <button className="icon-button logout-top-button" onClick={async () => { await authClient.signOut(); router.push("/login"); router.refresh(); }} aria-label="Se déconnecter" title="Se déconnecter">↪</button>
            <div className="avatar avatar-small top-avatar">{initials}</div>
          </div>
        </header>
        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}

export function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="page-heading">
      <div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>
      {action && <div className="heading-action">{action}</div>}
    </div>
  );
}

export function ButtonLink({ href, children, secondary = false }: { href: string; children: ReactNode; secondary?: boolean }) {
  return <Link className={`button${secondary ? " button-secondary" : ""}`} href={href}><span>{children}</span><b aria-hidden="true">↗</b></Link>;
}
