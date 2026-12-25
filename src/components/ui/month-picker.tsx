"use client";

import { useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { tone, ui } from "@/lib/home-styles";

export const MONTH_NAMES = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];
export const MONTH_SHORT = [
  "Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin",
  "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc.",
];

export const periodKey = (year: number, month: number) =>
  `${year}-${String(month).padStart(2, "0")}`;

export function monthLabel(value: string, fallback = "Ce mois") {
  if (!value) return fallback;
  const [year, month] = value.split("-").map(Number);
  if (!year || !month) return fallback;
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

type Props = {
  value: string; // "YYYY-MM"
  onChange: (value: string) => void;
  availablePeriods?: ReadonlySet<string>; // périodes avec un budget (point indicateur)
  popupAlign?: "start" | "left" | "center" | "end" | "right"; // alignement du calendrier sous le bouton
};

export function MonthPicker({ value, onChange, availablePeriods, popupAlign = "end" }: Props) {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => Number(value.split("-")[0]) || new Date().getFullYear());

  const now = new Date();
  const currentPeriod = periodKey(now.getFullYear(), now.getMonth() + 1);
  const label = monthLabel(value);

  function toggle() {
    if (!open) setViewYear(Number(value.split("-")[0]) || new Date().getFullYear());
    setOpen((o) => !o);
  }

  function pick(year: number, month: number) {
    setOpen(false);
    onChange(periodKey(year, month));
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
        className="flex items-center gap-1.5 rounded-full border border-emerald-900/10 bg-white px-3 py-1.5 text-xs font-bold text-[#006747] shadow-sm transition hover:bg-emerald-50 dark:border-white/10 dark:bg-white/10 dark:text-emerald-200"
      >
        <Calendar size={14} />
        <span>{label}</span>
        <ChevronRight size={13} className={`transition-transform ${open ? "-rotate-90" : "rotate-90"}`} />
      </button>

      {open && (
        <>
          <button type="button" aria-label="Fermer le calendrier" className="fixed inset-0 z-20 cursor-default" onClick={() => setOpen(false)} />
          <div role="dialog" aria-label="Choisir le mois" className={`absolute top-full z-30 mt-2 w-[288px] rounded-[22px] border p-3.5 ${popupAlign === "center" ? "left-1/2 -translate-x-1/2" : popupAlign === "start" || popupAlign === "left" ? "left-0" : "right-0"} ${ui.cardSolid} ${ui.border} ${ui.shadow}`}>
            <div className="mb-3 flex items-center justify-between">
              <button type="button" aria-label="Année précédente" onClick={() => setViewYear((y) => y - 1)} className={`grid size-8 place-items-center rounded-full ${ui.accentSoft} ${ui.accentText}`}><ChevronLeft size={16} /></button>
              <span className={`text-[15px] font-extrabold ${ui.text}`}>{viewYear}</span>
              <button type="button" aria-label="Année suivante" onClick={() => setViewYear((y) => y + 1)} className={`grid size-8 place-items-center rounded-full ${ui.accentSoft} ${ui.accentText}`}><ChevronRight size={16} /></button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {MONTH_SHORT.map((label, index) => {
                const key = periodKey(viewYear, index + 1);
                const selected = key === value;
                const isToday = key === currentPeriod;
                const hasData = availablePeriods?.has(key) ?? false;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => pick(viewYear, index + 1)}
                    className={`relative flex h-11 items-center justify-center rounded-xl text-[13px] font-bold transition ${
                      selected
                        ? `${ui.accentBg} !text-white`
                        : `${ui.gridSolid} ${ui.text} border ${isToday ? ui.accentRing : ui.border}`
                    }`}
                  >
                    {label}
                    {hasData && (
                      <span className={`absolute bottom-1.5 h-1 w-1 rounded-full ${selected ? "bg-white" : tone.ok.solid}`} />
                    )}
                  </button>
                );
              })}
            </div>

            {availablePeriods && availablePeriods.size > 0 && (
              <p className={`mt-3 flex items-center gap-1.5 text-[11.5px] font-semibold ${ui.body}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${tone.ok.solid}`} /> Mois avec un budget
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
