"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CreateProjectDialog } from "@/components/projects/create-project-dialog";
import type { Project } from "@/lib/projects";

type BudgetEntry = { id: number; month: number; year: number };

export default function NewProjectPage() {
  const router = useRouter();
  const [available, setAvailable] = useState<number | null>(null);

  // Épargne mensuelle encore disponible = épargne du budget − engagements des objectifs actifs
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [projectsRes, budgetsRes] = await Promise.all([
          fetch("/api/projects", { cache: "no-store" }),
          fetch("/api/budgets", { cache: "no-store" }),
        ]);
        const projectsData = await projectsRes.json();
        const budgetsData = await budgetsRes.json();

        const list = (projectsData.projects ?? projectsData ?? []) as Project[];
        const committed = list
          .filter((p) => p.status === "active")
          .reduce((sum, p) => sum + (Number(p.monthly_equivalent) || 0), 0);

        const budgets = (budgetsData.budgets ?? []) as BudgetEntry[];
        const now = new Date();
        const current = budgets.find((b) => b.month === now.getMonth() + 1 && b.year === now.getFullYear()) ?? budgets[0];
        if (!current) return; // available reste null

        const detail = await fetch(`/api/budgets/${current.id}`, { cache: "no-store" }).then((r) => r.json());
        const savings = Number(detail.savings) || 0;
        if (!cancelled) setAvailable(Math.max(0, savings - committed));
      } catch {
        // available reste null : le dialogue fonctionne sans vérification de faisabilité
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <>
      <main className="min-h-screen bg-[#F5F7F6] dark:bg-[#0F0F0F]" />
      <CreateProjectDialog
        open
        available={available}
        onClose={() => router.push("/dashboard/projects")}
        onCreated={(id) => router.push(`/dashboard/projects/${id}?from=new`)}
      />
    </>
  );
}
