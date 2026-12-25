"use client";

import { ChevronRight, X } from "lucide-react";
import { notifMeta, timeAgo, type AppNotification } from "./notification-meta";

type Props = {
  notification: AppNotification;
  onOpen: (n: AppNotification) => void;
  onDelete: (n: AppNotification) => void;
};

export function NotificationCard({ notification, onOpen, onDelete }: Props) {
  const { Icon, soft, icon } = notifMeta(notification.type);
  const unread = !notification.is_read;

  return (
    <article className={`group relative overflow-hidden rounded-[22px] border p-4 transition duration-200 sm:p-5 ${
      unread
        ? "border-[#d6e9dc] bg-white shadow-[0_5px_18px_rgba(23,59,43,.06)] dark:border-[#30513b] dark:bg-[#17271e]"
        : "border-[#e3ebe5] bg-[#f9fbf9] dark:border-white/10 dark:bg-[#142018]"
    }`}>
      {unread && <span aria-hidden="true" className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-[#13956a] dark:bg-[#5DCAA5]" />}
      <div className="flex items-start gap-3">
        <button type="button" onClick={() => onOpen(notification)}
          className="flex min-w-0 flex-1 items-start gap-3.5 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087553]"
          aria-label={`${notification.title} — ${notification.message}`}>
          <span className={`grid size-12 shrink-0 place-items-center rounded-[16px] ${soft}`}>
            <Icon size={22} className={icon} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <strong className={`text-[15px] font-extrabold tracking-[-.025em] ${unread ? "text-[#17382a] dark:text-white" : "text-[#52675a] dark:text-slate-300"}`}>
                {notification.title}
              </strong>
              {unread && <span className="rounded-full bg-[#e6f5eb] px-2 py-0.5 text-[10px] font-bold text-[#087553] dark:bg-[#254532] dark:text-[#8ed8aa]">Nouveau</span>}
            </span>
            <span className="mt-1 block text-[13px] leading-relaxed text-[#687a6f] dark:text-slate-300">{notification.message}</span>
            <span className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-[#83958a] dark:text-slate-400">
              {timeAgo(notification.created_at)}
              {notification.link && <ChevronRight size={13} />}
            </span>
          </span>
        </button>
        <button type="button" onClick={() => onDelete(notification)}
          aria-label={`Supprimer la notification : ${notification.title}`}
          className="grid size-8 shrink-0 place-items-center rounded-full text-[#96a59a] transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-[#087553] dark:hover:bg-red-950/40 dark:hover:text-red-300">
          <X size={16} />
        </button>
      </div>
    </article>
  );
}
