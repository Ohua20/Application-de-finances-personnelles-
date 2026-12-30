"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, History, PlusCircle, Wallet, X } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { btn, ui } from "@/lib/home-styles";
import type { Budget, BudgetDetail, Category } from "@/types/budget";
import { api } from "@/lib/api";
import { MONTH_NAMES } from "@/lib/home-utils";
import { Spinner } from "@/components/ui/spinner";
import { BudgetView } from "@/components/budget/budget-view";
import { BudgetForm } from "@/components/budget/budget-form";
import { usePeriod } from "@/context/period-context";

type Mode = "loading" | "create" | "view" | "edit" | "noBudget";

const MIN_YEAR = 2025;
const MAX_YEAR = 2028;
const SHORT_MONTHS = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];

/* ───────── Calendrier : choix du mois (2025 → 2028), point vert = budget enregistré ───────── */
function MonthPicker({ open, month, year, budgetKeys, onClose, onSelect }: {
  open: boolean;
  month: number;
  year: number;
  budgetKeys: string[]; // "2026-12" (année-mois)
  onClose: () => void;
  onSelect: (month: number, year: number) => void;
}) {
  const clampYear = (y: number) => Math.min(MAX_YEAR, Math.max(MIN_YEAR, y));
  const [viewYear, setViewYear] = useState(clampYear(year));

  useEffect(() => { if (open) setViewYear(clampYear(year)); }, [open, year]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const saved = new Set(budgetKeys);
  const arrow = "grid size-10 place-items-center rounded-full bg-slate-100 text-[#0B2239] transition disabled:opacity-30 dark:bg-white/10 dark:text-white";

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-5" onClick={onClose} role="dialog" aria-modal="true" aria-label="Choisir un mois">
      <div
        className="w-full max-w-sm rounded-[24px] border border-slate-200/80 bg-white p-5 shadow-xl dark:border-white/10 dark:bg-[#17232E]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-[#0B2239] dark:text-white">Choisir un mois</h2>
          <button onClick={onClose} aria-label="Fermer" className="grid size-9 place-items-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10">
            <X size={18} />
          </button>
        </div>

        <div className="mb-4 flex items-center justify-between">
          <button className={arrow} disabled={viewYear <= MIN_YEAR} onClick={() => setViewYear((y) => y - 1)} aria-label="Année précédente">
            <ChevronLeft size={20} />
          </button>
          <span className="text-xl font-extrabold text-[#0B2239] dark:text-white">{viewYear}</span>
          <button className={arrow} disabled={viewYear >= MAX_YEAR} onClick={() => setViewYear((y) => y + 1)} aria-label="Année suivante">
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {SHORT_MONTHS.map((label, i) => {
            const m = i + 1;
            const selected = m === month && viewYear === year;
            const hasBudget = saved.has(`${viewYear}-${m}`);
            return (
              <button
                key={m}
                onClick={() => { onSelect(m, viewYear); onClose(); }}
                className={`relative h-14 rounded-2xl text-sm font-extrabold transition ${
                  selected
                    ? "bg-[#006747] text-white"
                    : "bg-slate-50 text-[#0B2239] hover:bg-slate-100 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                }`}
              >
                {label}
                {hasBudget && (
                  <span
                    aria-label="Budget enregistré"
                    className={`absolute bottom-2 left-1/2 size-1.5 -translate-x-1/2 rounded-full ${selected ? "bg-white" : "bg-[#0E9F6E] dark:bg-[#3DDC97]"}`}
                  />
                )}
              </button>
            );
          })}
        </div>

        <p className="mt-4 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <span className="size-1.5 rounded-full bg-[#0E9F6E] dark:bg-[#3DDC97]" />
          Budget enregistré
        </p>
      </div>
    </div>
  );
}

/* ───────── Page Budget ───────── */
export default function BudgetPage() {
  const router = useRouter();
  const today = new Date();
  const realMonth = today.getMonth() + 1;
  const realYear = today.getFullYear();

  const [mode, setMode] = useState<Mode>("loading");
  const [categories, setCategories] = useState<Category[]>([]);
  const [budget, setBudget] = useState<BudgetDetail | null>(null);
  const [budgetKeys, setBudgetKeys] = useState<string[]>([]);
  const { period, setPeriod } = usePeriod();
  const [selYear, selMonth] = period.split("-").map(Number);
  const month = selMonth;
  const year = selYear;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [savedPrompt, setSavedPrompt] = useState<"created" | "updated" | null>(null);
  const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`;

  // Chargement unique : démarrage, changement de mois, après enregistrement
  const load = useCallback(async (m: number, y: number) => {
    try {
      const [cat, list] = await Promise.all([
        api<{ categories: Category[] }>("/categories"),
        api<{ budgets: Budget[] }>("/budgets"),
      ]);
      setCategories(cat.data.categories ?? []);
      const all = list.data.budgets ?? [];
      setBudgetKeys(all.map((b) => `${b.year}-${b.month}`));
      const match = all.find((b) => b.month === m && b.year === y);

      if (match) {
        const d = await api<any>(`/budgets/${match.id}`);
        setBudget({
          ...d.data.budget,
          items: d.data.budget.items ?? [],
          total_expenses: d.data.total_expenses,
          savings: d.data.savings,
        });
        setMode("view");
      } else {
        setBudget(null);
        // Le mois réel propose directement le formulaire ; un autre mois sans budget affiche « aucun budget »
        const isCurrent = m === realMonth && y === realYear;
        setMode(isCurrent ? "create" : "noBudget");
      }
    } catch (e) {
      console.log("Erreur chargement budget:", e);
      setMode((prev) => (prev === "loading" ? "noBudget" : prev));
    }
  }, [realMonth, realYear]);

  useEffect(() => { load(month, year); }, [month, year, load]);

  const handleSaved = async (isEdit: boolean) => {
    await load(month, year);
    setSavedPrompt(isEdit ? "updated" : "created");
  };

  if (mode === "loading") return <Spinner />;

  const guide =
    mode === "create" ? "Renseigne ton salaire et tes dépenses prévues pour ce mois."
    : mode === "edit" ? "Modifie ton salaire ou tes dépenses, puis mets à jour ton budget."
    : mode === "view" ? "Voici le résumé de ton budget pour ce mois."
    : "Tu n'as pas encore de budget pour ce mois.";

  const prefill: Record<number, string> = {};
  budget?.items.forEach((it) => { prefill[it.category.id] = String(Math.round(parseFloat(it.amount))); });

  return (
    <main className="min-h-screen bg-[#F5F7F6] px-5 pb-8 pt-7 dark:bg-[#0F0F0F]">
      <Dialog open={savedPrompt !== null} onClose={() => setSavedPrompt(null)}>
        <div className={`mx-auto mb-3 grid size-16 place-items-center rounded-full ${ui.accentSoft} ${ui.accentText}`}>
          <CheckCircle2 size={32} />
        </div>
        <h2 className={`text-center text-xl font-extrabold ${ui.text}`}>Budget enregistré</h2>
        <p className={`mb-5 mt-2 text-center text-sm font-semibold ${ui.body}`}>
          Voulez-vous être dirigé vers l’historique des budgets ?
        </p>
        <div className="flex gap-3">
          <button type="button" className={`${btn.base} ${btn.primary}`} onClick={() => {
            const saved = savedPrompt;
            setSavedPrompt(null);
            router.push(`/dashboard/budget-history?saved=${saved}&month=${month}&year=${year}`);
          }}><History size={18} /> Oui</button>
          <button type="button" className={`${btn.base} ${btn.secondary}`} onClick={() => setSavedPrompt(null)}>Non</button>
        </div>
      </Dialog>
      <div className="mx-auto max-w-3xl">
        <header className="mb-5">
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-[26px] font-extrabold tracking-tight text-[#0B2239] dark:text-white">Mon budget</h1>
            <div className="flex shrink-0 items-center gap-2">
              <button
                onClick={() => setPickerOpen(true)}
                aria-label="Choisir un mois"
                className="flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-3.5 py-2.5 text-[13px] font-extrabold text-[#0B2239] shadow-sm transition hover:bg-slate-50 dark:border-white/10 dark:bg-[#17232E] dark:text-white dark:hover:bg-[#1d2d3a]"
              >
                <CalendarDays size={16} className="text-[#006747] dark:text-[#3DDC97]" />
                {monthLabel}
                <ChevronDown size={14} className="text-slate-400" />
              </button>
            </div>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{guide}</p>
        </header>

        <MonthPicker
          open={pickerOpen}
          month={month}
          year={year}
          budgetKeys={budgetKeys}
          onClose={() => setPickerOpen(false)}
          onSelect={(m, y) => setPeriod(`${y}-${String(m).padStart(2, "0")}`)}
        />

        {mode === "view" && budget && <BudgetView budget={budget} monthLabel={monthLabel} onEdit={() => setMode("edit")} />}

        {mode === "noBudget" && (
          <section className="rounded-[24px] border border-slate-200/80 bg-white p-6 text-center shadow-sm dark:border-white/10 dark:bg-[#17232E]">
            <span className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-emerald-50 text-[#006747] dark:bg-emerald-950/40 dark:text-[#3DDC97]">
              <Wallet size={23} />
            </span>
            <h2 className="text-lg font-extrabold text-[#0B2239] dark:text-white">Aucun budget enregistré</h2>
            <p className="mt-1 text-sm font-bold text-[#006747] dark:text-[#3DDC97]">Pour {monthLabel}</p>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500 dark:text-slate-400">
              Crée un budget pour ce mois pour suivre tes dépenses et recevoir des conseils adaptés.
            </p>
            <button
              onClick={() => setMode("create")}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#006747] px-6 py-3 text-sm font-extrabold !text-white shadow-sm"
            >
              <PlusCircle size={18} className="!text-white" /> Enregistrer mon budget
            </button>
          </section>
        )}

        {(mode === "create" || mode === "edit") && (
          <BudgetForm
            key={`${mode}-${month}-${year}`}
            mode={mode} month={month} year={year} monthLabel={monthLabel}
            budgetId={budget?.id}
            initialSalary={mode === "edit" && budget ? String(Math.round(parseFloat(budget.monthly_salary))) : ""}
            initialAmounts={mode === "edit" ? prefill : {}}
            categories={categories}
            onCategoryAdded={(c) => setCategories((prev) => [...prev, c])}
            onSaved={handleSaved}
            onCancelEdit={() => setMode("view")}
          />
        )}
      </div>
    </main>
  );
}
