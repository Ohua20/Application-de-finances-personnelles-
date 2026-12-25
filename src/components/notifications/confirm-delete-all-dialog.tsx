"use client";

import { Dialog } from "@/components/ui/dialog";

type Props = {
  open: boolean;
  busy?: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

export function ConfirmDeleteAllDialog({ open, busy, onClose, onConfirm }: Props) {
  return (
    <Dialog open={open} onClose={onClose}>
      <h2 className="text-lg font-extrabold text-[#0B2239] dark:text-white">Tout supprimer ?</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        Toutes tes notifications seront définitivement supprimées. Cette action est irréversible.
      </p>
      <div className="mt-5 flex gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:bg-[#1d2d3a] dark:text-slate-200 dark:hover:bg-white/5"
        >
          Non
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="flex-1 rounded-2xl bg-[#D93A55] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#c2334a] disabled:opacity-50 dark:bg-[#FF6B84] dark:text-[#34161D]"
        >
          {busy ? "Suppression…" : "Oui, tout supprimer"}
        </button>
      </div>
    </Dialog>
  );
}
