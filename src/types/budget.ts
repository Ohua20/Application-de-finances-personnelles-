export type Category = { id: number; name: string; icon: string | null };
export type BudgetItem = { id: number; amount: string; category: Category };
export type Budget = { id: number; month: number; year: number; monthly_salary: string };
export type BudgetDetail = Budget & {
  items: BudgetItem[];
  total_expenses: number;
  savings: number;
};
export type Slice = {
  name: string;
  amount: number;
  color: string;
  fraction: number;
  pct: number;
};