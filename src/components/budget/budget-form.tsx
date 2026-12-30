"use client";

import { useState } from "react";
import { Calculator, Check, Lightbulb, Pencil, PlusCircle, RefreshCw, Save, Trash2, X } from "lucide-react";
import type { Category } from "@/types/budget";
import { api } from "@/lib/api";
import { formatAmount } from "@/lib/home-utils";
import { ICON_CHOICES, budgetCategoryLabel, getCategoryTip, resolveIconKey } from "@/lib/budget-utils";
import { btn, tone, ui } from "@/lib/home-styles";
import { CategoryIcon } from "@/components/ui/category-icon";
import { EditFieldDialog, ErrorDialog, ResultDialog } from "./dialogs";

type Props = {
  mode: "create" | "edit";
  month: number;
  year: number;
  monthLabel: string;
  budgetId?: number;
  initialSalary: string;
  initialAmounts: Record<number, string>;
  categories: Category[];
  onCategoryAdded: (c: Category) => void;
  onSaved: (isEdit: boolean) => void;
  onCancelEdit: () => void;
};

type Editing = { type: "salary" | "category"; id?: number; info?: { name: string; tip: string } | null };

const StepHeader = ({ n, title, sub }: { n: number; title: string; sub: string }) => (
  <div className="mb-3 mt-1.5 flex items-center">
    <span className={`mr-2.5 flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-extrabold text-white ${ui.accentBg}`}>{n}</span>
    <div>
      <h2 className={`text-lg font-extrabold tracking-tight ${ui.heading}`}>{title}</h2>
      <p className={`text-[13px] ${ui.muted}`}>{sub}</p>
    </div>
  </div>
);

