import { useSQLiteContext } from "expo-sqlite";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { useRecurringBills } from "@/context/RecurringBillsContext";
import { useWallets } from "@/context/WalletsContext";
import * as transactionsDb from "@/db/transactions";
import type { BillLink, TransactionInput } from "@/db/transactions";
import type { Transaction } from "@/types/transaction";

type TransactionsContextValue = {
  transactions: Transaction[];
  isLoading: boolean;
  // billLink diisi hanya saat membayar tagihan rutin (Tahap 8).
  addTransaction: (input: TransactionInput, billLink?: BillLink) => Promise<void>;
  updateTransaction: (id: number, input: TransactionInput) => Promise<void>;
  archiveTransaction: (id: number) => Promise<void>;
};

const TransactionsContext = createContext<TransactionsContextValue | null>(null);

// Polanya sama dengan WalletsProvider: tulis ke database -> baca ulang -> simpan ke state.
// Bedanya: setiap transaksi berubah, SALDO dompet juga berubah. Karena saldo dihitung oleh SQL
// di getAllWallets, kita cukup minta WalletsContext membaca ulang dompet.
// Karena itu provider ini harus berada DI DALAM <WalletsProvider> (lihat _layout.tsx).
// Tahap 8: status "sudah dibayar" tagihan rutin juga dihitung dari transaksi, jadi
// RecurringBillsContext ikut dibaca ulang -> harus berada di dalam <RecurringBillsProvider> juga.
export function TransactionsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const { reloadWallets } = useWallets();
  const { reloadBills } = useRecurringBills();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    transactionsDb
      .getRecentTransactions(db)
      .then(setTransactions)
      .finally(() => setIsLoading(false));
  }, [db]);

  async function reloadAll() {
    // Promise.all = jalankan semuanya bersamaan lalu tunggu semuanya selesai
    // (mirip Task.WhenAll di C#).
    const [freshTransactions] = await Promise.all([
      transactionsDb.getRecentTransactions(db),
      reloadWallets(),
      reloadBills(),
    ]);
    setTransactions(freshTransactions);
  }

  async function addTransaction(input: TransactionInput, billLink?: BillLink) {
    await transactionsDb.insertTransaction(db, input, billLink);
    await reloadAll();
  }

  async function updateTransaction(id: number, input: TransactionInput) {
    await transactionsDb.updateTransaction(db, id, input);
    await reloadAll();
  }

  async function archiveTransaction(id: number) {
    await transactionsDb.archiveTransaction(db, id);
    await reloadAll();
  }

  return (
    <TransactionsContext.Provider
      value={{ transactions, isLoading, addTransaction, updateTransaction, archiveTransaction }}
    >
      {children}
    </TransactionsContext.Provider>
  );
}

export function useTransactions(): TransactionsContextValue {
  const context = useContext(TransactionsContext);
  if (context === null) {
    throw new Error("useTransactions harus dipakai di dalam <TransactionsProvider>");
  }
  return context;
}
