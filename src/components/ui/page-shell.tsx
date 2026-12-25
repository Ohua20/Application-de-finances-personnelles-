import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { ui } from "@/lib/home-styles";

type HeaderProps = { title: string; subtitle?: string; backHref?: string; right?: ReactNode };

export function PageHeader({ title, subtitle, backHref, right }: HeaderProps) {
  return (
    <header className="relative overflow-hidden rounded-b-[40px] bg-gradient-to-br from-[#00704F] to-[#005A3E] px-5 pb-[72px] pt-6 dark:from-[#0C3F30] dark:to-[#072A20]">
      <div className="pointer-events-none absolute -right-[60px] -top-[70px] h-[220px] w-[220px] rounded-full bg-white/[0.06]" />
      <div className="pointer-events-none absolute -bottom-[30px] -left-[30px] h-[120px] w-[120px] rounded-full bg-white/[0.05]" />
      <div className="relative mx-auto max-w-3xl">
        <div className="mb-2.5 flex items-center gap-3.5">
          {backHref && (
            <Link
              href={backHref}
              aria-label="Retour"
              className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full border border-white/[0.18] bg-white/[0.14] text-white transition hover:bg-white/20"
            >
              <ArrowLeft size={22} />
            </Link>
          )}
          <h1 className="min-w-0 flex-1 truncate text-2xl font-extrabold tracking-tight text-white">{title}</h1>
          {right}
        </div>
        {subtitle && <p className="text-[14.5px] font-medium leading-[21px] text-white/90">{subtitle}</p>}
      </div>
    </header>
  );
}

export function PageShell({ header, children }: { header: ReactNode; children: ReactNode }) {
  return (
    <div className={`min-h-screen pb-8 ${ui.pageBg}`}>
      {header}
      <main className="relative mx-auto -mt-[46px] max-w-3xl px-5">{children}</main>
    </div>
  );
}
