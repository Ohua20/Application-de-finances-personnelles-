"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, AlertTriangle, Lightbulb, Pencil, CalendarDays } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { btn, tone, ui, type ToneKey } from "@/lib/home-styles";
import { FIRST_AVAILABLE_YEAR } from "@/lib/budget-utils";
import { MONTH_NAMES, formatAmount } from "@/lib/home-utils";

const Row = ({ label, value, className = "" }: { label: string; value: string; className?: string }) => (
  <div className={`flex justify-between py-1.5 ${className}`}>
    <span className={`text-[13.5px] font-semibold ${ui.body}`}>{label}</span>
    <span className={`text-[14.5px] font-extrabold ${ui.text}`}>{value}</span>
  </div>
);

// ───────── Erreurs de formulaire ─────────
export function ErrorDialog({ open, errors, onClose }: { open: boolean; errors: string[]; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose}>
      <div className={`mx-auto mb-3.5 flex h-[84px] w-[84px] items-center justify-center rounded-full ${tone.danger.soft} ${tone.danger.text}`}>
        <AlertCircle size={52} />
      </div>
      <h2 className={`mb-1 text-center text-[21px] font-extrabold ${ui.text}`}>Formulaire incomplet</h2>
      <p className={`mb-3.5 text-center text-[13px] font-semibold ${ui.body}`}>Corrige les points suivants :</p>
      <ul className="mb-5 space-y-2.5">
        {errors.map((msg, i) => (
          <li key={i} className={`flex items-start gap-2 rounded-xl border p-3 text-[13px] font-semibold leading-[18px] ${tone.danger.soft} ${tone.danger.border} ${tone.danger.text}`}>
            <AlertTriangle size={16} className="mt-px shrink-0" />
            {msg}
          </li>
        ))}
      </ul>
      <button className={`${btn.base} ${btn.danger}`} onClick={onClose}>Corriger</button>
    </Dialog>
  );
}

// ───────── Résultat de « Calculer mes épargnes » ─────────
type ResultProps = {
  open: boolean; monthLabel: string; salary: number; expenses: number;
  isEdit: boolean; onClose: () => void; onSave: () => void;
};

export function ResultDialog({ open, monthLabel, salary, expenses, isEdit, onClose, onSave }: ResultProps) {
  const savings = salary - expenses;
  const state: ToneKey = savings < 0 ? "danger" : savings === 0 ? "warn" : "ok";
  const t = tone[state];
  const spentPct = salary > 0 ? Math.round((expenses / salary) * 100) : 0;
  const savedPct = Math.max(0, 100 - spentPct);

  let title = "Tu peux épargner";
  let value = `${formatAmount(savings)} FCFA`;
  let valueLabel = "d'épargne possible ce mois-ci";
  let breakdown = "Épargne possible";
  let message = "";

  if (state === "danger") {
    title = "Budget dépassé";
    value = `-${formatAmount(Math.abs(savings))} FCFA`;
    valueLabel = "de déficit ce mois-ci";
    breakdown = "Déficit";
    message = `Tes dépenses prévues dépassent ton salaire de ${formatAmount(Math.abs(savings))} FCFA. Réduis-les d'au moins ce montant pour retrouver l'équilibre.`;
  } else if (state === "warn") {
    title = "Budget juste équilibré";
    value = "0 FCFA";
    valueLabel = "il ne te reste rien à épargner";
    breakdown = "Reste";
    message = "Tes dépenses prévues égalent exactement ton salaire. Le moindre imprévu te mettrait en déficit : essaie de libérer une petite marge.";
  } else {
    const tip = savedPct < 10 ? "C'est un peu juste : vise 10 à 20% d'épargne."
      : savedPct < 20 ? "Bon début : tu peux viser 20% pour être plus serein."
      : "Excellent rythme d'épargne !";
    message = `Tu dépenses ${spentPct}% de ton salaire et gardes ${savedPct}% de côté. ${tip}`;
  }

  const saveLabel = isEdit ? "Mettre à jour mon budget" : "Enregistrer mon budget";
  const Icon = state === "danger" ? AlertCircle : state === "warn" ? AlertTriangle : CheckCircle2;

  return (
    <Dialog open={open} onClose={onClose}>
      <div className={`mx-auto mb-3.5 flex h-[84px] w-[84px] items-center justify-center rounded-full ${t.soft} ${t.text}`}>
        <Icon size={52} />
      </div>
      <h2 className={`mb-1 text-center text-[21px] font-extrabold ${ui.text}`}>{title}</h2>
      <p className={`mb-3.5 text-center text-[13px] font-semibold ${ui.body}`}>Résultat pour {monthLabel}</p>
      <p className={`text-center text-[32px] font-extrabold ${t.text}`}>{value}</p>
      <p className={`mb-3.5 text-center text-[13px] font-bold ${ui.body}`}>{valueLabel}</p>

      <p className={`mb-3.5 rounded-2xl p-3.5 text-sm font-bold leading-5 ${t.soft} ${t.text}`}>{message}</p>

      <div className={`mb-[18px] rounded-2xl border p-3.5 ${ui.gridSolid} ${ui.border}`}>
        <Row label="Salaire mensuel" value={`${formatAmount(salary)} FCFA`} />
        <Row label="Dépenses prévues" value={`${formatAmount(expenses)} FCFA`} />
        <div className={`my-1.5 h-px ${ui.trackBg}`} />
        <div className={`flex justify-between py-1.5 font-extrabold ${t.text}`}>
          <span className="text-[13.5px]">{breakdown}</span>
          <span className="text-[14.5px]">{formatAmount(Math.abs(savings))} FCFA</span>
        </div>
        <div className={`mt-2.5 h-2.5 overflow-hidden rounded-full ${ui.trackBg}`}>
          <div className={`h-full rounded-full ${t.solid}`} style={{ width: `${Math.min(spentPct, 100)}%` }} />
        </div>
        <p className={`mt-2 text-xs font-semibold ${ui.body}`}>{spentPct}% du salaire dépensé</p>
      </div>

      {state === "danger" ? (
        <>
          <button className={`${btn.base} ${btn.primary}`} onClick={onClose}>Ajuster mes dépenses</button>
          <button className={`${btn.base} ${btn.secondary} mt-2.5`} onClick={onSave}>
            {isEdit ? "Mettre à jour" : "Enregistrer"} quand même
          </button>
        </>
      ) : (
        <>
          <button className={`${btn.base} ${btn.primary}`} onClick={onSave}>{saveLabel}</button>
          <button className={`${btn.base} ${btn.secondary} mt-2.5`} onClick={onClose}>Continuer à modifier</button>
        </>
      )}
    </Dialog>
  );
}

