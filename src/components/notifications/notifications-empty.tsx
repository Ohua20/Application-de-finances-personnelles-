import { BellOff } from "lucide-react";

export function NotificationsEmpty({ unreadOnly }: { unreadOnly: boolean }) {
  return (
    <div className="relative grid overflow-hidden place-items-center rounded-[26px] border border-[#dce9df] bg-white px-6 py-14 text-center shadow-[0_8px_24px_rgba(23,59,43,.05)] dark:border-white/10 dark:bg-[#17271e]">
      <span aria-hidden="true" className="pointer-events-none absolute -top-20 size-48 rounded-full border border-[#dceee1] shadow-[0_0_0_20px_rgba(90,170,110,.04)] dark:border-[#304b38]" />
      <span className="relative mb-4 grid size-16 place-items-center rounded-[22px] bg-[#e4f4e9] text-[#087553] dark:bg-[#234332] dark:text-[#8ed8aa]">
        <BellOff size={27} />
      </span>
      <p className="text-[17px] font-extrabold tracking-[-.03em] text-[#17382a] dark:text-white">
        {unreadOnly ? "Aucune notification non lue" : "Tu n'as aucune notification pour le moment."}
      </p>
      <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
        {unreadOnly ? "Tu es à jour, toutes tes notifications ont été lues." : "Les nouveautés de ton budget et de tes objectifs apparaîtront ici."}
      </p>
    </div>
  );
}
