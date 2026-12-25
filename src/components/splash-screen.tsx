"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";

export function SplashScreen({ children }: { children: ReactNode }) {
  const [isExiting, setIsExiting] = useState(false);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    const exitTimer = window.setTimeout(() => setIsExiting(true), 2100);
    const finishTimer = window.setTimeout(() => setIsDone(true), 2700);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(finishTimer);
    };
  }, []);

  return (
    <>
      {children}
      {!isDone && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-[100] grid -translate-y-10 place-items-center overflow-hidden bg-[#fbfcfa] opacity-0 transition-[opacity,translate] duration-500 ease-out motion-reduce:transition-none dark:bg-[#0d1b15] ${isExiting ? "pointer-events-none" : "translate-y-0 opacity-100"}`}
        >
          <div className="pointer-events-none absolute size-56 rounded-full bg-[#e7f2e9] blur-3xl dark:bg-[#1c3a2c]/60" />
          <div className="relative grid place-items-center">
            <span className="splash-ring absolute size-44 rounded-full border-2 border-[#8fd3b6]/70 dark:border-[#38634b]/70" />
            <span className="splash-ring absolute size-44 rounded-full border-2 border-[#8fd3b6]/50 [animation-delay:0.45s] dark:border-[#38634b]/50" />
            <Image
              className="splash-logo relative z-10 h-[120px] w-auto object-contain sm:h-[150px] dark:hidden"
              src="/images/LogoBlack.png"
              alt=""
              width={192}
              height={200}
              priority
            />
            <Image
              className="splash-logo relative z-10 hidden h-[120px] w-auto object-contain sm:h-[150px] dark:block"
              src="/images/LogoWhite.png"
              alt=""
              width={192}
              height={200}
              priority
            />
          </div>
          <p className="splash-word absolute bottom-[22%] text-sm font-bold tracking-[0.35em] text-[#1b7653] uppercase dark:text-[#8fd3b6]">
            AniBudget
          </p>
        </div>
      )}
    </>
  );
}
