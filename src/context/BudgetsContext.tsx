import { useSQLiteContext, type SQLiteDatabase } from "expo-sqlite";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { useRecurringBills } from "@/context/RecurringBillsContext";
import * as budgetsDb from "@/db/budgets";
import type { BudgetInput } from "@/db/budgets";
import { currentBudgetPeriod, type BudgetPeriod } from "@/lib/budget";
import type { Budget } from "@/types/budget";

type BudgetsContextValue = {
  budgets: Budget[];
  // Periode yang dipakai untuk menghitung `spent`.
  period: BudgetPeriod;
  isLoading: boolean;
  addBudget: (input: BudgetInput) => Promise<void>;
  updateBudget: (id: number, input: BudgetInput) => Promise<void>;
  archiveBudget: (id: number) => Promise<void>;
  // Dipanggil TransactionsContext setelah transaksi berubah, karena `spent` dihitung dari transaksi.
  reloadBudgets: () => Promise<void>;
};

const BudgetsContext = createContext<BudgetsContextValue | null>(null);

// Periode dihitung ulang SETIAP kali memuat, dengan tanggal hari ini.
// Jadi kalau aplikasi tetap terbuka melewati hari gajian, muatan berikutnya
// (mis. setelah mencatat transaksi) otomatis memakai periode baru.
// Ditaruh di luar komponen supaya bisa dipakai useEffect tanpa jadi "dependency".
async function loadBudgets(
  db: SQLiteDatabase,
  payday: number | null,
): Promise<{ period: BudgetPeriod; budgets: Budget[] }> {
  const period = currentBudgetPeriod(payday, new Date());
  const budgets = await budgetsDb.getActiveBudgets(db, period);
  return { period, budgets };
}

// Pola sama dengan RecurringBillsProvider: tulis ke database -> baca ulang -> simpan ke state.
// Periode budget bergantung pada tanggal gajian, jadi provider ini harus berada DI DALAM
// <RecurringBillsProvider> (lihat _layout.tsx).
export function BudgetsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const { payday, isLoading: isLoadingPayday } = useRecurringBills();
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [period, setPeriod] = useState<BudgetPeriod>(() => currentBudgetPeriod(null, new Date()));
  const [isLoading, setIsLoading] = useState(true);

  async function reload() {
    const fresh = await loadBudgets(db, payday);
    setPeriod(fresh.period);
    setBudgets(fresh.budgets);
  }

  // Dijalankan saat pertama kali, DAN setiap kali tanggal gajian diubah (payday ada di dependency),
  // karena periodenya ikut berubah. Tunggu tanggal gajian selesai dimuat dulu, supaya tidak
  // sempat menghitung dengan periode yang salah.
  useEffect(() => {
    if (isLoadingPayday) return;
    loadBudgets(db, payday)
      .then((fresh) => {
        setPeriod(fresh.period);
        setBudgets(fresh.budgets);
      })
      .finally(() => setIsLoading(false));
  }, [db, payday, isLoadingPayday]);

  async function addBudget(input: BudgetInput) {
    await budgetsDb.insertBudget(db, input);
    await reload();
  }

  async function updateBudget(id: number, input: BudgetInput) {
    await budgetsDb.updateBudget(db, id, input);
    await reload();
  }

  async function archiveBudget(id: number) {
    await budgetsDb.archiveBudget(db, id);
    await reload();
  }

  return (
    <BudgetsContext.Provider
      value={{
        budgets,
        period,
        isLoading,
        addBudget,
        updateBudget,
        archiveBudget,
        reloadBudgets: reload,
      }}
    >
      {children}
    </BudgetsContext.Provider>
  );
}

export function useBudgets(): BudgetsContextValue {
  const context = useContext(BudgetsContext);
  if (context === null) {
    throw new Error("useBudgets harus dipakai di dalam <BudgetsProvider>");
  }
  return context;
}
