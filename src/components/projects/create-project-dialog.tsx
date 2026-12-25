"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Minus, Plus, X } from "lucide-react";
import { api } from "@/lib/api";
import { formatAmount } from "@/lib/home-utils";
import {
  PERIOD_OPTIONS, PERIOD_PER, countPeriodsPreview, feasibilityTone, firstError,
  getFeasibility, monthlyEquivalent, type PeriodType,
} from "@/lib/projects";
import { btn, ui } from "@/lib/home-styles";
import { Dialog } from "@/components/ui/dialog";

const QUICK_NAMES = ["Moto", "Voyage", "Téléphone", "Études", "Urgence"];
const DURATION_CHOICES = [3, 6, 12, 24];
const DRAFT_KEY = "anibudget:new-project-draft";

type Props = { open: boolean; available: number | null; onClose: () => void; onCreated: (id: number) => void };

const label = `mb-2 mt-3.5 block text-[13.5px] font-extrabold ${ui.text}`;
const chip = (active: boolean) =>
  `rounded-2xl border px-3 py-[7px] text-[13px] font-bold transition ${active ? `${ui.accentBg} border-transparent text-white` : `${ui.inputSolid} ${ui.border} ${ui.text}`}`;

export function CreateProjectDialog({ open, available, onClose, onCreated }: Props) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [periodType, setPeriodType] = useState<PeriodType>("monthly");
  const [months, setMonths] = useState(6);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Brouillon conservé en sessionStorage : un retour en arrière ne perd pas la saisie
  useEffect(() => {
    if (!open) return;
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as { name?: string; amount?: string; periodType?: PeriodType; months?: number };
      if (d.name) setName(d.name);
      if (d.amount) setAmount(d.amount);
      if (d.periodType) setPeriodType(d.periodType);
      if (d.months) setMonths(d.months);
    } catch { /* brouillon illisible : on repart à zéro */ }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    try {
      if (!name && !amount) sessionStorage.removeItem(DRAFT_KEY);
      else sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ name, amount, periodType, months }));
    } catch { /* sessionStorage indisponible */ }
  }, [open, name, amount, periodType, months]);

  const close = () => {
    setError("");
    onClose();
  };

  // Résultat en direct
  const target = Number(amount) || 0;
  const periods = countPeriodsPreview(months, periodType);
  const perPeriod = target > 0 ? Math.ceil(target / periods) : 0;
  const perMonth = monthlyEquivalent(perPeriod, periodType);
  const perDay = target > 0 ? Math.ceil(target / (months * 30.4375)) : 0;
  const feas = target > 0 ? getFeasibility(perMonth, available) : "none";
  const t = feasibilityTone(feas);
  const realistic = available !== null && available > 0 && target > 0 ? Math.ceil(target / available) : null;
  const suggestRealistic = feas === "hard" && realistic !== null && realistic > months && realistic <= 120;

  let message = "";
  if (target > 0) {
    if (available === null) message = "Crée ton budget du mois pour vérifier si cet objectif est réaliste.";
    else if (feas === "easy") message = `Réaliste : ça représente ${Math.round((perMonth / available) * 100)}% de ton épargne disponible (${formatAmount(available)} FCFA par mois).`;
    else if (feas === "tight") message = `Serré : ça prend ${Math.round((perMonth / available) * 100)}% de ton épargne disponible (${formatAmount(available)} FCFA par mois).`;
    else if (available <= 0) message = "Aucune épargne disponible : ton budget et tes autres objectifs l'utilisent déjà.";
    else message = `Hors de portée : il faudrait ${formatAmount(perMonth)} FCFA par mois, ton épargne disponible est de ${formatAmount(available)} FCFA.`;
  }

  const submit = async () => {
    if (!name.trim()) return setError("Donne un nom à ton objectif.");
    if (target <= 0) return setError("Indique le montant à atteindre.");
    setError("");
    setSubmitting(true);
    try {
      const res = await api<any>("/projects", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), target_amount: target, duration_months: months, period_type: periodType }),
      });
      if (!res.ok) return setError(firstError(res.data) ?? "Impossible de créer l’objectif.");
      sessionStorage.removeItem(DRAFT_KEY);
      const id = res.data.project.id;
      close();
      onCreated(id);
    } catch {
      setError("Impossible de joindre le serveur.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={close}>
      <div className="mb-3.5 flex items-center justify-between">
        <h2 className={`text-xl font-extrabold ${ui.text}`}>Nouvel objectif</h2>
        <button aria-label="Fermer" onClick={close} className={`flex h-9 w-9 items-center justify-center rounded-full border ${ui.inputSolid} ${ui.border} ${ui.body}`}>
          <X size={20} />
        </button>
      </div>

      <label className={`${label} !mt-0`} htmlFor="p-name">Nom de l’objectif</label>
      <input
        id="p-name" value={name} maxLength={100} placeholder="Ex : Moto" onChange={(e) => setName(e.target.value)}
        className={`h-12 w-full rounded-[14px] border px-3.5 text-[15px] font-bold outline-none placeholder:opacity-50 ${ui.inputSolid} ${ui.border} ${ui.text}`}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        {QUICK_NAMES.map((q) => <button key={q} type="button" onClick={() => setName(q)} className={chip(name === q)}>{q}</button>)}
      </div>

      <label className={label} htmlFor="p-amount">Montant à atteindre</label>
      <div className={`flex h-[52px] items-center rounded-[14px] border px-3.5 ${ui.inputSolid} ${ui.border}`}>
        <input
          id="p-amount" inputMode="numeric" placeholder="0"
          value={amount ? formatAmount(Number(amount)) : ""}
          onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, "").slice(0, 10))}
          className={`min-w-0 flex-1 bg-transparent text-xl font-extrabold outline-none placeholder:opacity-50 ${ui.text}`}
        />
        <span className={`ml-2 text-sm font-extrabold ${ui.body}`}>FCFA</span>
      </div>

      <span className={label}>Je mets de côté chaque…</span>
      <div className="flex gap-2">
        {PERIOD_OPTIONS.map((o) => (
          <button key={o.key} type="button" onClick={() => setPeriodType(o.key)} className={`${chip(periodType === o.key)} flex-1 !py-3 !text-sm !font-extrabold`}>
            {o.label}
          </button>
        ))}
      </div>

      <span className={label}>Durée de l’objectif</span>
      <div className="flex items-center justify-center gap-[18px]">
        <button type="button" aria-label="Moins" onClick={() => setMonths((m) => Math.max(1, m - 1))} className={`flex h-11 w-11 items-center justify-center rounded-full ${ui.accentSoft} ${ui.accentText}`}><Minus size={22} /></button>
        <span className={`min-w-[110px] text-center text-[22px] font-extrabold ${ui.text}`}>{months} mois</span>
        <button type="button" aria-label="Plus" onClick={() => setMonths((m) => Math.min(120, m + 1))} className={`flex h-11 w-11 items-center justify-center rounded-full ${ui.accentSoft} ${ui.accentText}`}><Plus size={22} /></button>
      </div>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {DURATION_CHOICES.map((d) => <button key={d} type="button" onClick={() => setMonths(d)} className={chip(months === d)}>{d} mois</button>)}
      </div>

      {target > 0 && (
        <div className={`mt-[18px] rounded-[18px] p-3.5 ${t.soft}`}>
          <p className={`text-[13px] font-bold ${ui.body}`}>Tu dois mettre de côté</p>
          <p className={`mt-0.5 text-2xl font-extrabold ${ui.text}`}>{formatAmount(perPeriod)} FCFA {PERIOD_PER[periodType]}</p>
          <p className={`mt-0.5 text-[12.5px] font-semibold ${ui.body}`}>
            soit environ {formatAmount(perDay)} FCFA par jour · {periods} {periods > 1 ? "cases à cocher" : "case à cocher"}
          </p>
          {message && <p className={`mt-2.5 text-[13.5px] font-bold leading-[19px] ${t.text}`}>{message}</p>}
          {suggestRealistic && (
            <button type="button" onClick={() => setMonths(realistic!)} className={`mt-2 rounded-[14px] px-3 py-[7px] text-[12.5px] font-extrabold text-white ${ui.accentBg}`}>
              Durée réaliste : {realistic} mois · Appliquer
            </button>
          )}
        </div>
      )}

      {error && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-[#FFE3E8] p-2.5 text-[13px] font-bold text-[#A8203A] dark:bg-[#34161D] dark:text-[#FF9AAB]">
          <AlertCircle size={16} className="mt-px shrink-0" /> {error}
        </p>
      )}

      <button className={`${btn.base} ${btn.ok} !text-white mt-[18px]`} onClick={submit} disabled={submitting}>
        <CheckCircle2 size={22} /> {submitting ? "Création…" : "Créer l’objectif"}
      </button>
      <button className={`mt-1.5 w-full py-3 text-sm font-extrabold ${ui.accentText}`} onClick={close}>Annuler</button>
    </Dialog>
  );
}
