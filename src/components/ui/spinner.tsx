import { ui } from "@/lib/home-styles";

export function Spinner() {
  return (
    <div className={`flex min-h-screen items-center justify-center ${ui.pageBg}`}>
      <div className="h-9 w-9 animate-spin rounded-full border-4 border-[#00704F]/25 border-t-[#00704F]" />
    </div>
  );
}