"use client";

import { useCallback, useEffect, useState } from "react";
import type { Budget, BudgetDetail } from "@/types/budget";

// Adapte les URLs si tes routes API sont différentes.
export function useHomeData() {
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState("");
  const [budget, setBudget] = useState<BudgetDetail | null>(null);

  const load = useCallback(async () => {
    try {
      const [profileRes, listRes] = await Promise.all([
        fetch("/api/profile", { cache: "no-store" }),
        fetch("/api/budgets"),
      ]);
      const profileData = await profileRes.json();
      setUsername(profileData?.profile?.username ?? "");

      const list = await listRes.json();
      const now = new Date();
      const match = ((list.budgets ?? []) as Budget[]).find(
        (b) => b.month === now.getMonth() + 1 && b.year === now.getFullYear()
      );

      if (!match) {
        setBudget(null);
        return;
      }
      const detailRes = await fetch(`/api/budgets/${match.id}`);
      const detail = await detailRes.json();
      setBudget({
        ...detail.budget,
        items: detail.budget.items ?? [],
        total_expenses: detail.total_expenses,
        savings: detail.savings,
      });
    } catch (error) {
      console.log("Erreur chargement accueil:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Charge au démarrage + recharge quand on revient sur l'onglet
  // (équivalent web de useFocusEffect)
  useEffect(() => {
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);

  return { loading, username, budget, reload: load };
}
