import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, History } from "lucide-react";

export function HistoryShell({ title, subtitle, backHref, children }: {
  title: string;
  subtitle: string;
  backHref: string;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[#f4f8f5] px-4 pb-28 pt-5 dark:bg-[#101914] sm:px-6 sm:pt-8">
      <div className="mx-auto max-w-3xl">
        <header className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#087553] via-[#086849] to-[#064a38] p-5 text-white shadow-[0_14px_32px_rgba(6,88,62,.18)] sm:p-7">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 size-60 rounded-full border border-white/10 shadow-[0_0_0_28px_rgba(255,255,255,.035),0_0_0_60px_rgba(255,255,255,.025)]" />
          <div className="relative">
            <div className="mb-5 flex items-center justify-between gap-3">
              <Link href={backHref} aria-label="Retour" className="grid size-10 place-items-center rounded-full border border-white/20 bg-white/10 transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                <ArrowLeft size={19} />
              </Link>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-emerald-50"><History size={14} /> Ton historique</span>
            </div>
            <p className="text-[10px] font-extrabold tracking-[.18em] text-emerald-100/75">MON BUDGET</p>
            <h1 className="mt-1 text-[30px] font-extrabold tracking-[-.05em] sm:text-[36px]">{title}</h1>
            <p className="mt-1.5 max-w-lg text-[13px] font-medium leading-5 text-emerald-50/85 sm:text-sm">{subtitle}</p>
          </div>
        </header>
        <div className="mt-5">{children}</div>
      </div>
    </main>
  );
}