export function BudgetForm(p: Props) {
  const isEdit = p.mode === "edit";
  const [salary, setSalary] = useState(p.initialSalary);
  const [amounts, setAmounts] = useState<Record<number, string>>(p.initialAmounts);
  const [salaryError, setSalaryError] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [result, setResult] = useState({ salary: 0, expenses: 0 });
  const [editing, setEditing] = useState<Editing | null>(null);
  const [editValue, setEditValue] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newIcon, setNewIcon] = useState(ICON_CHOICES[0]);
  const [adding, setAdding] = useState(false);

  const fail = (msgs: string[]) => { setErrors(msgs); setShowErrors(true); };
  const filledItems = () =>
    Object.entries(amounts)
      .filter(([, v]) => v && Number(v) > 0)
      .map(([id, v]) => ({ category_id: Number(id), amount: Number(v) }));

  const validate = () => {
    const list: string[] = [];
    const bad = !salary.trim() || Number(salary) <= 0;
    if (bad) list.push("Le salaire mensuel est obligatoire et doit être un nombre positif.");
    if (filledItems().length === 0) list.push("Renseigne au moins une dépense dans une catégorie.");
    setSalaryError(bad);
    if (list.length) { fail(list); return false; }
    return true;
  };

  const calculate = () => {
    if (!validate()) return;
    setResult({ salary: Number(salary), expenses: filledItems().reduce((s, i) => s + i.amount, 0) });
    setShowResult(true);
  };

  const save = async () => {
    if (!validate()) return;
    setSubmitting(true);
    try {
      const items = filledItems();
      // On enregistre pour le mois AFFICHÉ (choisi dans le calendrier), pas pour le mois du jour
      const res = isEdit
        ? await api(`/budgets/${p.budgetId}`, { method: "PUT", body: JSON.stringify({ monthly_salary: Number(salary), items }) })
        : await api("/budgets", { method: "POST", body: JSON.stringify({ month: p.month, year: p.year, monthly_salary: Number(salary), items }) });
      if (!res.ok) return fail([(res.data as any).message ?? "Impossible d'enregistrer le budget."]);
      p.onSaved(isEdit);
    } catch {
      fail(["Impossible de joindre le serveur."]);
    } finally {
      setSubmitting(false);
    }
  };

  const addCategory = async () => {
    if (!newName.trim()) return;
    setAdding(true);
    try {
      const res = await api<{ category: Category; message?: string }>("/categories", {
        method: "POST",
        body: JSON.stringify({ name: newName.trim(), icon: newIcon }),
      });
      if (!res.ok) return fail([res.data.message ?? "Impossible de créer cette catégorie."]);
      p.onCategoryAdded(res.data.category);
      setNewName(""); setNewIcon(ICON_CHOICES[0]); setShowAdd(false);
    } catch {
      fail(["Impossible de joindre le serveur."]);
    } finally {
      setAdding(false);
    }
  };

  const startEditing = (e: Editing) => {
    setEditValue(e.type === "salary" ? salary : amounts[e.id!] ?? "");
    setEditing(e);
  };
  const finishEditing = () => {
    if (editing?.type === "salary") setSalary(editValue);
    else if (editing?.id !== undefined) setAmounts((a) => ({ ...a, [editing.id!]: editValue }));
    setEditing(null);
  };

  // Récapitulatif en direct
  const liveSalary = Number(salary) || 0;
  const liveExpenses = Object.values(amounts).reduce((s, v) => s + (Number(v) || 0), 0);
  const remaining = liveSalary - liveExpenses;
  const livePct = liveSalary > 0 ? Math.round((liveExpenses / liveSalary) * 100) : 0;
  const recap =
    liveSalary <= 0 ? { t: { solid: ui.accentBg, soft: ui.accentSoft, text: ui.accentText }, pill: "Ajoute ton salaire" }
    : remaining < 0 ? { t: tone.danger, pill: "Budget dépassé" }
    : remaining === 0 ? { t: tone.warn, pill: "Budget juste" }
    : { t: tone.ok, pill: "Épargne possible" };

  const chip = "rounded-full border";
  return (
    <>
      <ErrorDialog open={showErrors} errors={errors} onClose={() => setShowErrors(false)} />
      <ResultDialog
        open={showResult} monthLabel={p.monthLabel} salary={result.salary} expenses={result.expenses}
        isEdit={isEdit} onClose={() => setShowResult(false)} onSave={() => { setShowResult(false); save(); }}
      />
      <EditFieldDialog
        open={!!editing}
        title={editing?.type === "salary" ? "Salaire mensuel" : "Dépense"}
        value={editValue} info={editing?.info}
        onChange={setEditValue} onOk={finishEditing} onCancel={() => setEditing(null)}
      />

      {/* Étape 1 : salaire */}
      <section className={`mb-3.5 rounded-[28px] p-[18px] ${ui.salaryGradient} ${ui.shadow}`}>
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-bold text-white/90">Salaire mensuel</span>
          <span className="rounded-xl bg-white/20 px-2.5 py-1 text-[11px] font-extrabold text-white">Étape 1</span>
        </div>
        <button
          type="button"
          onClick={() => startEditing({ type: "salary" })}
          className="flex w-full items-center rounded-[18px] border-[1.5px] border-dashed border-white/45 bg-white/[0.16] px-3.5 py-3.5 text-left"
        >
          {salary ? (
            <span className="min-w-0 flex-1 truncate text-[32px] font-extrabold text-white">{formatAmount(Number(salary))}</span>
          ) : (
            <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-white/75">Touche ici pour saisir ton salaire</span>
          )}
          <span className="ml-1.5 text-base font-extrabold text-white">FCFA</span>
          <Pencil size={20} className="ml-2 text-white" />
        </button>
        {salaryError && <p className="mt-2 text-[12.5px] font-bold text-[#FFE3E8]">Le salaire mensuel est obligatoire.</p>}
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-white/85">
          <Lightbulb size={14} /> Utilise ton salaire net, après retenues.
        </p>
      </section>

      {/* Étape 2 : catégories */}
      <StepHeader n={2} title="Tes dépenses par catégorie" sub="Renseigne au moins une dépense (les autres sont facultatives)" />
      <div className="grid grid-cols-2 gap-3">
        {p.categories.map((cat) => {
          const filled = !!amounts[cat.id];
          const tip = getCategoryTip(cat.name);
          return (
            <div key={cat.id} className={`rounded-[22px] border p-3.5 ${ui.gridSolid} ${filled ? `border-[1.5px] ${tone.ok.border}` : ui.border}`}>
              <span className={`mb-2.5 flex h-[42px] w-[42px] items-center justify-center rounded-full border-[1.5px] ${ui.accentSoft} ${ui.accentRing} ${ui.accentText}`}>
                <CategoryIcon name={resolveIconKey(cat)} size={21} />
              </span>
              <p className={`mb-2 text-sm font-extrabold ${ui.text}`}>{budgetCategoryLabel(cat.name)}</p>
              <button
                type="button"
                onClick={() => startEditing({ type: "category", id: cat.id, info: { name: budgetCategoryLabel(cat.name), tip } })}
                className={`flex h-11 w-full items-center rounded-[14px] border px-2.5 text-left ${ui.inputSolid} ${filled ? `border-[1.5px] ${tone.ok.border}` : ui.border}`}
              >
                <span className={`min-w-0 flex-1 truncate text-[15px] font-extrabold ${filled ? tone.ok.text : "opacity-40 " + ui.text}`}>
                  {filled ? formatAmount(Number(amounts[cat.id])) : "0"}
                </span>
                <span className={`ml-1 text-[10px] font-bold ${ui.body}`}>FCFA</span>
              </button>
              <p className={`mt-2 flex items-start gap-1 text-[11.5px] leading-[15px] ${ui.body}`}>
                <Lightbulb size={13} className={`mt-px shrink-0 ${ui.accentText}`} /> {tip}
              </p>
            </div>
          );
        })}

        {!showAdd && (
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className={`flex flex-col items-center justify-center rounded-[22px] border-[1.5px] border-dashed py-6 ${ui.gridSolid} ${ui.accentRing} ${ui.accentText}`}
          >
            <PlusCircle size={28} />
            <span className="mt-1.5 text-[12.5px] font-extrabold">Ajouter une catégorie</span>
          </button>
        )}
      </div>

      {showAdd && (
        <div className={`mt-3 rounded-[22px] border p-3.5 ${ui.gridSolid} ${ui.border}`}>
          <div className="mb-3 flex flex-wrap gap-2">
            {ICON_CHOICES.map((name) => (
              <button
                key={name} type="button" aria-label={name} onClick={() => setNewIcon(name)}
                className={`flex h-[38px] w-[38px] items-center justify-center ${chip} ${newIcon === name ? `${ui.accentBg} border-transparent text-white` : `${ui.inputSolid} ${ui.border} ${ui.body}`}`}
              >
                <CategoryIcon name={name} size={17} />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              autoFocus value={newName} onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addCategory()}
              placeholder="Nom de la catégorie"
              className={`h-11 min-w-0 flex-1 rounded-[14px] border px-3 text-sm outline-none ${ui.inputSolid} ${ui.border} ${ui.text}`}
            />
            <button type="button" onClick={addCategory} disabled={adding} aria-label="Ajouter" className={`flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-60 ${tone.ok.solid} ${tone.ok.onSolid}`}>
              <Check size={20} />
            </button>
            <button
              type="button" aria-label="Annuler"
              onClick={() => { setShowAdd(false); setNewName(""); setNewIcon(ICON_CHOICES[0]); }}
              className={`flex h-11 w-11 items-center justify-center rounded-full border ${ui.inputSolid} ${ui.border} ${ui.body}`}
            >
              <X size={20} />
            </button>
          </div>
        </div>
      )}

      {/* Récapitulatif en direct */}
      {(liveSalary > 0 || liveExpenses > 0) && (
        <section className={`my-3.5 rounded-[22px] border p-4 ${ui.gridSolid} ${ui.border}`}>
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className={`text-[15px] font-extrabold ${ui.text}`}>Récapitulatif</h3>
            <span className={`rounded-xl px-2.5 py-1 text-[11.5px] font-extrabold ${recap.t.soft} ${recap.t.text}`}>{recap.pill}</span>
          </div>
          {[["Salaire", liveSalary], ["Dépenses saisies", liveExpenses]].map(([l, v]) => (
            <div key={l as string} className="flex justify-between py-1.5">
              <span className={`text-[13.5px] font-semibold ${ui.body}`}>{l}</span>
              <span className={`text-[14.5px] font-extrabold ${ui.text}`}>{formatAmount(v as number)} FCFA</span>
            </div>
          ))}
          {liveSalary > 0 && (
            <>
              <div className={`my-1.5 h-px ${ui.trackBg}`} />
              <div className={`flex justify-between py-1.5 font-extrabold ${recap.t.text}`}>
                <span className="text-[13.5px]">{remaining < 0 ? "Dépassement" : "Reste"}</span>
                <span className="text-[14.5px]">{formatAmount(Math.abs(remaining))} FCFA</span>
              </div>
              <div className={`mt-2.5 h-2.5 overflow-hidden rounded-full ${ui.trackBg}`}>
                <div className={`h-full rounded-full ${recap.t.solid}`} style={{ width: `${Math.min(livePct, 100)}%` }} />
              </div>
            </>
          )}
        </section>
      )}

      {/* Étape 3 : valider */}
      <div className="mt-3.5">
        <StepHeader n={3} title="Vérifier puis enregistrer" sub="Calcule ton épargne avant de valider" />
      </div>
      <div className="space-y-3">
        <button className={`${btn.base} ${btn.primary}`} onClick={calculate}>
          <Calculator size={20} /> Calculer mes épargnes
        </button>
        <button className={`${btn.base} ${btn.ok} !text-white`} onClick={save} disabled={submitting}>
          {isEdit ? <RefreshCw size={20} /> : <Save size={20} />}
          {submitting ? "Enregistrement…" : isEdit ? "Mettre à jour mon budget" : "Enregistrer mon budget"}
        </button>
        <button
          className={`${btn.base} ${btn.outlineDanger}`}
          onClick={() => {
            if (isEdit) p.onCancelEdit();
            else { setSalary(""); setAmounts({}); setSalaryError(false); }
          }}
        >
          {isEdit ? <X size={20} /> : <Trash2 size={20} />}
          {isEdit ? "Annuler" : "Vider le formulaire"}
        </button>
      </div>
    </>
  );
}
