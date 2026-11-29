import { BudgetForm } from "@/components/BudgetForm";
import { useBudgets } from "@/context/BudgetsContext";

// Halaman "Tambah Budget": form kosong, saat disimpan -> INSERT.
export default function AddBudget() {
  const { addBudget } = useBudgets();
  return <BudgetForm onSubmit={addBudget} />;
}
