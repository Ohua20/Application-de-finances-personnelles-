import type { ReactNode } from "react";

type Props = { size: number; stroke: number; fraction: number; children?: ReactNode };

export function ProgressRing({ size, stroke, fraction, children }: Props) {
  const center = size / 2;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = Math.max(0, Math.min(1, fraction)) * circumference;

  return (
    <div className="relative flex shrink-0 flex-col items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute -rotate-90">
        <circle cx={center} cy={center} r={radius} fill="none" strokeWidth={stroke} className="stroke-[rgba(11,34,57,0.14)] dark:stroke-white/10" />
        {filled > 0 && (
          <circle
            cx={center} cy={center} r={radius} fill="none" strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={`${filled} ${circumference - filled}`}
            className="stroke-[#006747] dark:stroke-[#3DDC97]"
          />
        )}
      </svg>
      {children}
    </div>
  );
}