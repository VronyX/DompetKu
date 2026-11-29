import { useSQLiteContext } from "expo-sqlite";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import * as goalsDb from "@/db/savingsGoals";
import type { SavingsGoalInput } from "@/db/savingsGoals";
import type { SavingsGoal } from "@/types/savingsGoal";

type SavingsGoalsContextValue = {
  goals: SavingsGoal[];
  isLoading: boolean;
  addGoal: (input: SavingsGoalInput) => Promise<void>;
  updateGoal: (id: number, input: SavingsGoalInput) => Promise<void>;
  archiveGoal: (id: number) => Promise<void>;
};

const SavingsGoalsContext = createContext<SavingsGoalsContextValue | null>(null);

// Pola sama dengan WalletsProvider: tulis ke database -> baca ulang -> simpan ke state.
// Beda dengan budget: TIDAK perlu dimuat ulang saat transaksi berubah, karena uang terkumpul
// dibaca langsung dari saldo dompet (WalletsContext sudah dimuat ulang oleh TransactionsContext).
// Jadi provider ini cukup butuh database (lihat _layout.tsx).
export function SavingsGoalsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  async function reload() {
    setGoals(await goalsDb.getActiveGoals(db));
  }

  useEffect(() => {
    goalsDb
      .getActiveGoals(db)
      .then(setGoals)
      .finally(() => setIsLoading(false));
  }, [db]);

  async function addGoal(input: SavingsGoalInput) {
    await goalsDb.insertGoal(db, input);
    await reload();
  }

  async function updateGoal(id: number, input: SavingsGoalInput) {
    await goalsDb.updateGoal(db, id, input);
    await reload();
  }

  async function archiveGoal(id: number) {
    await goalsDb.archiveGoal(db, id);
    await reload();
  }

  return (
    <SavingsGoalsContext.Provider value={{ goals, isLoading, addGoal, updateGoal, archiveGoal }}>
      {children}
    </SavingsGoalsContext.Provider>
  );
}

export function useSavingsGoals(): SavingsGoalsContextValue {
  const context = useContext(SavingsGoalsContext);
  if (context === null) {
    throw new Error("useSavingsGoals harus dipakai di dalam <SavingsGoalsProvider>");
  }
  return context;
}
