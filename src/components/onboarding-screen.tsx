import Image from "next/image";
import Link from "next/link";
import { GoalTarget as Target } from "@/components/ui/goal-target";
import {
  IoBulbOutline,
  IoTrendingUpOutline,
  IoWalletOutline,
} from "react-icons/io5";

const cards = [
  { label: "Budget", className: "orbit-top", color: "text-[#1b7653]", Icon: IoWalletOutline },
  { label: "Progression", className: "orbit-right", color: "text-[#076747]", Icon: IoTrendingUpOutline },
  { label: "Conseils", className: "orbit-bottom", color: "text-[#1b7653]", Icon: IoBulbOutline },
  { label: "Objectifs", className: "orbit-left", color: "text-[#076747]", Icon: Target },
];

export function OnboardingScreen() {
  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-[#fbfcfa] px-6 py-8 text-[#183b2e] dark:bg-[#0d1b15] dark:text-[#e6f2ec] sm:px-10">
      <div className="pointer-events-none absolute -left-32 top-[-9rem] h-[25rem] w-[25rem] rounded-full bg-[#e7f2e9] blur-3xl dark:bg-[#1c3a2c]/60" />
      <div className="pointer-events-none absolute -right-40 bottom-[-13rem] h-[28rem] w-[28rem] rounded-full bg-[#edf5ed] blur-3xl dark:bg-[#16301f]/60" />

      <div className="relative flex w-full max-w-2xl flex-col items-center text-center">
        <h1 className="max-w-xl text-[clamp(1.8rem,5vw,2.7rem)] font-bold leading-[1.18] tracking-[-0.045em] text-[#163b2c] dark:text-[#f2faf5]">
          Gère ton budget,<br />atteins tes objectifs
        </h1>

        <div className="relative my-5 flex h-[248px] w-full max-w-[360px] items-center justify-center sm:my-7 sm:h-[280px]">
          <div className="orbit-wheel absolute left-1/2 top-1/2 size-[224px] -translate-x-1/2 -translate-y-1/2 sm:size-[248px]">
            {cards.map(({ label, className, color, Icon }) => (
              <div key={label} className={`orbit-card-position ${className}`}>
                <div className={`orbit-card-counter grid size-[60px] place-items-center rounded-[18px] border border-[#e5eee7] bg-white shadow-[0_8px_26px_rgba(21,68,43,0.10)] sm:size-[66px] dark:border-[#2c4a3a] dark:bg-[#14261d] ${color}`}>
                  <Icon className="size-8 sm:size-[34px]" />
                </div>
              </div>
            ))}
          </div>
          <Image className="relative z-10 hidden h-[126px] w-auto object-contain sm:h-[138px] dark:block" src="/images/LogoWhite.png" alt="AniBudget" width={192} height={200} priority />
          <Image className="relative z-10 h-[126px] w-auto object-contain sm:h-[138px] dark:hidden" src="/images/LogoBlack.png" alt="AniBudget" width={192} height={200} priority />
        </div>

        <p className="max-w-md px-1 text-[13px] leading-[1.75] text-[#73857a] sm:text-[14px] dark:text-[#9db8a9]">
          L’application intelligente qui t’aide à gérer ton budget mensuel, suivre tes dépenses et épargner pour tes projets grâce à l’IA. Cette application ne stocke pas d’argent et n’effectue aucun paiement.
        </p>

        <div className="mt-8 w-full max-w-[370px] sm:mt-10">
          <Link href="/login" className="start-button relative mx-auto flex min-h-[42px] w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-[#08704f] px-5 text-[14px] font-extrabold text-white shadow-[0_10px_26px_rgba(8,112,79,0.28)] transition duration-200 hover:-translate-y-0.5 hover:scale-110 hover:bg-[#075d43] hover:shadow-[0_13px_30px_rgba(8,112,79,0.32)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#08704f] dark:outline-[#5dcaa5]">
            <span className="relative z-10">Commencer</span>
            <span className="relative z-10 text-lg font-normal" aria-hidden="true">→</span>
            <span className="button-shine pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
          </Link>
        </div>
      </div>
    </main>
  );
}
