import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";

import { useBudgets } from "@/context/BudgetsContext";
import { useTransactions } from "@/context/TransactionsContext";
import {
  getExpenseByCategory,
  getMonthlyIncomeExpense,
  type CategoryTotal,
  type MonthIncomeExpense,
} from "@/db/reports";

// Jumlah bulan di grafik batang.
const MONTH_COUNT = 6;

export type ReportsData = {
  // Pengeluaran per kategori di periode budget berjalan (siklus gajian / bulan kalender).
  expenseByCategory: CategoryTotal[];
  // Pemasukan vs pengeluaran 6 bulan kalender terakhir, lama -> baru.
  monthly: MonthIncomeExpense[];
  isLoading: boolean;
};

// Data grafik Dashboard (UI-3). Polanya sama dengan useHealthScore: dibaca langsung dari
// database dengan SUM di SQL, lalu dibaca ulang setiap kali `transactions` di context berubah
// (= ada transaksi ditambah/diubah/dihapus).
// Periode donut = periode budget, supaya angkanya sejalan dengan halaman Budget.
export function useReports(): ReportsData {
  const db = useSQLiteContext();
  const { transactions } = useTransactions();
  const { period } = useBudgets();

  const [expenseByCategory, setExpenseByCategory] = useState<CategoryTotal[]>([]);
  const [monthly, setMonthly] = useState<MonthIncomeExpense[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Kedua query dijalankan bersamaan (mirip Task.WhenAll).
    Promise.all([
      getExpenseByCategory(db, period.start, period.end),
      getMonthlyIncomeExpense(db, new Date(), MONTH_COUNT),
    ])
      .then(([byCategory, byMonth]) => {
        setExpenseByCategory(byCategory);
        setMonthly(byMonth);
      })
      .finally(() => setIsLoading(false));
  }, [db, transactions, period]);

  return { expenseByCategory, monthly, isLoading };
}
