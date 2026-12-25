"use client";

import { useEffect, type ReactNode } from "react";
import { ui } from "@/lib/home-styles";

type Props = {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
};

export function Dialog({ open, onClose, children }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Fermer"
        onClick={onClose}
        className={`absolute inset-0 ${ui.overlay}`}
      />
      <div className={`relative max-h-[92svh] w-full max-w-md overflow-y-auto rounded-t-[28px] p-5 pb-[calc(20px+env(safe-area-inset-bottom))] sm:rounded-[28px] sm:pb-5 ${ui.dialogSolid} ${ui.shadow}`}>
        {children}
      </div>
    </div>
  );
}
