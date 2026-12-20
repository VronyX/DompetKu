import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";

import { useBudgets } from "@/context/BudgetsContext";
import { useDebts } from "@/context/DebtsContext";
import { useForeignHoldings } from "@/context/ForeignHoldingsContext";
import { useRecurringBills } from "@/context/RecurringBillsContext";
import { useSavingsGoals } from "@/context/SavingsGoalsContext";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { getIncomeExpense, type IncomeExpense } from "@/db/reports";
import { budgetStatus } from "@/lib/budget";
import { outstandingBill } from "@/lib/creditCard";
import { totalRemaining } from "@/lib/debts";
import { computeHealthScore, last30Days, netWorth, type HealthScore } from "@/lib/healthScore";
import {
  computeSafeToSpend,
  currentBillOccurrence,
  isPaydayOverrideActive,
} from "@/lib/safeToSpend";

export type HealthData = {
  health: HealthScore;
  incomeExpense: IncomeExpense;
  netWorth: number;
  isLoading: boolean;
};

// Custom hook = fungsi biasa yang memanggil hook lain (namanya wajib diawali "use").
// Dipakai oleh kartu di beranda DAN halaman Skor Kesehatan, supaya cara mengumpulkan datanya
// cukup ditulis sekali. Mirip service kecil di .NET yang dipakai beberapa controller.
export function useHealthScore(): HealthData {
  const db = useSQLiteContext();
  const { wallets } = useWallets();
  const { transactions, cardCharges } = useTransactions();
  const { debts } = useDebts();
  const { budgets } = useBudgets();
  const { bills, payday, salary, paydayOverride } = useRecurringBills();
  const { goals } = useSavingsGoals();
  const { totalIdr: foreignTotalIdr } = useForeignHoldings();

  const [incomeExpense, setIncomeExpense] = useState<IncomeExpense>({ income: 0, expense: 0 });
  const [isLoading, setIsLoading] = useState(true);

  // Pemasukan/pengeluaran 30 hari terakhir dibaca langsung dari database (SUM di SQL lebih
  // tepat & cepat daripada menjumlah di JavaScript).
  // `transactions` dimasukkan ke dependency sebagai "pemicu": setiap kali TransactionsContext
  // memuat ulang (setelah transaksi ditambah/diubah/dihapus), array-nya objek baru,
  // jadi effect ini ikut berjalan lagi dan angkanya selalu terbaru.
  useEffect(() => {
    const range = last30Days(new Date());
    getIncomeExpense(db, range.start, range.end)
      .then(setIncomeExpense)
      .finally(() => setIsLoading(false));
  }, [db, transactions]);

  const today = new Date();
  const activeWallets = wallets.filter((wallet) => !wallet.isArchived);
  // Dompet yang di-exclude (migrasi 13) tidak ikut uang tunai, tagihan kartu kredit, dan net worth.
  // (Dana darurat tetap dicari dari activeWallets: kalau dompetnya sengaja ditandai sebagai
  // dana darurat, saldonya tetap dipakai walau dompetnya di-exclude dari total.)
  const countedWallets = activeWallets.filter((wallet) => !wallet.excludeFromTotal);
  const liquidCash = countedWallets
    .filter((wallet) => wallet.type !== "credit_card")
    .reduce((sum, wallet) => sum + wallet.balance, 0);
  const creditCardBills = countedWallets
    .filter((wallet) => wallet.type === "credit_card")
    .reduce((sum, wallet) => sum + outstandingBill(wallet.balance), 0);
  const payable = totalRemaining(debts, "payable");
  const receivable = totalRemaining(debts, "receivable");
  const activeBills = bills.filter((bill) => !bill.isArchived);
  // Dana darurat = saldo dompet target yang ditandai. Belum ada (atau dompetnya sudah dihapus)
  // -> null, lalu skor memakai semua uang tunai sebagai perkiraan.
  const emergencyGoal = goals.find((goal) => goal.isEmergencyFund);
  const emergencyWallet = activeWallets.find((wallet) => wallet.id === emergencyGoal?.walletId);
  // Hitungan yang SAMA dengan kartu Safe to Spend di beranda, supaya kedua angka selalu cocok.
  // Belum atur tanggal gajian -> null (komponen coverage tidak dihitung).
  const safeToSpend =
    payday === null
      ? null
      : computeSafeToSpend(
          wallets,
          bills,
          payday,
          today,
          goals.map((goal) => goal.walletId),
          paydayOverride,
          cardCharges,
        );

  const health = computeHealthScore({
    income: incomeExpense.income,
    expense: incomeExpense.expense,
    salary,
    salaryDelayed: isPaydayOverrideActive(paydayOverride, today),
    liquidCash,
    emergencyFund: emergencyWallet?.balance ?? null,
    debtTotal: payable + creditCardBills,
    budgetCount: budgets.length,
    budgetOverCount: budgets.filter((b) => budgetStatus(b.spent, b.amount) === "over").length,
    billCount: activeBills.length,
    billOverdueCount: activeBills.filter((bill) => currentBillOccurrence(bill, today).isOverdue)
      .length,
    billsCoverage:
      safeToSpend === null
        ? null
        : { cash: safeToSpend.spendable, due: safeToSpend.totalDue },
  });

  return {
    health,
    incomeExpense,
    netWorth: netWorth({
      walletBalances: countedWallets.reduce((sum, wallet) => sum + wallet.balance, 0),
      // Tahap 14: valas ikut net worth, tapi TIDAK ikut uang tunai (liquidCash) di atas,
      // karena tidak bisa langsung dibelanjakan dalam rupiah.
      foreignCurrency: foreignTotalIdr,
      receivable,
      payable,
    }),
    isLoading,
  };
}
