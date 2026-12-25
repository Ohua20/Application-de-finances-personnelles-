import Link from "next/link";
import { MONTH_NAMES, getGreeting } from "@/lib/home-utils";
import { ui } from "@/lib/home-styles";

type Props = { username: string; hasBudget: boolean; monthLabel: string };

export function HomeHeader({ username, hasBudget, monthLabel }: Props) {
  const firstName = username.trim().split(/\s+/)[0] ?? "";
  const greeting = `${getGreeting()}${firstName ? `, ${firstName}` : ""} !`;

  return (
    <header className="px-5 pb-4 pt-6">
      <div className="mx-auto flex max-w-3xl items-center gap-3.5">
        <div className="min-w-0 flex-1">
          <h1 className={`truncate text-[22px] font-extrabold tracking-tight ${ui.heading}`}>{greeting}</h1>
          <p className={`mt-0.5 text-[13px] font-semibold ${ui.body}`}>
            {hasBudget
              ? `Voici ton budget de ${monthLabel}.`
              : `Commence par créer ton budget de ${monthLabel}.`}
          </p>
        </div>
        <Link
          href="/dashboard/profile"
          aria-label="Mon profil"
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] text-base font-extrabold ${ui.accentSoft} ${ui.accentRing} ${ui.accentText}`}
        >
          {(firstName.slice(0, 1) || "A").toUpperCase()}
        </Link>
      </div>
    </header>
  );
}
