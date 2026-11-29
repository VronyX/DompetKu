import { useSQLiteContext } from "expo-sqlite";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { useBudgets } from "@/context/BudgetsContext";
import { useCategories } from "@/context/CategoriesContext";
import { useDebts } from "@/context/DebtsContext";
import { useRecurringBills } from "@/context/RecurringBillsContext";
import { useWallets } from "@/context/WalletsContext";
import * as debtsDb from "@/db/debts";
import type { DebtInput } from "@/db/debts";
import * as transactionsDb from "@/db/transactions";
import type { BillLink, TransactionInput } from "@/db/transactions";
import {
  oppositeDirection,
  openingNote,
  openingType,
  repaymentNote,
  repaymentType,
  splitPayment,
} from "@/lib/debts";
import type { Debt } from "@/types/debt";
import type { Transaction } from "@/types/transaction";

// Uang yang berpindah untuk satu transaksi hutang (pinjam / pelunasan).
// Jenis & catatannya ditentukan otomatis dari arah hutang (lihat src/lib/debts.ts).
export type DebtMoveInput = {
  walletId: number;
  amount: number;
  occurredAt: string; // format database
};

// Kalau pembayaran MELEBIHI sisa hutang, kelebihannya dicatat sebagai apa:
// - "keep":     tidak dikembalikan -> pemasukan (piutang) / pengeluaran (hutang), kategori "Other"
// - "new_debt": akan dikembalikan  -> catatan hutang BARU dengan arah sebaliknya
export type OverpayChoice = "keep" | "new_debt";

// Isi form split bill (Tahap 9).
export type SplitBillInput = {
  walletId: number; // dompet yang dipakai membayar SEMUANYA
  note: string | null; // mis. "Makan di Solaria"
  categoryId: number | null; // kategori bagian saya
  occurredAt: string;
  myShare: number; // boleh 0 (saya hanya menalangi)
  people: { name: string; amount: number }[];
};

type TransactionsContextValue = {
  transactions: Transaction[];
  isLoading: boolean;
  // billLink diisi hanya saat membayar tagihan rutin (Tahap 8).
  addTransaction: (input: TransactionInput, billLink?: BillLink) => Promise<void>;
  updateTransaction: (id: number, input: TransactionInput) => Promise<void>;
  archiveTransaction: (id: number) => Promise<void>;
  // Tahap 9: hutang & piutang
  addDebt: (debt: DebtInput, move: DebtMoveInput) => Promise<void>;
  // overpay wajib diisi kalau move.amount > sisa hutang.
  addDebtPayment: (debt: Debt, move: DebtMoveInput, overpay?: OverpayChoice) => Promise<void>;
  addSplitBill: (split: SplitBillInput) => Promise<void>;
  archiveDebt: (id: number) => Promise<void>;
};

const TransactionsContext = createContext<TransactionsContextValue | null>(null);

