import { GoalForm } from "@/components/GoalForm";
import { useSavingsGoals } from "@/context/SavingsGoalsContext";

// Halaman "Tambah Target Tabungan": form kosong, saat disimpan -> INSERT.
export default function AddGoal() {
  const { addGoal } = useSavingsGoals();
  return <GoalForm onSubmit={addGoal} />;
}
