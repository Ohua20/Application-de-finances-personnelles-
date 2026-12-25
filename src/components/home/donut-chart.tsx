import type { ReactNode } from "react";
import type { Slice } from "@/types/budget";

type Props = {
  slices: Slice[];
  size?: number;
  stroke?: number;
  children?: ReactNode;
};

export function DonutChart({ slices, size = 200, stroke = 26, children }: Props) {
  const center = size / 2;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="relative flex shrink-0 flex-col items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute -rotate-90">
        <circle
          cx={center} cy={center} r={radius} fill="none" strokeWidth={stroke}
          className="stroke-[rgba(11,34,57,0.10)] dark:stroke-white/10"
        />
        {slices.map((s) => {
          const len = Math.max(0, Math.min(1, s.fraction)) * circumference;
          const el = (
            <circle
              key={`${s.name}-${s.color}`}
              cx={center} cy={center} r={radius} fill="none"
              strokeWidth={stroke} stroke={s.color}
              strokeDasharray={`${len} ${circumference - len}`}
              strokeDashoffset={-offset}
            />
          );
          offset += len;
          return el;
        })}
      </svg>
      {children}
    </div>
  );
}