// Polanya sama dengan WalletsProvider: tulis ke database -> baca ulang -> simpan ke state.
// Bedanya: setiap transaksi berubah, SALDO dompet juga berubah. Karena saldo dihitung oleh SQL
// di getAllWallets, kita cukup minta WalletsContext membaca ulang dompet.
// Karena itu provider ini harus berada DI DALAM <WalletsProvider> (lihat _layout.tsx).
// Tahap 8: status "sudah dibayar" tagihan rutin juga dihitung dari transaksi, jadi
// RecurringBillsContext ikut dibaca ulang -> harus berada di dalam <RecurringBillsProvider> juga.
// Tahap 9: sisa hutang juga dihitung dari transaksi -> DebtsContext ikut dibaca ulang.
// Tahap 10a: "terpakai" di budget juga dihitung dari transaksi -> BudgetsContext ikut dibaca ulang.
export function TransactionsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const { wallets, reloadWallets } = useWallets();
  const { reloadBills } = useRecurringBills();
  const { reloadDebts } = useDebts();
  const { reloadBudgets } = useBudgets();
  const { categories } = useCategories();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Transaksi otomatis (hutang, lebih bayar, split bill) dari dompet yang di-exclude ikut
  // di-exclude dari laporan, sama seperti default di form (migrasi 13).
  // Untuk jenis hutang nilainya tetap disimpan 0 (lihat excludeValue di db/transactions.ts).
  function isWalletExcluded(walletId: number): boolean {
    return wallets.find((wallet) => wallet.id === walletId)?.excludeFromTotal ?? false;
  }

  useEffect(() => {
    transactionsDb
      .getAllTransactions(db)
      .then(setTransactions)
      .finally(() => setIsLoading(false));
  }, [db]);

  async function reloadAll() {
    // Promise.all = jalankan semuanya bersamaan lalu tunggu semuanya selesai
    // (mirip Task.WhenAll di C#).
    const [freshTransactions] = await Promise.all([
      transactionsDb.getAllTransactions(db),
      reloadWallets(),
      reloadBills(),
      reloadDebts(),
      reloadBudgets(),
    ]);
    setTransactions(freshTransactions);
  }

  async function addTransaction(input: TransactionInput, billLink?: BillLink) {
    await transactionsDb.insertTransaction(db, input, { billLink });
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

  // --- Tahap 9 ---
  // Aksi di bawah menulis ke BEBERAPA baris sekaligus. withTransactionAsync = transaksi database:
  // kalau satu query gagal (throw), semua yang sudah ditulis di dalamnya dibatalkan (ROLLBACK).
  // Jadi tidak mungkin ada hutang tanpa transaksinya, atau split bill yang tersimpan setengah.
  // Mirip TransactionScope / SaveChanges() di EF Core.
  // (Bukan withExclusiveTransactionAsync: versi itu membuka koneksi baru, sehingga
  //  PRAGMA foreign_keys = ON tidak berlaku di dalamnya. Lihat docs expo-sqlite.)

  // Catat hutang/piutang baru = 1 baris debts + 1 transaksi pertama.
  async function addDebt(debt: DebtInput, move: DebtMoveInput) {
    await db.withTransactionAsync(async () => {
      const debtId = await debtsDb.insertDebt(db, debt);
      await transactionsDb.insertTransaction(
        db,
        {
          walletId: move.walletId,
          toWalletId: null,
          type: openingType(debt.direction),
          amount: move.amount,
          note: openingNote(debt.direction, debt.personName, debt.note),
          categoryId: null, // hutang tidak berkategori (tidak masuk laporan)
          occurredAt: move.occurredAt,
          excludeFromReport: isWalletExcluded(move.walletId),
        },
        { debtId },
      );
    });
    await reloadAll();
  }

  // Pelunasan (sebagian atau penuh) = 1 transaksi berlawanan arah, terhubung ke hutang yang sama.
  // Kalau bayarnya LEBIH dari sisa, kelebihannya jadi transaksi kedua (lihat OverpayChoice),
  // jadi tetap dibungkus withTransactionAsync.
  async function addDebtPayment(debt: Debt, move: DebtMoveInput, overpay?: OverpayChoice) {
    const { repayment, extra } = splitPayment(debt.remaining, move.amount);
    if (extra > 0 && overpay === undefined) {
      throw new Error("Pembayaran melebihi sisa hutang, tapi pilihan kelebihan belum diisi.");
    }
    const isReceivable = debt.direction === "receivable";

    await db.withTransactionAsync(async () => {
      if (repayment > 0) {
        await transactionsDb.insertTransaction(
          db,
          {
            walletId: move.walletId,
            toWalletId: null,
            type: repaymentType(debt.direction),
            amount: repayment,
            note: repaymentNote(debt.direction, debt.personName),
            categoryId: null,
            occurredAt: move.occurredAt,
            excludeFromReport: isWalletExcluded(move.walletId),
          },
          { debtId: debt.id },
        );
      }
      if (extra === 0) return;

      if (overpay === "keep") {
        // Piutang: dia bayar lebih -> uang masuk ekstra = pemasukan.
        // Hutang:  saya bayar lebih -> uang keluar ekstra = pengeluaran.
        const type = isReceivable ? "income" : "expense";
        const otherCategory = categories.find(
          (category) => category.type === type && category.name === "Other" && !category.isArchived,
        );
        await transactionsDb.insertTransaction(db, {
          walletId: move.walletId,
          toWalletId: null,
          type,
          amount: extra,
          note: isReceivable
            ? `Overpayment from ${debt.personName}`
            : `Overpayment to ${debt.personName}`,
          categoryId: otherCategory?.id ?? null,
          occurredAt: move.occurredAt,
          excludeFromReport: isWalletExcluded(move.walletId),
        });
      } else {
        // Kelebihan akan dikembalikan -> hutang baru arah sebaliknya, uangnya ke dompet yang sama.
        // Piutang dibayar lebih -> saya sekarang BERHUTANG kelebihannya (debt_in).
        const direction = oppositeDirection(debt.direction);
        const note = "Overpayment";
        const newDebtId = await debtsDb.insertDebt(db, {
          personName: debt.personName,
          direction,
          note,
        });
        await transactionsDb.insertTransaction(
          db,
          {
            walletId: move.walletId,
            toWalletId: null,
            type: openingType(direction),
            amount: extra,
            note: openingNote(direction, debt.personName, note),
            categoryId: null,
            occurredAt: move.occurredAt,
            excludeFromReport: isWalletExcluded(move.walletId),
          },
          { debtId: newDebtId },
        );
      }
    });
    await reloadAll();
  }

  // Split bill: bagian saya = expense; bagian tiap orang = piutang baru + debt_out.
  // Totalnya keluar dari dompet yang sama, jadi saldo dompet turun sebesar seluruh tagihan.
  async function addSplitBill(split: SplitBillInput) {
    await db.withTransactionAsync(async () => {
      if (split.myShare > 0) {
        await transactionsDb.insertTransaction(db, {
          walletId: split.walletId,
          toWalletId: null,
          type: "expense",
          amount: split.myShare,
          note: split.note,
          categoryId: split.categoryId,
          occurredAt: split.occurredAt,
          excludeFromReport: isWalletExcluded(split.walletId),
        });
      }
      const title = split.note ?? "Split bill";
      for (const person of split.people) {
        const debtId = await debtsDb.insertDebt(db, {
          personName: person.name,
          direction: "receivable",
          note: title,
        });
        await transactionsDb.insertTransaction(
          db,
          {
            walletId: split.walletId,
            toWalletId: null,
            type: "debt_out",
            amount: person.amount,
            note: `${title} (${person.name}'s share)`,
            categoryId: null,
            occurredAt: split.occurredAt,
            excludeFromReport: isWalletExcluded(split.walletId),
          },
          { debtId },
        );
      }
    });
    await reloadAll();
  }

  async function archiveDebt(id: number) {
    // Dua UPDATE (hutang + transaksinya) -> satu transaksi database.
    await db.withTransactionAsync(() => debtsDb.archiveDebt(db, id));
    await reloadAll();
  }

  return (
    <TransactionsContext.Provider
      value={{
        transactions,
        isLoading,
        addTransaction,
        updateTransaction,
        archiveTransaction,
        addDebt,
        addDebtPayment,
        addSplitBill,
        archiveDebt,
      }}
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
