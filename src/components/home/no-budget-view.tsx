import Link from "next/link";
import { PlusCircle, Wallet } from "lucide-react";
import { MONTH_NAMES } from "@/lib/home-utils";
import { btn, ui } from "@/lib/home-styles";

export function NoBudgetView() {
  const monthLabel = MONTH_NAMES[new Date().getMonth()];

  return (
    <section className={`flex flex-col items-center rounded-[28px] p-[26px] text-center ${ui.cardSolid} ${ui.shadow}`}>
      <span className={`flex h-[84px] w-[84px] items-center justify-center rounded-full border-[1.5px] ${ui.accentSoft} ${ui.accentRing} ${ui.accentText}`}>
        <Wallet size={42} />
      </span>
      <h2 className={`mb-1.5 mt-[18px] text-xl font-extrabold ${ui.text}`}>Aucun budget ce mois-ci</h2>
      <p className={`mb-[22px] text-sm font-semibold leading-[21px] ${ui.body}`}>
        Renseigne ton salaire et tes dépenses prévues pour {monthLabel} afin de suivre ton épargne.
      </p>
      <Link href="/dashboard/budget" className={`${btn.base} ${btn.primary} !w-auto px-7`}>
        <PlusCircle size={20} /> Créer mon budget
      </Link>
    </section>
  );
}
