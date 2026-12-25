"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const STORAGE_KEY = "app_selected_period";

const now = new Date();
export const CURRENT_PERIOD = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

export const isPeriodKey = (v: string) => /^\d{4}-\d{2}$/.test(v);

type PeriodContextValue = {
  period: string; // "YYYY-MM"
  year: number;
  month: number;
  setPeriod: (key: string) => void;
};

const PeriodContext = createContext<PeriodContextValue | undefined>(undefined);

export function PeriodProvider({ children }: { children: ReactNode }) {
  const [period, setPeriodState] = useState<string>(CURRENT_PERIOD);

  // Restaure le mois choisi précédemment (évite le mismatch d'hydratation : lu après montage)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && isPeriodKey(saved)) setPeriodState(saved);
    } catch { /* localStorage indisponible */ }
  }, []);

  const setPeriod = (key: string) => {
    if (!isPeriodKey(key)) return;
    setPeriodState(key);
    try { localStorage.setItem(STORAGE_KEY, key); } catch { /* ignore */ }
  };

  const [year, month] = period.split("-").map(Number);

  return (
    <PeriodContext.Provider value={{ period, year, month, setPeriod }}>
      {children}
    </PeriodContext.Provider>
  );
}

export function usePeriod() {
  const ctx = useContext(PeriodContext);
  if (!ctx) throw new Error("usePeriod doit être utilisé à l'intérieur de <PeriodProvider>");
  return ctx;
}
