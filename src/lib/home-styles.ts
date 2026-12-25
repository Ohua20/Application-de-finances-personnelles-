// Équivalent web de getPalette() + ThemeContext (mode clair + sombre avec les classes `dark:`)
export const ui = {
  pageBg: "bg-[#F5F7F6] dark:bg-[#0F0F0F]",
  heading: "text-[#0F1F1B] dark:text-white",
  muted: "text-[rgba(15,31,27,0.6)] dark:text-white/60",
  text: "text-[#0B2239] dark:text-[#EAF2F8]",
  body: "text-[#2F4A63] dark:text-[#A9BCCD]",
  accentText: "text-[#18558B] dark:text-[#8DBFEA]",
  accentBg: "bg-[#18558B] dark:bg-[#3A8AD1]",
  accentSoft: "bg-[#C7DCEC] dark:bg-[rgba(90,160,225,0.18)]",
  accentRing: "border-[#18558B] dark:border-[#8DBFEA]",
  positiveText: "text-[#006747] dark:text-[#3DDC97]",
  cardSolid: "bg-[#D9D9D9] dark:bg-[#17232E]",
  gridSolid: "bg-[#EBEBEB] dark:bg-[#121C25]",
  spendBg: "bg-[#E4EEF9] dark:bg-[#172B3E]",
  inputSolid: "bg-white dark:bg-[#0E1820]",
  dialogSolid: "bg-white dark:bg-[#17232E]",
  overlay: "bg-black/60",
  border: "border-[rgba(11,34,57,0.14)] dark:border-white/10",
  trackBg: "bg-[rgba(11,34,57,0.14)] dark:bg-white/10",
  shadow: "shadow-[0_8px_18px_rgba(0,0,0,0.12)] dark:shadow-[0_8px_18px_rgba(0,0,0,0.35)]",
  salaryGradient: "bg-gradient-to-br from-[#139B73] to-[#46C5A0] dark:from-[#127A5C] dark:to-[#1FA67F]",
};

// ok = épargne (vert) · warn = dépenses = salaire (orange) · danger = déficit (rouge) · info = bleu
export const tone = {
  ok: {
    solid: "bg-[#006747] dark:bg-[#3DDC97]",
    soft: "bg-[#E1F4EC] dark:bg-[#14302A]",
    text: "text-[#006747] dark:text-[#3DDC97]",
    fg: "text-[#006747] dark:text-[#3DDC97]",
    border: "border-[#006747] dark:border-[#3DDC97]",
    onSolid: "text-white dark:text-[#072A20]",
  },
  warn: {
    solid: "bg-[#E08600] dark:bg-[#FFB74D]",
    soft: "bg-[#FFEFD5] dark:bg-[#33280F]",
    text: "text-[#9A5B00] dark:text-[#FFC46B]",
    fg: "text-[#E08600] dark:text-[#FFB74D]",
    border: "border-[#E08600] dark:border-[#FFB74D]",
    onSolid: "text-white dark:text-[#33280F]",
  },
  danger: {
    solid: "bg-[#D93A55] dark:bg-[#FF6B84]",
    soft: "bg-[#FFE3E8] dark:bg-[#34161D]",
    text: "text-[#A8203A] dark:text-[#FF9AAB]",
    fg: "text-[#D93A55] dark:text-[#FF6B84]",
    border: "border-[#D93A55] dark:border-[#FF6B84]",
    onSolid: "text-white dark:text-[#34161D]",
  },
  info: {
    solid: "bg-[#18558B] dark:bg-[#3A8AD1]",
    soft: "bg-[#C7DCEC] dark:bg-[rgba(90,160,225,0.18)]",
    text: "text-[#18558B] dark:text-[#8DBFEA]",
    fg: "text-[#18558B] dark:text-[#8DBFEA]",
    border: "border-[#18558B] dark:border-[#8DBFEA]",
    onSolid: "text-white",
  },
} as const;
export type ToneKey = keyof typeof tone;

export const btn = {
  base: "flex w-full items-center justify-center gap-2.5 rounded-full py-[15px] text-base font-extrabold transition active:scale-[0.99] disabled:opacity-60",
  primary: "bg-[#18558B] text-white dark:bg-[#3A8AD1]",
  ok: "bg-[#006747] text-white dark:bg-[#3DDC97] dark:text-[#072A20]",
  danger: "bg-[#D93A55] text-white dark:bg-[#FF6B84] dark:text-[#34161D]",
  secondary: "border-[1.5px] border-[#18558B] text-[#18558B] dark:border-[#8DBFEA] dark:text-[#8DBFEA]",
  outlineDanger: "border-[1.5px] border-[#D93A55] text-[#D93A55] dark:border-[#FF6B84] dark:text-[#FF6B84]",
};