// ───────── Saisie d'un montant (salaire ou dépense) ─────────
type EditProps = {
  open: boolean; title: string; value: string; info?: { name: string; tip: string } | null;
  onChange: (v: string) => void; onOk: () => void; onCancel: () => void;
};

export function EditFieldDialog({ open, title, value, info, onChange, onOk, onCancel }: EditProps) {
  const shown = value ? formatAmount(Number(value)) : "";
  const size = shown.length <= 7 ? "text-[28px]" : shown.length <= 10 ? "text-[23px]" : "text-[19px]";

  return (
    <Dialog open={open} onClose={onCancel}>
      <div className={`mb-3.5 flex items-center gap-2.5 ${ui.accentText}`}>
        <Pencil size={22} />
        <h2 className={`text-[19px] font-extrabold ${ui.text}`}>{title}</h2>
      </div>

      {info && (
        <div className={`mb-4 rounded-2xl p-3 ${ui.accentSoft}`}>
          <p className={`mb-1 text-[15px] font-extrabold ${ui.text}`}>{info.name}</p>
          <p className={`flex items-center gap-1.5 text-[13px] font-semibold ${ui.body}`}>
            <Lightbulb size={16} className={ui.accentText} />
            {info.tip}
          </p>
        </div>
      )}

      <div className={`mb-5 flex items-center rounded-[18px] border-2 border-[#18558B] px-4 py-3.5 dark:border-[#3A8AD1] ${ui.inputSolid}`}>
        <input
          autoFocus
          inputMode="numeric"
          placeholder="0"
          value={shown}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, "").slice(0, 10))}
          onKeyDown={(e) => e.key === "Enter" && onOk()}
          className={`min-w-0 flex-1 bg-transparent font-extrabold outline-none placeholder:opacity-50 ${size} ${ui.text}`}
        />
        <span className={`ml-2 text-base font-bold ${ui.body}`}>FCFA</span>
      </div>

      <div className="flex gap-3">
        <button className={`${btn.base} ${btn.secondary}`} onClick={onCancel}>Annuler</button>
        <button className={`${btn.base} ${btn.primary}`} onClick={onOk}>OK</button>
      </div>
    </Dialog>
  );
}

// ───────── Choix du mois ─────────
type PickerProps = {
  open: boolean; month: number; year: number;
  onClose: () => void; onSelect: (month: number, year: number) => void;
};

export function MonthPickerDialog({ open, month, year, onClose, onSelect }: PickerProps) {
  const [m, setM] = useState(month);
  const [y, setY] = useState(year);
  useEffect(() => {
    if (open) { setM(month); setY(year); }
  }, [open, month, year]);

  const years: number[] = [];
  for (let i = FIRST_AVAILABLE_YEAR; i <= new Date().getFullYear(); i++) years.push(i);
  const chip = (active: boolean) =>
    `rounded-2xl border font-extrabold transition ${active ? `${ui.accentBg} border-transparent text-white` : `${ui.inputSolid} ${ui.border} ${ui.text}`}`;

  return (
    <Dialog open={open} onClose={onClose}>
      <div className={`mb-3.5 flex items-center gap-2.5 ${ui.accentText}`}>
        <CalendarDays size={22} />
        <h2 className={`text-[19px] font-extrabold ${ui.text}`}>Sélectionner un mois</h2>
      </div>

      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {years.map((yr) => (
          <button key={yr} onClick={() => setY(yr)} className={`${chip(y === yr)} shrink-0 px-[18px] py-2.5 text-base`}>
            {yr}
          </button>
        ))}
      </div>

      <div className="mb-[18px] grid grid-cols-3 gap-2.5">
        {MONTH_NAMES.map((name, i) => (
          <button key={name} onClick={() => setM(i + 1)} className={`${chip(m === i + 1)} py-3.5 text-[13.5px]`}>
            {name.slice(0, 3)}
          </button>
        ))}
      </div>

      <button className={`${btn.base} ${btn.primary}`} onClick={() => { onSelect(m, y); onClose(); }}>Confirmer</button>
      <button className={`${btn.base} ${btn.secondary} mt-2.5`} onClick={onClose}>Annuler</button>
    </Dialog>
  );
}